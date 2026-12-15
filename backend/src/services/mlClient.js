const ML_BASE_URL = (process.env.PAYPULSE_ML_URL || 'http://127.0.0.1:8001').replace(/\/$/, '');
const ML_API_KEY = process.env.PAYPULSE_ML_API_KEY || '';

async function callMlService(path, method = 'GET', body = null, timeoutMs = 3000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers = { 'Content-Type': 'application/json' };
    if (ML_API_KEY) headers['X-API-Key'] = ML_API_KEY;
    const res = await fetch(`${ML_BASE_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`ML service HTTP ${res.status}: ${txt}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { callMlService, ML_BASE_URL };
