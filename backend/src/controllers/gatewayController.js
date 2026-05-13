const Gateway = require('../models/Gateway');

exports.getGateways = async (req, res) => {
  try {
    const gateways = await Gateway.find();
    res.json(gateways);
  } catch (err) {
    res.status(500).send('Server error');
  }
};
