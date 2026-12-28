const pool = require('../config/db');

const PUBLIC_COLUMNS = 'id, email, full_name, phone, role, status, is_verified, is_frozen, created_at, updated_at';

async function findByEmail(email, db = pool) {
  const r = await db.query('SELECT * FROM users WHERE email = $1', [email]);
  return r.rows[0];
}

async function findById(id, db = pool) {
  const r = await db.query(`SELECT ${PUBLIC_COLUMNS} FROM users WHERE id = $1`, [id]);
  return r.rows[0];
}

async function create({ email, passwordHash, fullName, phone, role = 'user', isVerified = false }, db = pool) {
  const r = await db.query(
    `INSERT INTO users (email, password_hash, full_name, phone, role, is_verified)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING ${PUBLIC_COLUMNS}`,
    [email, passwordHash, fullName, phone || null, role, Boolean(isVerified)],
  );
  return r.rows[0];
}

async function findAll({ limit = 100, offset = 0 } = {}) {
  const r = await pool.query(
    `SELECT ${PUBLIC_COLUMNS} FROM users ORDER BY created_at DESC LIMIT $1 OFFSET $2`,
    [limit, offset],
  );
  return r.rows;
}

async function findAllWithBalances({ limit = 50, offset = 0 } = {}) {
  const r = await pool.query(
    `SELECT u.id, u.email, u.full_name, u.phone, u.role, u.status, u.is_verified, u.is_frozen,
            u.created_at, u.updated_at,
            CASE WHEN COUNT(DISTINCT w.currency) <= 1
                 THEN COALESCE(SUM(w.balance), 0)::numeric(15, 2) END AS balance,
            COALESCE(
              JSON_AGG(
                JSON_BUILD_OBJECT(
                  'id', w.id,
                  'wallet_number', w.wallet_number,
                  'currency', w.currency,
                  'balance', w.balance::text,
                  'status', w.status,
                  'is_frozen', w.is_frozen
                )
                ORDER BY w.created_at, w.id
              ) FILTER (WHERE w.id IS NOT NULL),
              '[]'::json
            ) AS wallets
     FROM users u
     LEFT JOIN wallets w ON w.user_id = u.id
     GROUP BY u.id
     ORDER BY u.created_at DESC
     LIMIT $1 OFFSET $2`,
    [limit, offset],
  );
  return r.rows;
}

async function countAll() {
  const r = await pool.query('SELECT COUNT(*)::int AS total FROM users');
  return r.rows[0].total;
}

async function lockById(client, id) {
  const r = await client.query(`SELECT ${PUBLIC_COLUMNS} FROM users WHERE id = $1 FOR UPDATE`, [id]);
  return r.rows[0];
}

async function updateRole(client, id, role) {
  const r = await client.query(
    `UPDATE users SET role = $2 WHERE id = $1 RETURNING ${PUBLIC_COLUMNS}`,
    [id, role],
  );
  return r.rows[0];
}

async function setVerified(client, id, isVerified) {
  const r = await client.query(
    `UPDATE users SET is_verified = $2 WHERE id = $1 RETURNING ${PUBLIC_COLUMNS}`,
    [id, Boolean(isVerified)],
  );
  return r.rows[0];
}

async function setFrozen(client, id, isFrozen) {
  const r = await client.query(
    `UPDATE users SET is_frozen = $2 WHERE id = $1 RETURNING ${PUBLIC_COLUMNS}`,
    [id, Boolean(isFrozen)],
  );
  return r.rows[0];
}

module.exports = {
  findByEmail,
  findById,
  create,
  findAll,
  findAllWithBalances,
  countAll,
  lockById,
  updateRole,
  setVerified,
  setFrozen,
};
