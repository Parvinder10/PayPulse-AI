const mongoose = require('mongoose');

const bankSchema = new mongoose.Schema({
  name: { type: String, required: true }, // e.g., SBI, HDFC
  status: { type: String, enum: ['HEALTHY', 'DEGRADED', 'DOWN'], default: 'HEALTHY' },
  successRate: { type: Number, default: 100 },
  avgLatencyMs: { type: Number, default: 150 },
  riskScore: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model('Bank', bankSchema);
