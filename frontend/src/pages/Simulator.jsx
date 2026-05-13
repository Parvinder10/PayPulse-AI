import React, { useState, useEffect } from 'react';
import { Zap, ArrowRight, ShieldCheck, AlertCircle, RefreshCcw, XCircle, Settings2 } from 'lucide-react';
import { transactionAPI, healthAPI, simulationAPI } from '../services/api';

const Simulator = () => {
  const [loading, setLoading] = useState(false);
  const [stressLoading, setStressLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [banks, setBanks] = useState([]);
  
  const [selectedBank, setSelectedBank] = useState('');
  const [selectedMethod, setSelectedMethod] = useState('UPI');

  const fetchData = async () => {
    try {
      const res = await healthAPI.getStatus();
      setBanks(res.data.banks);
      if (res.data.banks.length > 0 && !selectedBank) setSelectedBank(res.data.banks[0]._id);
    } catch (err) {
      console.error("Error fetching banks", err);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const simulatePayment = async () => {
    setLoading(true);
    setResult(null);
    
    try {
      const res = await transactionAPI.process({
        amount: 1500,
        method: selectedMethod,
        bankId: selectedBank
      });
      setResult(res.data);
    } catch (err) {
      console.error("Simulation failed", err);
      setResult({ status: 'FAILED', message: 'Simulation failed due to server error' });
    } finally {
      setLoading(false);
    }
  };

  const handleToggleBankHealth = async (bankId, currentStatus) => {
    setStressLoading(true);
    const newStatus = currentStatus === 'HEALTHY' ? 'DEGRADED' : 'HEALTHY';
    const newRisk = newStatus === 'HEALTHY' ? 5 : 95;
    try {
      await simulationAPI.updateBankStatus(bankId, { status: newStatus, riskScore: newRisk });
      await fetchData();
    } catch (err) {
      console.error("Failed to update bank health", err);
    } finally {
      setStressLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto flex flex-col gap-10 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-20">
      <div className="text-center">
        <h2 className="text-4xl font-bold heading-gradient mb-4">Transaction Simulator</h2>
        <p className="text-gray-400">Test the auto-recovery and rerouting logic in a controlled environment.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left: Controls */}
        <div className="flex flex-col gap-6">
          <div className="glass-card flex flex-col gap-6">
            <h3 className="text-xl font-semibold flex items-center gap-2">
              <Settings2 size={20} className="text-primary" /> Payment Details
            </h3>
            <div className="space-y-4">
              <div>
                <label className="text-sm text-gray-400 block mb-2">Amount</label>
                <input type="text" value="₹ 1,500.00" disabled className="w-full glass bg-white/5 border-none p-3 outline-none" />
              </div>
              <div>
                <label className="text-sm text-gray-400 block mb-2">Payment Method</label>
                <select 
                  value={selectedMethod}
                  onChange={(e) => setSelectedMethod(e.target.value)}
                  className="w-full glass bg-white/5 border-none p-3 outline-none cursor-pointer"
                >
                  <option value="UPI">UPI (Google Pay)</option>
                  <option value="CARD">Credit Card</option>
                  <option value="WALLET">Wallet</option>
                </select>
              </div>
              <div>
                <label className="text-sm text-gray-400 block mb-2">Preferred Bank</label>
                <select 
                  value={selectedBank}
                  onChange={(e) => setSelectedBank(e.target.value)}
                  className="w-full glass bg-white/5 border-none p-3 outline-none cursor-pointer"
                >
                  {banks.map(bank => (
                    <option key={bank._id} value={bank._id}>
                      {bank.name} {bank.status !== 'HEALTHY' ? `(${bank.status})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <button 
              onClick={simulatePayment}
              disabled={loading}
              className="btn-primary mt-4 flex items-center justify-center gap-2 w-full"
            >
              {loading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Zap size={20} />}
              {loading ? 'Processing...' : 'Simulate Payment'}
            </button>
          </div>

          {/* Stress Test Controls */}
          <div className="glass-card flex flex-col gap-6 border-warning/20 bg-warning/5">
            <h3 className="text-xl font-semibold flex items-center gap-2 text-warning">
              <AlertCircle size={20} /> Platform Stress Test
            </h3>
            <p className="text-xs text-gray-400">Manually trigger failures to test PayPulse's recovery response.</p>
            <div className="space-y-3">
              {banks.map(bank => (
                <div key={bank._id} className="flex items-center justify-between glass bg-white/5 p-3 rounded-xl border-none">
                  <span className="text-sm font-medium">{bank.name}</span>
                  <button 
                    onClick={() => handleToggleBankHealth(bank._id, bank.status)}
                    disabled={stressLoading}
                    className={`text-xs px-3 py-1 rounded-lg font-bold transition-all ${
                      bank.status === 'HEALTHY' 
                        ? 'bg-success/10 text-success hover:bg-danger/10 hover:text-danger' 
                        : 'bg-danger/10 text-danger hover:bg-success/10 hover:text-success'
                    }`}
                  >
                    {bank.status === 'HEALTHY' ? 'Make Risky' : 'Resolve'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Center/Right: Results Visualizer */}
        <div className="lg:col-span-2">
          <div className="glass-card h-full flex flex-col items-center justify-center text-center p-12 min-h-[500px]">
            {!loading && !result && (
              <div className="text-gray-500 max-w-sm">
                <div className="w-24 h-24 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Zap size={48} className="opacity-20" />
                </div>
                <h4 className="text-xl font-bold mb-2 text-gray-300">Awaiting Transaction</h4>
                <p>Configure your payment and bank health, then click "Simulate Payment" to see the engine in action.</p>
              </div>
            )}

            {loading && (
              <div className="space-y-10 w-full max-w-md">
                <div className="relative">
                  <div className="w-24 h-24 border-4 border-primary/20 border-t-primary rounded-full animate-spin mx-auto" />
                  <Zap className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-primary animate-pulse" size={32} />
                </div>
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-400 italic">Analyzing banking rails...</span>
                    <span className="text-primary font-bold">Predicting Path</span>
                  </div>
                  <div className="w-full bg-white/10 h-2 rounded-full overflow-hidden">
                    <div className="h-full bg-primary w-2/3 animate-[loading_1.5s_ease-in-out_infinite]" />
                  </div>
                </div>
              </div>
            )}

            {result && (
              <div className="space-y-8 w-full max-w-xl animate-in fade-in zoom-in duration-500">
                <div className={`w-24 h-24 ${result.status === 'SUCCESS' ? 'bg-success/10 text-success border-success/20 shadow-success/10' : 'bg-danger/10 text-danger border-danger/20 shadow-danger/10'} rounded-full flex items-center justify-center mx-auto border shadow-lg`}>
                  {result.status === 'SUCCESS' ? <ShieldCheck size={48} /> : <XCircle size={48} />}
                </div>
                
                <div>
                  <h3 className={`text-4xl font-bold mb-2 ${result.status === 'SUCCESS' ? 'text-success' : 'text-danger'}`}>
                    Payment {result.status === 'SUCCESS' ? 'Successful' : 'Failed'}
                  </h3>
                  <p className="text-gray-400">Transaction ID: TXN-{result._id.substring(0, 8).toUpperCase()}</p>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="glass bg-white/5 p-4 rounded-2xl text-left">
                    <span className="text-gray-500 text-xs uppercase tracking-widest block mb-1">Status</span>
                    <span className={`font-bold ${result.autoRecovered ? 'text-secondary flex items-center gap-2' : 'text-success'}`}>
                      {result.autoRecovered ? <><RefreshCcw size={16} /> Auto-Recovered</> : 'Direct Success'}
                    </span>
                  </div>
                  <div className="glass bg-white/5 p-4 rounded-2xl text-left">
                    <span className="text-gray-500 text-xs uppercase tracking-widest block mb-1">Latency</span>
                    <span className="font-bold text-gray-200">{result.latencyMs}ms</span>
                  </div>
                </div>

                {result.autoRecovered && (
                  <div className="flex items-start gap-4 text-left bg-warning/10 p-6 rounded-2xl border border-warning/20">
                    <div className="p-2 bg-warning/20 rounded-lg text-warning">
                      <AlertCircle size={24} />
                    </div>
                    <div className="space-y-1">
                      <h4 className="font-bold text-warning">Intelligence Engine Intervention</h4>
                      <p className="text-sm text-warning/80 leading-relaxed">
                        Initial bank node detected as risky. The PayPulse AI pre-emptively rerouted this transaction to a healthier gateway to ensure 99.9% uptime.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Simulator;
