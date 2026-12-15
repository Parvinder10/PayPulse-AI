# ML & Model Evaluation — PayPulse AI

## Chronological Holdout Results (Synthetic 3,600-Event Stream, 60/20/20 Split)
- **Failure Positive Rates:** Train `7.31%` (`2,160` rows), Calibration-Val `4.86%` (`720` rows), Holdout Test `9.86%` (`720` rows).
- **Failure Prediction Models (Holdout Test):**
  - `heuristic_rule_baseline`: ROC-AUC `0.8417`, PR-AUC `0.6905`, F1 `0.6195`, Brier `0.0543`
  - `logistic_regression`: ROC-AUC `0.8530`, PR-AUC `0.7241`, Recall `0.7183`, F1 `0.5965`, Brier `0.1133`
  - `calibrated_random_forest`: ROC-AUC `0.8273`, PR-AUC `0.7103`, Precision `1.0000`, F1 `0.5941`, Brier `0.0501`
  - `calibrated_hist_gb`: ROC-AUC `0.8208`, PR-AUC `0.7118`, Precision `0.9688`, F1 `0.6019`, Brier `0.0493` (best Brier calibration)
- **Latency Forecasting (Holdout Test):**
  - `ridge_lag6_autoregressive`: MAE `27.99 ms`, RMSE `35.80 ms`, MAPE `9.91%` (vs. EWMA baseline MAE `27.89 ms`, RMSE `36.09 ms`, MAPE `9.80%`).
