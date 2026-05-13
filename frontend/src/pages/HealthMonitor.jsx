import React, { useState, useEffect } from 'react';
import { Server, Database } from 'lucide-react';
import { healthAPI } from '../services/api';

const HealthCard = ({ name, status, successRate, avgLatencyMs, riskScore }) => (
  <div className="glass-card flex flex-col gap-4">
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className={`w-3 h-3 rounded-full ${status === 'HEALTHY' ? 'bg-success' : 'bg-warning'} animate-pulse`} />
        <span className="font-bold text-lg">{name}</span>
      </div>
      <span className={`text-xs font-bold px-2 py-1 rounded bg-white/5 ${status === 'HEALTHY' ? 'text-success' : 'text-warning'}`}>
        {status}
      </span>
    </div>
    
    <div className="grid grid-cols-2 gap-4">
      <div className="flex flex-col">
        <span className="text-gray-500 text-xs">Success Rate</span>
        <span className="font-semibold text-lg">{successRate.toFixed(1)}%</span>
      </div>
      <div className="flex flex-col">
        <span className="text-gray-500 text-xs">Latency</span>
        <span className="font-semibold text-lg">{avgLatencyMs.toFixed(0)}ms</span>
      </div>
    </div>

    <div className="space-y-2">
      <div className="flex justify-between text-xs">
        <span className="text-gray-400">Risk Score</span>
        <span className={riskScore > 50 ? 'text-danger' : 'text-success'}>{riskScore.toFixed(0)}%</span>
      </div>
      <div className="w-full bg-white/10 h-1.5 rounded-full overflow-hidden">
        <div 
          className={`h-full rounded-full transition-all duration-500 ${riskScore > 50 ? 'bg-danger' : 'bg-primary'}`}
          style={{ width: `${riskScore}%` }}
        />
      </div>
    </div>
  </div>
);

const HealthMonitor = () => {
  const [data, setData] = useState({ gateways: [], banks: [], alerts: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await healthAPI.getStatus();
        setData(res.data);
      } catch (err) {
        console.error("Error fetching health data", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-12 h-12 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-12 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div>
        <h2 className="text-3xl font-bold mb-6 flex items-center gap-3">
          <Server className="text-primary" /> Gateway Health
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {data.gateways.map((g, i) => <HealthCard key={i} {...g} />)}
        </div>
      </div>

      <div>
        <h2 className="text-3xl font-bold mb-6 flex items-center gap-3">
          <Database className="text-secondary" /> Banking Rails
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {data.banks.map((b, i) => <HealthCard key={i} {...b} />)}
        </div>
      </div>
    </div>
  );
};

export default HealthMonitor;
