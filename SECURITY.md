# Security, Testing & Deployment — PayPulse AI

## Security Controls
- **No Raw Card / CVV Storage:** `stripSensitivePaymentFields` strips `cardNumber`, `pan`, `cvv`, `cvc`, `pin`, `password`, and `secret` before controller execution; `incident_copilot.py` redacts PANs and API keys before LLM calls.
- **Idempotency & Reconciliation:** `idempotencyKey` unique sparse index prevents duplicate charges; `POST /api/transactions/:id/reconcile` verifies `PENDING` transactions before any retry.
- **Rate Limiting & Auth:** Sliding-window rate limiters on both Express (`300/min`) and FastAPI (`240/min`), optional `X-API-Key` on ML service, and JWT auth on Express.

## Verified Test Commands
```powershell
# Python FastAPI ML Service (2 tests)
$env:PYTHONPATH = "D:\PayPulse-AI\ml_service"
python -m pytest D:\PayPulse-AI\ml_service\tests -v

# Node.js Express Backend + In-Memory MongoDB (3 tests)
node --test D:\PayPulse-AI\backend\tests\backend.test.js

# Frontend Production Build
cd D:\PayPulse-AI\frontend
npm run build
```
