import axios from 'axios';

const API_URL = 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_URL,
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

export default api;
