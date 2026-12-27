const config = require('../../src/config/env');
const email = require('../../src/lib/payerEmail');

test('rejects missing, malformed and reused secrets', () => {
  const original = config.payerEmailKey;
  try {
    for (const key of [undefined, 'short', 'g'.repeat(64), config.auth.jwtSecret]) {
      config.payerEmailKey = key;
      expect(() => email.checkKey()).toThrow(/PAYER_EMAIL_KEY/);
    }
  } finally {
    config.payerEmailKey = original;
  }
});

test('only the original request can read its protected payer address', () => {
  const address = 'payer@example.com';
  const sealed = email.seal(address, 'first');
  expect(email.open(sealed, 'first')).toBe(address);
  expect(() => email.open(sealed, 'second')).toThrow();
  expect(() => email.open(address, 'first')).toThrow();
  const truncated = Buffer.from(sealed.slice(3), 'base64').subarray(0, 24);
  expect(() => email.open('v1:' + truncated.toString('base64'), 'first')).toThrow();
  expect(email.lookup(' PAYER@example.com ')).toBe(email.lookup(address));
});
