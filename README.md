# PayPulse AI - Real-time Payment Outage Prediction & Auto-Recovery

PayPulse AI is a powerful fintech platform designed to monitor payment gateway health and automatically reroute transactions during bank or gateway failures.

## 🚀 Quick Start (One-Click Launch)

If you are on Windows, you can launch both the backend and frontend simultaneously using the provided PowerShell script:

1.  Open PowerShell in the root directory (`d:\pay pulse`).
2.  Run the launch script:
    ```powershell
    ./launch_paypulse.ps1
    ```

## 🛠 Manual Setup

### 1. Backend
1.  Navigate to `backend/`.
2.  Install dependencies: `npm install`
3.  Configure `.env` (Set `MONGO_URI` and `JWT_SECRET`).
4.  Seed the database: `npm run seed`
5.  Start server: `npm run dev`

### 2. Frontend
1.  Navigate to `frontend/`.
2.  Install dependencies: `npm install`
3.  Start dev server: `npm run dev`
4.  Open `http://localhost:5173` in your browser.

## 🧠 Key Features
- **AI Outage Prediction**: Forecasts bank/gateway failures before they happen.
- **Auto-Recovery Engine**: Real-time rerouting of failed transactions.
- **Glassmorphism Dashboard**: Premium UI for transaction analytics and health monitoring.
- **Audit Logs**: Full transparency on all automated recovery actions.

---
Built with Node.js, Express, MongoDB, and React.
