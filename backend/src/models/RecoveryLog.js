const mongoose = require('mongoose');

const recoveryLogSchema = new mongoose.Schema({
  transactionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Transaction', required: true },
  originalGateway: { type: mongoose.Schema.Types.ObjectId, ref: 'Gateway', required: true },
  newGateway: { type: mongoose.Schema.Types.ObjectId, ref: 'Gateway', required: true },
  reason: { type: String, required: true }, // e.g., 'Gateway down', 'High latency predicted'
  success: { type: Boolean, required: true } // Did the reroute succeed?
}, { timestamps: true });

module.exports = mongoose.model('RecoveryLog', recoveryLogSchema);
