import React from 'react';
import Navbar from './Navbar';

const Layout = ({ children }) => {
  return (
    <div className="min-h-screen pt-28 pb-12 px-6 max-w-7xl mx-auto">
      <Navbar />
      <main className="relative z-10">
        {children}
      </main>
      
      {/* Background decoration */}
      <div className="fixed top-1/4 -left-20 w-96 h-96 bg-primary/10 rounded-full blur-[120px] pointer-events-none -z-10" />
      <div className="fixed bottom-1/4 -right-20 w-96 h-96 bg-secondary/10 rounded-full blur-[120px] pointer-events-none -z-10" />
    </div>
  );
};

export default Layout;
