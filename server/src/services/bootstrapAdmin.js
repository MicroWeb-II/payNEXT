/**
 * Idempotent default-admin bootstrap run at server startup.
 * Reads ADMIN_NAME, ADMIN_PASSWORD (and optional ADMIN_EMAIL) from environment
 * variables and fails fast when required credentials are missing.
 */
const bcrypt = require('bcryptjs');
const config = require('../config/env');
const userModel = require('../models/userModel');
const walletModel = require('../models/walletModel');
const { withTransaction } = require('./moneyService');
const logger = require('../observability/logger');

const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d).+$/;

function assertAdminSeedConfig(seed = config.adminSeed) {
  const name = (seed?.name || '').trim();
  const password = seed?.password || '';
  const email = (seed?.email || 'admin@paynext.local').trim().toLowerCase();

  const missing = [];
  if (!name) missing.push('ADMIN_NAME');
  if (!password) missing.push('ADMIN_PASSWORD');
  if (missing.length) {
    const error = new Error(
      `Missing required default admin environment variable(s): ${missing.join(', ')}. `
        + 'Set them in your environment (see .env.example) before starting the server.',
    );
    error.code = 'ECONFIG';
    throw error;
  }
  if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 72 || !PASSWORD_PATTERN.test(password)) {
    const error = new Error(
      'ADMIN_PASSWORD must be 8-72 bytes and contain at least one letter and one number.',
    );
    error.code = 'ECONFIG';
    throw error;
  }
  return { name, password, email };
}

async function bootstrapAdmin(seed = config.adminSeed) {
  const { name, password, email } = assertAdminSeedConfig(seed);

  const existing = await userModel.findByEmail(email);
  if (existing) {
    // Never overwrite an existing admin's password on restart.
    if (existing.role !== 'admin') throw new Error('ADMIN_EMAIL belongs to a non-admin account');
    return { created: false, user: existing };
  }

  const passwordHash = await bcrypt.hash(password, config.auth.bcryptCost);
  const created = await withTransaction(async (client) => {
    const recheck = await userModel.findByEmail(email, client);
    if (recheck) return null;

    const user = await userModel.create({
      email,
      passwordHash,
      fullName: name,
      phone: null,
      role: 'admin',
      isVerified: true,
    }, client);
    await walletModel.create(user.id, 'USD', client);
    return user;
  });

  if (!created) return { created: false, user: await userModel.findByEmail(email) };
  logger.info({ role: created.role }, 'Default admin account bootstrapped from environment');
  return { created: true, user: created };
}

module.exports = { assertAdminSeedConfig, bootstrapAdmin };
