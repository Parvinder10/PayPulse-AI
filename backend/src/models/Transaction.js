const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema({
  amount: { type: Number, required: true },
  method: { type: String, enum: ['UPI', 'CARD', 'WALLET'], required: true },
  gateway: { type: mongoose.Schema.Types.ObjectId, ref: 'Gateway' },
  bank: { type: mongoose.Schema.Types.ObjectId, ref: 'Bank' },
  status: { type: String, enum: ['PENDING', 'SUCCESS', 'FAILED'], default: 'PENDING' },
  latencyMs: { type: Number, default: 0 },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  autoRecovered: { type: Boolean, default: false },
  originalGateway: { type: mongoose.Schema.Types.ObjectId, ref: 'Gateway' }
}, { timestamps: true });

module.exports = mongoose.model('Transaction', transactionSchema);
