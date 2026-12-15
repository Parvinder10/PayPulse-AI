import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import LandingPage from './pages/LandingPage';
import Dashboard from './pages/Dashboard';
import HealthMonitor from './pages/HealthMonitor';
import OutagePrediction from './pages/OutagePrediction';
import RoutingEngine from './pages/RoutingEngine';
import IncidentCopilot from './pages/IncidentCopilot';
import ModelObservatory from './pages/ModelObservatory';
import Simulator from './pages/Simulator';
import RecoveryLogs from './pages/RecoveryLogs';
import Login from './pages/Login';
import Register from './pages/Register';

const App = () => {
  return (
    <Router>
      <Layout>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/health" element={<HealthMonitor />} />
          <Route path="/prediction" element={<OutagePrediction />} />
          <Route path="/routing" element={<RoutingEngine />} />
          <Route path="/incidents" element={<IncidentCopilot />} />
          <Route path="/observatory" element={<ModelObservatory />} />
          <Route path="/simulator" element={<Simulator />} />
          <Route path="/logs" element={<RecoveryLogs />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Routes>
      </Layout>
    </Router>
  );
};

export default App;
