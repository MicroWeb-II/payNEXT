import http from 'k6/http';
import { check, fail, sleep } from 'k6';

const baseUrl = (__ENV.K6_BASE_URL || '').replace(/\/$/, '');
const origin = /^https:\/\/([a-z0-9.-]+)(?::\d+)?$/i.exec(baseUrl);
const staging = origin && origin[1].toLowerCase().split('.').some((label) =>
  label === 'staging' || label.startsWith('staging-') || label.endsWith('-staging'));
if (__ENV.K6_CONFIRM_STAGING !== 'YES' || !staging) {
  throw new Error('Confirm an HTTPS staging origin with K6_BASE_URL and K6_CONFIRM_STAGING=YES.');
}

const recipient = __ENV.K6_RECIPIENT_WALLET;
const peak = Number(__ENV.PAYNEXT_LOAD_VUS || 100);
if (!Number.isInteger(peak) || peak < 1) throw new Error('PAYNEXT_LOAD_VUS must be a positive integer.');

export const options = {
  stages: [
    { duration: '30s', target: Math.min(20, peak) },
    { duration: '2m', target: peak },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    checks: ['rate==1'],
    http_req_failed: ['rate<0.005'],
    'http_reqs{endpoint:transfer}': ['count>0'],
    'http_req_duration{endpoint:read}': ['p(95)<300'],
    'http_req_duration{endpoint:transfer}': ['p(95)<500'],
    'http_req_duration{endpoint:auth}': ['p(95)<500'],
  },
};

function expectStatus(response, status, name) {
  if (!check(response, { [name]: (r) => r.status === status })) {
    fail(name + ' failed with HTTP ' + response.status);
  }
}

// This scheduled smoke run uses one funded synthetic account. The separate
// acceptance test uses 100 distinct wallets and a dedicated replay account.
export function setup() {
  const email = __ENV.K6_TEST_EMAIL;
  const password = __ENV.K6_TEST_PASSWORD;
  if (!email || !password || !recipient) {
    throw new Error('Set K6_TEST_EMAIL, K6_TEST_PASSWORD and K6_RECIPIENT_WALLET.');
  }
  const login = http.post(baseUrl + '/api/v1/auth/login', JSON.stringify({ email, password }), {
    headers: { 'Content-Type': 'application/json' },
    tags: { endpoint: 'auth' },
    redirects: 0,
  });
  expectStatus(login, 200, 'login');
  const token = login.json('data.token');
  if (!token) fail('Login did not return data.token.');
  return { token, runId: Date.now() };
}

export default function ({ token, runId }) {
  const headers = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
  const read = { headers, tags: { endpoint: 'read' }, redirects: 0 };
  const wallets = http.get(baseUrl + '/api/v1/wallets', read);
  expectStatus(wallets, 200, 'wallets');
  const fromWalletId = wallets.json('data.0.id');
  if (!fromWalletId) fail('The test account has no wallet.');

  const history = http.get(baseUrl + '/api/v1/history?limit=10&walletId=' + encodeURIComponent(fromWalletId), read);
  expectStatus(history, 200, 'history');

  const transfer = http.post(baseUrl + '/api/v1/transfers',
    JSON.stringify({ fromWalletId, toWalletNumber: recipient, amount: '0.01', note: 'k6 load' }),
    {
      headers: { ...headers, 'Idempotency-Key': 'k6-' + runId + '-' + __VU + '-' + __ITER },
      tags: { endpoint: 'transfer' },
      redirects: 0,
    });
  expectStatus(transfer, 201, 'transfer');
  sleep(1);
}
