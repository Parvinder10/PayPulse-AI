# PayPulse AI — Real-Time Payment Outage Prediction & Auto-Recovery

[![Node.js](https://img.shields.io/badge/Node.js-Express-339933.svg?logo=node.js&logoColor=white)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-Vite-61dafb.svg?logo=react)](https://react.dev/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-47A248.svg?logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![JWT](https://img.shields.io/badge/Auth-JWT-black.svg)](https://jwt.io/)

> **Author:** Parvinder Kaur (`Parvinder10`) · **Repository:** [Parvinder10/PayPulse-AI](https://github.com/Parvinder10/PayPulse-AI)

**PayPulse AI** is a full-stack fintech reliability and transaction-routing platform designed to monitor payment gateway latency/error bursts, predict bank/PSP degradations, and dynamically reroute transactions with verifiable audit logs.

---

## Architecture & Tech Stack

- **Backend (`backend/`):** Node.js, Express.js, Mongoose / MongoDB (with `mongodb-memory-server` fallback for zero-dependency local runs), JWT Authentication
- **Frontend (`frontend/`):** React, Vite, Tailwind CSS, Recharts, Framer Motion, Axios
- **Core Capabilities:**
  - **Outage Prediction:** Continuously tracks gateway latency and failure ratios to flag degrading bank/PSP channels early.
  - **Auto-Recovery Routing:** Dynamically shifts transaction traffic away from unhealthy gateways toward backup processors.
  - **Analytics Dashboard & Audit Trail:** Visualizes throughput, success rates, and automatic failover events in real time.

---

## Local Setup

### 1. Backend
```bash
git clone https://github.com/Parvinder10/PayPulse-AI.git
cd PayPulse-AI/backend
cp .env.example .env
npm install
npm run seed
npm run dev
```

### 2. Frontend
```bash
cd ../frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

> **Windows Quick Launch:** From the repository root, run `./launch_paypulse.ps1` after configuring `backend/.env`.
