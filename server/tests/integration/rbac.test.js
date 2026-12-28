const { api, register, registerAdmin, topUp, balance, uniqueEmail } = require('../helpers/api');
const { pool, resetDatabase } = require('../helpers/db');
const { resetAll } = require('../../src/middleware/rateLimiter');
const { assertAdminSeedConfig, bootstrapAdmin } = require('../../src/services/bootstrapAdmin');

beforeEach(async () => {
  await resetDatabase();
  await resetAll();
});

afterAll(() => pool.end());

test('user cannot escalate role, is_verified, or is_frozen via registration', async () => {
  const res = await api('post', '/api/v1/auth/register').send({
    email: uniqueEmail('escalate'),
    password: 'Password123',
    fullName: 'Regular User',
    role: 'admin',
    is_verified: true,
    is_frozen: false,
  });
  expect(res.status).toBe(201);
  expect(res.body.data.user.role).toBe('user');
  expect(res.body.data.user.is_verified).toBe(false);
  expect(res.body.data.user.is_frozen).toBe(false);

  const me = await api('get', '/api/me').set('Authorization', `Bearer ${res.body.data.token}`);
  expect(me.status).toBe(200);
  expect(me.body.data.role).toBe('user');
  expect(me.body.data.is_verified).toBe(false);
  expect(me.body.data.wallet.id).toBe(res.body.data.wallet.id);
});

test('unverified user cannot add money; admin verify unlocks add-money', async () => {
  const admin = await registerAdmin();
  const user = await register();

  const v1Blocked = await api('post', `/api/v1/wallets/${user.wallet.id}/top-up`)
    .set(user.auth)
    .send({ amount: '10.00' });
  expect(v1Blocked.status).toBe(403);
  expect(v1Blocked.body.error).toBe('Account not verified. Complete verification to add money.');

  const aliasBlocked = await api('post', '/api/wallet/add-money')
    .set(user.auth)
    .send({ amount: '10.00' });
  expect(aliasBlocked.status).toBe(403);
  expect(aliasBlocked.body.error).toBe('Account not verified. Complete verification to add money.');

  const verify = await api('post', `/api/admin/users/${user.user.id}/verify`).set(admin.auth);
  expect(verify.status).toBe(200);
  expect(verify.body.data.is_verified).toBe(true);

  const added = await api('post', '/api/wallet/add-money').set(user.auth).send({ amount: '15.00' });
  expect(added.status).toBe(201);
  expect(await balance(user)).toBe('15.00');

  const audit = await pool.query("SELECT action, actor_user_id FROM audit_log WHERE action = 'user_verify'");
  expect(audit.rows[0]).toMatchObject({ action: 'user_verify', actor_user_id: admin.user.id });
});

test('frozen user cannot access API or send/receive transfers until unfrozen', async () => {
  const admin = await registerAdmin();
  const sender = await register();
  const recipient = await register();
  await topUp(sender, '20.00');
  await topUp(recipient, '5.00');

  const frozen = await api('post', `/api/admin/users/${sender.user.id}/freeze`)
    .set(admin.auth)
    .send({ reason: 'Suspicious activity' });
  expect(frozen.status).toBe(200);
  expect(frozen.body.data.user.is_frozen).toBe(true);
  expect(frozen.body.data.wallets.every((w) => w.is_frozen && w.status === 'frozen')).toBe(true);

  // Frozen sender blocked from auth + transfer.
  expect((await api('post', '/api/wallet/transfer')
    .set(sender.auth)
    .send({ toWalletNumber: recipient.wallet.wallet_number, amount: '5.00' })).status).toBe(403);

  // Recipient cannot send money into a frozen user's wallet.
  expect((await api('post', '/api/wallet/transfer')
    .set(recipient.auth)
    .send({ toWalletNumber: sender.wallet.wallet_number, amount: '1.00' })).status).toBe(409);

  // Unfreeze restores access and wallet status.
  const unfrozen = await api('post', `/api/admin/users/${sender.user.id}/unfreeze`)
    .set(admin.auth)
    .send({ reason: 'Cleared review' });
  expect(unfrozen.status).toBe(200);
  expect(unfrozen.body.data.user.is_frozen).toBe(false);

  const tx = await api('post', '/api/wallet/transfer')
    .set(sender.auth)
    .send({ toWalletNumber: recipient.wallet.wallet_number, amount: '5.00' });
  expect(tx.status).toBe(201);
  expect(await balance(sender)).toBe('15.00');
  expect(await balance(recipient)).toBe('10.00');
});

test('transfer rejects zero, negative, and insufficient balance without leaking other users transactions', async () => {
  const alice = await register();
  const bob = await register();
  await topUp(alice, '5.00');

  expect((await api('post', '/api/wallet/transfer')
    .set(alice.auth)
    .send({ toWalletNumber: bob.wallet.wallet_number, amount: '0.00' })).status).toBe(400);
  expect((await api('post', '/api/wallet/transfer')
    .set(alice.auth)
    .send({ toWalletNumber: bob.wallet.wallet_number, amount: '-2.00' })).status).toBe(400);
  expect((await api('post', '/api/wallet/transfer')
    .set(alice.auth)
    .send({ toWalletNumber: bob.wallet.wallet_number, amount: '50.00' })).status).toBe(400);
  expect(await balance(alice)).toBe('5.00');
  expect(await balance(bob)).toBe('0.00');

  const bobHistory = await api('get', '/api/wallet/transactions').set(bob.auth);
  expect(bobHistory.status).toBe(200);
  expect(bobHistory.body.count).toBe(0);
  expect((await api('get', `/api/wallet/transactions?walletId=${alice.wallet.id}`).set(bob.auth)).status).toBe(404);
});

