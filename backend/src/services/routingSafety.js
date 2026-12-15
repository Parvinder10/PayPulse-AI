function deterministicGatewayScore(gw, amount) {
  const failRate = Math.max(0, 1 - (gw.successRate || 95) / 100);
  const latPenalty = Math.min(1, (gw.avgLatencyMs || 200) / 1500);
  const costPenalty = Math.min(1, (gw.feeBps || 195) / 400);
  const utility = (1 - failRate) * 0.65 + (1 - latPenalty) * 0.20 + (1 - costPenalty) * 0.15;
  return {
    utility: Number(utility.toFixed(4)),
    predictedRisk: Number(failRate.toFixed(4)),
    estimatedCost: Number(((amount * (gw.feeBps || 195)) / 10000).toFixed(2)),
  };
}

function selectDeterministicFallback(gateways, amount) {
  const eligible = gateways.filter((g) => g.status !== 'DOWN' && g.circuitState !== 'OPEN');
  const pool = eligible.length > 0 ? eligible : gateways.filter((g) => g.status !== 'DOWN');
  const finalPool = pool.length > 0 ? pool : gateways;

  const ranked = finalPool
    .map((gw) => ({ gw, ...deterministicGatewayScore(gw, amount) }))
    .sort((a, b) => b.utility - a.utility);

  const chosen = ranked[0];
  return {
    selectedGateway: chosen.gw,
    policyUsed: 'deterministic_safety_fallback',
    predictedRisk: chosen.predictedRisk,
    estimatedCost: chosen.estimatedCost,
    explanation: `Deterministic safety router selected ${chosen.gw.name} (success ${chosen.gw.successRate}%, latency ${chosen.gw.avgLatencyMs} ms).`,
  };
}

async function updateCircuitBreaker(gateway, succeeded) {
  if (!gateway || typeof gateway.save !== 'function') return;
  if (succeeded) {
    gateway.consecutiveFailures = 0;
    if (gateway.circuitState === 'HALF_OPEN') {
      gateway.circuitState = 'CLOSED';
      gateway.status = 'HEALTHY';
    }
  } else {
    gateway.consecutiveFailures = (gateway.consecutiveFailures || 0) + 1;
    if (gateway.consecutiveFailures >= 3) {
      gateway.circuitState = 'OPEN';
      gateway.status = 'DOWN';
    } else if (gateway.consecutiveFailures >= 1 && gateway.circuitState === 'CLOSED') {
      gateway.circuitState = 'HALF_OPEN';
    }
  }
  await gateway.save();
}

module.exports = {
  deterministicGatewayScore,
  selectDeterministicFallback,
  updateCircuitBreaker,
};
