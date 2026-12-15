import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bot,
  Cpu,
  GitFork,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  Sliders,
  Zap,
} from 'lucide-react';

const Navbar = () => {
  const location = useLocation();
  const isLoggedIn = !!localStorage.getItem('token');

  const handleLogout = () => {
    localStorage.removeItem('token');
    window.location.href = '/';
  };

  const navItems = [
    { name: 'Overview', path: '/dashboard', icon: LayoutDashboard },
    { name: 'Gateways', path: '/health', icon: Activity },
    { name: 'Predictions', path: '/prediction', icon: BarChart3 },
    { name: 'Routing', path: '/routing', icon: GitFork },
    { name: 'Incidents', path: '/incidents', icon: Bot },
    { name: 'Observatory', path: '/observatory', icon: Cpu },
    { name: 'Simulator', path: '/simulator', icon: Sliders },
    { name: 'Logs', path: '/logs', icon: ShieldCheck },
  ];

  return (
    <aside className="w-56 shrink-0 bg-slate-900 text-slate-200 min-h-screen flex flex-col justify-between border-r border-slate-800">
      <div>
        <Link to="/" className="flex items-center gap-2.5 px-4 py-4 border-b border-slate-800">
          <div className="w-8 h-8 rounded-md bg-blue-600 flex items-center justify-center text-white">
            <Zap size={17} />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-white">PayPulse AI</div>
            <div className="text-[10px] text-teal-400 font-medium">Payment Intelligence</div>
          </div>
        </Link>

        <nav className="p-2.5 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium transition-colors ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon size={15} />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="p-3 border-t border-slate-800 space-y-2 text-[11px] text-slate-400">
        <div>Sandbox Payment Mode</div>
        {isLoggedIn ? (
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded bg-slate-800 hover:bg-red-900/50 text-slate-200 hover:text-red-200 text-xs font-medium transition-colors"
          >
            <LogOut size={13} />
            Logout
          </button>
        ) : (
          <Link
            to="/login"
            className="block text-center px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium"
          >
            Operator Login
          </Link>
        )}
      </div>
    </aside>
  );
};

export default Navbar;
