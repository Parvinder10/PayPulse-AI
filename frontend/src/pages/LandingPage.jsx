import React from 'react';

const LandingPage = () => {
  return (
    <div className="flex flex-col items-center justify-center text-center py-20">
      <h1 className="text-6xl font-extrabold mb-6">
        Predict Outages. <br />
        <span className="heading-gradient">Automate Recovery.</span>
      </h1>
      <p className="text-xl text-gray-400 max-w-2xl mb-12">
        PayPulse AI monitors payment gateway health in real-time and automatically reroutes transactions during bank or gateway failures.
      </p>
      <div className="flex gap-4">
        <button className="btn-primary">Get Started Free</button>
        <button className="glass px-8 py-3 font-medium hover:bg-white/5 transition-colors">View Demo</button>
      </div>
      
      <div className="mt-24 w-full glass p-8 rounded-3xl border-primary/20 bg-primary/5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {[
            { label: 'Uptime Protected', value: '99.99%', color: 'text-success' },
            { label: 'Auto-Recoveries', value: '1.2M+', color: 'text-primary' },
            { label: 'Avg. Latency', value: '180ms', color: 'text-accent' },
          ].map((stat, i) => (
            <div key={i} className="flex flex-col items-center">
              <span className={`text-4xl font-bold ${stat.color} mb-2`}>{stat.value}</span>
              <span className="text-gray-400">{stat.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default LandingPage;
