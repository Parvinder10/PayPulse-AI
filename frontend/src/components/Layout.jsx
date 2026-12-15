import React from 'react';
import Navbar from './Navbar';

const Layout = ({ children }) => {
  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Navbar />
      <main className="flex-1 min-w-0 p-6 max-w-[1440px]">
        {children}
      </main>
    </div>
  );
};

export default Layout;
