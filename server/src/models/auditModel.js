const pool = require('../config/db');

const INSERT_SQL = `
  INSERT INTO audit_log (actor_user_id, action, entity_type, entity_id, metadata, ip, user_agent, request_id)
  VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`;

function params({ actorUserId, action, entityType, entityId, metadata, ip, userAgent, requestId }) {
  return [
    actorUserId || null,
    action,
    entityType || null,
    entityId || null,
    JSON.stringify(metadata || {}),
    ip ? String(ip).slice(0, 45) : null,
    userAgent ? String(userAgent).slice(0, 512) : null,
    requestId || null,
  ];
}

/** Request-derived audit fields: who, from where, and which request. */
function contextFrom(req) {
  return {
    actorUserId: req.user?.sub || null,
    ip: req.ip,
    userAgent: req.get ? req.get('user-agent') : req.headers?.['user-agent'],
    requestId: req.id,
  };
}

/**
 * Append an entry to the audit log.
 *
 * Pass a transaction `client` for money movements: the entry is then written
 * atomically with the ledger change, and a failure rolls the movement back.
 * Without a client the write is still required: callers must not report a
 * completed action if its audit record could not be persisted.
 */
async function log(entry, client) {
  if (client) {
    await client.query(INSERT_SQL, params(entry));
    return;
  }
  await pool.query(INSERT_SQL, params(entry));
}

async function list({ limit = 50, offset = 0, action, actorId, from, to }) {
  const r = await pool.query(
    `SELECT id, actor_user_id, action, entity_type, entity_id, metadata, ip, user_agent, request_id, created_at
     FROM audit_log
     WHERE ($3::text IS NULL OR action = $3)
       AND ($4::uuid IS NULL OR actor_user_id = $4)
       AND ($5::timestamptz IS NULL OR created_at >= $5)
       AND ($6::timestamptz IS NULL OR created_at <= $6)
     ORDER BY created_at DESC
     LIMIT $1 OFFSET $2`,
    [limit, offset, action || null, actorId || null, from || null, to || null],
  );
  return r.rows;
}

async function count({ action, actorId, from, to }) {
  const r = await pool.query(
    `SELECT COUNT(*)::int AS total
     FROM audit_log
     WHERE ($1::text IS NULL OR action = $1)
       AND ($2::uuid IS NULL OR actor_user_id = $2)
       AND ($3::timestamptz IS NULL OR created_at >= $3)
       AND ($4::timestamptz IS NULL OR created_at <= $4)`,
    [action || null, actorId || null, from || null, to || null],
  );
  return r.rows[0].total;
}

module.exports = { log, list, count, contextFrom };
