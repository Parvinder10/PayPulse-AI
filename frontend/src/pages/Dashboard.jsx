import React, { useEffect, useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, Clock, RefreshCw, ShieldCheck } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { dashboardAPI, healthAPI, mlAPI, transactionAPI } from '../services/api';

const Dashboard = () => {
  const [stats, setStats] = useState(null);
  const [mlOverview, setMlOverview] = useState(null);
  const [gateways, setGateways] = useState([]);
  const [lastTx, setLastTx] = useState(null);
  const [amount, setAmount] = useState(1450);
  const [method, setMethod] = useState('UPI');
  const [idemKey, setIdemKey] = useState('idem-demo-1001');
  const [simUncertain, setSimUncertain] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [stRes, hRes, ovRes] = await Promise.allSettled([
        dashboardAPI.getStats(),
        healthAPI.getStatus(),
        mlAPI.getAnalyticsOverview(),
      ]);
      if (stRes.status === 'fulfilled') setStats(stRes.value.data);
      if (hRes.status === 'fulfilled') setGateways(hRes.value.data.gateways || []);
      if (ovRes.status === 'fulfilled') setMlOverview(ovRes.value.data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleProcessTx = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await transactionAPI.process({
        amount: Number(amount),
        method,
        idempotencyKey: idemKey,
        simulateUncertain: simUncertain,
      });
      setLastTx(res.data);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReconcile = async () => {
    if (!lastTx?._id) return;
    setSubmitting(true);
    try {
      const res = await transactionAPI.reconcile(lastTx._id);
      setLastTx(res.data.transaction);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Executive Overview</h1>
          <p className="text-xs text-slate-500">Live payment reliability, gateway telemetry, and sandbox routing controls</p>
        </div>
        <button onClick={loadAll} className="pp-btn-secondary">
          <RefreshCw size={13} />
          Refresh
        </button>
      </div>

      {error && <div className="p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        <div className="pp-panel p-3.5">
          <div className="text-[11px] font-medium text-slate-500 uppercase">Live Txns</div>
          <div className="text-xl font-bold text-slate-900 mt-1">{loading ? '—' : stats?.totalTransactions ?? 0}</div>
        </div>
        <div className="pp-panel p-3.5">
          <div className="text-[11px] font-medium text-slate-500 uppercase">Success Rate</div>
          <div className="text-xl font-bold text-teal-700 mt-1">{loading ? '—' : `${stats?.successRate ?? 100}%`}</div>
        </div>
        <div className="pp-panel p-3.5">
          <div className="text-[11px] font-medium text-slate-500 uppercase">Auto-Recovered</div>
          <div className="text-xl font-bold text-blue-600 mt-1">{loading ? '—' : stats?.autoRecovered ?? 0}</div>
        </div>
        <div className="pp-panel p-3.5">
          <div className="text-[11px] font-medium text-slate-500 uppercase">Avg / P95 Latency</div>
          <div className="text-lg font-bold text-slate-900 mt-1">
            {stats?.avgLatencyMs ? `${stats.avgLatencyMs} / ${stats.p95LatencyMs} ms` : `${mlOverview?.avg_latency_ms ?? '—'} ms`}
          </div>
        </div>
        <div className="pp-panel p-3.5">
          <div className="text-[11px] font-medium text-slate-500 uppercase">Healthy Gateways</div>
          <div className="text-xl font-bold text-slate-900 mt-1">
            {stats ? `${stats.healthyGateways}/${stats.totalGateways}` : '—'}
          </div>
        </div>
        <div className="pp-panel p-3.5">
          <div className="text-[11px] font-medium text-slate-500 uppercase">Active Alerts</div>
          <div className="text-xl font-bold text-amber-700 mt-1">{stats?.activeAlerts ?? 0}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 pp-panel">
          <div className="pp-panel-header">
            <h2 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
              <Activity size={15} className="text-blue-600" />
              Gateway Success &amp; Latency Profile
            </h2>
            <span className="pp-badge-info">Real DB State</span>
          </div>
          <div className="p-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={gateways}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip />
                <Bar dataKey="successRate" name="Success %" fill="#0D9488" radius={[4, 4, 0, 0]} />
                <Bar dataKey="avgLatencyMs" name="Latency (ms)" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 pp-panel">
          <div className="pp-panel-header">
            <h2 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
              <ShieldCheck size={15} className="text-teal-600" />
              Sandbox Transaction &amp; Idempotency Tester
            </h2>
          </div>
          <form onSubmit={handleProcessTx} className="p-4 space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-slate-600 mb-1">Amount (INR)</label>
                <input
                  type="number"
                  min="1"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Method</label>
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded"
                >
                  <option value="UPI">UPI</option>
                  <option value="CARD">CARD</option>
                  <option value="WALLET">WALLET</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-medium text-slate-600 mb-1">Idempotency Key</label>
              <input
                type="text"
                value={idemKey}
                onChange={(e) => setIdemKey(e.target.value)}
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono"
              />
            </div>

            <label className="flex items-center gap-2 text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={simUncertain}
                onChange={(e) => setSimUncertain(e.target.checked)}
              />
              Simulate uncertain PENDING state (requires reconciliation)
            </label>

            <button type="submit" disabled={submitting} className="pp-btn-primary w-full justify-center">
              {submitting ? 'Routing & Executing…' : 'Execute Sandbox Transaction'}
            </button>

            {lastTx && (
              <div className="mt-3 p-3 rounded border border-slate-200 bg-slate-50 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-semibold text-slate-800">{lastTx.gateway?.name || 'Gateway'}</span>
                  <span className={lastTx.status === 'SUCCESS' ? 'pp-badge-ok' : lastTx.status === 'PENDING' ? 'pp-badge-warn' : 'pp-badge-err'}>
                    {lastTx.status}
                  </span>
                </div>
                <div className="text-[11px] text-slate-600">
                  Policy: <span className="font-mono">{lastTx.routingPolicy}</span> · Risk: {(Number(lastTx.predictedRisk || 0) * 100).toFixed(1)}% · Fee: INR {lastTx.estimatedCost}
                </div>
                {lastTx.idempotentReplay && (
                  <div className="text-[11px] text-blue-700 font-semibold">Idempotent replay detected — duplicate charge blocked.</div>
                )}
                {lastTx.status === 'PENDING' && (
                  <button type="button" onClick={handleReconcile} className="pp-btn-secondary mt-1">
                    <Clock size={12} /> Reconcile Uncertain Payment
                  </button>
                )}
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
