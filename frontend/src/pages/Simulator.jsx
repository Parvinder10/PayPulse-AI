import React, { useState } from 'react';
import { Sliders, Play } from 'lucide-react';
import { mlAPI } from '../services/api';

const SCENARIOS = [
  {
    id: 'outage',
    label: 'Gateway Outage (PayU DOWN)',
    desc: 'Simulates complete PayU processor outage while Razorpay, Stripe, and Cashfree remain healthy.',
    candidates: [
      { gateway_id: 'payu', name: 'PayU India', status: 'DOWN', circuit_state: 'OPEN', rolling_success_rate: 0.45, rolling_failure_rate: 0.55, timeout_rate: 0.35, http_5xx_rate: 0.30, avg_latency_ms: 1400, p95_latency_ms: 2300, p99_latency_ms: 3000, fee_bps: 175 },
      { gateway_id: 'razorpay', name: 'Razorpay Primary', status: 'HEALTHY', circuit_state: 'CLOSED', rolling_success_rate: 0.985, rolling_failure_rate: 0.015, timeout_rate: 0.005, http_5xx_rate: 0.004, avg_latency_ms: 145, p95_latency_ms: 250, p99_latency_ms: 360, fee_bps: 195 },
      { gateway_id: 'cashfree', name: 'Cashfree Instant', status: 'HEALTHY', circuit_state: 'CLOSED', rolling_success_rate: 0.976, rolling_failure_rate: 0.024, timeout_rate: 0.009, http_5xx_rate: 0.008, avg_latency_ms: 162, p95_latency_ms: 285, p99_latency_ms: 400, fee_bps: 185 },
    ],
  },
  {
    id: 'latency_spike',
    label: 'Latency Spike (Razorpay 900ms)',
    desc: 'Simulates sudden P95 latency surge on primary Razorpay without full failure yet.',
    candidates: [
      { gateway_id: 'razorpay', name: 'Razorpay Primary', status: 'DEGRADED', circuit_state: 'HALF_OPEN', rolling_success_rate: 0.91, rolling_failure_rate: 0.09, timeout_rate: 0.07, http_5xx_rate: 0.03, avg_latency_ms: 910, p95_latency_ms: 1650, p99_latency_ms: 2200, fee_bps: 195 },
      { gateway_id: 'stripe', name: 'Stripe Global', status: 'HEALTHY', circuit_state: 'CLOSED', rolling_success_rate: 0.988, rolling_failure_rate: 0.012, timeout_rate: 0.004, http_5xx_rate: 0.003, avg_latency_ms: 172, p95_latency_ms: 295, p99_latency_ms: 410, fee_bps: 230 },
      { gateway_id: 'cashfree', name: 'Cashfree Instant', status: 'HEALTHY', circuit_state: 'CLOSED', rolling_success_rate: 0.981, rolling_failure_rate: 0.019, timeout_rate: 0.007, http_5xx_rate: 0.006, avg_latency_ms: 158, p95_latency_ms: 275, p99_latency_ms: 390, fee_bps: 185 },
    ],
  },
  {
    id: 'traffic_surge',
    label: 'Peak Traffic Surge (1.9x Load)',
    desc: 'Compares cost + latency + reliability across all healthy gateways under peak festive traffic.',
    candidates: [
      { gateway_id: 'razorpay', name: 'Razorpay Primary', status: 'HEALTHY', circuit_state: 'CLOSED', rolling_success_rate: 0.98, rolling_failure_rate: 0.02, timeout_rate: 0.01, http_5xx_rate: 0.008, avg_latency_ms: 210, p95_latency_ms: 380, p99_latency_ms: 520, fee_bps: 195, traffic_load_ratio: 1.9 },
      { gateway_id: 'stripe', name: 'Stripe Global', status: 'HEALTHY', circuit_state: 'CLOSED', rolling_success_rate: 0.986, rolling_failure_rate: 0.014, timeout_rate: 0.006, http_5xx_rate: 0.004, avg_latency_ms: 190, p95_latency_ms: 340, p99_latency_ms: 480, fee_bps: 230, traffic_load_ratio: 1.9 },
      { gateway_id: 'cashfree', name: 'Cashfree Instant', status: 'HEALTHY', circuit_state: 'CLOSED', rolling_success_rate: 0.978, rolling_failure_rate: 0.022, timeout_rate: 0.01, http_5xx_rate: 0.007, avg_latency_ms: 175, p95_latency_ms: 310, p99_latency_ms: 440, fee_bps: 185, traffic_load_ratio: 1.9 },
    ],
  },
];

const Simulator = () => {
  const [selectedId, setSelectedId] = useState('outage');
  const [result, setResult] = useState(null);
  const [running, setRunning] = useState(false);

  const runSimulation = async () => {
    const sc = SCENARIOS.find((s) => s.id === selectedId);
    if (!sc) return;
    setRunning(true);
    try {
      const rec = await mlAPI.recommendRouting({
        amount: 3200,
        method: 'UPI',
        hour_of_day: 20,
        explore: false,
        candidates: sc.candidates,
      });
      const baseline = sc.candidates[0];
      setResult({ scenario: sc, aiRouting: rec.data, naivePrimary: baseline });
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Simulation Lab</h1>
        <p className="text-xs text-slate-500">Explicitly labeled simulation comparing naive static primary routing against AI + safety-rule routing</p>
      </div>

      <div className="pp-panel p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {SCENARIOS.map((sc) => (
            <button
              key={sc.id}
              onClick={() => setSelectedId(sc.id)}
              className={selectedId === sc.id ? 'pp-btn-primary' : 'pp-btn-secondary'}
            >
              <Sliders size={12} /> {sc.label}
            </button>
          ))}
        </div>
        <button onClick={runSimulation} disabled={running} className="pp-btn-primary">
          <Play size={13} /> {running ? 'Simulating…' : 'Run Comparison'}
        </button>
      </div>

      {result && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
          <div className="pp-panel p-4 border-l-4 border-l-red-500 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm text-slate-900">Static Primary Routing (Baseline)</span>
              <span className="pp-badge-err">Simulated Baseline</span>
            </div>
            <div className="text-slate-600">Routes blindly to first configured gateway: <strong className="font-mono">{result.naivePrimary.name}</strong></div>
            <div className="font-mono text-slate-700">
              Failure Rate: {(result.naivePrimary.rolling_failure_rate * 100).toFixed(1)}% · Latency: {result.naivePrimary.avg_latency_ms} ms
            </div>
          </div>

          <div className="pp-panel p-4 border-l-4 border-l-teal-600 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm text-slate-900">AI + Safety Routing</span>
              <span className="pp-badge-ok">{result.aiRouting.policy_used}</span>
            </div>
            <div className="text-slate-600">{result.aiRouting.decision_explanation}</div>
            <div className="font-mono text-teal-800 font-semibold">
              Predicted Risk: {(result.aiRouting.predicted_risk * 100).toFixed(2)}% · Latency: {result.aiRouting.expected_latency_ms} ms · Est. Cost: INR {result.aiRouting.estimated_processing_cost}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Simulator;
