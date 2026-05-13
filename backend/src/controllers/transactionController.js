const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');
const Gateway = require('../models/Gateway');
const Bank = require('../models/Bank');
const RecoveryLog = require('../models/RecoveryLog');
const Alert = require('../models/Alert');

// Process a transaction
exports.processTransaction = async (req, res) => {
  try {
    const { amount, method, gatewayId, bankId } = req.body;
    
    // Mock data for initial selection if DB is down
    let selectedBank = null;
    let selectedGateway = null;

    if (mongoose.connection.readyState === 1) {
      selectedBank = await Bank.findById(bankId);
      selectedGateway = gatewayId ? await Gateway.findById(gatewayId) : null;

      if (!selectedGateway) {
        selectedGateway = await Gateway.findOne({ status: 'HEALTHY' }).sort({ riskScore: 1, successRate: -1 });
      }

      if (!selectedGateway) {
        selectedGateway = await Gateway.findOne().sort({ riskScore: 1, successRate: -1 });
      }
    } else {
      // Fallback mocks
      selectedGateway = { _id: 'mock_gw', name: 'Mock Gateway', successRate: 98, status: 'HEALTHY', riskScore: 10 };
      selectedBank = { _id: 'mock_bank', name: 'Mock Bank', status: 'HEALTHY', riskScore: 5 };
    }

    // 2. Failure Detection & Auto-Recovery Logic
    let autoRecovered = false;
    let finalGateway = selectedGateway;
    let isSuccess = true;

    const isGatewayRisky = selectedGateway.status !== 'HEALTHY' || selectedGateway.riskScore > 60;
    const isBankRisky = selectedBank && (selectedBank.status !== 'HEALTHY' || selectedBank.riskScore > 60);

    if (isGatewayRisky || isBankRisky) {
      if (mongoose.connection.readyState === 1) {
        const alternativeGateway = await Gateway.findOne({ 
          _id: { $ne: selectedGateway._id },
          status: 'HEALTHY'
        }).sort({ riskScore: 1, successRate: -1 });

        if (alternativeGateway) {
          autoRecovered = true;
          finalGateway = alternativeGateway;
        }
      } else {
        autoRecovered = true;
        finalGateway = { _id: 'alt_gw', name: 'Alt Gateway', successRate: 99, status: 'HEALTHY', riskScore: 5 };
      }
    }

    // 3. Simulate Transaction Result
    const successThreshold = finalGateway.successRate * (finalGateway.status === 'DEGRADED' ? 0.7 : 1.0);
    isSuccess = Math.random() * 100 < successThreshold;

    const transaction = new Transaction({
      amount,
      method,
      gateway: finalGateway._id,
      originalGateway: selectedGateway._id,
      bank: bankId,
      status: isSuccess ? 'SUCCESS' : 'FAILED',
      latencyMs: Math.floor(Math.random() * 200) + (finalGateway.status === 'DEGRADED' ? 1000 : 150),
      userId: req.user ? req.user.id : null,
      autoRecovered
    });

    if (mongoose.connection.readyState === 1) {
      await transaction.save();
      if (autoRecovered) {
        await RecoveryLog.create({
          transactionId: transaction._id,
          originalGateway: selectedGateway._id,
          newGateway: finalGateway._id,
          reason: isGatewayRisky ? `Gateway risky` : `Bank risky`,
          success: isSuccess
        });
      }
    }

    res.json(transaction);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

exports.getTransactions = async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.json([]);
    }
    const transactions = await Transaction.find().populate('gateway bank').sort({ createdAt: -1 }).limit(100);
    res.json(transactions);
  } catch (err) {
    res.status(500).send('Server error');
  }
};
