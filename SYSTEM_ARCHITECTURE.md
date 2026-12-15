# System Architecture — PayPulse AI

```text
React Fintech UI (5173)
  │  HTTP/REST + JWT
  ▼
Node.js Express Gateway (5000) ──▶ MongoDB / mongodb-memory-server
  │  Idempotency, Circuit Breaker, Reconciliation, PAN/CVV Redaction
  │  HTTP (/api/ml/*) + Deterministic Fallback if offline
  ▼
Python FastAPI ML Service (8001)
  ├── Failure Prediction (Calibrated HistGB / RF / LogReg) + SHAP
  ├── Anomaly Detection (IsolationForest + Z-Score)
  ├── Latency Forecasting (Ridge Lag-6 vs EWMA)
  ├── Routing Optimizer (LinUCB Bandit + Hard Safety Rules)
  ├── AI Incident Copilot (OpenAI / Anthropic / Ollama / Deterministic)
  └── MLOps Monitor (SHA-256 Versions, Prediction Logs, Z-Shift Drift)
```
