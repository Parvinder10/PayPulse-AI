const express = require('express');
const router = express.Router();
const gatewayController = require('../controllers/gatewayController');

router.get('/', gatewayController.getGateways);

module.exports = router;
