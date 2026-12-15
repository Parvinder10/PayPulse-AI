# Testing & Deployment — PayPulse AI

## Test Suites
- `D:\PayPulse-AI\ml_service\tests\test_ml_service.py`: Leakage checks, PAN/CVV redaction, `/predict/failure` + SHAP, `/detect/anomaly`, `/forecast/latency`, `/routing/recommend` safety guardrails, `/incidents/analyze`, `/models/status`, `/models/metrics`.
- `D:\PayPulse-AI\backend\tests\backend.test.js`: `mongodb-memory-server` auto-seeding, idempotency replay protection, `PENDING` payment reconciliation, circuit breaker (`OPEN` after 3 failures), PAN/CVV stripping, and real DB dashboard aggregation.

## Local Deployment
Run all 3 processes in separate terminals:
1. `ml_service` on port `8001` (`uvicorn app.main:app --host 127.0.0.1 --port 8001`)
2. `backend` on port `5000` (`node src/server.js`)
3. `frontend` on port `5173` (`npm run dev` or `npm run preview`)
