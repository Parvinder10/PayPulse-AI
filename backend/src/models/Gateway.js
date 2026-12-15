const mongoose = require('mongoose');

const gatewaySchema = new mongoose.Schema({
  gatewayId: { type: String, default: 'razorpay', index: true },
  name: { type: String, required: true },
  status: { type: String, enum: ['HEALTHY', 'DEGRADED', 'DOWN'], default: 'HEALTHY' },
  circuitState: { type: String, enum: ['CLOSED', 'HALF_OPEN', 'OPEN'], default: 'CLOSED' },
  consecutiveFailures: { type: Number, default: 0 },
  successRate: { type: Number, default: 98.0 },
  avgLatencyMs: { type: Number, default: 180 },
  p95LatencyMs: { type: Number, default: 320 },
  feeBps: { type: Number, default: 195 },
  timeoutRate: { type: Number, default: 0.01 },
  http5xxRate: { type: Number, default: 0.01 },
  riskScore: { type: Number, default: 10 },
}, { timestamps: true });

module.exports = mongoose.model('Gateway', gatewaySchema);
