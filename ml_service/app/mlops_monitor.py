"""MLOps: model versioning, prediction logging, drift monitoring, and promotion gate."""

import hashlib
import json
from datetime import datetime, timezone
from typing import Any, Dict, List

import numpy as np

from app.data_pipeline import ARTIFACTS_DIR, load_or_generate_dataset
from app.failure_model import load_or_train_failure_models
from app.latency_forecaster import load_or_train_latency_forecaster

PRED_LOG_PATH = ARTIFACTS_DIR / "prediction_logs.jsonl"
OUTCOME_LOG_PATH = ARTIFACTS_DIR / "outcome_feedback.jsonl"


def _sha16(fp) -> str | None:
    if not fp.exists():
        return None
    return hashlib.sha256(fp.read_bytes()).hexdigest()[:16]


def log_prediction(gateway_id: str, fail_prob: float, latency_ms: float, model_used: str, features: Dict[str, float]) -> None:
    rec = {
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "gateway_id": gateway_id,
        "predicted_fail_prob": round(float(fail_prob), 4),
        "inference_latency_ms": round(float(latency_ms), 3),
        "model_used": model_used,
        "features": features,
    }
    with PRED_LOG_PATH.open("a", encoding="utf-8") as f:
        f.write(json.dumps(rec) + "\n")


def log_outcome(gateway_id: str, pred_prob: float, actual_failed: bool, latency_ms: float, features: Dict[str, float] | None = None) -> Dict[str, Any]:
    rec = {
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "gateway_id": gateway_id,
        "predicted_fail_prob": round(float(pred_prob), 4),
        "actual_failed": bool(actual_failed),
        "latency_ms": round(float(latency_ms), 2),
        "features": features or {},
    }
    with OUTCOME_LOG_PATH.open("a", encoding="utf-8") as f:
        f.write(json.dumps(rec) + "\n")
    return rec


def get_models_status() -> Dict[str, Any]:
    _, fail_report = load_or_train_failure_models()
    _, lat_report = load_or_train_latency_forecaster()

    preds: List[Dict[str, Any]] = []
    if PRED_LOG_PATH.exists():
        for line in PRED_LOG_PATH.read_text(encoding="utf-8").splitlines():
            if line.strip():
                preds.append(json.loads(line))

    outcomes: List[Dict[str, Any]] = []
    if OUTCOME_LOG_PATH.exists():
        for line in OUTCOME_LOG_PATH.read_text(encoding="utf-8").splitlines():
            if line.strip():
                outcomes.append(json.loads(line))

    avg_inf_ms = round(float(np.mean([p["inference_latency_ms"] for p in preds[-100:]])), 3) if preds else 0.0

    # Feature drift detection against training reference
    drift_status = "INSUFFICIENT_OBSERVATIONS"
    drifted_features: List[Dict[str, Any]] = []
    if len(preds) >= 15:
        df = load_or_generate_dataset()
        for col in ("avg_latency_ms", "rolling_failure_rate", "timeout_rate", "volume_per_min"):
            vals = [float(p["features"][col]) for p in preds[-100:] if p.get("features") and col in p["features"]]
            if len(vals) >= 15:
                ref_m = float(df[col].mean())
                ref_s = max(1e-3, float(df[col].std()))
                live_m = float(np.mean(vals))
                z = abs(live_m - ref_m) / ref_s
                if z >= 1.5:
                    drifted_features.append({"feature": col, "ref_mean": round(ref_m, 4), "live_mean": round(live_m, 4), "z_shift": round(z, 2)})
        drift_status = "DRIFT_DETECTED" if drifted_features else "STABLE"

    # Controlled promotion gate: calibrated_hist_gb must exceed heuristic baseline ROC-AUC & Brier
    hgb_m = fail_report["test_metrics"]["calibrated_hist_gb"]
    heu_m = fail_report["test_metrics"]["heuristic_rule_baseline"]
    promoted = hgb_m["roc_auc"] > heu_m["roc_auc"] and hgb_m["brier_score"] < heu_m["brier_score"]

    return {
        "service_available": True,
        "active_model_version": fail_report["model_version"],
        "promotion_status": "PROMOTED_VALIDATED" if promoted else "SHADOW_ONLY_UNVALIDATED",
        "prediction_volume": len(preds),
        "outcome_feedback_volume": len(outcomes),
        "avg_inference_latency_ms": avg_inf_ms,
        "drift_monitoring": {
            "status": drift_status,
            "min_observations_required": 15,
            "current_observations": len(preds),
            "drifted_features": drifted_features,
        },
        "artifact_hashes": {
            "dataset_csv": _sha16(ARTIFACTS_DIR / "synthetic_payment_events.csv"),
            "failure_models": _sha16(ARTIFACTS_DIR / "failure_models.joblib"),
            "anomaly_detector": _sha16(ARTIFACTS_DIR / "anomaly_detector.joblib"),
            "latency_forecaster": _sha16(ARTIFACTS_DIR / "latency_forecaster.joblib"),
        },
        "latency_forecaster": lat_report,
    }
