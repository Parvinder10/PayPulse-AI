const mongoose = require('mongoose');

const gatewaySchema = new mongoose.Schema({
  name: { type: String, required: true }, // e.g., Gateway A, Razorpay, Stripe
  status: { type: String, enum: ['HEALTHY', 'DEGRADED', 'DOWN'], default: 'HEALTHY' },
  successRate: { type: Number, default: 100 }, // Percentage
  avgLatencyMs: { type: Number, default: 200 },
  riskScore: { type: Number, default: 0 } // 0-100
}, { timestamps: true });

module.exports = mongoose.model('Gateway', gatewaySchema);
