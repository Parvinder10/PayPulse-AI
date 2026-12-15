const Gateway = require('../models/Gateway');
const Bank = require('../models/Bank');
const Alert = require('../models/Alert');
const { callMlService } = require('../services/mlClient');

exports.runPredictions = async (req, res) => {
  try {
    const gateways = await Gateway.find();
    const results = [];

    for (const gateway of gateways) {
      let failProb = Math.max(0, Math.min(1, 1 - gateway.successRate / 100));
      let explanation = 'Deterministic gateway risk estimate';

      try {
        const pred = await callMlService('/predict/failure', 'POST', {
          gateway_id: gateway.gatewayId || 'razorpay',
          amount: 1000,
          volume_per_min: 140,
          rolling_success_rate: gateway.successRate / 100,
          rolling_failure_rate: 1 - gateway.successRate / 100,
          timeout_rate: gateway.timeoutRate || 0.01,
          http_5xx_rate: gateway.http5xxRate || 0.01,
          avg_latency_ms: gateway.avgLatencyMs,
          p95_latency_ms: gateway.p95LatencyMs || gateway.avgLatencyMs * 1.6,
          p99_latency_ms: (gateway.p95LatencyMs || gateway.avgLatencyMs * 1.6) * 1.3,
          hour_of_day: new Date().getHours(),
          historical_gateway_score: gateway.successRate / 100,
          retry_frequency: 0.02,
          traffic_load_ratio: 0.65,
        });
        failProb = pred.failure_probability;
        explanation = pred.explanation;
      } catch {
        // Safe deterministic fallback if ML service is offline
      }

      gateway.riskScore = Math.round(failProb * 100);
      if (gateway.riskScore >= 60 && gateway.status !== 'DOWN') {
        gateway.status = 'DEGRADED';
        await Alert.create({
          type: 'PREDICTION',
          message: `ML risk (${gateway.riskScore}%) on ${gateway.name}: ${explanation}`,
          severity: 'HIGH',
          entityId: gateway._id,
          entityModel: 'Gateway',
        });
      } else if (gateway.riskScore < 25 && gateway.circuitState === 'CLOSED') {
        gateway.status = 'HEALTHY';
      }
      await gateway.save();
      results.push({ gateway: gateway.name, riskScore: gateway.riskScore, explanation });
    }

    const banks = await Bank.find();
    for (const bank of banks) {
      const risk = Math.min(100, Math.max(0, Math.round((100 - bank.successRate) * 2.5 + bank.avgLatencyMs / 25)));
      bank.riskScore = risk;
      if (risk >= 60 && bank.status !== 'DOWN') bank.status = 'DEGRADED';
      else if (risk < 25) bank.status = 'HEALTHY';
      await bank.save();
    }

    res.json({ message: 'Predictions updated successfully', results });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};
