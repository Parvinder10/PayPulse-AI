const mongoose = require('mongoose');

const alertSchema = new mongoose.Schema({
  type: { type: String, enum: ['GATEWAY_OUTAGE', 'BANK_OUTAGE', 'LATENCY_SPIKE', 'PREDICTION'], required: true },
  message: { type: String, required: true },
  severity: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'], required: true },
  entityId: { type: mongoose.Schema.Types.ObjectId }, // Can be gateway or bank
  entityModel: { type: String, enum: ['Gateway', 'Bank'] },
  resolved: { type: Boolean, default: false }
}, { timestamps: true });

module.exports = mongoose.model('Alert', alertSchema);
