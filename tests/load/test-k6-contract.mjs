// Offline contract test for tests/load/k6-wallet-flow.js using Node.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('./k6-wallet-flow.js', import.meta.url), 'utf8');
// Strip ESM imports/exports so we can execute the script body against controlled mocks.
const transformed = source
  .replace(/^import .*$/gm, '')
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
  let counterAdds = 0;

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
    Counter: class {
      add(n) {
        counterAdds += n;
      }
    },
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
        if (url.includes('/api/v1/history?walletId=w-123')) return makeResp(200, { data: [] });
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
  vm.runInContext(`${transformed}\ndefaultFn();`, sandbox);
  return { calls, checks, counterAdds };
}

// 1. Happy path: data.token extracted, history includes walletId, transfer accepts 201
const ok = runScenario({ loginBody: { data: { token: 'jwt-123' } }, transferStatus: 201 });
assert.equal(ok.counterAdds, 1, 'authenticated step counter must increment');
assert.ok(ok.calls.some((c) => c.url.includes('/api/v1/history?walletId=w-123')));
assert.ok(ok.checks.every((c) => c.res), `all checks should pass: ${JSON.stringify(ok.checks)}`);

// 2. Missing data.token must hard-fail
assert.throws(
  () => runScenario({ loginBody: { data: {} }, transferStatus: 201 }),
  /K6_FAIL:Login failed or data\.token missing/,
);

// 3. Missing credentials must fail at startup
assert.throws(
  () => runScenario({ loginBody: { data: { token: 'x' } }, transferStatus: 201, email: '' }),
  /K6_TEST_EMAIL and K6_TEST_PASSWORD are required/,
);

// 4. Transfer 200 must NOT pass (only 201 or 429 accepted)
const wrongTransfer = runScenario({ loginBody: { data: { token: 'jwt-123' } }, transferStatus: 200 });
assert.equal(wrongTransfer.checks.find((c) => c.name === 'transfer 201 or 429').res, false);

console.log('OK: k6 wallet flow contract verified (data.token, walletId history, 201 transfer, hard fails)');
