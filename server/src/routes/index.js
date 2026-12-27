const express = require('express');
const config = require('../config/env');

const router = express.Router();

router.get('/health', require('../controllers/healthController'));

if (config.docs.enabled) {
  router.use('/', require('./docsRoutes'));
}

router.use('/auth', require('./authRoutes'));
router.use('/wallets', require('./walletRoutes'));
router.use('/transfers', require('./moneyRoutes'));
router.use('/payment-requests', require('./requestRoutes'));
router.use('/history', require('./transactionRoutes'));
router.use('/merchants', require('./merchantRoutes'));
router.use('/admin', require('./adminRoutes'));

module.exports = router;
