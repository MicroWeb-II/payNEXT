const transactionModel = require('../models/transactionModel');
const walletModel = require('../models/walletModel');
const { ApiError } = require('../lib/errors');

/**
 * Transaction history for an explicitly selected wallet, newest first, with limit/offset pagination and
 * an optional `type` filter.
 */
const getHistory = async (req, res, next) => {
  try {
    const { limit = 20, offset = 0, type = null, walletId, walletNumber } = req.validated;
    const wallets = await walletModel.listByUser(req.user.sub);
    const wallet = walletId
      ? wallets.find((w) => w.id === walletId)
      : wallets.find((w) => w.wallet_number === walletNumber);
    if (!walletId && !walletNumber) throw new ApiError('walletId or walletNumber is required', 400);
    if (!wallet) throw new ApiError('Wallet not found', 404);

    const [rows, total] = await Promise.all([
      transactionModel.listByWallet(wallet.id, { limit, offset, type }),
      transactionModel.countByWallet(wallet.id, type),
    ]);
    return res.json({ success: true, count: rows.length, total, limit, offset, walletId: wallet.id, data: rows });
  } catch (error) {
    return next(error);
  }
};

module.exports = { getHistory };
