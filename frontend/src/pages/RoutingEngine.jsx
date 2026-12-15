import React, { useState } from 'react';
import { GitFork, Play } from 'lucide-react';
import { mlAPI } from '../services/api';

const RoutingEngine = () => {
  const [amount, setAmount] = useState(2500);
  const [method, setMethod] = useState('UPI');
  const [rec, setRec] = useState(null);
  const [loading, setLoading] = useState(false);

  const runRouting = async () => {
    setLoading(true);
    try {
      const res = await mlAPI.recommendRouting({
        amount: Number(amount),
        method,
        hour_of_day: new Date().getHours(),
        explore: true,
        candidates: [
          { gateway_id: 'razorpay', name: 'Razorpay Primary', status: 'HEALTHY', circuit_state: 'CLOSED', rolling_success_rate: 0.985, rolling_failure_rate: 0.015, timeout_rate: 0.006, http_5xx_rate: 0.005, avg_latency_ms: 145, p95_latency_ms: 260, p99_latency_ms: 390, fee_bps: 195 },
          { gateway_id: 'stripe', name: 'Stripe Global', status: 'HEALTHY', circuit_state: 'CLOSED', rolling_success_rate: 0.988, rolling_failure_rate: 0.012, timeout_rate: 0.005, http_5xx_rate: 0.004, avg_latency_ms: 175, p95_latency_ms: 300, p99_latency_ms: 420, fee_bps: 230 },
          { gateway_id: 'payu', name: 'PayU India', status: 'DEGRADED', circuit_state: 'OPEN', rolling_success_rate: 0.72, rolling_failure_rate: 0.28, timeout_rate: 0.14, http_5xx_rate: 0.12, avg_latency_ms: 820, p95_latency_ms: 1450, p99_latency_ms: 2100, fee_bps: 175 },
          { gateway_id: 'cashfree', name: 'Cashfree Instant', status: 'HEALTHY', circuit_state: 'CLOSED', rolling_success_rate: 0.975, rolling_failure_rate: 0.025, timeout_rate: 0.01, http_5xx_rate: 0.008, avg_latency_ms: 160, p95_latency_ms: 290, p99_latency_ms: 410, fee_bps: 185 },
        ],
      });
      setRec(res.data);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Intelligent Routing Engine</h1>
        <p className="text-xs text-slate-500">Contextual LinUCB bandit optimization bounded by deterministic circuit-breaker &amp; risk safety rules</p>
      </div>

      <div className="pp-panel p-4 flex flex-wrap items-end gap-4 text-xs">
        <div>
          <label className="block font-medium text-slate-600 mb-1">Amount (INR)</label>
          <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} className="px-2.5 py-1.5 border border-slate-300 rounded font-mono w-32" />
        </div>
        <div>
          <label className="block font-medium text-slate-600 mb-1">Method</label>
          <select value={method} onChange={(e) => setMethod(e.target.value)} className="px-2.5 py-1.5 border border-slate-300 rounded">
            <option value="UPI">UPI</option>
            <option value="CARD">CARD</option>
            <option value="WALLET">WALLET</option>
          </select>
        </div>
        <button onClick={runRouting} disabled={loading} className="pp-btn-primary">
          <Play size={13} /> {loading ? 'Optimizing…' : 'Recommend Optimal Gateway'}
        </button>
      </div>

      {rec && (
        <div className="space-y-4">
          <div className="pp-panel p-4 border-l-4 border-l-teal-600 space-y-2">
            <div className="flex items-center justify-between">
              <div className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <GitFork size={16} className="text-teal-600" />
                Selected: {rec.selected_gateway_name}
              </div>
              <span className="pp-badge-ok">{rec.policy_used}</span>
            </div>
            <p className="text-xs text-slate-700">{rec.decision_explanation}</p>
            <div className="flex flex-wrap gap-4 text-xs font-mono text-slate-600 pt-1">
              <span>Risk: {(rec.predicted_risk * 100).toFixed(2)}%</span>
              <span>Expected Latency: {rec.expected_latency_ms} ms</span>
              <span>Est. Fee: INR {rec.estimated_processing_cost}</span>
              <span>UCB Score: {rec.bandit_ucb_score}</span>
            </div>
          </div>

          <div className="pp-panel overflow-hidden">
            <div className="pp-panel-header">
              <h2 className="text-sm font-semibold text-slate-800">Rejected Alternatives &amp; Safety Reasoning</h2>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Gateway</th>
                  <th className="px-4 py-2.5">Failure Prob</th>
                  <th className="px-4 py-2.5">Anomaly</th>
                  <th className="px-4 py-2.5">Latency</th>
                  <th className="px-4 py-2.5">Est. Cost</th>
                  <th className="px-4 py-2.5">Rejection Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rec.rejected_alternatives.map((alt) => (
                  <tr key={alt.gateway_id}>
                    <td className="px-4 py-2.5 font-mono font-semibold">{alt.gateway_id}</td>
                    <td className="px-4 py-2.5 font-mono">{(alt.failure_probability * 100).toFixed(1)}%</td>
                    <td className="px-4 py-2.5">
                      <span className={alt.anomaly_severity === 'NORMAL' ? 'pp-badge-ok' : 'pp-badge-err'}>{alt.anomaly_severity}</span>
                    </td>
                    <td className="px-4 py-2.5 font-mono">{alt.expected_latency_ms} ms</td>
                    <td className="px-4 py-2.5 font-mono">INR {alt.estimated_cost}</td>
                    <td className="px-4 py-2.5 text-slate-700">{alt.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default RoutingEngine;
