const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema({
  idempotencyKey: { type: String, unique: true, sparse: true },
  amount: { type: Number, required: true, min: 1 },
  method: { type: String, enum: ['UPI', 'CARD', 'WALLET'], required: true },
  gateway: { type: mongoose.Schema.Types.ObjectId, ref: 'Gateway' },
  bank: { type: mongoose.Schema.Types.ObjectId, ref: 'Bank' },
  status: { type: String, enum: ['PENDING', 'SUCCESS', 'FAILED'], default: 'PENDING' },
  reconciliationStatus: { type: String, enum: ['NONE', 'VERIFIED_SUCCESS', 'VERIFIED_FAILED'], default: 'NONE' },
  retryCount: { type: Number, default: 0 },
  latencyMs: { type: Number, default: 0 },
  predictedRisk: { type: Number, default: 0 },
  estimatedCost: { type: Number, default: 0 },
  routingPolicy: { type: String, default: 'deterministic_safety' },
  decisionExplanation: { type: String, default: '' },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  autoRecovered: { type: Boolean, default: false },
  originalGateway: { type: mongoose.Schema.Types.ObjectId, ref: 'Gateway' },
}, { timestamps: true });

module.exports = mongoose.model('Transaction', transactionSchema);
