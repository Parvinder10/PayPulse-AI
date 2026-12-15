# API Documentation — PayPulse AI

## FastAPI ML Service (`http://127.0.0.1:8001`, proxied at Express `/api/ml/*`)
- `POST /predict/failure` — Calibrated failure probability, degradation probability, risk level, SHAP top-5 contributions.
- `POST /detect/anomaly` — IsolationForest anomaly score, max statistical z-score, severity (`NORMAL`/`ELEVATED`/`CRITICAL`), contributing metrics.
- `POST /forecast/latency` — Ridge lag-6 multi-step latency forecast vs EWMA baseline + MAE/RMSE.
- `POST /routing/recommend` — LinUCB contextual bandit + safety guardrails returning selected gateway and rejected alternatives.
- `GET /gateway/health` — Rolling gateway health summary from synthetic telemetry.
- `GET /models/status` — Active model version, promotion gate, drift status, artifact SHA-256 hashes, inference latency.
- `GET /models/metrics` — Chronological holdout evaluation metrics for failure prediction and latency forecasting.
- `GET /incidents` & `POST /incidents/analyze` — AI Incident Copilot investigation (`OpenAI` / `Anthropic` / `Ollama` / `DeterministicFallback`).
- `GET /analytics/overview` & `POST /mlops/log-outcome` — Aggregate telemetry and outcome feedback logging.

## Node.js Express Gateway (`http://127.0.0.1:5000/api`)
- `POST /api/transactions` — Idempotent (`idempotencyKey`), PAN/CVV-stripped transaction routing + sandbox execution.
- `POST /api/transactions/:id/reconcile` — Reconciles uncertain `PENDING` transactions before any retry/reroute.
- `GET /api/transactions`, `GET /api/dashboard/stats`, `GET /api/health`, `POST /api/predictions/run`, `/api/auth/*`, `/api/simulation/*`.
