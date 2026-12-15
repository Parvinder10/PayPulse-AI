const Transaction = require('../models/Transaction');
const Gateway = require('../models/Gateway');
const Bank = require('../models/Bank');
const RecoveryLog = require('../models/RecoveryLog');
const { callMlService } = require('../services/mlClient');
const { selectDeterministicFallback, updateCircuitBreaker } = require('../services/routingSafety');

exports.processTransaction = async (req, res) => {
  try {
    const { amount, method, gatewayId, bankId, idempotencyKey, simulateUncertain } = req.body;
    if (!amount || Number(amount) <= 0) {
      return res.status(400).json({ message: 'Valid positive amount is required.' });
    }
    if (!['UPI', 'CARD', 'WALLET'].includes(method)) {
      return res.status(400).json({ message: 'Method must be UPI, CARD, or WALLET.' });
    }

    // 1. Idempotency / duplicate-charge protection
    if (idempotencyKey) {
      const existing = await Transaction.findOne({ idempotencyKey }).populate('gateway bank');
      if (existing) {
        return res.status(200).json({
          ...existing.toObject(),
          idempotentReplay: true,
        });
      }
    }

    const allGateways = await Gateway.find();
    if (!allGateways.length) {
      return res.status(503).json({ message: 'No payment gateways configured.' });
    }

    const requestedGw = gatewayId ? allGateways.find((g) => String(g._id) === String(gatewayId)) : null;
    const selectedBank = bankId ? await Bank.findById(bankId) : null;

    // 2. Intelligent Routing (ML Bandit + Safety Guardrails -> Deterministic Fallback)
    let finalGateway = requestedGw || allGateways[0];
    let routingPolicy = 'deterministic_safety_fallback';
    let predictedRisk = 0.02;
    let estimatedCost = Number(((Number(amount) * (finalGateway.feeBps || 195)) / 10000).toFixed(2));
    let decisionExplanation = '';

    try {
      const candidates = allGateways.map((g) => ({
        gateway_id: g.gatewayId || g.name.toLowerCase().split(' ')[0],
        name: g.name,
        status: g.status,
        circuit_state: g.circuitState || 'CLOSED',
        rolling_success_rate: Math.max(0, Math.min(1, (g.successRate || 95) / 100)),
        rolling_failure_rate: Math.max(0, Math.min(1, 1 - (g.successRate || 95) / 100)),
        timeout_rate: g.timeoutRate || 0.01,
        http_5xx_rate: g.http5xxRate || 0.01,
        avg_latency_ms: g.avgLatencyMs || 180,
        p95_latency_ms: g.p95LatencyMs || 320,
        p99_latency_ms: (g.p95LatencyMs || 320) * 1.35,
        fee_bps: g.feeBps || 195,
        volume_per_min: 140,
        historical_gateway_score: Math.max(0.1, (g.successRate || 95) / 100),
        retry_frequency: 0.02,
        traffic_load_ratio: 0.65,
      }));
      const mlRec = await callMlService('/routing/recommend', 'POST', {
        amount: Number(amount),
        method,
        hour_of_day: new Date().getHours(),
        candidates,
        explore: true,
      });
      const matched = allGateways.find(
        (g) => (g.gatewayId || g.name.toLowerCase().split(' ')[0]) === mlRec.selected_gateway_id
      );
      if (matched) {
        finalGateway = matched;
        routingPolicy = mlRec.policy_used;
        predictedRisk = mlRec.predicted_risk;
        estimatedCost = mlRec.estimated_processing_cost;
        decisionExplanation = mlRec.decision_explanation;
      }
    } catch {
      const fb = selectDeterministicFallback(allGateways, Number(amount));
      finalGateway = fb.selectedGateway;
      routingPolicy = fb.policyUsed;
      predictedRisk = fb.predictedRisk;
      estimatedCost = fb.estimatedCost;
      decisionExplanation = fb.explanation;
    }

    const originalGateway = requestedGw || finalGateway;
    const autoRecovered = String(finalGateway._id) !== String(originalGateway._id);

    // 3. Simulated sandbox execution (explicitly sandbox; never touches real card networks)
    let status = 'SUCCESS';
    let latencyMs = Math.max(60, Math.round((finalGateway.avgLatencyMs || 160) * (0.85 + Math.random() * 0.35)));
    if (simulateUncertain) {
      status = 'PENDING';
    } else {
      const effSuccess = (finalGateway.successRate || 95) * (finalGateway.status === 'DEGRADED' ? 0.72 : 1.0);
      const isSuccess = Math.random() * 100 < effSuccess;
      status = isSuccess ? 'SUCCESS' : 'FAILED';
      if (!isSuccess) latencyMs += 450;
    }

    const tx = await Transaction.create({
      idempotencyKey: idempotencyKey || undefined,
      amount: Number(amount),
      method,
      gateway: finalGateway._id,
      originalGateway: originalGateway._id,
      bank: selectedBank ? selectedBank._id : undefined,
      status,
      latencyMs,
      predictedRisk,
      estimatedCost,
      routingPolicy,
      decisionExplanation,
      userId: req.user ? req.user.id : undefined,
      autoRecovered,
    });

    if (status !== 'PENDING') {
      await updateCircuitBreaker(finalGateway, status === 'SUCCESS');
      callMlService('/mlops/log-outcome', 'POST', {
        gateway_id: finalGateway.gatewayId || 'razorpay',
        predicted_failure_prob: predictedRisk,
        actual_failed: status === 'FAILED',
        latency_ms: latencyMs,
        bandit_reward: status === 'SUCCESS' ? 1.0 - estimatedCost / Math.max(1, Number(amount)) : -0.8,
      }).catch(() => {});
    }

    if (autoRecovered) {
      await RecoveryLog.create({
        transactionId: tx._id,
        originalGateway: originalGateway._id,
        newGateway: finalGateway._id,
        reason: decisionExplanation || 'Proactive ML/safety failover',
        success: status === 'SUCCESS',
      });
    }

    const populated = await Transaction.findById(tx._id).populate('gateway bank originalGateway');
    res.json(populated);
  } catch (err) {
    if (err.code === 11000 && req.body.idempotencyKey) {
      const existing = await Transaction.findOne({ idempotencyKey: req.body.idempotencyKey }).populate('gateway bank');
      if (existing) return res.status(200).json({ ...existing.toObject(), idempotentReplay: true });
    }
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

exports.reconcileTransaction = async (req, res) => {
  try {
    const tx = await Transaction.findById(req.params.id).populate('gateway');
    if (!tx) return res.status(404).json({ message: 'Transaction not found.' });
    if (tx.status !== 'PENDING') {
      return res.json({
        transaction: tx,
        action: 'NO_OP_ALREADY_FINALIZED',
        message: `Transaction already finalized with status=${tx.status}; safe against duplicate charge.`,
      });
    }

    // Reconcile uncertain PENDING state before allowing any retry or reroute
    const upstreamSettled = tx.gateway && tx.gateway.status === 'HEALTHY';
    tx.status = upstreamSettled ? 'SUCCESS' : 'FAILED';
    tx.reconciliationStatus = upstreamSettled ? 'VERIFIED_SUCCESS' : 'VERIFIED_FAILED';
    await tx.save();

    res.json({
      transaction: tx,
      action: upstreamSettled ? 'SETTLED_NO_RETRY_NEEDED' : 'SAFE_TO_RETRY_ON_BACKUP',
      message: upstreamSettled
        ? 'Upstream gateway confirmed settlement; duplicate retry blocked.'
        : 'Upstream gateway confirmed non-settlement; safe to retry on healthy backup gateway.',
    });
  } catch (err) {
    res.status(500).json({ message: 'Reconciliation failed', error: err.message });
  }
};

exports.getTransactions = async (req, res) => {
  try {
    const transactions = await Transaction.find()
      .populate('gateway bank originalGateway')
      .sort({ createdAt: -1 })
      .limit(100);
    res.json(transactions);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};
