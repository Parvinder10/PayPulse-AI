import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_URL,
  timeout: 10000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const authAPI = {
  login: (credentials) => api.post('/auth/login', credentials),
  register: (data) => api.post('/auth/register', data),
  getMe: () => api.get('/auth/me'),
};

export const transactionAPI = {
  process: (data) => api.post('/transactions', data),
  reconcile: (id) => api.post(`/transactions/${id}/reconcile`),
  getAll: () => api.get('/transactions'),
};

export const healthAPI = {
  getStatus: () => api.get('/health'),
};

export const dashboardAPI = {
  getStats: () => api.get('/dashboard/stats'),
};

export const simulationAPI = {
  updateGatewayStatus: (id, data) => api.post(`/simulation/gateways/${id}/status`, data),
  updateBankStatus: (id, data) => api.post(`/simulation/banks/${id}/status`, data),
};

export const mlAPI = {
  getGatewayHealth: () => api.get('/ml/gateway/health'),
  getModelsStatus: () => api.get('/ml/models/status'),
  getModelsMetrics: () => api.get('/ml/models/metrics'),
  getAnalyticsOverview: () => api.get('/ml/analytics/overview'),
  getIncidents: () => api.get('/ml/incidents'),
  predictFailure: (payload) => api.post('/ml/predict/failure', payload),
  detectAnomaly: (payload) => api.post('/ml/detect/anomaly', payload),
  forecastLatency: (payload) => api.post('/ml/forecast/latency', payload),
  recommendRouting: (payload) => api.post('/ml/routing/recommend', payload),
  analyzeIncident: (payload) => api.post('/ml/incidents/analyze', payload),
};

export default api;
