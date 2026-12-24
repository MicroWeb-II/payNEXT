const express = require('express');

const router = express.Router();

router.get('/health', require('../controllers/healthController'));

router.use('/auth', require('./authRoutes'));
router.use('/wallets', require('./walletRoutes'));
router.use('/transfers', require('./moneyRoutes'));
router.use('/payment-requests', require('./requestRoutes'));
router.use('/history', require('./transactionRoutes'));
router.use('/merchants', require('./merchantRoutes'));
router.use('/admin', require('./adminRoutes'));

module.exports = router;
