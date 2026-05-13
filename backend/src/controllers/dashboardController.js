const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');
const Alert = require('../models/Alert');

exports.getStats = async (req, res) => {
  try {
    // Check if DB is connected
    if (mongoose.connection.readyState !== 1) {
      return res.json({
        totalTransactions: 12450,
        successRate: 98.4,
        activeAlerts: 2,
        autoRecovered: 142,
        isMock: true
      });
    }

    const totalTransactions = await Transaction.countDocuments();
    const successfulTransactions = await Transaction.countDocuments({ status: 'SUCCESS' });
    const successRate = totalTransactions === 0 ? 0 : (successfulTransactions / totalTransactions) * 100;
    
    const activeAlerts = await Alert.countDocuments({ resolved: false });
    const autoRecovered = await Transaction.countDocuments({ autoRecovered: true });

    res.json({
      totalTransactions,
      successRate,
      activeAlerts,
      autoRecovered
    });
  } catch (err) {
    console.error(err);
    res.json({
      totalTransactions: 12450,
      successRate: 98.4,
      activeAlerts: 2,
      autoRecovered: 142,
      isMock: true
    });
  }
};
