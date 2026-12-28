const bcrypt = require('bcryptjs');
const audit = require('../models/auditModel');
const config = require('../config/env');
const pool = require('../config/db');
const userModel = require('../models/userModel');
const walletModel = require('../models/walletModel');
const refreshTokens = require('../services/refreshTokenService');
const walletService = require('../services/walletService');
const { withTransaction } = require('../services/moneyService');
const { ApiError } = require('../lib/errors');

const listUsers = async (req, res, next) => {
  try {
    const limit = req.validated.limit || 50;
    const offset = req.validated.offset || 0;
    const [users, total] = await Promise.all([
      userModel.findAllWithBalances({ limit, offset }),
      userModel.countAll(),
    ]);
    return res.json({ success: true, count: users.length, total, limit, offset, data: users });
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
    let direction = req.validated.direction;
    let rawAmount = req.body.amount;

    // Support signed amount on /wallets/:id/adjust (e.g. "-5.00" or "10.00")
    // while keeping { direction, amount } on /wallets/:id/adjustments.
    if (!direction && rawAmount !== undefined) {
      const text = String(rawAmount).trim();
      if (!/^[+-]?(?:0|[1-9]\d{0,12})(?:\.\d{1,2})?$/.test(text) || !/[1-9]/.test(text)) {
        throw new ApiError('amount must be a non-zero signed decimal string such as "10.00" or "-5.00"', 400);
      }
      if (text.startsWith('-')) {
        direction = 'debit';
        rawAmount = text.slice(1);
      } else {
        direction = 'credit';
        rawAmount = text.startsWith('+') ? text.slice(1) : text;
      }
    }

    const data = await walletService.adminAdjust({
      walletId: req.params.id,
      direction,
      amount: rawAmount,
      reason: req.validated.reason,
      auditContext: audit.contextFrom(req),
    });
    return res.status(201).json({ success: true, message: 'Balance adjusted', data });
  } catch (error) {
    return next(error);
  }
};

const freezeUser = async (req, res, next) => {
  try {
    if (req.params.id === req.user.sub) throw new ApiError('You cannot freeze your own account', 400);
    const reason = req.validated?.reason || 'Frozen by administrator';
    const data = await withTransaction(async (client) => {
      const user = await userModel.lockById(client, req.params.id);
      if (!user) throw new ApiError('User not found', 404);
      const updatedUser = await userModel.setFrozen(client, user.id, true);
      const wallets = await walletModel.setFrozenForUser(client, user.id, true);
      await refreshTokens.revokeAllForUser(user.id, 'user_frozen', client);
      await audit.log({
        ...audit.contextFrom(req),
        action: 'user_freeze',
        entityType: 'user',
        entityId: user.id,
        metadata: { reason, walletsFrozen: wallets.length },
      }, client);
      return { user: updatedUser, wallets };
    });
    return res.json({ success: true, message: 'User and wallets frozen', data });
  } catch (error) {
    return next(error);
  }
};

const unfreezeUser = async (req, res, next) => {
  try {
    const reason = req.validated?.reason || 'Unfrozen by administrator';
    const data = await withTransaction(async (client) => {
      const user = await userModel.lockById(client, req.params.id);
      if (!user) throw new ApiError('User not found', 404);
      const updatedUser = await userModel.setFrozen(client, user.id, false);
      const wallets = await walletModel.setFrozenForUser(client, user.id, false);
      await audit.log({
        ...audit.contextFrom(req),
        action: 'user_unfreeze',
        entityType: 'user',
        entityId: user.id,
        metadata: { reason, walletsUnfrozen: wallets.length },
      }, client);
      return { user: updatedUser, wallets };
    });
    return res.json({ success: true, message: 'User and wallets unfrozen', data });
  } catch (error) {
    return next(error);
  }
};

const verifyUser = async (req, res, next) => {
  try {
    const updated = await withTransaction(async (client) => {
      const user = await userModel.lockById(client, req.params.id);
      if (!user) throw new ApiError('User not found', 404);
      const verified = await userModel.setVerified(client, user.id, true);
      await audit.log({
        ...audit.contextFrom(req),
        action: 'user_verify',
        entityType: 'user',
        entityId: user.id,
        metadata: { from: Boolean(user.is_verified), to: true },
      }, client);
      return verified;
    });
    return res.json({ success: true, message: 'User verified', data: updated });
  } catch (error) {
    return next(error);
  }
};

const createAdmin = async (req, res, next) => {
  try {
    const { name, email, password } = req.validated;
    const passwordHash = await bcrypt.hash(password, config.auth.bcryptCost);
    const data = await withTransaction(async (client) => {
      if (await userModel.findByEmail(email, client)) {
        throw new ApiError('Email already registered', 409);
      }
      let user;
      try {
        user = await userModel.create({
          email,
          passwordHash,
          fullName: name,
          phone: null,
          role: 'admin',
          isVerified: true,
        }, client);
      } catch (error) {
        if (error.code === '23505') throw new ApiError('Email already registered', 409);
        throw error;
      }
      const wallet = await walletModel.create(user.id, 'USD', client);
      await audit.log({
        ...audit.contextFrom(req),
        action: 'admin_create',
        entityType: 'user',
        entityId: user.id,
        metadata: { email: user.email, name: user.full_name, walletId: wallet.id },
      }, client);
      return { user, wallet };
    });
    return res.status(201).json({ success: true, message: 'Admin created', data });
  } catch (error) {
    return next(error);
  }
};

const demoteAdmin = async (req, res, next) => {
  try {
    if (req.params.id === req.user.sub) throw new ApiError('You cannot demote yourself', 400);
    const updated = await withTransaction(async (client) => {
      // Lock all active admin rows to prevent concurrent removal of the last admin.
      const adminsRes = await client.query(
        "SELECT id, role FROM users WHERE role = 'admin' AND status = 'active' ORDER BY id FOR UPDATE",
      );
      const user = await userModel.lockById(client, req.params.id);
      if (!user) throw new ApiError('User not found', 404);
      if (user.role !== 'admin') throw new ApiError('User is not an admin', 409);
      if (adminsRes.rows.length <= 1) throw new ApiError('Cannot demote the last remaining admin', 409);

      const changed = await userModel.updateRole(client, user.id, 'user');
      await refreshTokens.revokeAllForUser(user.id, 'admin_demote', client);
      await audit.log({
        ...audit.contextFrom(req),
        action: 'admin_demote',
        entityType: 'user',
        entityId: user.id,
        metadata: { from: 'admin', to: 'user' },
      }, client);
      return changed;
    });
    return res.json({ success: true, message: 'Admin demoted to user', data: updated });
  } catch (error) {
    return next(error);
  }
};

const auditLog = async (req, res, next) => {
  try {
    const limit = req.validated.limit || 50;
    const offset = req.validated.offset || 0;
    const filters = {
      action: req.validated.action,
      actorId: req.validated.actor_id || req.validated.actorId,
      from: req.validated.from || req.validated.startDate,
      to: req.validated.to || req.validated.endDate,
    };
    const [rows, total] = await Promise.all([
      audit.list({ limit, offset, ...filters }),
      audit.count(filters),
    ]);
    return res.json({ success: true, count: rows.length, total, limit, offset, data: rows });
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

module.exports = {
  listUsers,
  changeRole,
  suspendUser,
  freezeUser,
  unfreezeUser,
  verifyUser,
  freezeWallet,
  unfreezeWallet,
  adjustBalance,
  createAdmin,
  demoteAdmin,
  auditLog,
  settleMerchant,
  configureMerchantAccount,
};
