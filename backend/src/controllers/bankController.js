const Bank = require('../models/Bank');

exports.getBanks = async (req, res) => {
  try {
    const banks = await Bank.find();
    res.json(banks);
  } catch (err) {
    res.status(500).send('Server error');
  }
};
