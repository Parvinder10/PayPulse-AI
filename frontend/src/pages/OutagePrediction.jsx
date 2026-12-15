import React, { useState } from 'react';
import { BarChart3, Play } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { mlAPI } from '../services/api';

const OutagePrediction = () => {
  const [gatewayId, setGatewayId] = useState('payu');
  const [failRate, setFailRate] = useState(0.18);
  const [avgLat, setAvgLat] = useState(540);
  const [http5xx, setHttp5xx] = useState(0.08);
  const [modelName, setModelName] = useState('calibrated_hist_gb');
  const [pred, setPred] = useState(null);
  const [forecast, setForecast] = useState(null);
  const [loading, setLoading] = useState(false);

  const runInference = async () => {
    setLoading(true);
    try {
      const [pRes, fRes] = await Promise.all([
        mlAPI.predictFailure({
          gateway_id: gatewayId,
          amount: 2400,
          volume_per_min: 220,
          rolling_success_rate: Number((1 - failRate).toFixed(4)),
          rolling_failure_rate: Number(failRate),
          timeout_rate: Number((failRate * 0.45).toFixed(4)),
          http_5xx_rate: Number(http5xx),
          avg_latency_ms: Number(avgLat),
          p95_latency_ms: Number(avgLat) * 1.65,
          p99_latency_ms: Number(avgLat) * 2.2,
          hour_of_day: 20,
          historical_gateway_score: 0.78,
          retry_frequency: Number((failRate * 0.5).toFixed(4)),
          traffic_load_ratio: 1.25,
          model_name: modelName,
        }),
        mlAPI.forecastLatency({
          gateway_id: gatewayId,
          recent_latencies_ms: [180, 220, 290, 360, Number(avgLat) * 0.85, Number(avgLat)],
          volume_per_min: 220,
          traffic_load_ratio: 1.25,
          horizon_steps: 4,
        }),
      ]);
      setPred(pRes.data);
      setForecast(fRes.data);
    } finally {
      setLoading(false);
    }
  };

  const forecastChartData = forecast
    ? forecast.predicted_latencies_ms.map((val, idx) => ({
        step: `t+${idx + 1}`,
        ridge_ms: val,
        ewma_ms: forecast.baseline_ewma_ms[idx],
      }))
    : [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Predictive Analytics &amp; SHAP</h1>
        <p className="text-xs text-slate-500">Calibrated failure probability, SHAP feature contributions, and multi-step latency forecasting</p>
      </div>

      <div className="pp-panel p-4 grid grid-cols-2 md:grid-cols-6 gap-3 items-end text-xs">
        <div>
          <label className="block font-medium text-slate-600 mb-1">Gateway</label>
          <select value={gatewayId} onChange={(e) => setGatewayId(e.target.value)} className="w-full px-2.5 py-1.5 border border-slate-300 rounded">
            <option value="razorpay">razorpay</option>
            <option value="stripe">stripe</option>
            <option value="payu">payu</option>
            <option value="cashfree">cashfree</option>
          </select>
        </div>
        <div>
          <label className="block font-medium text-slate-600 mb-1">Rolling Fail Rate</label>
          <input type="number" step="0.02" min="0" max="1" value={failRate} onChange={(e) => setFailRate(e.target.value)} className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono" />
        </div>
        <div>
          <label className="block font-medium text-slate-600 mb-1">Avg Latency (ms)</label>
          <input type="number" step="20" min="50" max="2500" value={avgLat} onChange={(e) => setAvgLat(e.target.value)} className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono" />
        </div>
        <div>
          <label className="block font-medium text-slate-600 mb-1">HTTP 5xx Rate</label>
          <input type="number" step="0.01" min="0" max="1" value={http5xx} onChange={(e) => setHttp5xx(e.target.value)} className="w-full px-2.5 py-1.5 border border-slate-300 rounded font-mono" />
        </div>
        <div>
          <label className="block font-medium text-slate-600 mb-1">Model</label>
          <select value={modelName} onChange={(e) => setModelName(e.target.value)} className="w-full px-2.5 py-1.5 border border-slate-300 rounded">
            <option value="calibrated_hist_gb">Calibrated HistGB</option>
            <option value="calibrated_random_forest">Calibrated RF</option>
            <option value="logistic_regression">Logistic Regression</option>
          </select>
        </div>
        <button onClick={runInference} disabled={loading} className="pp-btn-primary justify-center">
          <Play size={13} /> {loading ? 'Scoring…' : 'Run Prediction'}
        </button>
      </div>

      {pred && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="pp-panel p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
                <BarChart3 size={15} className="text-blue-600" />
                Failure Risk &amp; SHAP Contributions
              </h2>
              <span className={pred.risk_level === 'LOW' ? 'pp-badge-ok' : pred.risk_level === 'MODERATE' ? 'pp-badge-warn' : 'pp-badge-err'}>
                {pred.risk_level} · {(pred.failure_probability * 100).toFixed(1)}%
              </span>
            </div>
            <p className="text-xs text-slate-700">{pred.explanation}</p>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={pred.top_contributions} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="feature" width={145} tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Bar dataKey="shap_value" name="SHAP contribution" fill="#2563EB" />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="text-[11px] text-slate-500">{pred.causation_disclaimer}</div>
          </div>

          <div className="pp-panel p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-800">Latency Forecast (Ridge vs. EWMA)</h2>
              {forecast && (
                <span className={forecast.deterioration_detected ? 'pp-badge-warn' : 'pp-badge-ok'}>
                  {forecast.deterioration_detected ? 'Deterioration Predicted' : 'Stable'} · MAE {forecast.model_mae_ms} ms
                </span>
              )}
            </div>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={forecastChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="step" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="ridge_ms" name="Ridge Lag-6 (ms)" stroke="#2563EB" strokeWidth={2} />
                  <Line type="monotone" dataKey="ewma_ms" name="EWMA Baseline (ms)" stroke="#0D9488" strokeDasharray="4 4" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OutagePrediction;
