const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const dotenv = require('dotenv');
const connectDB = require('./config/db');
const { stripSensitivePaymentFields, apiRateLimiter } = require('./middleware/security');

const authRoutes = require('./routes/auth');
const transactionRoutes = require('./routes/transactions');
const gatewayRoutes = require('./routes/gateways');
const bankRoutes = require('./routes/banks');
const healthRoutes = require('./routes/health');
const predictionRoutes = require('./routes/predictions');
const dashboardRoutes = require('./routes/dashboard');
const simulationRoutes = require('./routes/simulation');
const mlProxyRoutes = require('./routes/mlProxy');

dotenv.config();

const app = express();

if (process.env.NODE_ENV !== 'test') {
  connectDB().catch((err) => console.error('DB startup error:', err.message));
}

app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(apiRateLimiter(300));
app.use(stripSensitivePaymentFields);
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

app.use('/api/auth', authRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/gateways', gatewayRoutes);
app.use('/api/banks', bankRoutes);
app.use('/api/health', healthRoutes);
app.use('/api/predictions', predictionRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/simulation', simulationRoutes);
app.use('/api/ml', mlProxyRoutes);

app.get('/', (req, res) => {
  res.json({ service: 'PayPulse AI Backend', status: 'ok' });
});

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: 'Something went wrong!', error: err.message });
});

module.exports = app;
