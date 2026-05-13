import React from 'react';
import { Shield, ArrowRight, CheckCircle2, Clock } from 'lucide-react';

const RecoveryLogs = () => {
  const logs = [
    { id: 'TXN_9021', time: '2 mins ago', from: 'PhonePe', to: 'Razorpay', reason: 'High Latency (>1200ms)', status: 'Success' },
    { id: 'TXN_9018', time: '14 mins ago', from: 'Gateway B', to: 'Gateway A', reason: 'Bank Down (SBI)', status: 'Success' },
    { id: 'TXN_8992', time: '45 mins ago', from: 'Razorpay', to: 'Stripe', reason: 'Intermittent Timeout', status: 'Success' },
    { id: 'TXN_8985', time: '1 hour ago', from: 'Cashfree', to: 'Razorpay', reason: 'Lower Risk Score Found', status: 'Success' },
  ];

  return (
    <div className="flex flex-col gap-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex items-center justify-between">
        <h2 className="text-3xl font-bold heading-gradient flex items-center gap-3">
          <Shield /> Auto-Recovery Audit Trail
        </h2>
        <span className="text-gray-400 text-sm">Showing last 50 events</span>
      </div>

      <div className="glass overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-white/10 bg-white/5">
              <th className="px-6 py-4 text-sm font-semibold text-gray-400">Transaction ID</th>
              <th className="px-6 py-4 text-sm font-semibold text-gray-400">Timestamp</th>
              <th className="px-6 py-4 text-sm font-semibold text-gray-400">Reroute Path</th>
              <th className="px-6 py-4 text-sm font-semibold text-gray-400">Trigger Reason</th>
              <th className="px-6 py-4 text-sm font-semibold text-gray-400">Status</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((log) => (
              <tr key={log.id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                <td className="px-6 py-4 font-mono text-sm">{log.id}</td>
                <td className="px-6 py-4 text-sm flex items-center gap-2 text-gray-400">
                  <Clock size={14} /> {log.time}
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="text-gray-500">{log.from}</span>
                    <ArrowRight size={12} className="text-gray-600" />
                    <span className="text-primary font-medium">{log.to}</span>
                  </div>
                </td>
                <td className="px-6 py-4 text-sm text-gray-300">{log.reason}</td>
                <td className="px-6 py-4">
                  <span className="flex items-center gap-1.5 text-success text-sm font-medium">
                    <CheckCircle2 size={16} /> {log.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default RecoveryLogs;
