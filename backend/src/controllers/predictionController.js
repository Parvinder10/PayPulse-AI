const Gateway = require('../models/Gateway');
const Bank = require('../models/Bank');
const Alert = require('../models/Alert');

exports.runPredictions = async (req, res) => {
  try {
    const gateways = await Gateway.find();
    
    for (let gateway of gateways) {
      let riskScoreChange = (100 - gateway.successRate) * 0.5 + (gateway.avgLatencyMs / 100);
      gateway.riskScore = Math.min(100, Math.max(0, gateway.riskScore + riskScoreChange - 5)); 
      
      if (gateway.riskScore > 70 && gateway.status !== 'DEGRADED' && gateway.status !== 'DOWN') {
        gateway.status = 'DEGRADED';
        await Alert.create({
          type: 'PREDICTION',
          message: `High risk of outage detected for ${gateway.name}`,
          severity: 'HIGH',
          entityId: gateway._id,
          entityModel: 'Gateway'
        });
      } else if (gateway.riskScore < 30) {
        gateway.status = 'HEALTHY';
      }
      await gateway.save();
    }

    const banks = await Bank.find();
    for (let bank of banks) {
      let riskScoreChange = (100 - bank.successRate) * 0.5 + (bank.avgLatencyMs / 100);
      bank.riskScore = Math.min(100, Math.max(0, bank.riskScore + riskScoreChange - 5));
      
      if (bank.riskScore > 70 && bank.status !== 'DEGRADED' && bank.status !== 'DOWN') {
        bank.status = 'DEGRADED';
        await Alert.create({
          type: 'PREDICTION',
          message: `High risk of outage detected for ${bank.name}`,
          severity: 'HIGH',
          entityId: bank._id,
          entityModel: 'Bank'
        });
      } else if (bank.riskScore < 30) {
        bank.status = 'HEALTHY';
      }
      await bank.save();
    }

    res.json({ message: 'Predictions updated successfully' });
  } catch (err) {
    res.status(500).send('Server error');
  }
};
