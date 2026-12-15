import React, { useEffect, useState } from 'react';
import { Cpu, RefreshCw } from 'lucide-react';
import { mlAPI } from '../services/api';

const ModelObservatory = () => {
  const [status, setStatus] = useState(null);
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const [st, mt] = await Promise.allSettled([mlAPI.getModelsStatus(), mlAPI.getModelsMetrics()]);
    if (st.status === 'fulfilled') setStatus(st.value.data);
    if (mt.status === 'fulfilled') setMetrics(mt.value.data);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const failMetrics = metrics?.failure_prediction?.test_metrics || {};

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Model Observatory &amp; MLOps</h1>
          <p className="text-xs text-slate-500">Chronological test metrics, artifact SHA-256 hashes, drift checks, and promotion gates</p>
        </div>
        <button onClick={load} className="pp-btn-secondary">
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      {loading ? (
        <div className="pp-panel p-4 text-xs text-slate-500">Loading model registry…</div>
      ) : status && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="pp-panel p-3.5">
              <div className="text-[11px] font-medium text-slate-500 uppercase">Model Version</div>
              <div className="text-sm font-mono font-bold text-slate-900 mt-1">{status.active_model_version}</div>
            </div>
            <div className="pp-panel p-3.5">
              <div className="text-[11px] font-medium text-slate-500 uppercase">Promotion Gate</div>
              <div className="mt-1"><span className="pp-badge-ok">{status.promotion_status}</span></div>
            </div>
            <div className="pp-panel p-3.5">
              <div className="text-[11px] font-medium text-slate-500 uppercase">Drift Status</div>
              <div className="mt-1">
                <span className={status.drift_monitoring?.status === 'DRIFT_DETECTED' ? 'pp-badge-err' : 'pp-badge-info'}>
                  {status.drift_monitoring?.status}
                </span>
              </div>
            </div>
            <div className="pp-panel p-3.5">
              <div className="text-[11px] font-medium text-slate-500 uppercase">Predictions Logged</div>
              <div className="text-xl font-bold text-slate-900 mt-1">{status.prediction_volume}</div>
            </div>
            <div className="pp-panel p-3.5">
              <div className="text-[11px] font-medium text-slate-500 uppercase">Avg Inference</div>
              <div className="text-xl font-bold text-blue-600 mt-1">{status.avg_inference_latency_ms} ms</div>
            </div>
          </div>

          <div className="pp-panel overflow-hidden">
            <div className="pp-panel-header">
              <h2 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
                <Cpu size={15} className="text-blue-600" />
                Holdout Test Comparison (Synthetic Chronological 20% Split · Zero Leakage)
              </h2>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Model / Baseline</th>
                  <th className="px-4 py-2.5">ROC-AUC</th>
                  <th className="px-4 py-2.5">PR-AUC</th>
                  <th className="px-4 py-2.5">Precision</th>
                  <th className="px-4 py-2.5">Recall</th>
                  <th className="px-4 py-2.5">F1</th>
                  <th className="px-4 py-2.5">Brier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {Object.entries(failMetrics).map(([name, m]) => (
                  <tr key={name}>
                    <td className="px-4 py-2.5 font-mono font-semibold">{name}</td>
                    <td className="px-4 py-2.5 font-mono">{m.roc_auc.toFixed(4)}</td>
                    <td className="px-4 py-2.5 font-mono">{m.pr_auc.toFixed(4)}</td>
                    <td className="px-4 py-2.5 font-mono">{m.precision.toFixed(4)}</td>
                    <td className="px-4 py-2.5 font-mono">{m.recall.toFixed(4)}</td>
                    <td className="px-4 py-2.5 font-mono">{m.f1.toFixed(4)}</td>
                    <td className="px-4 py-2.5 font-mono">{m.brier_score.toFixed(4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pp-panel p-4">
            <h3 className="text-xs font-semibold uppercase text-slate-500 mb-2">Artifact Checksums (SHA-256)</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs font-mono">
              {Object.entries(status.artifact_hashes || {}).map(([k, h]) => (
                <div key={k} className="p-2.5 rounded bg-slate-50 border border-slate-200">
                  <div className="text-slate-500 text-[11px]">{k}</div>
                  <div className="font-semibold text-slate-800">{h || '—'}</div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default ModelObservatory;
