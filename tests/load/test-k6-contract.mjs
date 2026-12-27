// Offline contract test for tests/load/k6-wallet-flow.js using Node.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('./k6-wallet-flow.js', import.meta.url), 'utf8');
// Strip ESM imports/exports so we can execute the script body against controlled mocks.
const transformed = source
  .replace(/^import .*$/gm, '')
  .replace(/export function setup/, 'function setup')
  .replace(/export const /g, 'const ')
  .replace(/export default function/, 'function defaultFn');

function makeResp(status, body) {
  return {
    status,
    json(path) {
      return path.split('.').reduce((acc, part) => (acc == null ? undefined : acc[part]), body);
    },
  };
}

function runScenario({ loginBody, transferStatus, email = 'u@test.local', password = 'secret' }) {
  const calls = [];
  const checks = [];

  const sandbox = {
    __ENV: {
      K6_CONFIRM_STAGING: 'YES',
      K6_BASE_URL: 'https://staging.test',
      K6_TEST_EMAIL: email,
      K6_TEST_PASSWORD: password,
      K6_RECIPIENT_WALLET: 'PAYNX-000001',
    },
    __VU: 1,
    __ITER: 1,
    Date,
    Number,
    Boolean,
    encodeURIComponent,
    JSON,
    sleep: () => {},
    fail: (msg) => {
      throw new Error(`K6_FAIL:${msg}`);
    },
    check: (resp, rules) => {
      let ok = true;
      for (const [name, fn] of Object.entries(rules)) {
        const res = Boolean(fn(resp));
        checks.push({ name, res });
        if (!res) ok = false;
      }
      return ok;
    },
    http: {
      get: (url, opts) => {
        calls.push({ method: 'GET', url, opts });
        if (url.endsWith('/api/v1/health')) return makeResp(200, { success: true });
        if (url.endsWith('/api/v1/wallets')) return makeResp(200, { data: [{ id: 'w-123' }] });
        if (url.includes('/api/v1/history?') && new URL(url).searchParams.get('walletId') === 'w-123') return makeResp(200, { data: [] });
        return makeResp(400, { success: false });
      },
      post: (url, body, opts) => {
        calls.push({ method: 'POST', url, body, opts });
        if (url.endsWith('/api/v1/auth/login')) return makeResp(200, loginBody);
        if (url.endsWith('/api/v1/transfers')) return makeResp(transferStatus, { success: true });
        return makeResp(500, {});
      },
    },
  };

  vm.createContext(sandbox);
  vm.runInContext(`${transformed}\ndefaultFn(setup());`, sandbox);
  return { calls, checks };
}

const loginBody = { data: { token: 'jwt-123' } };
const ok = runScenario({ loginBody, transferStatus: 201 });
assert.ok(ok.checks.every((c) => c.res));
const history = ok.calls.find(c => c.url.includes('/api/v1/history?'));
assert.equal(new URL(history.url).searchParams.get('walletId'), 'w-123');
const transfer = ok.calls.find(c => c.url.endsWith('/api/v1/transfers'));
assert.equal(transfer.opts.headers.Authorization, 'Bearer ' + loginBody.data.token);
assert.ok(transfer.opts.headers['Idempotency-Key']);
assert.equal(JSON.parse(transfer.body).fromWalletId, 'w-123');
assert.throws(() => runScenario({ loginBody: { data: {} } }), /Login did not return data\.token/);
assert.throws(() => runScenario({ email: '' }), /K6_TEST_EMAIL/);
for (const transferStatus of [200, 429]) {
  assert.throws(() => runScenario({ loginBody, transferStatus }), /transfer failed/);
}
console.log('Wallet flow contract passed');
