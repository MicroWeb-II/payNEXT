const { api, registerVerified, register, topUp, balance } = require('../helpers/api');
const { pool, resetDatabase } = require('../helpers/db');
const { resetAll } = require('../../src/middleware/rateLimiter');
const idempotencyStore = require('../../src/services/idempotencyStore');

beforeEach(async () => {
  await resetDatabase();
  await resetAll();
});

afterAll(() => pool.end());

test('same key and payload returns the stored response without moving money twice', async () => {
  const sender = await register();
  const recipient = await register();
  await topUp(sender, '10.00');
  const send = (amount) => api('post', '/api/v1/transfers')
    .set(sender.auth)
    .set('Idempotency-Key', 'transfer-key-0001')
    .send({ fromWalletId: sender.wallet.id, toWalletNumber: recipient.wallet.wallet_number, amount });

  const first = await send('4.00');
  const second = await send('4.00');
  expect(first.status).toBe(201);
  expect(second.status).toBe(201);
  expect(second.body).toEqual(first.body);
  expect(await balance(sender)).toBe('6.00');

  const different = await send('5.00');
  expect(different.status).toBe(409);
  expect(await balance(sender)).toBe('6.00');
});

test('concurrent requests with one key move money once', async () => {
  const user = await registerVerified();
  const results = await Promise.all(
    Array.from({ length: 5 }, () =>
      api('post', `/api/v1/wallets/${user.wallet.id}/top-up`)
        .set(user.auth)
        .set('Idempotency-Key', 'concurrent-top-up-1')
        .send({ amount: '1.00' })),
  );
  expect(results.filter((r) => r.status === 201).length).toBeGreaterThanOrEqual(1);
  expect(results.every((r) => [201, 409].includes(r.status))).toBe(true);
  expect(await balance(user)).toBe('1.00');
});

test('a stale uncommitted transfer claim can be retried and replayed once', async () => {
  const sender = await register();
  const recipient = await register();
  await topUp(sender, '10.00');
  const key = 'recovered-transfer-01';
  const body = {
    fromWalletId: sender.wallet.id,
    toWalletNumber: recipient.wallet.wallet_number,
    amount: '4.00',
  };
  const endpoint = '/api/v1/transfers/';
  const requestHash = idempotencyStore.createRequestHash({
    method: 'POST',
    originalUrl: endpoint,
    body,
  });
  await pool.query(
    `INSERT INTO idempotency_keys (idempotency_key, user_id, endpoint, request_hash, updated_at)
     VALUES ($1, $2, $3, $4, NOW() - INTERVAL '1 minute')`,
    [key, sender.user.id, endpoint, requestHash],
  );

  const send = () => api('post', endpoint).set(sender.auth).set('Idempotency-Key', key).send(body);
  const first = await send();
  const replay = await send();
  expect(first.status).toBe(201);
  expect(replay.status).toBe(201);
  expect(replay.headers['idempotent-replayed']).toBe('true');
  expect(replay.body).toEqual(first.body);
  expect(await balance(sender)).toBe('6.00');
});

test('keys are scoped per user and per endpoint', async () => {
  const a = await registerVerified();
  const b = await registerVerified();
  const key = 'shared-key-value-01';
  const r1 = await api('post', `/api/v1/wallets/${a.wallet.id}/top-up`).set(a.auth).set('Idempotency-Key', key).send({ amount: '1.00' });
  const r2 = await api('post', `/api/v1/wallets/${b.wallet.id}/top-up`).set(b.auth).set('Idempotency-Key', key).send({ amount: '1.00' });
  expect([r1.status, r2.status]).toEqual([201, 201]);
});

