"""Gateway anomaly detection combining IsolationForest and statistical z-score baselines."""

from datetime import datetime, timezone
from typing import Any, Dict, List

import joblib
import numpy as np
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler

from app.data_pipeline import ARTIFACTS_DIR, load_or_generate_dataset
from app.schemas import AnomalyDetectRequest, AnomalyDetectResponse

ANOMALY_FEATURES = [
    "rolling_failure_rate",
    "timeout_rate",
    "http_5xx_rate",
    "avg_latency_ms",
    "p95_latency_ms",
    "volume_per_min",
    "retry_frequency",
]


def train_anomaly_detector() -> Dict[str, Any]:
    df = load_or_generate_dataset()
    # Fit IsolationForest primarily on normal (non-degraded) baseline windows
    healthy_df = df[df["rolling_failure_rate"] < 0.08]
    X_ref = healthy_df[ANOMALY_FEATURES].to_numpy(dtype=float)

    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X_ref)
    iso = IsolationForest(n_estimators=120, contamination=0.03, random_state=42)
    iso.fit(X_scaled)

    bundle = {
        "scaler": scaler,
        "iso_forest": iso,
        "means": {col: float(np.mean(healthy_df[col])) for col in ANOMALY_FEATURES},
        "stds": {col: max(1e-3, float(np.std(healthy_df[col]))) for col in ANOMALY_FEATURES},
    }
    joblib.dump(bundle, ARTIFACTS_DIR / "anomaly_detector.joblib")
    return bundle


def load_or_train_anomaly_detector() -> Dict[str, Any]:
    fp = ARTIFACTS_DIR / "anomaly_detector.joblib"
    if fp.exists():
        return joblib.load(fp)
    return train_anomaly_detector()


def detect_gateway_anomaly(req: AnomalyDetectRequest, bundle: Dict[str, Any] | None = None) -> AnomalyDetectResponse:
    b = bundle or load_or_train_anomaly_detector()
    vec = np.array([[getattr(req, col) for col in ANOMALY_FEATURES]], dtype=float)
    X_scaled = b["scaler"].transform(vec)
    # decision_function < 0 indicates anomaly; normalize to [0, 1] risk score
    raw_df = float(b["iso_forest"].decision_function(X_scaled)[0])
    anomaly_score = round(float(np.clip(0.5 - raw_df * 2.2, 0.0, 1.0)), 4)

    contributing: List[Dict[str, Any]] = []
    z_max = 0.0
    for col in ANOMALY_FEATURES:
        val = float(getattr(req, col))
        z = (val - b["means"][col]) / b["stds"][col]
        if abs(z) > z_max:
            z_max = abs(z)
        if z >= 1.8:
            contributing.append(
                {"metric": col, "value": round(val, 4), "baseline_mean": round(b["means"][col], 4), "z_score": round(z, 2)}
            )
    contributing.sort(key=lambda x: x["z_score"], reverse=True)

    is_anom = anomaly_score >= 0.58 or z_max >= 3.0
    if anomaly_score >= 0.78 or z_max >= 5.0:
        severity = "CRITICAL"
    elif is_anom or z_max >= 2.5:
        severity = "ELEVATED"
    else:
        severity = "NORMAL"

    return AnomalyDetectResponse(
        gateway_id=req.gateway_id,
        is_anomaly=is_anom,
        anomaly_score=anomaly_score,
        statistical_z_max=round(z_max, 2),
        severity=severity,  # type: ignore[arg-type]
        timestamp_utc=datetime.now(timezone.utc).isoformat(),
        contributing_metrics=contributing[:4],
    )
