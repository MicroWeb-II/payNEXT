exports.up = (pgm) => {
  pgm.sql(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_idempotency_keys_unique
      ON idempotency_keys(idempotency_key, user_id, endpoint);
    ALTER TABLE idempotency_keys
      ADD CONSTRAINT idempotency_keys_request_hash_check
      CHECK (request_hash ~ '^[0-9a-f]{64}$');

    CREATE FUNCTION prevent_idempotency_identity_change() RETURNS TRIGGER AS $$
    BEGIN
      IF NEW.idempotency_key IS DISTINCT FROM OLD.idempotency_key
         OR NEW.user_id IS DISTINCT FROM OLD.user_id
         OR NEW.endpoint IS DISTINCT FROM OLD.endpoint
         OR NEW.request_hash IS DISTINCT FROM OLD.request_hash THEN
        RAISE EXCEPTION 'An idempotency key scope and payload hash are immutable'
          USING ERRCODE = '55000';
      END IF;
      RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;

    CREATE TRIGGER idempotency_keys_identity_immutable
      BEFORE UPDATE ON idempotency_keys
      FOR EACH ROW EXECUTE FUNCTION prevent_idempotency_identity_change();
  `);
};

exports.down = (pgm) => {
  pgm.sql(`
    DROP TRIGGER IF EXISTS idempotency_keys_identity_immutable ON idempotency_keys;
    DROP FUNCTION IF EXISTS prevent_idempotency_identity_change();
    ALTER TABLE idempotency_keys DROP CONSTRAINT IF EXISTS idempotency_keys_request_hash_check;
  `);
};
