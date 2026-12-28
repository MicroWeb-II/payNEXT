/**
 * Adds account verification and explicit freeze flags to users and wallets,
 * plus a composite index on audit_log(actor_user_id, created_at DESC) for
 * filtered admin audit queries.
 *
 * Existing columns (users.full_name, users.role check ('user','merchant','admin'),
 * users.status, wallets.status, and append-only audit_log) are preserved so
 * existing APIs, ledger triggers, and tests stay fully compatible.
 */
exports.up = (pgm) => {
  pgm.sql(`
    ALTER TABLE users
      ADD COLUMN IF NOT EXISTS is_verified BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS is_frozen BOOLEAN NOT NULL DEFAULT FALSE;

    ALTER TABLE wallets
      ADD COLUMN IF NOT EXISTS frozen_by_user BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS is_frozen BOOLEAN NOT NULL DEFAULT FALSE;

    UPDATE users SET is_frozen = TRUE WHERE status = 'suspended' AND is_frozen = FALSE;
    UPDATE wallets SET is_frozen = TRUE WHERE status = 'frozen' AND is_frozen = FALSE;

    CREATE INDEX IF NOT EXISTS idx_audit_log_actor_created_at
      ON audit_log(actor_user_id, created_at DESC);
  `);
};

exports.down = (pgm) => {
  pgm.sql(`
    DROP INDEX IF EXISTS idx_audit_log_actor_created_at;
    ALTER TABLE wallets DROP COLUMN IF EXISTS frozen_by_user, DROP COLUMN IF EXISTS is_frozen;
    ALTER TABLE users
      DROP COLUMN IF EXISTS is_frozen,
      DROP COLUMN IF EXISTS is_verified;
  `);
};
