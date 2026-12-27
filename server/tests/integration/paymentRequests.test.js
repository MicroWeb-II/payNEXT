const { api, register, topUp, balance } = require('../helpers/api');
const { pool, resetDatabase } = require('../helpers/db');
const { resetAll } = require('../../src/middleware/rateLimiter');

beforeEach(async () => {
  await resetDatabase();
  await resetAll();
});

afterAll(() => pool.end());

async function setup() {
  const requester = await register();
  const payer = await register();
  const outsider = await register();
  await topUp(payer, '20.00');
  const created = await api('post', '/api/v1/payment-requests').set(requester.auth).send({
    requesterWalletId: requester.wallet.id,
    payerEmail: payer.user.email.toUpperCase(),
    amount: '5.25',
    note: 'Dinner',
  });
  expect(created.status).toBe(201);
  return { requester, payer, outsider, request: created.body.data };
}

test('payer approves once; a duplicate approval is rejected', async () => {
  const { requester, payer, request } = await setup();
  const approve = () => api('post', `/api/v1/payment-requests/${request.id}/approve`).set(payer.auth).send({ fromWalletId: payer.wallet.id });

  const paid = await approve();
  expect(paid.status).toBe(200);
  expect(paid.body.data.paymentRequest.status).toBe('paid');
  expect(await balance(payer)).toBe('14.75');
  expect(await balance(requester)).toBe('5.25');

  const again = await approve();
  expect(again.status).toBe(409);
  expect(await balance(payer)).toBe('14.75');
});

test('only participants can read a request', async () => {
  const { requester, payer, outsider, request } = await setup();
  expect((await api('get', `/api/v1/payment-requests/${request.id}`).set(requester.auth)).status).toBe(200);
  expect((await api('get', `/api/v1/payment-requests/${request.id}`).set(payer.auth)).status).toBe(200);
  expect((await api('get', `/api/v1/payment-requests/${request.id}`).set(outsider.auth)).status).toBe(404);
  const list = await api('get', '/api/v1/payment-requests').set(payer.auth);
  expect(list.body.count).toBe(1);
});

test('only the requester can edit or cancel; the payer cannot change the amount', async () => {
  const { requester, payer, request } = await setup();
  expect((await api('put', `/api/v1/payment-requests/${request.id}`).set(payer.auth).send({ amount: '0.01' })).status).toBe(404);
  const edited = await api('put', `/api/v1/payment-requests/${request.id}`).set(requester.auth).send({ amount: '6.00' });
  expect(edited.status).toBe(200);
  expect(edited.body.data.amount).toBe('6.00');

  expect((await api('delete', `/api/v1/payment-requests/${request.id}`).set(payer.auth)).status).toBe(404);
  const cancelled = await api('delete', `/api/v1/payment-requests/${request.id}`).set(requester.auth);
  expect(cancelled.body.data.status).toBe('cancelled');
  const approve = await api('post', `/api/v1/payment-requests/${request.id}/approve`).set(payer.auth).send({ fromWalletId: payer.wallet.id });
  expect(approve.status).toBe(409);
});

test('payer can decline; others cannot approve or decline', async () => {
  const { payer, outsider, request } = await setup();
  const outsiderApprove = await api('post', `/api/v1/payment-requests/${request.id}/approve`)
    .set(outsider.auth).send({ fromWalletId: outsider.wallet.id });
  expect(outsiderApprove.status).toBe(404);
  expect((await api('post', `/api/v1/payment-requests/${request.id}/decline`).set(outsider.auth)).status).toBe(404);
  const declined = await api('post', `/api/v1/payment-requests/${request.id}/decline`).set(payer.auth);
  expect(declined.body.data.status).toBe('declined');
});

