const express = require('express');
const router = express.Router();
const Gateway = require('../models/Gateway');
const Bank = require('../models/Bank');
const auth = require('../middleware/auth');

// Force update gateway status (for simulation purposes)
router.post('/gateways/:id/status', auth, async (req, res) => {
  try {
    const { status, riskScore } = req.body;
    const gateway = await Gateway.findByIdAndUpdate(
      req.params.id,
      { status, riskScore },
      { new: true }
    );
    res.json(gateway);
  } catch (err) {
    res.status(500).send('Server error');
  }
});

// Force update bank status (for simulation purposes)
router.post('/banks/:id/status', auth, async (req, res) => {
  try {
    const { status, riskScore } = req.body;
    const bank = await Bank.findByIdAndUpdate(
      req.params.id,
      { status, riskScore },
      { new: true }
    );
    res.json(bank);
  } catch (err) {
    res.status(500).send('Server error');
  }
});

module.exports = router;
