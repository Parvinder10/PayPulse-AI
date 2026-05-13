import React, { useState, useEffect } from 'react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Cell
} from 'recharts';
import { TrendingUp, AlertTriangle, RefreshCcw, CheckCircle } from 'lucide-react';
import { dashboardAPI, healthAPI } from '../services/api';

const trendData = [
  { time: '00:00', success: 98, latency: 120 },
  { time: '04:00', success: 97, latency: 130 },
  { time: '08:00', success: 92, latency: 450 },
  { time: '12:00', success: 85, latency: 800 },
  { time: '16:00', success: 99, latency: 110 },
  { time: '20:00', success: 98, latency: 115 },
  { time: '23:59', success: 98, latency: 120 },
];

const StatCard = ({ title, value, subtext, icon: Icon, color }) => (
  <div className="glass-card flex flex-col gap-2">
    <div className="flex items-center justify-between">
      <span className="text-gray-400 font-medium">{title}</span>
      <div className={`p-2 rounded-lg bg-${color}/10 text-${color}`}>
        <Icon size={20} />
      </div>
    </div>
    <div className="text-3xl font-bold">{value}</div>
    <div className="text-sm text-gray-500">{subtext}</div>
  </div>
);

const Dashboard = () => {
  const [stats, setStats] = useState({
    totalTransactions: 0,
    successRate: 0,
    activeAlerts: 0,
    autoRecovered: 0
  });
  const [gateways, setGateways] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [statsRes, healthRes] = await Promise.all([
          dashboardAPI.getStats(),
          healthAPI.getStatus()
        ]);
        setStats(statsRes.data);
        setGateways(healthRes.data.gateways);
      } catch (err) {
        console.error("Error fetching dashboard data", err);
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
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <h2 className="text-3xl font-bold heading-gradient">Platform Overview</h2>
        <div className="flex gap-2">
          <span className={`px-3 py-1 ${stats.activeAlerts === 0 ? 'bg-success/10 text-success border-success/20' : 'bg-warning/10 text-warning border-warning/20'} rounded-full text-sm font-medium border flex items-center gap-2`}>
            <div className={`w-2 h-2 ${stats.activeAlerts === 0 ? 'bg-success' : 'bg-warning'} rounded-full animate-pulse`} />
            {stats.activeAlerts === 0 ? 'All Systems Healthy' : `${stats.activeAlerts} Active Alerts`}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard title="Success Rate" value={`${stats.successRate.toFixed(1)}%`} subtext="Real-time average" icon={CheckCircle} color="success" />
        <StatCard title="Total Volume" value={stats.totalTransactions} subtext="Transactions processed" icon={TrendingUp} color="primary" />
        <StatCard title="Auto-Recoveries" value={stats.autoRecovered} subtext="Failure interventions" icon={RefreshCcw} color="secondary" />
        <StatCard title="Active Alerts" value={stats.activeAlerts} subtext="Potential issues" icon={AlertTriangle} color="warning" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="glass-card">
          <h3 className="text-xl font-semibold mb-6">Success Rate & Latency Trend</h3>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData}>
                <defs>
                  <linearGradient id="colorSuccess" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
                <XAxis dataKey="time" stroke="#9ca3af" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#9ca3af" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#16161a', border: '1px solid #ffffff10', borderRadius: '12px' }}
                  itemStyle={{ color: '#fff' }}
                />
                <Area type="monotone" dataKey="success" stroke="#3b82f6" strokeWidth={3} fillOpacity={1} fill="url(#colorSuccess)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card">
          <h3 className="text-xl font-semibold mb-6">Gateway Performance</h3>
          <div className="h-80 w-full flex items-center justify-center">
             <ResponsiveContainer width="100%" height="100%">
               <BarChart data={gateways.map(g => ({ name: g.name, value: g.successRate }))}>
                 <XAxis dataKey="name" stroke="#9ca3af" fontSize={12} tickLine={false} axisLine={false} />
                 <YAxis hide />
                 <Tooltip cursor={{fill: 'transparent'}} contentStyle={{ backgroundColor: '#16161a', border: '1px solid #ffffff10', borderRadius: '12px' }} />
                 <Bar dataKey="value" radius={[10, 10, 0, 0]}>
                    {gateways.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={index % 2 === 0 ? '#3b82f6' : '#8b5cf6'} />
                    ))}
                 </Bar>
               </BarChart>
             </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
