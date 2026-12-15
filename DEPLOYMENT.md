# Deployment Guide — PayPulse AI

## Environment Variables (`backend/.env` / `ml_service`)
- `PORT=5000` (Express backend)
- `MONGODB_URI=` (Optional; falls back automatically to `mongodb-memory-server` if empty/unreachable)
- `JWT_SECRET=` (Required in production)
- `PAYPULSE_ML_URL=http://127.0.0.1:8001`
- `PAYPULSE_ML_API_KEY=` (Optional shared `X-API-Key` between Express and FastAPI)
- `OPENAI_API_KEY=` / `ANTHROPIC_API_KEY=` / `OLLAMA_BASE_URL=` (Optional for Incident Copilot; falls back to deterministic rules offline)
- `VITE_API_URL=http://localhost:5000/api` (Frontend build-time API URL)
