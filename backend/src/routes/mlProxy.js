const express = require('express');
const router = express.Router();
const { callMlService } = require('../services/mlClient');

const ALLOWED_GET = new Set(['/gateway/health', '/models/status', '/models/metrics', '/incidents', '/analytics/overview', '/health']);
const ALLOWED_POST = new Set(['/predict/failure', '/detect/anomaly', '/forecast/latency', '/routing/recommend', '/incidents/analyze', '/mlops/log-outcome']);

router.get('/*', async (req, res) => {
  const path = '/' + (req.params[0] || '');
  if (!ALLOWED_GET.has(path)) return res.status(404).json({ message: `Unknown ML endpoint: ${path}` });
  try {
    const data = await callMlService(path, 'GET');
    res.json(data);
  } catch (err) {
    res.status(502).json({ message: 'ML service unavailable', error: err.message });
  }
});

router.post('/*', async (req, res) => {
  const path = '/' + (req.params[0] || '');
  if (!ALLOWED_POST.has(path)) return res.status(404).json({ message: `Unknown ML endpoint: ${path}` });
  try {
    const data = await callMlService(path, 'POST', req.body, 8000);
    res.json(data);
  } catch (err) {
    res.status(502).json({ message: 'ML service unavailable', error: err.message });
  }
});

module.exports = router;
