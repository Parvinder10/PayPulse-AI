import React, { useEffect, useState } from 'react';
import { Bot, Download, Play } from 'lucide-react';
import { mlAPI } from '../services/api';

const IncidentCopilot = () => {
  const [gatewayId, setGatewayId] = useState('payu');
  const [title, setTitle] = useState('UPI checkout timeout and 5xx spike');
  const [question, setQuestion] = useState('Should we reroute active traffic or wait for recovery?');
  const [provider, setProvider] = useState('auto');
  const [analysis, setAnalysis] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadHistory = async () => {
    try {
      const res = await mlAPI.getIncidents();
      setHistory(res.data.incidents || []);
    } catch {
      // ignore if offline
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const runAnalysis = async () => {
    setLoading(true);
    try {
      const res = await mlAPI.analyzeIncident({
        gateway_id: gatewayId,
        title,
        severity: 'CRITICAL',
        metrics: {
          rolling_failure_rate: 0.24,
          avg_latency_ms: 780,
          timeout_rate: 0.11,
          http_5xx_rate: 0.09,
          anomaly_score: 0.84,
        },
        question,
        preferred_provider: provider,
      });
      setAnalysis(res.data);
      await loadHistory();
    } finally {
      setLoading(false);
    }
  };

  const downloadReport = () => {
    if (!analysis) return;
    const blob = new Blob([JSON.stringify(analysis, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${analysis.incident_id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">AI Incident Copilot</h1>
        <p className="text-xs text-slate-500">Evidence-grounded root-cause investigation, incident timelines, and recovery playbooks (never executes autonomous payments)</p>
      </div>

      <div className="pp-panel p-4 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs items-end">
        <div>
          <label className="block font-medium text-slate-600 mb-1">Gateway</label>
          <select value={gatewayId} onChange={(e) => setGatewayId(e.target.value)} className="w-full px-2.5 py-1.5 border border-slate-300 rounded">
            <option value="payu">payu</option>
            <option value="razorpay">razorpay</option>
            <option value="stripe">stripe</option>
            <option value="cashfree">cashfree</option>
          </select>
        </div>
        <div className="md:col-span-2">
          <label className="block font-medium text-slate-600 mb-1">Incident Title</label>
          <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="w-full px-2.5 py-1.5 border border-slate-300 rounded" />
        </div>
        <div>
          <label className="block font-medium text-slate-600 mb-1">Provider</label>
          <select value={provider} onChange={(e) => setProvider(e.target.value)} className="w-full px-2.5 py-1.5 border border-slate-300 rounded">
            <option value="auto">Auto (OpenAI/Anthropic/Fallback)</option>
            <option value="deterministic">Deterministic Fallback</option>
            <option value="ollama">Local Ollama</option>
          </select>
        </div>
        <div className="md:col-span-3">
          <label className="block font-medium text-slate-600 mb-1">Operator Question</label>
          <input type="text" value={question} onChange={(e) => setQuestion(e.target.value)} className="w-full px-2.5 py-1.5 border border-slate-300 rounded" />
        </div>
        <button onClick={runAnalysis} disabled={loading} className="pp-btn-primary justify-center">
          <Play size={13} /> {loading ? 'Investigating…' : 'Analyze Incident'}
        </button>
      </div>

      {analysis && (
        <div className="pp-panel p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <Bot size={16} className="text-blue-600" />
              {analysis.incident_id} · {analysis.failure_pattern}
            </div>
            <div className="flex items-center gap-2">
              <span className="pp-badge-info">{analysis.provider_used} ({analysis.model_id})</span>
              <button onClick={downloadReport} className="pp-btn-secondary">
                <Download size={12} /> Export JSON
              </button>
            </div>
          </div>

          <p className="text-slate-700">{analysis.summary}</p>
          {analysis.uncertainty_note && (
            <div className="p-2.5 rounded bg-amber-50 border border-amber-200 text-amber-800">{analysis.uncertainty_note}</div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div className="font-semibold text-slate-800 mb-1">Root-Cause Hypotheses</div>
              <ul className="list-disc pl-4 space-y-1 text-slate-600">
                {analysis.root_cause_hypotheses.map((h, i) => <li key={i}>{h}</li>)}
              </ul>
            </div>
            <div>
              <div className="font-semibold text-slate-800 mb-1">Recovery Recommendations</div>
              <ul className="list-disc pl-4 space-y-1 text-slate-600">
                {analysis.recovery_recommendations.map((r, i) => <li key={i}>{r}</li>)}
              </ul>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 pt-1">
            {analysis.evidence_citations.map((c, i) => (
              <span key={i} className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[11px]">{c}</span>
            ))}
          </div>
        </div>
      )}

      {history.length > 0 && (
        <div className="pp-panel p-4">
          <h3 className="text-xs font-semibold uppercase text-slate-500 mb-2">Recent Analyzed Incidents ({history.length})</h3>
          <div className="space-y-1.5 text-xs">
            {history.slice(0, 5).map((inc) => (
              <div key={inc.incident_id} className="flex items-center justify-between py-1.5 border-b border-slate-100 last:border-none">
                <span className="font-mono font-semibold">{inc.incident_id} · {inc.gateway_id}</span>
                <span className="text-slate-600">{inc.failure_pattern}</span>
                <span className="pp-badge-info">{inc.provider_used}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default IncidentCopilot;
