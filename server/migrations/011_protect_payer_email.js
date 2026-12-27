const email = require('../src/lib/payerEmail');

// Run under the migration runner's transaction. Keep the request timestamp
// intact so this privacy migration does not extend the retention period.
exports.up = async (pgm) => {
  const { query } = pgm.db;
  await query(`
    ALTER TABLE payment_requests ALTER COLUMN payer_email TYPE text,
      ADD COLUMN payer_email_token text;
    ALTER TABLE payment_requests DISABLE TRIGGER payment_requests_set_updated_at;
    LOCK TABLE idempotency_keys IN SHARE ROW EXCLUSIVE MODE;
  `);

  let cursor = null;
  for (;;) {
    const { rows } = await query(
      `SELECT id, payer_email FROM payment_requests
        WHERE payer_email IS NOT NULL AND ($1::uuid IS NULL OR id > $1)
        ORDER BY id LIMIT 250`, [cursor],
    );
    if (!rows.length) break;
    for (const row of rows) {
      await query('UPDATE payment_requests SET payer_email = $2, payer_email_token = $3 WHERE id = $1',
        [row.id, email.seal(row.payer_email, row.id), email.lookup(row.payer_email)]);
      cursor = row.id;
    }
  }

  cursor = null;
  for (;;) {
    const { rows } = await query(
      `SELECT id, response_body FROM idempotency_keys
        WHERE ($1::uuid IS NULL OR id > $1)
          AND (response_body #>> '{data,payer_email}' IS NOT NULL
            OR response_body #>> '{data,paymentRequest,payer_email}' IS NOT NULL)
        ORDER BY id LIMIT 250`, [cursor],
    );
    if (!rows.length) break;
    for (const row of rows) {
      const protectedBody = email.mapReplay(row.response_body, email.seal);
      await query('UPDATE idempotency_keys SET response_body = $2 WHERE id = $1', [row.id, protectedBody]);
      cursor = row.id;
    }
  }

  await query(`
    ALTER TABLE payment_requests ENABLE TRIGGER payment_requests_set_updated_at;
    ALTER TABLE payment_requests ADD CONSTRAINT protected_payer_email CHECK (
      (payer_email IS NULL AND payer_email_token IS NULL) OR
      (payer_email IS NOT NULL AND payer_email_token IS NOT NULL
        AND payer_email ~ '^v1:[A-Za-z0-9+/]+=*$' AND payer_email_token ~ '^[0-9a-f]{64}$')
    );
    CREATE INDEX idx_payment_requests_payer_token ON payment_requests (payer_email_token);
  `);
};

exports.down = false;
