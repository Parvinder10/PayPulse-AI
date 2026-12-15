import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_URL,
  timeout: 6000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let cachedSnapshot = null;
async function getSnapshot() {
  if (cachedSnapshot) return cachedSnapshot;
  const res = await fetch('/paypulse-snapshot.json');
  if (!res.ok) throw new Error('Failed to load PayPulse static snapshot');
  cachedSnapshot = await res.json();
  return cachedSnapshot;
}

const isLocalBackendUnreachable = () =>
  typeof window !== 'undefined' &&
  window.location.protocol === 'https:' &&
  /^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(API_URL);

async function withFallback(liveCall, fallbackCall) {
  if (isLocalBackendUnreachable()) {
    return { data: await fallbackCall() };
  }
  try {
    return await liveCall();
  } catch (err) {
    if (!err.response) {
      return { data: await fallbackCall() };
    }
    throw err;
  }
}

const STORAGE_USERS_KEY = 'paypulse_demo_users';
const STORAGE_TX_KEY = 'paypulse_demo_transactions';
const STORAGE_GW_KEY = 'paypulse_demo_gateways';

function getStoredUsers() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_USERS_KEY) || '[]');
  } catch {
    return [];
  }
}

function getStoredTransactions() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_TX_KEY) || 'null');
    if (Array.isArray(saved)) return saved;
  } catch {
    // ignore
  }
  return [
    {
      _id: 'tx-demo-101',
      amount: 1450,
      method: 'UPI',
      gatewayId: 'razorpay',
      gatewayName: 'Razorpay Primary',
      status: 'SUCCESS',
      idempotencyKey: 'idem-demo-1000',
      latencyMs: 148,
      createdAt: new Date(Date.now() - 3600000).toISOString(),
    },
    {
      _id: 'tx-demo-102',
      amount: 3200,
      method: 'CARD',
      gatewayId: 'cashfree',
      gatewayName: 'Cashfree Enterprise',
      status: 'SUCCESS',
      idempotencyKey: 'idem-demo-0999',
      latencyMs: 192,
      createdAt: new Date(Date.now() - 7200000).toISOString(),
    },
  ];
}

async function getGatewaysState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_GW_KEY) || 'null');
    if (Array.isArray(saved) && saved.length > 0) return saved;
  } catch {
    // ignore
  }
  const snap = await getSnapshot();
  const base = (snap.gateway_health?.gateways || []).map((g) => ({
    ...g,
    gatewayId: g.gateway_id,
    status: g.rolling_failure_rate > 0.12 ? 'DEGRADED' : 'HEALTHY',
    circuitState: g.rolling_failure_rate > 0.12 ? 'HALF_OPEN' : 'CLOSED',
    successRate: Math.round(g.rolling_success_rate * 1000) / 10,
    avgLatencyMs: g.avg_latency_ms,
    p95LatencyMs: g.p95_latency_ms,
    healthScore: g.health_score,
  }));
  localStorage.setItem(STORAGE_GW_KEY, JSON.stringify(base));
  return base;
}

export const authAPI = {
  login: (credentials) =>
    withFallback(
      () => api.post('/auth/login', credentials),
      async () => {
        const users = getStoredUsers();
        const found = users.find((u) => u.email === credentials.email);
        const user = found
          ? { id: found.id, name: found.name, email: found.email, role: 'operator', mode: 'static_demo' }
          : { id: 'demo-op-1', name: credentials.email.split('@')[0] || 'Operator', email: credentials.email, role: 'operator', mode: 'static_demo' };
        const token = `demo-jwt-${btoa(user.email).slice(0, 16)}`;
        localStorage.setItem('paypulse_demo_active_user', JSON.stringify(user));
        return { token, user };
      }
    ),
  register: (data) =>
    withFallback(
      () => api.post('/auth/register', data),
      async () => {
        const users = getStoredUsers();
        const user = {
          id: `demo-op-${Date.now()}`,
          name: data.name || 'PayPulse Operator',
          email: data.email,
          role: 'operator',
          mode: 'static_demo',
        };
        const next = [...users.filter((u) => u.email !== data.email), user];
        localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(next));
        localStorage.setItem('paypulse_demo_active_user', JSON.stringify(user));
        const token = `demo-jwt-${btoa(user.email || 'operator').slice(0, 16)}`;
        return { token, user };
      }
    ),
  getMe: () =>
    withFallback(
      () => api.get('/auth/me'),
      async () => {
        try {
          const saved = JSON.parse(localStorage.getItem('paypulse_demo_active_user') || 'null');
          if (saved) return { user: saved };
        } catch {
          // ignore
        }
        return { user: { id: 'demo-op-1', name: 'Demo Operator', email: 'operator@paypulse.ai', role: 'operator', mode: 'static_demo' } };
      }
    ),
};

