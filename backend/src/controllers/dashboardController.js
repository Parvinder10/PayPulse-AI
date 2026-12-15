const Transaction = require('../models/Transaction');
const Alert = require('../models/Alert');
const Gateway = require('../models/Gateway');

exports.getStats = async (req, res) => {
  try {
    const [totalTransactions, successfulTransactions, activeAlerts, autoRecovered, gateways, recentTxns] = await Promise.all([
      Transaction.countDocuments(),
      Transaction.countDocuments({ status: 'SUCCESS' }),
      Alert.countDocuments({ resolved: false }),
      Transaction.countDocuments({ autoRecovered: true }),
      Gateway.find(),
      Transaction.find().sort({ createdAt: -1 }).limit(50),
    ]);

    const successRate = totalTransactions === 0 ? 100 : Number(((successfulTransactions / totalTransactions) * 100).toFixed(2));
    const latencies = recentTxns.map((t) => t.latencyMs).filter((l) => l > 0).sort((a, b) => a - b);
    const avgLatencyMs = latencies.length ? Math.round(latencies.reduce((s, v) => s + v, 0) / latencies.length) : 0;
    const p95LatencyMs = latencies.length ? latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * 0.95))] : 0;

    res.json({
      totalTransactions,
      successRate,
      failureRate: Number((100 - successRate).toFixed(2)),
      activeAlerts,
      autoRecovered,
      avgLatencyMs,
      p95LatencyMs,
      healthyGateways: gateways.filter((g) => g.status === 'HEALTHY').length,
      totalGateways: gateways.length,
      isMock: false,
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to aggregate dashboard stats', error: err.message });
  }
};
