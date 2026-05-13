import React, { useState, useEffect } from 'react';
import { Brain, AlertCircle, TrendingUp, Zap, Clock } from 'lucide-react';

const OutagePrediction = () => {
  const [predictions, setPredictions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Simulate AI prediction fetch
    setTimeout(() => {
      setPredictions([
        { 
          entity: 'HDFC Bank UPI', 
          risk: 85, 
          reason: 'Unusual latency spike (800ms) and 12% drop in success rate in the last 5 mins.',
          eta: '12 mins',
          status: 'HIGH RISK'
        },
        { 
          entity: 'Razorpay Gateway', 
          risk: 42, 
          reason: 'Intermittent timeouts detected on international card processing.',
          eta: '35 mins',
          status: 'MONITORING'
        },
        { 
          entity: 'SBI NetBanking', 
          risk: 15, 
          reason: 'Stable performance; minor latency variations.',
          eta: 'N/A',
          status: 'STABLE'
        }
      ]);
      setLoading(false);
    }, 1500);
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-12 h-12 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex items-center justify-between">
        <h2 className="text-3xl font-bold heading-gradient flex items-center gap-3">
          <Brain className="text-primary" /> AI-Driven Outage Prediction
        </h2>
        <span className="text-gray-400 text-sm">Last updated: 1 min ago</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="glass-card flex flex-col gap-2">
          <span className="text-gray-400 text-sm">Prediction Confidence</span>
          <span className="text-3xl font-bold">94.2%</span>
          <div className="w-full bg-white/10 h-1 rounded-full mt-2">
            <div className="w-[94%] h-full bg-primary" />
          </div>
        </div>
        <div className="glass-card flex flex-col gap-2">
          <span className="text-gray-400 text-sm">Active Monitoring</span>
          <span className="text-3xl font-bold">24 Entities</span>
          <span className="text-xs text-success flex items-center gap-1 mt-2">
            <TrendingUp size={12} /> All nodes responding
          </span>
        </div>
        <div className="glass-card flex flex-col gap-2">
          <span className="text-gray-400 text-sm">System Status</span>
          <span className="text-3xl font-bold text-success">Optimal</span>
          <span className="text-xs text-gray-500 mt-2 italic">Recovery engine ready</span>
        </div>
      </div>

      <div className="space-y-6">
        {predictions.map((p, i) => (
          <div key={i} className="glass-card border-l-4 overflow-hidden" style={{ borderLeftColor: p.risk > 70 ? '#ef4444' : p.risk > 30 ? '#f59e0b' : '#10b981' }}>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="flex-1 space-y-2">
                <div className="flex items-center gap-3">
                  <h3 className="text-xl font-bold">{p.entity}</h3>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                    p.status === 'HIGH RISK' ? 'bg-danger/10 text-danger' : 
                    p.status === 'MONITORING' ? 'bg-warning/10 text-warning' : 'bg-success/10 text-success'
                  }`}>
                    {p.status}
                  </span>
                </div>
                <p className="text-gray-400 text-sm leading-relaxed">{p.reason}</p>
              </div>

              <div className="flex items-center gap-12 shrink-0">
                <div className="text-center">
                  <div className="text-gray-500 text-xs mb-1 uppercase tracking-wider">Risk Level</div>
                  <div className={`text-2xl font-bold ${p.risk > 70 ? 'text-danger' : p.risk > 30 ? 'text-warning' : 'text-success'}`}>
                    {p.risk}%
                  </div>
                </div>
                <div className="text-center">
                  <div className="text-gray-500 text-xs mb-1 uppercase tracking-wider">Estimated Fail</div>
                  <div className="text-2xl font-bold flex items-center gap-2">
                    <Clock size={20} className="text-primary" /> {p.eta}
                  </div>
                </div>
                <button className={`p-3 rounded-xl glass hover:bg-white/10 transition-colors ${p.risk > 50 ? 'animate-pulse text-primary' : 'text-gray-500'}`}>
                  <Zap size={24} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="glass-card bg-primary/5 border-primary/20 p-8 flex flex-col md:flex-row items-center gap-8">
        <div className="p-4 bg-primary/10 rounded-2xl text-primary shrink-0">
          <Brain size={48} />
        </div>
        <div className="space-y-2 text-center md:text-left">
          <h3 className="text-xl font-bold">Auto-Scale Recovery Engine</h3>
          <p className="text-gray-400 max-w-xl">
            The AI model has predicted a potential bottleneck on HDFC UPI rails. 
            Would you like to pre-emptively reroute 30% of high-value transactions to Razorpay?
          </p>
        </div>
        <div className="flex gap-4 shrink-0">
          <button className="btn-primary">Enable Reroute</button>
          <button className="glass px-6 py-3 font-medium">Dismiss</button>
        </div>
      </div>
    </div>
  );
};

export default OutagePrediction;
