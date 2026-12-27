import http from 'k6/http';
import { check, fail } from 'k6';
import { Counter } from 'k6/metrics';

const baseUrl = __ENV.K6_BASE_URL;
const fixturePath = __ENV.K6_FIXTURE;
const confirmStaging = __ENV.K6_CONFIRM_STAGING;

if (!baseUrl || !/^https:\/\/[^/]+$/i.test(baseUrl)) {
  throw new Error('Set K6_BASE_URL to the HTTPS origin of staging, without a path.');
}
const hostname = baseUrl.slice('https://'.length).split(':')[0].toLowerCase();
if (!hostname.split('.').some((label) => label === 'staging' || label.startsWith('staging-') || label.endsWith('-staging'))) {
  throw new Error('K6_BASE_URL must use a hostname with a staging label.');
}
if (confirmStaging !== 'YES') {
  throw new Error('Set K6_CONFIRM_STAGING=YES after confirming this is the approved staging target.');
}
if (!fixturePath) {
  throw new Error('Set K6_FIXTURE to a local JSON file containing prepared staging test users.');
}

const fixture = JSON.parse(open(fixturePath));
if (!Array.isArray(fixture.users) || fixture.users.length < 100) {
  throw new Error('K6_FIXTURE must contain at least 100 load users.');
}
if (fixture.users.some((user) => !user.token || !user.walletId || !user.recipientWalletNumber)) {
  throw new Error('Every load user must include a token, walletId and recipientWalletNumber.');
}
const loadWalletIds = new Set(fixture.users.map((user) => user.walletId));
if (loadWalletIds.size < 100) {
  throw new Error('K6_FIXTURE must use 100 distinct load wallets.');
}
if (!fixture.replay || !fixture.replay.token || !fixture.replay.walletId || !fixture.replay.recipientWalletNumber) {
  throw new Error('K6_FIXTURE must contain a dedicated replay user and recipient.');
}
if (loadWalletIds.has(fixture.replay.walletId)) {
  throw new Error('The idempotency replay wallet must be separate from the load wallets.');
}

const serverErrors = new Counter('paynext_http_5xx');
const replaySuccesses = new Counter('paynext_idempotency_successes');
const runId = `load-${Date.now()}`;

export const options = {
  scenarios: {
    wallet_load: {
      executor: 'constant-vus',
      vus: 100,
      duration: __ENV.PAYNEXT_LOAD_DURATION || '5m',
      exec: 'walletFlow',
    },
    idempotency_replay: {
      executor: 'per-vu-iterations',
      vus: 100,
      iterations: 1,
      maxDuration: '2m',
      exec: 'replayTransfer',
    },
  },
  thresholds: {
    'http_req_duration{operation:wallet_read}': ['p(95)<300'],
    'http_req_duration{operation:transfer}': ['p(95)<500'],
    http_req_failed: ['rate<0.005'],
    paynext_http_5xx: ['count==0'],
    paynext_idempotency_successes: ['count>=1'],
    checks: ['rate==1'],
  },
};

function apiUrl(path) {
  return `${baseUrl}/api/v1${path}`;
}

function authParams(token, operation, extraHeaders = {}) {
  return {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...extraHeaders,
    },
    tags: { operation },
  };
}

function expectStatus(response, expected, name) {
  if (response.status >= 500) serverErrors.add(1, { operation: name });
  return check(response, { [`${name} returned ${expected}`]: (res) => res.status === expected });
}

function getBalance(user) {
  const response = http.get(
    apiUrl(`/wallets/${user.walletId}/balance`),
    authParams(user.token, 'setup_read'),
  );
  if (response.status >= 500) serverErrors.add(1, { operation: 'setup_read' });
  if (response.status !== 200) return null;
  return Number(JSON.parse(response.body).data.balance);
}

function sendReplay(replay, key) {
  return http.post(
    apiUrl('/transfers'),
    JSON.stringify({
      fromWalletId: replay.walletId,
      toWalletNumber: replay.recipientWalletNumber,
      amount: replay.amount || '0.01',
    }),
    {
      ...authParams(replay.token, 'idempotency_replay', { 'Idempotency-Key': key }),
      responseCallback: http.expectedStatuses(201, 409),
    },
  );
}

export function setup() {
  const balance = getBalance(fixture.replay);
  if (balance === null || !Number.isFinite(balance)) fail('Could not read the replay wallet baseline balance.');
  if (balance < Number(fixture.replay.amount || '0.01')) fail('Replay wallet must be funded for one transfer.');
  return {
    replayStartBalance: balance,
    replayKey: `${runId}-same-transfer-key`,
    replayAmount: Number(fixture.replay.amount || '0.01'),
  };
}

export function walletFlow() {
  const user = fixture.users[(__VU - 1) % fixture.users.length];
  if (!user.token || !user.walletId || !user.recipientWalletNumber) {
    fail(`Load fixture entry for VU ${__VU} is missing token or wallet details.`);
  }
  const operationKey = `${runId}-${__VU}-${__ITER}`;

  const topUp = http.post(
    apiUrl(`/wallets/${user.walletId}/top-up`),
    JSON.stringify({ amount: '0.01' }),
    authParams(user.token, 'top_up', { 'Idempotency-Key': `${operationKey}-topup` }),
  );
  expectStatus(topUp, 201, 'top_up');

  const transfer = http.post(
    apiUrl('/transfers'),
    JSON.stringify({ fromWalletId: user.walletId, toWalletNumber: user.recipientWalletNumber, amount: '0.01' }),
    authParams(user.token, 'transfer', { 'Idempotency-Key': `${operationKey}-transfer` }),
  );
  expectStatus(transfer, 201, 'transfer');

  const balance = http.get(
    apiUrl(`/wallets/${user.walletId}/balance`),
    authParams(user.token, 'wallet_read'),
  );
  expectStatus(balance, 200, 'wallet_read');

  const history = http.get(
    apiUrl(`/history?walletId=${encodeURIComponent(user.walletId)}&limit=10`),
    authParams(user.token, 'wallet_read'),
  );
  expectStatus(history, 200, 'wallet_read');
}

export function replayTransfer(data) {
  const response = sendReplay(fixture.replay, data.replayKey);
  if (response.status >= 500) serverErrors.add(1, { operation: 'idempotency_replay' });
  if (response.status === 201) replaySuccesses.add(1);
  check(response, {
    'concurrent replay is accepted or reports in-progress': (res) => [201, 409].includes(res.status),
  });
}

export function teardown(data) {
  const completedReplay = sendReplay(fixture.replay, data.replayKey);
  if (completedReplay.status >= 500) serverErrors.add(1, { operation: 'idempotency_replay' });
  check(completedReplay, { 'completed idempotency replay returns original success': (res) => res.status === 201 });

  const endBalance = getBalance(fixture.replay);
  const expectedBalance = Math.round((data.replayStartBalance - data.replayAmount) * 100);
  const actualBalance = endBalance === null ? NaN : Math.round(endBalance * 100);
  check(actualBalance, {
    '100 concurrent replays debited the wallet exactly once': (value) => value === expectedBalance,
  });
}