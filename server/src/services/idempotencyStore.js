/**
 * Persistent idempotency key store.
 *
 * A key is scoped to (user, endpoint). The first request claims the key with a
 * null response; once the handler responds, the status and body are stored and
 * any replay within the TTL receives the stored response. Reusing a key with a
 * different payload is rejected as a conflict.
 */
const crypto = require('crypto');
const email = require('../lib/payerEmail');
const pool = require('../config/db');
const config = require('../config/env');

const TTL_MS = config.idempotency.ttlHours * 60 * 60 * 1000;
const TRANSFER_PROCESSING_RECOVERY_MS = 5_000;
const TRANSFER_ENDPOINT = '/api/v1/transfers/';

function stableStringify(value) {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value);
}

function createRequestHash(req) {
  return crypto
    .createHash('sha256')
    .update(`${req.method}\n${req.originalUrl}\n${stableStringify(req.body || {})}`)
    .digest('hex');
}

function isExpired(record, now = Date.now()) {
  return now - new Date(record.created_at).getTime() > TTL_MS;
}

/**
 * Claim a key. Resolves to one of:
 *   { state: 'new' }                         - caller should process the request
 *   { state: 'replay', status, body }        - return the stored response
 *   { state: 'conflict' }                    - same key, different payload
 *   { state: 'processing' }                  - the original request is in flight
 */
async function begin(userId, key, endpoint, requestHash) {
  const inserted = await pool.query(
    `INSERT INTO idempotency_keys (idempotency_key, user_id, endpoint, request_hash)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (idempotency_key, user_id, endpoint) DO NOTHING
     RETURNING id, processing_token`,
    [key, userId, endpoint, requestHash],
  );
  if (inserted.rowCount) {
    return { state: 'new', id: inserted.rows[0].id, processingToken: inserted.rows[0].processing_token };
  }

  const existing = await pool.query(
    `SELECT id, request_hash, response_status, response_body, created_at, updated_at, processing_token
     FROM idempotency_keys
     WHERE user_id = $1 AND idempotency_key = $2 AND endpoint = $3`,
    [userId, key, endpoint],
  );
  const record = existing.rows[0];
  if (!record) return { state: 'processing' };

  if (isExpired(record)) {
    const expired = await pool.query(
      `DELETE FROM idempotency_keys
       WHERE user_id = $1 AND idempotency_key = $2 AND endpoint = $3
         AND created_at < NOW() - ($4::int * INTERVAL '1 hour')
       RETURNING id`,
      [userId, key, endpoint, config.idempotency.ttlHours],
    );
    if (!expired.rowCount) return { state: 'processing' };

    const reclaimed = await pool.query(
      `INSERT INTO idempotency_keys (idempotency_key, user_id, endpoint, request_hash)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (idempotency_key, user_id, endpoint) DO NOTHING
       RETURNING id, processing_token`,
      [key, userId, endpoint, requestHash],
    );
    return reclaimed.rowCount
      ? { state: 'new', id: reclaimed.rows[0].id, processingToken: reclaimed.rows[0].processing_token }
      : { state: 'processing' };
  }

  if (String(record.request_hash).trim() !== requestHash) return { state: 'conflict' };
  if (record.response_status !== null && record.response_status !== undefined) {
    return { state: 'replay', status: record.response_status, body: email.mapReplay(record.response_body, email.open) };
  }

  if (endpoint === TRANSFER_ENDPOINT || endpoint === '/api/wallet/transfer') {
    const reclaimed = await pool.query(
      `UPDATE idempotency_keys
          SET processing_token = gen_random_uuid()
        WHERE id = $1 AND processing_token = $2 AND response_status IS NULL
          AND updated_at <= NOW() - ($3::int * INTERVAL '1 millisecond')
      RETURNING id, processing_token`,
      [record.id, record.processing_token, TRANSFER_PROCESSING_RECOVERY_MS],
    );
    if (reclaimed.rowCount) {
      return {
        state: 'new',
        id: reclaimed.rows[0].id,
        processingToken: reclaimed.rows[0].processing_token,
      };
    }
    const ageMs = Date.now() - new Date(record.updated_at).getTime();
    return {
      state: 'processing',
      retryAfter: Math.max(1, Math.ceil((TRANSFER_PROCESSING_RECOVERY_MS - ageMs) / 1000)),
    };
  }

  return { state: 'processing' };
}

async function complete(userId, key, endpoint, status, body, claim) {
  await pool.query(
    `UPDATE idempotency_keys SET response_status = $3, response_body = $4
     WHERE id = $1 AND processing_token = $2 AND response_status IS NULL`,
    [claim.id, claim.processingToken, status, JSON.stringify(email.mapReplay(body, email.seal))],
  );
}

async function completeInTransaction(client, claim, status, body) {
  const result = await client.query(
    `UPDATE idempotency_keys SET response_status = $3, response_body = $4
     WHERE id = $1 AND processing_token = $2 AND response_status IS NULL
     RETURNING id`,
    [claim.id, claim.processingToken, status, JSON.stringify(email.mapReplay(body, email.seal))],
  );
  return result.rowCount === 1;
}

/** Release a claimed key so the client may retry (used after server errors). */
async function remove(userId, key, endpoint, claim) {
  await pool.query(
    'DELETE FROM idempotency_keys WHERE id = $1 AND processing_token = $2 AND response_status IS NULL',
    [claim.id, claim.processingToken],
  );
}

async function purgeExpired() {
  const r = await pool.query(
    'DELETE FROM idempotency_keys WHERE created_at < NOW() - ($1::int * INTERVAL \'1 hour\')',
    [config.idempotency.ttlHours],
  );
  return r.rowCount;
}

module.exports = {
  TTL_MS,
  stableStringify,
  createRequestHash,
  isExpired,
  begin,
  complete,
  completeInTransaction,
  remove,
  purgeExpired,
  TRANSFER_PROCESSING_RECOVERY_MS,
};
