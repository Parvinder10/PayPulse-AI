# Data Pipeline & Feature Consistency — PayPulse AI

- **Dataset (`ml_service/app/data_pipeline.py`):** `3,600` chronological synthetic payment events (`step 0..3599`) across `razorpay`, `stripe`, `payu`, and `cashfree`, with 5 injected degradation windows and causal rolling history (strictly updated *after* step `t`).
- **14 Shared Pre-Execution Features (`FEATURE_COLUMNS`):** `gateway_idx`, `log_amount`, `volume_per_min`, `rolling_success_rate`, `rolling_failure_rate`, `timeout_rate`, `http_5xx_rate`, `avg_latency_ms`, `p95_latency_ms`, `p99_latency_ms`, `hour_of_day`, `historical_gateway_score`, `retry_frequency`, `traffic_load_ratio`.
- **Leakage Guard:** `assert_no_leakage` blocks any post-execution column tokens (`actual_`, `target_`, `label_`, `post_txn`, `future_`).
