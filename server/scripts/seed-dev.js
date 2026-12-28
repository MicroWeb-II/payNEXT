/**
 * Idempotent local-development seed script.
 * Creates three RBAC test users (admin, merchant, user) and sample merchants
 * without ever hardcoding passwords in source control.
 *
 * Usage (inside api container or with DB_* env vars):
 *   Set NODE_ENV to development and supply SEED_PASSWORD before running node scripts/seed-dev.js.
 */
const bcrypt = require('bcryptjs');
const pool = require('../src/config/db');
const config = require('../src/config/env');
const userModel = require('../src/models/userModel');
const walletModel = require('../src/models/walletModel');
const merchantModel = require('../src/models/merchantModel');

const SEED_USERS = [
  { email: 'admin@paynext.local', fullName: 'payNEXT Admin', role: 'admin', phone: '+8801700000001' },
  { email: 'merchant@paynext.local', fullName: 'Roast & Co. Owner', role: 'merchant', phone: '+8801700000002' },
  { email: 'nadia@paynext.local', fullName: 'Nadia Rahman', role: 'user', phone: '+8801700000003' },
];

const SEED_MERCHANTS = ['Roast & Co.', 'GreenMart', 'MetroBooks'];

async function main() {
  if (process.env.NODE_ENV !== 'development') throw new Error('Seeding requires NODE_ENV=development');
  const password = process.env.SEED_PASSWORD;
  if (!password || password.length < 8 || Buffer.byteLength(password, 'utf8') > 72 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    console.error('Set SEED_PASSWORD (at least 8 chars, letter + number) before running seed-dev.js');
    process.exit(1);
  }

  const hash = await bcrypt.hash(password, Math.max(12, config.auth.bcryptCost));

  for (const spec of SEED_USERS) {
    let user = await userModel.findByEmail(spec.email);
    if (!user) {
      user = await userModel.create({
        email: spec.email,
        passwordHash: hash,
        fullName: spec.fullName,
        phone: spec.phone,
        role: spec.role,
        isVerified: true,
      });
    } else if (user.role !== spec.role || !(await bcrypt.compare(password, user.password_hash))) {
      throw new Error('Seed account conflicts with an existing user');
    }

    const wallets = await walletModel.listByUser(user.id);
    for (const currency of ['USD', 'BDT']) {
      if (!wallets.some((w) => w.currency === currency)) {
        const w = await walletModel.create(user.id, currency);
        console.log(`  created ${currency} wallet ${w.wallet_number} for ${spec.email}`);
      }
    }
  }

  const existingMerchants = await merchantModel.findAll({ includeDeleted: true });
  for (const name of SEED_MERCHANTS) {
    if (!existingMerchants.some((m) => m.name === name)) {
      const m = await merchantModel.create({ name });
      console.log(`created merchant: ${m.name} (${m.id})`);
    } else {
      console.log(`exists merchant: ${name}`);
    }
  }

  await pool.end();
}

main().catch(async (err) => {
  console.error(err);
  await pool.end().catch(() => {});
  process.exit(1);
});