test('rejects requesting money from yourself and paying with an unfunded wallet', async () => {
  const requester = await register();
  const self = await api('post', '/api/v1/payment-requests').set(requester.auth).send({
    requesterWalletId: requester.wallet.id,
    payerEmail: requester.user.email,
    amount: '1.00',
  });
  expect(self.status).toBe(400);

  const payer = await register();
  const created = await api('post', '/api/v1/payment-requests').set(requester.auth).send({
    requesterWalletId: requester.wallet.id,
    payerEmail: payer.user.email,
    amount: '1.00',
  });
  const res = await api('post', `/api/v1/payment-requests/${created.body.data.id}/approve`).set(payer.auth).send({ fromWalletId: payer.wallet.id });
  expect(res.status).toBe(400);
});

test('payer email is protected in storage and in both replay response formats', async () => {
  const { requester, payer, request } = await setup();
  const create = () => api('post', '/api/v1/payment-requests').set(requester.auth)
    .set('Idempotency-Key', 'request-create-1')
    .send({ requesterWalletId: requester.wallet.id, payerEmail: payer.user.email, amount: '2.00' });
  const first = await create();
  expect(first.status).toBe(201);
  expect(first.body.data.payer_email).toBe(payer.user.email);
  expect(first.body.data).not.toHaveProperty('payer_email_token');
  expect((await create()).body).toEqual(first.body);

  const approve = () => api('post', `/api/v1/payment-requests/${request.id}/approve`).set(payer.auth)
    .set('Idempotency-Key', 'request-approve-1').send({ fromWalletId: payer.wallet.id });
  const paid = await approve();
  expect(paid.status).toBe(200);
  expect(paid.body.data.paymentRequest.payer_email).toBe(payer.user.email);
  expect((await approve()).body).toEqual(paid.body);
  expect(await balance(payer)).toBe('14.75');

  const { rows } = await pool.query('SELECT payer_email, payer_email_token FROM payment_requests');
  expect(rows).toHaveLength(2);
  expect(rows[0].payer_email).not.toBe(rows[1].payer_email);
  expect(rows[0].payer_email_token).toBe(rows[1].payer_email_token);
  expect(JSON.stringify(rows)).not.toContain(payer.user.email);
  const cached = await pool.query('SELECT response_body FROM idempotency_keys');
  expect(cached.rows).toHaveLength(2);
  expect(JSON.stringify(cached.rows)).not.toContain(payer.user.email);
  await expect(pool.query('UPDATE payment_requests SET payer_email = $1', [payer.user.email]))
    .rejects.toMatchObject({ code: '23514' });
});

test('migration protects older requests and cached responses without changing their timestamps', async () => {
  const migration = require('../../migrations/011_protect_payer_email');
  const email = require('../../src/lib/payerEmail');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Temporary tables shadow the migrated tables for this connection only.
    await client.query(`
      CREATE TEMP TABLE payment_requests (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), payer_email varchar(255),
        updated_at timestamptz DEFAULT '2025-01-01T00:00:00Z'
      );
      CREATE TRIGGER payment_requests_set_updated_at BEFORE UPDATE ON payment_requests
        FOR EACH ROW EXECUTE FUNCTION set_updated_at();
      CREATE TEMP TABLE idempotency_keys (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), response_body jsonb);
      INSERT INTO payment_requests (payer_email)
        SELECT 'payer' || n || '@example.com' FROM generate_series(1, 251) n;
      INSERT INTO idempotency_keys (response_body)
        SELECT jsonb_build_object('data', jsonb_build_object('id', id, 'payer_email', payer_email))
        FROM payment_requests;
    `);
    await migration.up({ db: { query: client.query.bind(client) } });
    const { rows } = await client.query(`
      SELECT p.*, k.response_body FROM payment_requests p
      JOIN idempotency_keys k ON (k.response_body #>> '{data,id}')::uuid = p.id
    `);
    expect(rows).toHaveLength(251);
    expect(JSON.stringify(rows)).not.toContain('@example.com');
    for (const row of rows) {
      const address = email.open(row.payer_email, row.id);
      expect(email.lookup(address)).toBe(row.payer_email_token);
      expect(email.mapReplay(row.response_body, email.open).data.payer_email).toBe(address);
      expect(row.updated_at.toISOString()).toBe('2025-01-01T00:00:00.000Z');
    }
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }
});
