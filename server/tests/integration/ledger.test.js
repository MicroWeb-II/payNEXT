const { api, register, topUp } = require('../helpers/api');
const { pool, resetDatabase } = require('../helpers/db');
const { resetAll } = require('../../src/middleware/rateLimiter');

beforeEach(async () => {
  await resetDatabase();
  await resetAll();
});

afterAll(() => pool.end());

async function ledgerEntries(transactionId) {
  const result = await pool.query(
    `SELECT account_type, account_id, direction, amount::text, currency
     FROM ledger_entries WHERE transaction_id = $1 ORDER BY direction, account_type, account_id`,
    [transactionId],
  );
  return result.rows;
}

test('top-ups, withdrawals, and transfers post balanced entries', async () => {
  const sender = await register();
  const recipient = await register();
  const topUpResult = await topUp(sender, '10.00');
  const topUpTransaction = topUpResult.transaction;
  expect(await ledgerEntries(topUpTransaction.id)).toEqual([
    expect.objectContaining({ account_type: 'system', direction: 'credit', amount: '10.00', currency: 'USD' }),
    expect.objectContaining({ account_type: 'wallet', account_id: sender.wallet.id, direction: 'debit', amount: '10.00', currency: 'USD' }),
  ]);

  const withdrawalResponse = await api('post', `/api/v1/wallets/${sender.wallet.id}/withdraw`)
    .set(sender.auth).send({ amount: '1.00' });
  expect(withdrawalResponse.status).toBe(201);
  expect(await ledgerEntries(withdrawalResponse.body.data.transaction.id)).toEqual([
    expect.objectContaining({ account_type: 'wallet', account_id: sender.wallet.id, direction: 'credit', amount: '1.00', currency: 'USD' }),
    expect.objectContaining({ account_type: 'system', direction: 'debit', amount: '1.00', currency: 'USD' }),
  ]);

  const transferResponse = await api('post', '/api/v1/transfers')
    .set(sender.auth)
    .send({
      fromWalletId: sender.wallet.id,
      toWalletNumber: recipient.wallet.wallet_number,
      amount: '2.00',
    });
  expect(transferResponse.status).toBe(201);
  expect(await ledgerEntries(transferResponse.body.data.transfer.id)).toEqual([
    expect.objectContaining({ account_type: 'wallet', account_id: sender.wallet.id, direction: 'credit', amount: '2.00', currency: 'USD' }),
    expect.objectContaining({ account_type: 'wallet', account_id: recipient.wallet.id, direction: 'debit', amount: '2.00', currency: 'USD' }),
  ]);
});

test('the database rejects unbalanced and mutated ledger entries', async () => {
  const user = await register();
  await topUp(user, '1.00');
  const existing = await pool.query('SELECT id, transaction_id, account_type, account_id, direction, amount, currency FROM ledger_entries LIMIT 1');
  await expect(pool.query(
    `INSERT INTO ledger_entries (transaction_id, account_type, account_id, direction, amount, currency)
     VALUES (gen_random_uuid(), 'wallet', $1, 'debit', 1.00, 'USD')`,
    [user.wallet.id],
  )).rejects.toMatchObject({ code: '23514' });
  await expect(pool.query('UPDATE ledger_entries SET amount = amount WHERE id = $1', [existing.rows[0].id]))
    .rejects.toMatchObject({ code: '55000' });
});
