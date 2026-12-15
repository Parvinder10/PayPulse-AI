# ML Architecture — PayPulse AI

1. **Failure Prediction (`ml_service/app/failure_model.py`):** Chronological 60/20/20 split (`train`, `calibration-val`, `holdout test`) training `LogisticRegression`, `CalibratedClassifierCV(RandomForest)`, and `CalibratedClassifierCV(HistGradientBoosting)` with `class_weight="balanced"`.
2. **Anomaly Detection (`ml_service/app/anomaly_detector.py`):** `IsolationForest` fit on healthy windows (`rolling_failure_rate < 0.08`) combined with per-metric z-scores.
3. **Latency Forecasting (`ml_service/app/latency_forecaster.py`):** 6-lag Ridge autoregression compared against EWMA baseline (selected over LSTM because 900 steps per gateway favors low-variance tabular autoregression).
4. **Contextual Bandit Routing (`ml_service/app/bandit_router.py`):** Disjoint `LinUCB` (`alpha=0.20`) bounded by hard safety gates (`status != DOWN`, `circuit_state != OPEN`, `fail_prob < 0.45`, `anomaly != CRITICAL`) with deterministic fallback.
5. **Explainable AI (`ml_service/app/shap_explainer.py`):** `shap.TreeExplainer` / `shap.LinearExplainer` top-5 local attributions.
