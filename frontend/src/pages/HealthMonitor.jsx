import React, { useEffect, useState } from 'react';
import { Activity, AlertOctagon, RefreshCw } from 'lucide-react';
import { healthAPI, mlAPI } from '../services/api';

const HealthMonitor = () => {
  const [gateways, setGateways] = useState([]);
  const [mlGateways, setMlGateways] = useState([]);
  const [anomalyRes, setAnomalyRes] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const [h, m] = await Promise.allSettled([healthAPI.getStatus(), mlAPI.getGatewayHealth()]);
    if (h.status === 'fulfilled') setGateways(h.value.data.gateways || []);
    if (m.status === 'fulfilled') setMlGateways(m.value.data.gateways || []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const runAnomalyProbe = async (gw) => {
    const res = await mlAPI.detectAnomaly({
      gateway_id: gw.gatewayId || gw.gateway_id || 'razorpay',
      rolling_failure_rate: Math.max(0, 1 - (gw.successRate || 95) / 100),
      timeout_rate: gw.timeoutRate || 0.01,
      http_5xx_rate: gw.http5xxRate || 0.01,
      avg_latency_ms: gw.avgLatencyMs || 180,
      p95_latency_ms: gw.p95LatencyMs || 320,
      volume_per_min: 180,
      retry_frequency: 0.03,
    });
    setAnomalyRes(res.data);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Gateway Intelligence</h1>
          <p className="text-xs text-slate-500">Circuit breaker states, live health scores, and IsolationForest anomaly checks</p>
        </div>
        <button onClick={load} className="pp-btn-secondary">
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      <div className="pp-panel overflow-hidden">
        <div className="pp-panel-header">
          <h2 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
            <Activity size={15} className="text-blue-600" />
            Configured Gateways ({gateways.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5">Gateway</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Circuit</th>
                <th className="px-4 py-2.5">Success</th>
                <th className="px-4 py-2.5">Avg Latency</th>
                <th className="px-4 py-2.5">Fee (bps)</th>
                <th className="px-4 py-2.5">Risk</th>
                <th className="px-4 py-2.5">Anomaly Scan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td className="px-4 py-4 text-slate-500" colSpan={8}>Loading gateways…</td></tr>
              ) : gateways.map((gw) => (
                <tr key={gw._id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-semibold text-slate-900">{gw.name}</td>
                  <td className="px-4 py-2.5">
                    <span className={gw.status === 'HEALTHY' ? 'pp-badge-ok' : gw.status === 'DEGRADED' ? 'pp-badge-warn' : 'pp-badge-err'}>
                      {gw.status}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-mono">{gw.circuitState || 'CLOSED'}</td>
                  <td className="px-4 py-2.5 font-mono">{gw.successRate}%</td>
                  <td className="px-4 py-2.5 font-mono">{gw.avgLatencyMs} ms</td>
                  <td className="px-4 py-2.5 font-mono">{gw.feeBps ?? 195}</td>
                  <td className="px-4 py-2.5 font-mono">{gw.riskScore}</td>
                  <td className="px-4 py-2.5">
                    <button onClick={() => runAnomalyProbe(gw)} className="pp-btn-secondary">
                      Detect Anomaly
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {anomalyRes && (
        <div className="pp-panel p-4 space-y-2">
          <div className="flex items-center justify-between">
            <div className="text-sm font-semibold flex items-center gap-2">
              <AlertOctagon size={15} className="text-amber-600" />
              IsolationForest Scan · <span className="font-mono">{anomalyRes.gateway_id}</span>
            </div>
            <span className={anomalyRes.severity === 'NORMAL' ? 'pp-badge-ok' : anomalyRes.severity === 'ELEVATED' ? 'pp-badge-warn' : 'pp-badge-err'}>
              {anomalyRes.severity} (score {anomalyRes.anomaly_score})
            </span>
          </div>
          <div className="text-xs text-slate-600">
            Max statistical z-score: <span className="font-mono font-semibold">{anomalyRes.statistical_z_max}</span>
            {anomalyRes.contributing_metrics?.length > 0 && (
              <span> · Drivers: {anomalyRes.contributing_metrics.map((m) => `${m.metric} (z=${m.z_score})`).join(', ')}</span>
            )}
          </div>
        </div>
      )}

      {mlGateways.length > 0 && (
        <div className="pp-panel p-4">
          <h3 className="text-xs font-semibold uppercase text-slate-500 mb-3">Synthetic Telemetry Window Summary</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {mlGateways.map((g) => (
              <div key={g.gateway_id} className="p-3 rounded border border-slate-200 bg-slate-50 text-xs">
                <div className="font-semibold text-slate-900">{g.name}</div>
                <div className="text-slate-600 mt-1">Health: <span className="font-mono font-semibold">{g.health_score}</span></div>
                <div className="text-slate-600">P95: <span className="font-mono">{g.p95_latency_ms} ms</span></div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default HealthMonitor;
