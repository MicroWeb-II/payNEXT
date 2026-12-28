const express = require('express');
const admin = require('../controllers/adminController');
const { requireAuth, requireRole } = require('../middleware/auth');
const { moneyLimiter, readLimiter, writeLimiter } = require('../middleware/rateLimiter');
const idempotency = require('../middleware/idempotency');
const validate = require('../middleware/validate');
const v = require('../middleware/validators');

const router = express.Router();
router.use(requireAuth, requireRole('ADMIN'));

const auditFilters = [
  ...v.pagination,
  v.query('action').optional().isString().isLength({ max: 100 }),
  v.query('actor_id').optional().isUUID().withMessage('actor_id must be a valid UUID'),
  v.query('actorId').optional().isUUID().withMessage('actorId must be a valid UUID'),
  v.query('from').optional().isISO8601().withMessage('from must be an ISO-8601 date'),
  v.query('startDate').optional().isISO8601().withMessage('startDate must be an ISO-8601 date'),
  v.query('to').optional().isISO8601().withMessage('to must be an ISO-8601 date'),
  v.query('endDate').optional().isISO8601().withMessage('endDate must be an ISO-8601 date'),
];

const signedAmount = v.body('amount')
  .custom((value) => {
    if (typeof value !== 'string' && typeof value !== 'number') return false;
    const text = String(value).trim();
    return /^[+-]?(?:0|[1-9]\d{0,12})(?:\.\d{1,2})?$/.test(text) && /[1-9]/.test(text);
  })
  .withMessage('amount must be a non-zero signed decimal string such as "10.00" or "-5.00"');

router.get('/users', ...readLimiter, v.pagination, validate, admin.listUsers);
router.patch(
  '/users/:id/role',
  ...writeLimiter,
  [v.uuidParam('id'), v.body('role').isIn(['user', 'merchant', 'admin']).withMessage('role must be user, merchant or admin')],
  validate,
  admin.changeRole,
);
router.post('/users/:id/suspend', ...writeLimiter, [v.uuidParam('id'), v.reason()], validate, admin.suspendUser);
router.post('/users/:id/freeze', ...writeLimiter, [v.uuidParam('id'), v.reason(true)], validate, admin.freezeUser);
router.post('/users/:id/unfreeze', ...writeLimiter, [v.uuidParam('id'), v.reason(true)], validate, admin.unfreezeUser);
router.post('/users/:id/verify', ...writeLimiter, v.uuidParam('id'), validate, admin.verifyUser);
router.post('/merchants/:id/settlements', ...writeLimiter, v.uuidParam('id'), validate, admin.settleMerchant);
router.put('/merchants/:id/account', ...writeLimiter, [
  v.uuidParam('id'),
  v.body('payoutMethod').isString().trim().isLength({ min: 2, max: 40 }),
  v.body('payoutDetails').isObject({ strict: true }),
  v.currency,
], validate, admin.configureMerchantAccount);
router.post('/wallets/:id/freeze', ...writeLimiter, [v.uuidParam('id'), v.reason()], validate, admin.freezeWallet);
router.post('/wallets/:id/unfreeze', ...writeLimiter, [v.uuidParam('id'), v.reason()], validate, admin.unfreezeWallet);
router.post(
  '/wallets/:id/adjustments',
  ...moneyLimiter,
  [
    v.uuidParam('id'),
    v.body('direction').isIn(['credit', 'debit']).withMessage('direction must be credit or debit'),
    v.amount('amount'),
    v.reason(),
  ],
  validate,
  idempotency,
  admin.adjustBalance,
);
router.post(
  '/wallets/:id/adjust',
  ...moneyLimiter,
  [v.uuidParam('id'), signedAmount, v.reason()],
  validate,
  idempotency,
  admin.adjustBalance,
);
router.get('/audit-log', ...readLimiter, auditFilters, validate, admin.auditLog);
router.get('/audit-logs', ...readLimiter, auditFilters, validate, admin.auditLog);
router.post(
  '/admins',
  ...writeLimiter,
  [v.text('name', { min: 1, max: 100, optional: false }), v.email(), v.newPassword()],
  validate,
  admin.createAdmin,
);
router.delete('/admins/:id', ...writeLimiter, v.uuidParam('id'), validate, admin.demoteAdmin);

module.exports = router;
