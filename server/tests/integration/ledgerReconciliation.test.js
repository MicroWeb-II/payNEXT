const { register, topUp } = require('../helpers/api');
const { pool, resetDatabase } = require('../helpers/db');
const { resetAll } = require('../../src/middleware/rateLimiter');
const { reconcileLedger } = require('../../src/services/ledgerReconciliation');

beforeEach(async () => {
  await resetDatabase();
  await resetAll();
});

afterAll(() => pool.end());

test('reports matching wallet balances and ledger flows', async () => {
  const user = await register();
  await topUp(user, '12.34');

  await expect(reconcileLedger()).resolves.toMatchObject({
    account_count: 1,
    discrepancy_count: 0,
    wallet_balance_total: '12.34',
    ledger_balance_total: '12.34',
    discrepancies: [],
  });
});

test('reports a non-zero discrepancy with account details', async () => {
  const user = await register();
  await topUp(user, '12.34');
  await pool.query('UPDATE wallets SET balance = balance + 0.01 WHERE id = $1', [user.wallet.id]);

  await expect(reconcileLedger()).resolves.toMatchObject({
    discrepancy_count: 1,
    wallet_balance_total: '12.35',
    ledger_balance_total: '12.34',
    discrepancies: [{
      account_id: user.wallet.id,
      currency: 'USD',
      wallet_balance: '12.35',
      ledger_balance: '12.34',
      difference: '0.01',
    }],
  });
});