export const transactionAPI = {
  process: (data) =>
    withFallback(
      () => api.post('/transactions', data),
      async () => {
        const txs = getStoredTransactions();
        const existing = data.idempotencyKey ? txs.find((t) => t.idempotencyKey === data.idempotencyKey) : null;
        if (existing) {
          return { ...existing, idempotentReplay: true };
        }
        const gws = await getGatewaysState();
        const healthy = gws.filter((g) => g.status === 'HEALTHY');
        const chosen = healthy[0] || gws[0] || { gatewayId: 'razorpay', name: 'Razorpay Primary', avgLatencyMs: 145, fee_bps: 195, rolling_failure_rate: 0.025 };
        const status = data.simulateUncertain ? 'PENDING' : 'SUCCESS';
        const amt = Number(data.amount || 1000);
        const feeBps = Number(chosen.fee_bps || 195);
        const tx = {
          _id: `tx-${Date.now()}`,
          amount: amt,
          method: data.method || 'UPI',
          gatewayId: chosen.gatewayId || chosen.gateway_id,
          gatewayName: chosen.name,
          gateway: { gatewayId: chosen.gatewayId || chosen.gateway_id, name: chosen.name },
          status,
          routingPolicy: 'contextual_bandit_with_safety',
          predictedRisk: Number(chosen.rolling_failure_rate ?? 0.025),
          estimatedCost: ((amt * feeBps) / 10000).toFixed(2),
          idempotencyKey: data.idempotencyKey || `idem-${Date.now()}`,
          latencyMs: Math.round(chosen.avgLatencyMs || 150),
          createdAt: new Date().toISOString(),
          mode: 'static_demo_simulation',
        };
        localStorage.setItem(STORAGE_TX_KEY, JSON.stringify([tx, ...txs].slice(0, 30)));
        return tx;
      }
    ),
  reconcile: (id) =>
    withFallback(
      () => api.post(`/transactions/${id}/reconcile`),
      async () => {
        const txs = getStoredTransactions();
        let updated = null;
        const next = txs.map((t) => {
          if (t._id === id) {
            updated = { ...t, status: 'SUCCESS', reconciledAt: new Date().toISOString() };
            return updated;
          }
          return t;
        });
        localStorage.setItem(STORAGE_TX_KEY, JSON.stringify(next));
        return { transaction: updated || { _id: id, status: 'SUCCESS' } };
      }
    ),
  getAll: () =>
    withFallback(
      () => api.get('/transactions'),
      async () => ({ transactions: getStoredTransactions() })
    ),
};

export const healthAPI = {
  getStatus: () =>
    withFallback(
      () => api.get('/health'),
      async () => {
        const gws = await getGatewaysState();
        return { status: 'ok', mode: 'static_demo', gateways: gws };
      }
    ),
};

export const dashboardAPI = {
  getStats: () =>
    withFallback(
      () => api.get('/dashboard/stats'),
      async () => {
        const gws = await getGatewaysState();
        const txs = getStoredTransactions();
        const okCount = txs.filter((t) => t.status === 'SUCCESS').length;
        const healthyCount = gws.filter((g) => g.status === 'HEALTHY').length;
        const avgLat = gws.length ? Math.round(gws.reduce((s, g) => s + (g.avgLatencyMs || 0), 0) / gws.length) : 185;
        const p95Lat = gws.length ? Math.round(Math.max(...gws.map((g) => g.p95LatencyMs || 0))) : 380;
        return {
          totalTransactions: txs.length,
          successRate: txs.length ? Math.round((okCount / txs.length) * 1000) / 10 : 100,
          autoRecovered: txs.filter((t) => t.reconciledAt).length,
          avgLatencyMs: avgLat,
          p95LatencyMs: p95Lat,
          healthyGateways: healthyCount,
          totalGateways: gws.length,
          activeAlerts: gws.filter((g) => g.status !== 'HEALTHY').length,
          mode: 'static_demo',
        };
      }
    ),
};