test('the database enforces scoped key uniqueness and immutable payload hashes', async () => {
  const user = await register();
  const parameters = ['database-key-0001', user.user.id, '/api/v1/transfers', 'a'.repeat(64)];
  await pool.query(
    `INSERT INTO idempotency_keys (idempotency_key, user_id, endpoint, request_hash)
     VALUES ($1, $2, $3, $4)`,
    parameters,
  );
  await expect(pool.query(
    `INSERT INTO idempotency_keys (idempotency_key, user_id, endpoint, request_hash)
     VALUES ($1, $2, $3, $4)`,
    [...parameters.slice(0, 3), 'b'.repeat(64)],
  )).rejects.toMatchObject({ code: '23505' });
  await expect(pool.query(
    `INSERT INTO idempotency_keys (idempotency_key, user_id, endpoint, request_hash)
     VALUES ('invalid-hash-key-01', $1, $2, 'invalid')`,
    parameters.slice(1, 3),
  )).rejects.toMatchObject({ code: '23514' });
  const stored = await pool.query(
    `SELECT id FROM idempotency_keys
     WHERE idempotency_key = $1 AND user_id = $2 AND endpoint = $3`,
    parameters.slice(0, 3),
  );
  await expect(pool.query(
    'UPDATE idempotency_keys SET request_hash = $2 WHERE id = $1',
    [stored.rows[0].id, 'b'.repeat(64)],
  )).rejects.toMatchObject({ code: '55000' });
});

test('client errors are stored and replayed; malformed keys are rejected', async () => {
  const user = await registerVerified();
  const withdraw = () => api('post', `/api/v1/wallets/${user.wallet.id}/withdraw`)
    .set(user.auth).set('Idempotency-Key', 'withdraw-key-0001').send({ amount: '5.00' });
  expect((await withdraw()).status).toBe(400);
  const replay = await withdraw();
  expect(replay.status).toBe(400);
  expect(replay.headers['idempotent-replayed']).toBe('true');

  const bad = await api('post', `/api/v1/wallets/${user.wallet.id}/top-up`).set(user.auth).set('Idempotency-Key', 'short').send({ amount: '1.00' });
  expect(bad.status).toBe(400);
});

test('expired keys can be reused', async () => {
  const user = await registerVerified();
  const send = () => api('post', `/api/v1/wallets/${user.wallet.id}/top-up`).set(user.auth).set('Idempotency-Key', 'expiring-key-0001').send({ amount: '1.00' });
  await send();
  await pool.query("UPDATE idempotency_keys SET created_at = NOW() - INTERVAL '25 hours'");
  const again = await send();
  expect(again.status).toBe(201);
  expect(again.headers['idempotent-replayed']).toBeUndefined();
  expect(await balance(user)).toBe('2.00');
});

test('replays count as hits without doubling the top-up volume', async () => {
  const { register: metrics } = require('../../src/observability/metrics');
  metrics.resetMetrics();
  const user = await registerVerified();
  const pay = () => api('post', `/api/v1/wallets/${user.wallet.id}/top-up`)
    .set(user.auth).set('Idempotency-Key', 'metrics-test').send({ amount: '2.50' });
  expect((await pay()).status).toBe(201);
  expect((await pay()).headers['idempotent-replayed']).toBe('true');
  const text = await metrics.metrics();
  expect(text).toContain('paynext_money_volume_total{route="/api/v1/wallets/:id/top-up",currency="USD"} 2.5');
  expect(text).toContain('paynext_idempotency_lookups_total{result="hit"} 1');
  expect(text).toContain('paynext_idempotency_lookups_total{result="miss"} 1');
});

test('a dropped transaction connection rolls back and the pool recovers', async () => {
  const { withTransaction, debit } = require('../../src/services/moneyService');
  const user = await register();
  await topUp(user, '7.50');

  await expect(withTransaction(async (client) => {
    await debit(client, user.wallet.id, '1.00');
    const pending = client.query('SELECT pg_sleep(1)');
    client.connection.stream.destroy();
    await pending;
  })).rejects.toThrow(/connection terminated/i);

  expect(await balance(user)).toBe('7.50');
  await topUp(user, '1.00');
  expect(await balance(user)).toBe('8.50');
});
