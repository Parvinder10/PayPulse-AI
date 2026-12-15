"""Time-series latency forecasting: EWMA baseline vs. Ridge lag-window forecaster."""

import json
from typing import Any, Dict, List, Tuple

import joblib
import numpy as np
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, root_mean_squared_error

from app.data_pipeline import ARTIFACTS_DIR, load_or_generate_dataset
from app.schemas import LatencyForecastRequest, LatencyForecastResponse


def train_latency_forecaster() -> Tuple[Dict[str, Any], Dict[str, Any]]:
    df = load_or_generate_dataset().sort_values("step").reset_index(drop=True)
    # Build per-gateway 6-lag sequential windows to forecast t+1 latency
    X_rows: List[List[float]] = []
    y_rows: List[float] = []
    ewma_preds: List[float] = []

    for _, gw_df in df.groupby("gateway_id"):
        lats = gw_df["avg_latency_ms"].to_numpy(dtype=float)
        loads = gw_df["traffic_load_ratio"].to_numpy(dtype=float)
        vols = gw_df["volume_per_min"].to_numpy(dtype=float)
        for i in range(6, len(lats) - 1):
            w = lats[i - 6 : i]
            X_rows.append([*w.tolist(), float(np.mean(w)), float(w[-1] - w[0]), float(loads[i]), float(vols[i])])
            y_rows.append(float(lats[i]))
            ewma_preds.append(float(0.5 * w[-1] + 0.3 * w[-2] + 0.2 * w[-3]))

    X = np.array(X_rows, dtype=float)
    y = np.array(y_rows, dtype=float)
    ewma = np.array(ewma_preds, dtype=float)

    split = int(len(X) * 0.8)
    model = Ridge(alpha=5.0)
    model.fit(X[:split], y[:split])

    y_hat = model.predict(X[split:])
    y_true = y[split:]
    ewma_te = ewma[split:]

    ridge_mae = float(mean_absolute_error(y_true, y_hat))
    ridge_rmse = float(root_mean_squared_error(y_true, y_hat))
    ridge_mape = float(np.mean(np.abs((y_true - y_hat) / np.maximum(1.0, y_true))) * 100.0)

    ewma_mae = float(mean_absolute_error(y_true, ewma_te))
    ewma_rmse = float(root_mean_squared_error(y_true, ewma_te))
    ewma_mape = float(np.mean(np.abs((y_true - ewma_te) / np.maximum(1.0, y_true))) * 100.0)

    report = {
        "model_used": "ridge_lag6_autoregressive",
        "note": "Selected lag-window Ridge over LSTM because 900 steps per gateway favors low-variance tabular autoregression.",
        "ridge_lag6": {"mae_ms": round(ridge_mae, 2), "rmse_ms": round(ridge_rmse, 2), "mape_pct": round(ridge_mape, 2)},
        "ewma_baseline": {"mae_ms": round(ewma_mae, 2), "rmse_ms": round(ewma_rmse, 2), "mape_pct": round(ewma_mape, 2)},
    }
    bundle = {"model": model, "report": report}
    joblib.dump(bundle, ARTIFACTS_DIR / "latency_forecaster.joblib")
    (ARTIFACTS_DIR / "latency_eval_report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    return bundle, report


def load_or_train_latency_forecaster() -> Tuple[Dict[str, Any], Dict[str, Any]]:
    fp = ARTIFACTS_DIR / "latency_forecaster.joblib"
    if fp.exists():
        b = joblib.load(fp)
        return b, b["report"]
    return train_latency_forecaster()


def forecast_gateway_latency(req: LatencyForecastRequest) -> LatencyForecastResponse:
    bundle, report = load_or_train_latency_forecaster()
    model = bundle["model"]

    hist = list(req.recent_latencies_ms)
    while len(hist) < 6:
        hist.insert(0, hist[0])
    window = hist[-6:]

    preds: List[float] = []
    ewmas: List[float] = []
    curr_w = list(window)
    for _ in range(req.horizon_steps):
        ew = round(float(0.5 * curr_w[-1] + 0.3 * curr_w[-2] + 0.2 * curr_w[-3]), 2)
        ewmas.append(ew)
        feat = np.array([[*curr_w, float(np.mean(curr_w)), float(curr_w[-1] - curr_w[0]), req.traffic_load_ratio, req.volume_per_min]], dtype=float)
        nxt = round(float(np.clip(model.predict(feat)[0], 40.0, 5000.0)), 2)
        preds.append(nxt)
        curr_w = curr_w[1:] + [nxt]

    curr_lat = float(req.recent_latencies_ms[-1])
    delta = round(preds[-1] - curr_lat, 2)
    return LatencyForecastResponse(
        gateway_id=req.gateway_id,
        current_latency_ms=round(curr_lat, 2),
        predicted_latencies_ms=preds,
        baseline_ewma_ms=ewmas,
        deterioration_detected=delta >= 45.0 or preds[-1] >= 450.0,
        expected_delta_ms=delta,
        model_used=report["model_used"],
        model_mae_ms=report["ridge_lag6"]["mae_ms"],
        model_rmse_ms=report["ridge_lag6"]["rmse_ms"],
    )
