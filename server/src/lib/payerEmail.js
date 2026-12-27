const { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } = require('node:crypto');
const config = require('../config/env');

// The same root key must survive restarts and restores. Use separate keys for
// authenticated storage and indexed equality lookups.
function checkKey() {
  const key = config.payerEmailKey;
  if (!/^[0-9a-f]{64}$/i.test(key || '') || key === config.auth.jwtSecret) {
    throw new Error('PAYER_EMAIL_KEY must be a separate 32-byte hex secret');
  }
}

function derive(purpose) {
  checkKey();
  return hkdfSync('sha256', Buffer.from(config.payerEmailKey, 'hex'), 'paynext/payer-email/v1', purpose, 32);
}

function lookup(email) {
  return createHmac('sha256', derive('lookup')).update(email.trim().toLowerCase()).digest('hex');
}

function seal(email, id) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', derive('storage'), nonce, { authTagLength: 16 });
  cipher.setAAD(Buffer.from(id));
  const encrypted = Buffer.concat([cipher.update(email, 'utf8'), cipher.final()]);
  return 'v1:' + Buffer.concat([nonce, cipher.getAuthTag(), encrypted]).toString('base64');
}

function open(value, id) {
  if (!value.startsWith('v1:')) throw new Error('Unsupported payer email format');
  const bytes = Buffer.from(value.slice(3), 'base64');
  const cipher = createDecipheriv('aes-256-gcm', derive('storage'), bytes.subarray(0, 12), { authTagLength: 16 });
  cipher.setAAD(Buffer.from(id));
  cipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]).toString('utf8');
}

// Creation and approval have different response envelopes. Preserve the API
// response while protecting the copy stored for idempotent retries.
function mapReplay(body, transform) {
  const data = body?.data;
  const row = data?.paymentRequest || data;
  if (!row?.payer_email) return body;
  const updated = { ...row, payer_email: transform(row.payer_email, row.id) };
  return { ...body, data: data.paymentRequest ? { ...data, paymentRequest: updated } : updated };
}

module.exports = { checkKey, lookup, seal, open, mapReplay };
