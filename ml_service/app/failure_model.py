"""Payment failure prediction: chronological split, imbalance handling, calibration & evaluation."""

import json
from datetime import datetime, timezone
from typing import Any, Dict, Tuple

import joblib
import numpy as np
from sklearn.calibration import CalibratedClassifierCV
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.frozen import FrozenEstimator
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    average_precision_score,
    brier_score_loss,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from app.data_pipeline import ARTIFACTS_DIR, FEATURE_COLUMNS, assert_no_leakage, load_or_generate_dataset


def _eval_binary(y_true: np.ndarray, y_prob: np.ndarray, threshold: float = 0.5) -> Dict[str, Any]:
    y_pred = (y_prob >= threshold).astype(int)
    tn, fp, fn, tp = confusion_matrix(y_true, y_pred, labels=[0, 1]).ravel()
    roc = float(roc_auc_score(y_true, y_prob)) if len(np.unique(y_true)) > 1 else 0.0
    pr = float(average_precision_score(y_true, y_prob)) if len(np.unique(y_true)) > 1 else 0.0
    return {
        "roc_auc": round(roc, 4),
        "pr_auc": round(pr, 4),
        "precision": round(float(precision_score(y_true, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
        "f1": round(float(f1_score(y_true, y_pred, zero_division=0)), 4),
        "brier_score": round(float(brier_score_loss(y_true, y_prob)), 4),
        "confusion_matrix": {"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)},
    }


def train_and_evaluate_failure_models() -> Tuple[Dict[str, Any], Dict[str, Any]]:
    """Train & calibrate failure predictors on chronological 60/20/20 splits."""
    assert_no_leakage(FEATURE_COLUMNS)
    df = load_or_generate_dataset().sort_values("step").reset_index(drop=True)

    X = df[FEATURE_COLUMNS].to_numpy(dtype=float)
    y = df["label_failed"].to_numpy(dtype=int)

    n = len(df)
    tr_end = int(n * 0.60)
    va_end = int(n * 0.80)

    X_train, y_train = X[:tr_end], y[:tr_end]
    X_val, y_val = X[tr_end:va_end], y[tr_end:va_end]
    X_test, y_test = X[va_end:], y[va_end:]

    # Baseline heuristic (previous PayPulse formula scaled to [0, 1])
    test_df = df.iloc[va_end:]
    heuristic_probs = np.clip(
        test_df["rolling_failure_rate"].to_numpy() * 0.5 + (test_df["avg_latency_ms"].to_numpy() / 1000.0) * 0.35,
        0.01,
        0.99,
    )

    lr = Pipeline([("scaler", StandardScaler()), ("clf", LogisticRegression(class_weight="balanced", max_iter=1000, random_state=42))])
    lr.fit(X_train, y_train)

    rf_base = RandomForestClassifier(
        n_estimators=160, max_depth=6, min_samples_leaf=5, class_weight="balanced", random_state=42
    )
    rf_base.fit(X_train, y_train)
    rf_cal = CalibratedClassifierCV(FrozenEstimator(rf_base), method="sigmoid")
    rf_cal.fit(X_val, y_val)

    hgb_base = HistGradientBoostingClassifier(
        max_iter=120, max_depth=4, learning_rate=0.06, min_samples_leaf=20, class_weight="balanced", random_state=42
    )
    hgb_base.fit(X_train, y_train)
    hgb_cal = CalibratedClassifierCV(FrozenEstimator(hgb_base), method="sigmoid")
    hgb_cal.fit(X_val, y_val)

    metrics = {
        "heuristic_rule_baseline": _eval_binary(y_test, heuristic_probs),
        "logistic_regression": _eval_binary(y_test, lr.predict_proba(X_test)[:, 1]),
        "calibrated_random_forest": _eval_binary(y_test, rf_cal.predict_proba(X_test)[:, 1]),
        "calibrated_hist_gb": _eval_binary(y_test, hgb_cal.predict_proba(X_test)[:, 1]),
    }

    rf_importances = sorted(
        [
            {"feature": col, "importance": round(float(imp), 4)}
            for col, imp in zip(FEATURE_COLUMNS, rf_base.feature_importances_)
        ],
        key=lambda x: x["importance"],
        reverse=True,
    )

    report = {
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "model_version": "paypulse-failure-v1.0.0",
        "is_synthetic_dataset": True,
        "split_protocol": "Chronological 60% train / 20% calibration-val / 20% holdout test (zero leakage)",
        "dataset_rows": {"train": len(X_train), "val": len(X_val), "test": len(X_test)},
        "positive_rates": {
            "train": round(float(np.mean(y_train)), 4),
            "val": round(float(np.mean(y_val)), 4),
            "test": round(float(np.mean(y_test)), 4),
        },
        "test_metrics": metrics,
        "feature_importances_rf": rf_importances,
    }

    bundle = {
        "model_version": "paypulse-failure-v1.0.0",
        "feature_columns": FEATURE_COLUMNS,
        "models": {
            "logistic_regression": lr,
            "calibrated_random_forest": rf_cal,
            "calibrated_hist_gb": hgb_cal,
        },
        "base_tree_models": {
            "calibrated_random_forest": rf_base,
            "calibrated_hist_gb": hgb_base,
        },
    }
    joblib.dump(bundle, ARTIFACTS_DIR / "failure_models.joblib")
    (ARTIFACTS_DIR / "failure_eval_report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    return bundle, report


def load_or_train_failure_models() -> Tuple[Dict[str, Any], Dict[str, Any]]:
    mp = ARTIFACTS_DIR / "failure_models.joblib"
    rp = ARTIFACTS_DIR / "failure_eval_report.json"
    if mp.exists() and rp.exists():
        return joblib.load(mp), json.loads(rp.read_text(encoding="utf-8"))
    return train_and_evaluate_failure_models()
