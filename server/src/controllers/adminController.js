const audit = require('../models/auditModel');
const pool = require('../config/db');
const userModel = require('../models/userModel');
const refreshTokens = require('../services/refreshTokenService');
const walletService = require('../services/walletService');
const { withTransaction } = require('../services/moneyService');
const { ApiError } = require('../lib/errors');

const listUsers = async (req, res, next) => {
  try {
    const users = await userModel.findAll({ limit: req.validated.limit || 50, offset: req.validated.offset || 0 });
    return res.json({ success: true, count: users.length, data: users });
  } catch (error) {
    return next(error);
  }
};

const changeRole = async (req, res, next) => {
  try {
    const { role } = req.validated;
    if (req.params.id === req.user.sub) throw new ApiError('You cannot change your own role', 400);

    const updated = await withTransaction(async (client) => {
      const user = await userModel.lockById(client, req.params.id);
      if (!user) throw new ApiError('User not found', 404);
      if (user.role === role) throw new ApiError(`User already has role ${role}`, 409);
      const changed = await userModel.updateRole(client, user.id, role);
      // Force re-authentication so the new role is reflected everywhere.
      await refreshTokens.revokeAllForUser(user.id, 'role_change', client);
      await audit.log({
        ...audit.contextFrom(req),
        action: 'role_change',
        entityType: 'user',
        entityId: user.id,
        metadata: { from: user.role, to: role },
      }, client);
      return changed;
    });
    return res.json({ success: true, message: 'Role updated', data: updated });
  } catch (error) {
    return next(error);
  }
};

const freezeWallet = async (req, res, next) => {
  try {
    const wallet = await walletService.setWalletStatus({
      walletId: req.params.id,
      status: 'frozen',
      reason: req.validated.reason,
      auditContext: audit.contextFrom(req),
    });
    return res.json({ success: true, message: 'Wallet frozen', data: wallet });
  } catch (error) {
    return next(error);
  }
};

const suspendUser = async (req, res, next) => {
  try {
    if (req.params.id === req.user.sub) throw new ApiError('You cannot suspend your own account', 400);
    const updated = await withTransaction(async (client) => {
      const user = await userModel.lockById(client, req.params.id);
      if (!user) throw new ApiError('User not found', 404);
      if (user.status !== 'active') throw new ApiError(`User is already ${user.status}`, 409);
      const result = await client.query("UPDATE users SET status = 'suspended' WHERE id = $1 RETURNING id, email, full_name, role, status", [user.id]);
      await refreshTokens.revokeAllForUser(user.id, 'user_suspended', client);
      await audit.log({ ...audit.contextFrom(req), action: 'user_suspend', entityType: 'user', entityId: user.id, metadata: { reason: req.validated.reason } }, client);
      return result.rows[0];
    });
    return res.json({ success: true, message: 'User suspended', data: updated });
  } catch (error) { return next(error); }
};

const unfreezeWallet = async (req, res, next) => {
  try {
    const wallet = await walletService.setWalletStatus({
      walletId: req.params.id,
      status: 'active',
      reason: req.validated.reason,
      auditContext: audit.contextFrom(req),
    });
    return res.json({ success: true, message: 'Wallet unfrozen', data: wallet });
  } catch (error) {
    return next(error);
  }
};

const adjustBalance = async (req, res, next) => {
  try {
    const data = await walletService.adminAdjust({
      walletId: req.params.id,
      direction: req.validated.direction,
      amount: req.body.amount,
      reason: req.validated.reason,
      auditContext: audit.contextFrom(req),
    });
    return res.status(201).json({ success: true, message: 'Balance adjusted', data });
  } catch (error) {
    return next(error);
  }
};

const auditLog = async (req, res, next) => {
  try {
    const rows = await audit.list({
      limit: req.validated.limit || 50,
      offset: req.validated.offset || 0,
      action: req.validated.action,
    });
    return res.json({ success: true, count: rows.length, data: rows });
  } catch (error) {
    return next(error);
  }
};

const settleMerchant = async (req, res, next) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const accountResult = await client.query(
      'SELECT * FROM merchant_accounts WHERE merchant_id = $1 FOR UPDATE',
      [req.params.id],
    );
    const account = accountResult.rows[0];
    if (!account || !account.enabled) throw new ApiError('Enabled merchant payout account not found', 404);
    const settlement = await client.query(
      `WITH due AS (
         SELECT id, amount FROM merchant_payments
         WHERE merchant_id = $1 AND currency = $2 AND settled_at IS NULL AND status = 'completed'
         FOR UPDATE
       ), marked AS (
         UPDATE merchant_payments SET settled_at = CURRENT_TIMESTAMP
         WHERE id IN (SELECT id FROM due) RETURNING amount
       ) SELECT COALESCE(SUM(amount), 0)::numeric(15,2) AS amount, COUNT(*)::int AS payment_count FROM marked`,
      [req.params.id, account.currency],
    );
    const result = settlement.rows[0];
    await audit.log({
      ...audit.contextFrom(req), action: 'merchant_settlement', entityType: 'merchant', entityId: req.params.id,
      metadata: { amount: result.amount, currency: account.currency, paymentCount: result.payment_count, payoutMethod: account.payout_method },
    }, client);
    await client.query('COMMIT');
    return res.json({ success: true, message: 'Settlement triggered', data: { merchantId: req.params.id, amount: result.amount, currency: account.currency, paymentCount: result.payment_count, payoutMethod: account.payout_method } });
  } catch (error) {
    await client.query('ROLLBACK');
    return next(error);
  } finally { client.release(); }
};

const configureMerchantAccount = async (req, res, next) => {
  try {
    const { payoutMethod, payoutDetails } = req.validated;
    const currency = req.validated.currency || 'USD';
    const result = await withTransaction(async (client) => {
      const merchant = await client.query('SELECT id FROM merchants WHERE id = $1 FOR UPDATE', [req.params.id]);
      if (!merchant.rows[0]) throw new ApiError('Merchant not found', 404);
      const saved = await client.query(
        `INSERT INTO merchant_accounts (merchant_id, payout_method, payout_details, currency)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (merchant_id) DO UPDATE SET payout_method = EXCLUDED.payout_method,
           payout_details = EXCLUDED.payout_details, currency = EXCLUDED.currency, enabled = TRUE
         RETURNING id, merchant_id, payout_method, payout_details, currency, enabled`,
        [req.params.id, payoutMethod, JSON.stringify(payoutDetails), currency],
      );
      await audit.log({ ...audit.contextFrom(req), action: 'merchant_account_configure', entityType: 'merchant', entityId: req.params.id, metadata: { payoutMethod, currency } }, client);
      return saved.rows[0];
    });
    return res.json({ success: true, message: 'Merchant payout account configured', data: result });
  } catch (error) { return next(error); }
};

module.exports = { listUsers, changeRole, suspendUser, freezeWallet, unfreezeWallet, adjustBalance, auditLog, settleMerchant, configureMerchantAccount };
