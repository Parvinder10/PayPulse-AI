const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let memoryServer = null;

async function seedIfEmpty() {
  const Gateway = require('../models/Gateway');
  const Bank = require('../models/Bank');
  const gwCount = await Gateway.countDocuments();
  if (gwCount === 0) {
    await Gateway.insertMany([
      { gatewayId: 'razorpay', name: 'Razorpay Primary', status: 'HEALTHY', successRate: 98.2, avgLatencyMs: 145, p95LatencyMs: 260, feeBps: 195, timeoutRate: 0.008, http5xxRate: 0.006, riskScore: 8, circuitState: 'CLOSED' },
      { gatewayId: 'stripe', name: 'Stripe Global', status: 'HEALTHY', successRate: 98.6, avgLatencyMs: 175, p95LatencyMs: 310, feeBps: 230, timeoutRate: 0.006, http5xxRate: 0.005, riskScore: 6, circuitState: 'CLOSED' },
      { gatewayId: 'payu', name: 'PayU India', status: 'DEGRADED', successRate: 88.5, avgLatencyMs: 420, p95LatencyMs: 810, feeBps: 175, timeoutRate: 0.055, http5xxRate: 0.048, riskScore: 62, circuitState: 'HALF_OPEN' },
      { gatewayId: 'cashfree', name: 'Cashfree Instant', status: 'HEALTHY', successRate: 97.4, avgLatencyMs: 162, p95LatencyMs: 295, feeBps: 185, timeoutRate: 0.011, http5xxRate: 0.009, riskScore: 14, circuitState: 'CLOSED' },
    ]);
  }
  const bankCount = await Bank.countDocuments();
  if (bankCount === 0) {
    await Bank.insertMany([
      { name: 'SBI', status: 'HEALTHY', successRate: 98.5, avgLatencyMs: 115, riskScore: 5 },
      { name: 'HDFC', status: 'HEALTHY', successRate: 98.0, avgLatencyMs: 125, riskScore: 7 },
      { name: 'ICICI', status: 'DEGRADED', successRate: 86.0, avgLatencyMs: 360, riskScore: 48 },
      { name: 'Axis', status: 'HEALTHY', successRate: 97.2, avgLatencyMs: 140, riskScore: 10 },
    ]);
  }
}

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) return mongoose.connection;

  const uri = process.env.MONGODB_URI;
  if (uri && uri.trim()) {
    try {
      const conn = await mongoose.connect(uri, { serverSelectionTimeoutMS: 2500 });
      await seedIfEmpty();
      console.log(`MongoDB Connected: ${conn.connection.host}`);
      return conn;
    } catch (err) {
      console.warn(`External MongoDB unavailable (${err.message}); falling back to mongodb-memory-server.`);
    }
  }

  if (!memoryServer) {
    memoryServer = await MongoMemoryServer.create();
  }
  const memUri = memoryServer.getUri();
  const conn = await mongoose.connect(memUri);
  await seedIfEmpty();
  console.log(`MongoDB In-Memory Ready (${memUri})`);
  return conn;
};

const closeDB = async () => {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
};

module.exports = connectDB;
module.exports.closeDB = closeDB;
module.exports.seedIfEmpty = seedIfEmpty;