test('non-admin cannot call admin routes', async () => {
  const user = await register();
  for (const [method, url, body] of [
    ['get', '/api/admin/users'],
    ['post', `/api/admin/users/${user.user.id}/freeze`, { reason: 'Nope' }],
    ['post', `/api/admin/users/${user.user.id}/verify`],
    ['post', `/api/admin/wallets/${user.wallet.id}/adjust`, { amount: '1.00', reason: 'Nope' }],
    ['get', '/api/admin/audit-logs'],
    ['post', '/api/admin/admins', { name: 'Bad', email: uniqueEmail('badadmin'), password: 'Password123' }],
    ['delete', `/api/admin/admins/${user.user.id}`],
  ]) {
    const req = api(method, url).set(user.auth);
    const res = body ? await req.send(body) : await req;
    expect(res.status).toBe(403);
  }
});

test('admin can signed-adjust balance, filter audit logs, create and demote admins safely', async () => {
  const admin = await registerAdmin();
  const user = await register();

  const plus = await api('post', `/api/admin/wallets/${user.wallet.id}/adjust`)
    .set(admin.auth)
    .send({ amount: '10.00', reason: 'Initial credit' });
  expect(plus.status).toBe(201);
  expect(await balance(user)).toBe('10.00');

  const minus = await api('post', `/api/admin/wallets/${user.wallet.id}/adjust`)
    .set(admin.auth)
    .send({ amount: '-4.00', reason: 'Fee correction' });
  expect(minus.status).toBe(201);
  expect(await balance(user)).toBe('6.00');

  // Cannot demote the last remaining admin (and cannot demote self).
  expect((await api('delete', `/api/admin/admins/${admin.user.id}`).set(admin.auth)).status).toBe(400);

  // Weak password & duplicate email rejected.
  const newAdminEmail = uniqueEmail('secondadmin');
  expect((await api('post', '/api/admin/admins')
    .set(admin.auth)
    .send({ name: 'Second Admin', email: newAdminEmail, password: 'weak' })).status).toBe(400);

  const created = await api('post', '/api/admin/admins')
    .set(admin.auth)
    .send({ name: 'Second Admin', email: newAdminEmail, password: 'Password123' });
  expect(created.status).toBe(201);
  expect(created.body.data.user.role).toBe('admin');
  expect(created.body.data.user.is_verified).toBe(true);

  expect((await api('post', '/api/admin/admins')
    .set(admin.auth)
    .send({ name: 'Dup Admin', email: newAdminEmail, password: 'Password123' })).status).toBe(409);

  // Demote the second admin.
  const secondId = created.body.data.user.id;
  const demoted = await api('delete', `/api/admin/admins/${secondId}`).set(admin.auth);
  expect(demoted.status).toBe(200);
  expect(demoted.body.data.role).toBe('user');

  // Filtered audit logs return admin mutations only.
  const filtered = await api('get', `/api/admin/audit-logs?actor_id=${admin.user.id}&action=admin_create`)
    .set(admin.auth);
  expect(filtered.status).toBe(200);
  expect(filtered.body.count).toBe(1);
  expect(filtered.body.data[0].entity_id).toBe(secondId);

  const userList = await api('get', '/api/admin/users?limit=10&offset=0').set(admin.auth);
  expect(userList.status).toBe(200);
  expect(userList.body.total).toBeGreaterThanOrEqual(3);
  const foundUser = userList.body.data.find((u) => u.id === user.user.id);
  expect(foundUser.balance).toBe('6.00');
});

test('bootstrapAdmin fails fast when env vars are missing and seeds idempotently', async () => {
  expect(() => assertAdminSeedConfig({ name: '', password: '' })).toThrow(/ADMIN_NAME/);
  expect(() => assertAdminSeedConfig({ name: 'Admin', password: 'weak' })).toThrow(/ADMIN_PASSWORD/);

  const seed = { name: 'Root Admin', email: uniqueEmail('rootadmin'), password: 'RootPassword123' };
  const first = await bootstrapAdmin(seed);
  expect(first.created).toBe(true);
  expect(first.user.role).toBe('admin');
  expect(first.user.is_verified).toBe(true);

  const second = await bootstrapAdmin(seed);
  expect(second.created).toBe(false);
  expect(second.user.id).toBe(first.user.id);
});

test('account freeze preserves individual wallet holds and separate currency balances', async () => {
  const admin = await registerAdmin();
  const user = await register();
  const second = await api('post', '/api/v1/wallets').set(user.auth).send({ currency: 'BDT' });
  expect(second.status).toBe(201);
  const hold = (id, action) => api('post', `/api/v1/admin/wallets/${id}/${action}`)
    .set(admin.auth).send({ reason: 'Separate wallet hold' });
  const account = (action) => api('post', `/api/v1/admin/users/${user.user.id}/${action}`).set(admin.auth);
  expect((await hold(user.wallet.id, 'freeze')).status).toBe(200);
  expect((await account('freeze')).status).toBe(200);
  expect((await hold(second.body.data.id, 'unfreeze')).status).toBe(409);
  expect((await account('unfreeze')).status).toBe(200);
  const result = await api('get', '/api/v1/admin/users').set(admin.auth);
  const owner = result.body.data.find((row) => row.id === user.user.id);
  expect(owner.balance).toBeNull();
  expect(owner.wallets).toEqual(expect.arrayContaining([
    expect.objectContaining({ id: user.wallet.id, status: 'frozen' }),
    expect.objectContaining({ id: second.body.data.id, status: 'active' }),
  ]));
});

test('bootstrap never promotes an existing ordinary user', async () => {
  const { user } = await register();
  await expect(bootstrapAdmin({ name: 'Local Admin', email: user.email, password: require('crypto').randomUUID() + 'a1' }))
    .rejects.toThrow('non-admin');
});
