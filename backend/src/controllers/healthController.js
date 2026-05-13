const mongoose = require('mongoose');
const Gateway = require('../models/Gateway');
const Bank = require('../models/Bank');
const Alert = require('../models/Alert');

exports.getHealthStatus = async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
       return res.json({
         gateways: [
           { _id: '1', name: 'Razorpay', status: 'HEALTHY', successRate: 98.2, avgLatencyMs: 145, riskScore: 12 },
           { _id: '2', name: 'Cashfree', status: 'HEALTHY', successRate: 95.8, avgLatencyMs: 180, riskScore: 24 },
           { _id: '3', name: 'Stripe', status: 'HEALTHY', successRate: 99.1, avgLatencyMs: 110, riskScore: 5 },
           { _id: '4', name: 'PhonePe', status: 'DEGRADED', successRate: 72.4, avgLatencyMs: 1240, riskScore: 82 },
         ],
         banks: [
           { _id: 'b1', name: 'SBI', status: 'HEALTHY', successRate: 99.4, avgLatencyMs: 85, riskScore: 2 },
           { _id: 'b2', name: 'HDFC', status: 'HEALTHY', successRate: 98.8, avgLatencyMs: 95, riskScore: 8 },
           { _id: 'b3', name: 'ICICI', status: 'HEALTHY', successRate: 97.5, avgLatencyMs: 115, riskScore: 15 },
           { _id: 'b4', name: 'Axis', status: 'DEGRADED', successRate: 65.2, avgLatencyMs: 2500, riskScore: 92 },
         ],
         alerts: [],
         isMock: true
       });
    }
    const gateways = await Gateway.find();
    const banks = await Bank.find();
    const alerts = await Alert.find({ resolved: false }).sort({ createdAt: -1 });

    res.json({ gateways, banks, alerts });
  } catch (err) {
    res.json({ gateways: [], banks: [], alerts: [], isMock: true });
  }
};
