import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Activity, Shield, Cpu, Zap, LogOut, Brain } from 'lucide-react';

const Navbar = () => {
  const location = useLocation();
  const [isLoggedIn, setIsLoggedIn] = useState(!!localStorage.getItem('token'));

  const handleLogout = () => {
    localStorage.removeItem('token');
    setIsLoggedIn(false);
    window.location.href = '/';
  };

  const navItems = [
    { name: 'Dashboard', path: '/dashboard', icon: Cpu },
    { name: 'Health Monitor', path: '/health', icon: Activity },
    { name: 'AI Prediction', path: '/prediction', icon: Brain },
    { name: 'Simulator', path: '/simulator', icon: Zap },
    { name: 'Recovery Logs', path: '/logs', icon: Shield },
  ];

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 px-6 py-4">
      <div className="max-w-7xl mx-auto flex items-center justify-between glass px-8 py-4">
        <Link to="/" className="flex items-center gap-2">
          <div className="w-10 h-10 bg-gradient-to-br from-primary to-secondary rounded-xl flex items-center justify-center shadow-lg shadow-primary/20">
            <Zap className="text-white w-6 h-6" />
          </div>
          <span className="text-2xl font-bold heading-gradient tracking-tight">PayPulse AI</span>
        </Link>

        <div className="hidden md:flex items-center gap-8">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-2 transition-colors duration-200 ${
                  isActive ? 'text-primary font-semibold' : 'text-gray-400 hover:text-white'
                }`}
              >
                <Icon size={18} />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </div>

        <div className="flex items-center gap-4">
          {isLoggedIn ? (
            <button 
              onClick={handleLogout}
              className="flex items-center gap-2 px-6 py-2 bg-white/5 hover:bg-danger/10 hover:text-danger rounded-xl font-medium transition-all border border-white/10 hover:border-danger/20"
            >
              <LogOut size={18} />
              Logout
            </button>
          ) : (
            <Link to="/login" className="btn-primary py-2 px-6">Login</Link>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
