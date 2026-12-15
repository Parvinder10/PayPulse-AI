const test = require('node:test');
const assert = require('node:assert/strict');
process.env.NODE_ENV = 'test';

const connectDB = require('../src/config/db');
const app = require('../src/app');
const Gateway = require('../src/models/Gateway');
const Transaction = require('../src/models/Transaction');
const { updateCircuitBreaker } = require('../src/services/routingSafety');

let server;
let baseUrl;

test.before(async () => {
  await connectDB();
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) await new Promise((r) => server.close(r));
  await connectDB.closeDB();
});

test('idempotency prevents duplicate charges and strips card/CVV fields', async () => {
  const payload = {
    amount: 1250,
    method: 'CARD',
    idempotencyKey: 'idem-paypulse-001',
    cardNumber: '4111111111111111',
    cvv: '999',
  };

  const r1 = await fetch(`${baseUrl}/api/transactions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  assert.equal(r1.status, 200);
  const tx1 = await r1.json();
  assert.equal(tx1.cardNumber, undefined);
  assert.equal(tx1.cvv, undefined);

  const r2 = await fetch(`${baseUrl}/api/transactions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  assert.equal(r2.status, 200);
  const tx2 = await r2.json();
  assert.equal(tx2._id, tx1._id);
  assert.equal(tx2.idempotentReplay, true);

  const count = await Transaction.countDocuments({ idempotencyKey: 'idem-paypulse-001' });
  assert.equal(count, 1);
});

test('uncertain PENDING transaction reconciles before retry', async () => {
  const r = await fetch(`${baseUrl}/api/transactions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount: 850, method: 'UPI', simulateUncertain: true }),
  });
  const pendingTx = await r.json();
  assert.equal(pendingTx.status, 'PENDING');

  const recRes = await fetch(`${baseUrl}/api/transactions/${pendingTx._id}/reconcile`, {
    method: 'POST',
  });
  assert.equal(recRes.status, 200);
  const recJson = await recRes.json();
  assert.notEqual(recJson.transaction.status, 'PENDING');
  assert.ok(['VERIFIED_SUCCESS', 'VERIFIED_FAILED'].includes(recJson.transaction.reconciliationStatus));
});

test('circuit breaker trips OPEN after 3 consecutive failures and dashboard uses real DB', async () => {
  const gw = await Gateway.findOne({ gatewayId: 'cashfree' });
  assert.ok(gw);
  await updateCircuitBreaker(gw, false);
  await updateCircuitBreaker(gw, false);
  await updateCircuitBreaker(gw, false);
  const updated = await Gateway.findById(gw._id);
  assert.equal(updated.circuitState, 'OPEN');
  assert.equal(updated.status, 'DOWN');

  // Restore for clean state
  updated.circuitState = 'CLOSED';
  updated.status = 'HEALTHY';
  updated.consecutiveFailures = 0;
  await updated.save();

  const statsRes = await fetch(`${baseUrl}/api/dashboard/stats`);
  assert.equal(statsRes.status, 200);
  const stats = await statsRes.json();
  assert.equal(stats.isMock, false);
  assert.ok(stats.totalTransactions >= 2);
});
