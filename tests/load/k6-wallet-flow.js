import http from 'k6/http';
import { check, sleep } from 'k6';

// Safety guard: refuse to run against anything except an explicitly confirmed staging URL.
if (__ENV.K6_CONFIRM_STAGING !== 'YES') {
  throw new Error('Set K6_CONFIRM_STAGING=YES and point K6_BASE_URL at staging only.');
}

const BASE_URL = (__ENV.K6_BASE_URL || '').replace(/\/$/, '');
if (!BASE_URL) {
  throw new Error('K6_BASE_URL is required (e.g. https://staging.example.com).');
}

export const options = {
  stages: [
    { duration: '30s', target: Number(__ENV.K6_VUS || 20) },
    { duration: '2m', target: Number(__ENV.K6_VUS || 100) },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.005'], // < 0.5% error rate
    'http_req_duration{endpoint:read}': ['p(95)<300'],
    'http_req_duration{endpoint:transfer}': ['p(95)<500'],
    'http_req_duration{endpoint:auth}': ['p(95)<500'],
  },
};

export default function () {
  const email = __ENV.K6_TEST_EMAIL || '';
  const password = __ENV.K6_TEST_PASSWORD || '';
  const recipient = __ENV.K6_RECIPIENT_WALLET || '';

  // 1. Readiness probe
  const health = http.get(`${BASE_URL}/api/v1/health`, { tags: { endpoint: 'read' } });
  check(health, { 'health 200': (r) => r.status === 200 });

  if (!email || !password) {
    sleep(1);
    return;
  }

  // 2. Auth login
  const login = http.post(
    `${BASE_URL}/api/v1/auth/login`,
    JSON.stringify({ email, password }),
    { headers: { 'Content-Type': 'application/json' }, tags: { endpoint: 'auth' } },
  );
  check(login, { 'login 200': (r) => r.status === 200 });
  const token = login.json('token') || login.json('data.accessToken') || login.json('accessToken');
  if (!token) {
    sleep(1);
    return;
  }

  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  // 3. List wallets & history
  const wallets = http.get(`${BASE_URL}/api/v1/wallets`, { headers, tags: { endpoint: 'read' } });
  check(wallets, { 'wallets 200': (r) => r.status === 200 });

  const history = http.get(`${BASE_URL}/api/v1/history?limit=10`, {
    headers,
    tags: { endpoint: 'read' },
  });
  check(history, { 'history 200': (r) => r.status === 200 });

  // 4. Optional idempotent transfer when recipient wallet is provided
  const fromWalletId = wallets.json('data.0.id') || wallets.json('wallets.0.id');
  if (fromWalletId && recipient) {
    const key = `k6-${__VU}-${__ITER}-${Date.now()}`;
    const transfer = http.post(
      `${BASE_URL}/api/v1/transfers`,
      JSON.stringify({ fromWalletId, toWalletNumber: recipient, amount: 0.01, note: 'k6 load' }),
      { headers: { ...headers, 'Idempotency-Key': key }, tags: { endpoint: 'transfer' } },
    );
    check(transfer, { 'transfer 200 or 429': (r) => r.status === 200 || r.status === 429 });
  }

  sleep(1);
}