export const simulationAPI = {
  updateGatewayStatus: (id, data) =>
    withFallback(
      () => api.post(`/simulation/gateways/${id}/status`, data),
      async () => {
        const gws = await getGatewaysState();
        const next = gws.map((g) =>
          g.gatewayId === id || g.gateway_id === id
            ? {
                ...g,
                status: data.status || g.status,
                circuitState: data.status === 'DOWN' ? 'OPEN' : data.status === 'DEGRADED' ? 'HALF_OPEN' : 'CLOSED',
                healthScore: data.status === 'DOWN' ? 12 : data.status === 'DEGRADED' ? 54 : 96,
              }
            : g
        );
        localStorage.setItem(STORAGE_GW_KEY, JSON.stringify(next));
        return { updated: true, gateways: next };
      }
    ),
  updateBankStatus: (id, data) =>
    withFallback(
      () => api.post(`/simulation/banks/${id}/status`, data),
      async () => ({ updated: true, bankId: id, ...data, mode: 'static_demo' })
    ),
};

export const mlAPI = {
  getGatewayHealth: () =>
    withFallback(
      () => api.get('/ml/gateway/health'),
      async () => (await getSnapshot()).gateway_health
    ),
  getModelsStatus: () =>
    withFallback(
      () => api.get('/ml/models/status'),
      async () => (await getSnapshot()).models_status
    ),
  getModelsMetrics: () =>
    withFallback(
      () => api.get('/ml/models/metrics'),
      async () => (await getSnapshot()).models_metrics
    ),
  getAnalyticsOverview: () =>
    withFallback(
      () => api.get('/ml/analytics/overview'),
      async () => (await getSnapshot()).analytics_overview
    ),
  getIncidents: () =>
    withFallback(
      () => api.get('/ml/incidents'),
      async () => (await getSnapshot()).incidents
    ),
  predictFailure: (payload) =>
    withFallback(
      () => api.post('/ml/predict/failure', payload),
      async () => {
        const snap = await getSnapshot();
        const gid = payload?.gateway_id || 'payu';
        const base = snap.sample_predictions?.[gid] || Object.values(snap.sample_predictions || {})[0];
        if (!base) throw new Error('No precomputed prediction available');
        return { ...base, inference_mode: 'precomputed_ml_snapshot' };
      }
    ),
  detectAnomaly: (payload) =>
    withFallback(
      () => api.post('/ml/detect/anomaly', payload),
      async () => {
        const snap = await getSnapshot();
        const gid = payload?.gateway_id || 'payu';
        const base = snap.sample_anomalies?.[gid] || Object.values(snap.sample_anomalies || {})[0];
        return { ...base, inference_mode: 'precomputed_ml_snapshot' };
      }
    ),
  forecastLatency: (payload) =>
    withFallback(
      () => api.post('/ml/forecast/latency', payload),
      async () => {
        const snap = await getSnapshot();
        const gid = payload?.gateway_id || 'razorpay';
        const base = snap.sample_forecasts?.[gid] || Object.values(snap.sample_forecasts || {})[0];
        return { ...base, inference_mode: 'precomputed_ml_snapshot' };
      }
    ),
  recommendRouting: (payload) =>
    withFallback(
      () => api.post('/ml/routing/recommend', payload),
      async () => {
        const snap = await getSnapshot();
        return { ...snap.sample_routing, inference_mode: 'precomputed_ml_snapshot' };
      }
    ),
  analyzeIncident: (payload) =>
    withFallback(
      () => api.post('/ml/incidents/analyze', payload),
      async () => {
        const snap = await getSnapshot();
        return { ...snap.sample_incident_analysis, inference_mode: 'precomputed_ml_snapshot' };
      }
    ),
};

export default api;
