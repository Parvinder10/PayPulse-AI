const mongoose = require('mongoose');
const dotenv = require('dotenv');
const Gateway = require('./models/Gateway');
const Bank = require('./models/Bank');
const connectDB = require('./config/db');

dotenv.config();

const gateways = [
  { name: 'Gateway A (Primary)', successRate: 98, avgLatencyMs: 150, riskScore: 5 },
  { name: 'Gateway B (Secondary)', successRate: 95, avgLatencyMs: 250, riskScore: 15 },
  { name: 'Gateway C (Tertiary)', successRate: 90, avgLatencyMs: 400, riskScore: 25 },
];

const banks = [
  { name: 'SBI', status: 'HEALTHY', successRate: 99, avgLatencyMs: 100, riskScore: 2 },
  { name: 'HDFC', status: 'HEALTHY', successRate: 98, avgLatencyMs: 120, riskScore: 5 },
  { name: 'ICICI', status: 'DEGRADED', successRate: 85, avgLatencyMs: 350, riskScore: 45 },
  { name: 'Axis', status: 'HEALTHY', successRate: 97, avgLatencyMs: 140, riskScore: 8 },
];

const seedData = async () => {
  try {
    await connectDB();

    await Gateway.deleteMany();
    await Bank.deleteMany();

    await Gateway.insertMany(gateways);
    await Bank.insertMany(banks);

    console.log('Data seeded successfully!');
    process.exit();
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }
};

seedData();
