/**
 * Convenience /api/* aliases matching the RBAC specification alongside the
 * versioned /api/v1/* endpoints. Every route delegates to the exact same
 * middleware, services, and database transactions.
 */
const express = require('express');
const userModel = require('../models/userModel');
const walletModel = require('../models/walletModel');
const transactionModel = require('../models/transactionModel');
const walletService = require('../services/walletService');
const audit = require('../models/auditModel');
const { requireAuth, requireVerified } = require('../middleware/auth');
const { moneyLimiter, readLimiter } = require('../middleware/rateLimiter');
const idempotency = require('../middleware/idempotency');
const validate = require('../middleware/validate');
const v = require('../middleware/validators');
const { ApiError } = require('../lib/errors');
const adminRoutes = require('./adminRoutes');

const router = express.Router();

// GET /api/me — own profile, wallets, role, verification, freeze status
router.get('/me', requireAuth, ...readLimiter, async (req, res, next) => {
  try {
    const user = await userModel.findById(req.user.sub);
    if (!user) return res.status(401).json({ success: false, error: 'Account no longer exists' });
    const wallets = await walletModel.listByUser(user.id);
    return res.json({
      success: true,
      data: {
        ...user,
        wallet: wallets[0] || null,
        wallets,
      },
    });
  } catch (error) {
    return next(error);
  }
});

// POST /api/wallet/add-money — requires verified account
router.post(
  '/wallet/add-money',
  requireAuth,
  requireVerified,
  ...moneyLimiter,
  [
    v.uuidBody('walletId', { optional: true }),
    v.amount('amount'),
    v.provider,
    v.description,
  ],
  validate,
  idempotency,
  async (req, res, next) => {
    try {
      let targetWalletId = req.validated.walletId;
      if (!targetWalletId) {
        const wallets = await walletModel.listByUser(req.user.sub);
        const primary = wallets.find((w) => w.currency === 'USD') || wallets[0];
        if (!primary) throw new ApiError('Wallet not found', 404);
        targetWalletId = primary.id;
      }
      const data = await walletService.topUp({
        walletId: targetWalletId,
        userId: req.user.sub,
        amount: req.body.amount,
        provider: req.validated.provider || 'mock',
        description: req.validated.description,
        auditContext: audit.contextFrom(req),
      });
      return res.status(201).json({ success: true, message: 'Money added successfully', data });
    } catch (error) {
      return next(error);
    }
  },
);

// POST /api/wallet/transfer — transactional row-locked transfer
router.post(
  '/wallet/transfer',
  requireAuth,
  ...moneyLimiter,
  [
    v.uuidBody('fromWalletId', { optional: true }),
    v.walletNumber('toWalletNumber'),
    v.amount('amount'),
    v.note,
  ],
  validate,
  idempotency,
  async (req, res, next) => {
    try {
      let fromWalletId = req.validated.fromWalletId;
      if (!fromWalletId) {
        const wallets = await walletModel.listByUser(req.user.sub);
        const primary = wallets.find((w) => w.currency === 'USD') || wallets[0];
        if (!primary) throw new ApiError('Sender wallet not found', 404);
        fromWalletId = primary.id;
      }
      const data = await walletService.transfer({
        fromWalletId,
        toWalletNumber: req.validated.toWalletNumber,
        amount: req.body.amount,
        note: req.validated.note,
        userId: req.user.sub,
        auditContext: audit.contextFrom(req),
        idempotencyClaim: req.idempotencyClaim,
      });
      const { idempotencyResponse, ...responseData } = data;
      if (idempotencyResponse) req.idempotencyClaim.completed = true;
      return res.status(201).json(idempotencyResponse || {
        success: true,
        message: 'Transfer successful',
        data: responseData,
      });
    } catch (error) {
      return next(error);
    }
  },
);

// GET /api/wallet/transactions — own transactions only
router.get(
  '/wallet/transactions',
  requireAuth,
  ...readLimiter,
  [...v.pagination, v.transactionType, v.query('walletId').optional().isUUID()],
  validate,
  async (req, res, next) => {
    try {
      const limit = req.validated.limit || 20;
      const offset = req.validated.offset || 0;
      const type = req.validated.type || null;
      const walletId = req.validated.walletId;

      if (walletId) {
        const wallet = await walletModel.findById(walletId);
        if (!wallet || wallet.user_id !== req.user.sub) throw new ApiError('Wallet not found', 404);
        const [rows, total] = await Promise.all([
          transactionModel.listByWallet(wallet.id, { limit, offset, type }),
          transactionModel.countByWallet(wallet.id, type),
        ]);
        return res.json({ success: true, count: rows.length, total, limit, offset, data: rows });
      }

      const [rows, total] = await Promise.all([
        transactionModel.listByUser(req.user.sub, { limit, offset, type }),
        transactionModel.countByUser(req.user.sub, type),
      ]);
      return res.json({ success: true, count: rows.length, total, limit, offset, data: rows });
    } catch (error) {
      return next(error);
    }
  },
);

router.use('/admin', adminRoutes);

module.exports = router;
