const express = require('express');
const router = express.Router();
const { processTransaction, getTransactions, reconcileTransaction } = require('../controllers/transactionController');
const auth = require('../middleware/auth');

router.post('/', processTransaction);
router.post('/:id/reconcile', reconcileTransaction);
router.get('/', auth, getTransactions);

module.exports = router;
