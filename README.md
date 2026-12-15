# PayPulse AI — Autonomous Payment Intelligence Platform

**Live Demo (Vercel):** https://frontend-six-chi-lbmk3wkyeu.vercel.app  
*(Static preview runs on pre-computed ML service outputs in `frontend/public/paypulse-snapshot.json` and browser sandbox simulation when no hosted backend URL is attached; run the local 3-service stack below for live Express + FastAPI inference.)*

PayPulse AI is a full-stack payment reliability, predictive failure detection, anomaly monitoring, latency forecasting, and safety-bounded gateway routing platform.

> **Simulation Notice:** Because live PSP production credentials and transaction feeds are unavailable locally, gateway telemetry (`3,600` chronological events) and transaction execution run in **sandbox/simulation mode**. All ML predictions, SHAP attributions, IsolationForest anomaly scores, Ridge latency forecasts, and LinUCB routing decisions are computed from real trained models rather than hardcoded mocks.

## Architecture
- **Frontend (`frontend/`):** React 19, Vite, Tailwind CSS, Recharts, Lucide Icons (Executive Overview, Gateways, Predictions + SHAP, Routing, Incidents Copilot, Model Observatory, Simulation Lab, Logs)
- **API & Payment Core (`backend/`):** Node.js, Express, Mongoose / `mongodb-memory-server` auto-fallback, JWT Auth, Idempotency keys, Circuit Breakers, Payment-State Reconciliation, PAN/CVV redaction, Rate Limiting
- **ML & AI Service (`ml_service/`):** Python FastAPI, Scikit-learn (`LogisticRegression`, calibrated `RandomForest`, calibrated `HistGradientBoosting`), `IsolationForest`, `Ridge` lag-6 latency forecaster, `LinUCB` contextual bandit + safety rules, `SHAP`, provider-independent Incident Copilot (`OpenAI` / `Anthropic` / `Ollama` / `DeterministicFallback`), and MLOps drift/version registry.

## Quick Local Setup
1. **Start Python ML Service (`8001`):**
   ```powershell
   cd D:\PayPulse-AI\ml_service
   $env:PYTHONPATH = "D:\PayPulse-AI\ml_service"
   uvicorn app.main:app --host 127.0.0.1 --port 8001
   ```
2. **Start Node.js Backend (`5000`):**
   ```powershell
   cd D:\PayPulse-AI\backend
   npm install
   npm start
   ```
3. **Start Frontend (`5173`):**
   ```powershell
   cd D:\PayPulse-AI\frontend
   npm install
   npm run dev
   ```

## Documentation Index
- [SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md) · [ML_ARCHITECTURE.md](ML_ARCHITECTURE.md) · [API_DOCUMENTATION.md](API_DOCUMENTATION.md)
- [DATA_PIPELINE.md](DATA_PIPELINE.md) · [MODEL_EVALUATION.md](MODEL_EVALUATION.md) · [SECURITY.md](SECURITY.md)
- [TESTING.md](TESTING.md) · [DEPLOYMENT.md](DEPLOYMENT.md)
