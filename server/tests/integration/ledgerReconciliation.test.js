const { register, topUp } = require('../helpers/api');
const { pool, resetDatabase } = require('../helpers/db');
const { resetAll } = require('../../src/middleware/rateLimiter');
const { reconcileLedger } = require('../../src/services/ledgerReconciliation');
const openingBalanceMigration = require('../../migrations/009_ledger_opening_balances');

beforeEach(async () => {
  await resetDatabase();
  await resetAll();
});

afterAll(() => pool.end());

test('fresh wallets begin reconciled with a zero ledger balance', async () => {
  const user = await register();

  await expect(reconcileLedger()).resolves.toMatchObject({
    account_count: 1,
    discrepancy_count: 0,
    wallet_balance_total: '0.00',
    ledger_balance_total: '0',
    discrepancies: [],
  });
  const result = await pool.query('SELECT COUNT(*)::int AS count FROM ledger_entries');
  expect(result.rows[0].count).toBe(0);
  expect(user.wallet.balance).toBe('0.00');
});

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

test('seeds and verifies existing wallet balances during upgrade', async () => {
  const user = await register();
  await pool.query('UPDATE wallets SET balance = 7.50 WHERE id = $1', [user.wallet.id]);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await openingBalanceMigration.up({ sql: (query) => client.query(query) });
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }

  const entries = await pool.query(
    `SELECT account_type, account_id, direction, amount::text, currency
       FROM ledger_entries
      ORDER BY account_type`,
  );
  expect(entries.rows).toEqual([
    {
      account_type: 'system',
      account_id: 'opening-balance-equity',
      direction: 'credit',
      amount: '7.50',
      currency: 'USD',
    },
    {
      account_type: 'wallet',
      account_id: user.wallet.id,
      direction: 'debit',
      amount: '7.50',
      currency: 'USD',
    },
  ]);
  await expect(reconcileLedger()).resolves.toMatchObject({
    account_count: 1,
    discrepancy_count: 0,
    wallet_balance_total: '7.50',
    ledger_balance_total: '7.50',
    discrepancies: [],
  });

  const rerun = await pool.connect();
  try {
    await rerun.query('BEGIN');
    await openingBalanceMigration.up({ sql: (query) => rerun.query(query) });
    await rerun.query('COMMIT');
  } catch (error) {
    await rerun.query('ROLLBACK');
    throw error;
  } finally {
    rerun.release();
  }
  const count = await pool.query('SELECT COUNT(*)::int AS count FROM ledger_entries');
  expect(count.rows[0].count).toBe(2);
});

test('seeds only the opening balance not already represented by ledger activity', async () => {
  const user = await register();
  await topUp(user, '2.00');
  await pool.query('UPDATE wallets SET balance = 9.50 WHERE id = $1', [user.wallet.id]);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await openingBalanceMigration.up({ sql: (query) => client.query(query) });
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }

  await expect(reconcileLedger()).resolves.toMatchObject({
    discrepancy_count: 0,
    wallet_balance_total: '9.50',
    ledger_balance_total: '9.50',
    discrepancies: [],
  });
  const openingEntry = await pool.query(
    `SELECT amount::text FROM ledger_entries
      WHERE account_type = 'system' AND account_id = 'opening-balance-equity'`,
  );
  expect(openingEntry.rows).toEqual([{ amount: '7.50' }]);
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

test('only a clean reconciliation advances the last success time', async () => {
  const { checkLedger } = require('../../src/services/ledgerReconciliation');
  const { reconciliationLastSuccess, mismatches } = require('../../src/observability/metrics');
  const user = await register();
  await topUp(user, '4.00');
  expect(await checkLedger()).toBe(true);
  expect((await reconciliationLastSuccess.get()).values[0].value).toBeGreaterThan(0);

  reconciliationLastSuccess.set(123);
  await pool.query('UPDATE wallets SET balance = balance + 1 WHERE id = $1', [user.wallet.id]);
  expect(await checkLedger()).toBe(false);
  expect((await mismatches.get()).values[0].value).toBe(1);
  expect(await checkLedger({ query: async () => { throw new Error('offline'); } })).toBe(false);
  expect((await reconciliationLastSuccess.get()).values[0].value).toBe(123);
});
