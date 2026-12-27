import http from 'k6/http';
import { check, fail, sleep } from 'k6';
import { Counter } from 'k6/metrics';

// Safety guard: refuse to run against anything except an explicitly confirmed staging URL.
if (__ENV.K6_CONFIRM_STAGING !== 'YES') {
  throw new Error('Set K6_CONFIRM_STAGING=YES and point K6_BASE_URL at staging only.');
}

const BASE_URL = (__ENV.K6_BASE_URL || '').replace(/\/$/, '');
if (!BASE_URL) {
  throw new Error('K6_BASE_URL is required (e.g. https://staging.example.com).');
}

const TEST_EMAIL = __ENV.K6_TEST_EMAIL || '';
const TEST_PASSWORD = __ENV.K6_TEST_PASSWORD || '';
const RECIPIENT_WALLET = __ENV.K6_RECIPIENT_WALLET || '';

if (!TEST_EMAIL || !TEST_PASSWORD) {
  throw new Error('K6_TEST_EMAIL and K6_TEST_PASSWORD are required so authenticated steps execute.');
}

export const authenticatedStepsCompleted = new Counter('paynext_auth_steps_completed');

export const options = {
  stages: [
    { duration: '30s', target: Number(__ENV.K6_VUS || 20) },
    { duration: '2m', target: Number(__ENV.K6_VUS || 100) },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.005'], // < 0.5% error rate
    paynext_auth_steps_completed: ['count>0'],
    checks: ['rate==1'],
    'http_req_duration{endpoint:read}': ['p(95)<300'],
    'http_req_duration{endpoint:transfer}': ['p(95)<500'],
    'http_req_duration{endpoint:auth}': ['p(95)<500'],
  },
};

export default function () {
  // 1. Readiness probe
  const health = http.get(`${BASE_URL}/api/v1/health`, { tags: { endpoint: 'read' } });
  check(health, { 'health 200': (r) => r.status === 200 });

  // 2. Auth login — API returns { success, message, data: { token, user, ... } }
  const login = http.post(
    `${BASE_URL}/api/v1/auth/login`,
    JSON.stringify({ email: TEST_EMAIL, password: TEST_PASSWORD }),
    { headers: { 'Content-Type': 'application/json' }, tags: { endpoint: 'auth' } },
  );
  const loginOk = check(login, { 'login 200': (r) => r.status === 200 });
  const token = login.json('data.token');
  check(login, { 'login returns data.token': () => Boolean(token) });
  if (!loginOk || !token) {
    fail('Login failed or data.token missing from response; refusing to skip authenticated steps.');
  }

  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  // 3. List wallets and select walletId for history & transfer
  const wallets = http.get(`${BASE_URL}/api/v1/wallets`, { headers, tags: { endpoint: 'read' } });
  const walletsOk = check(wallets, { 'wallets 200': (r) => r.status === 200 });
  const fromWalletId = wallets.json('data.0.id');
  check(wallets, { 'wallet id present': () => Boolean(fromWalletId) });
  if (!walletsOk || !fromWalletId) {
    fail('Unable to obtain walletId from GET /api/v1/wallets.');
  }

  // 4. Transaction history requires walletId or walletNumber
  const history = http.get(
    `${BASE_URL}/api/v1/history?walletId=${encodeURIComponent(fromWalletId)}&limit=10`,
    { headers, tags: { endpoint: 'read' } },
  );
  check(history, { 'history 200': (r) => r.status === 200 });

  // 5. Idempotent transfer (API returns HTTP 201 on creation, or 429 when rate-limited)
  if (RECIPIENT_WALLET) {
    const key = `k6-${__VU}-${__ITER}-${Date.now()}`;
    const transfer = http.post(
      `${BASE_URL}/api/v1/transfers`,
      JSON.stringify({
        fromWalletId,
        toWalletNumber: RECIPIENT_WALLET,
        amount: '0.01',
        note: 'k6 load',
      }),
      { headers: { ...headers, 'Idempotency-Key': key }, tags: { endpoint: 'transfer' } },
    );
    check(transfer, { 'transfer 201 or 429': (r) => r.status === 201 || r.status === 429 });
  }

  authenticatedStepsCompleted.add(1);
  sleep(1);
}
