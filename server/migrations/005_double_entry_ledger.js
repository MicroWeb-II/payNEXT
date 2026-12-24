exports.up = (pgm) => {
  pgm.sql(`
    CREATE TABLE ledger_entries (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      transaction_id UUID NOT NULL,
      account_type VARCHAR(20) NOT NULL CHECK (account_type IN ('wallet', 'system', 'merchant')),
      account_id TEXT NOT NULL,
      direction VARCHAR(6) NOT NULL CHECK (direction IN ('debit', 'credit')),
      amount NUMERIC(15, 2) NOT NULL CHECK (amount > 0),
      currency VARCHAR(3) NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX idx_ledger_entries_transaction ON ledger_entries(transaction_id);
    CREATE INDEX idx_ledger_entries_account ON ledger_entries(account_type, account_id, currency);

    CREATE FUNCTION enforce_balanced_ledger_transaction() RETURNS TRIGGER AS $$
    DECLARE
      entry_count BIGINT;
      debit_total NUMERIC(15, 2);
      credit_total NUMERIC(15, 2);
      currency_count BIGINT;
    BEGIN
      SELECT COUNT(*), COUNT(DISTINCT currency),
             COALESCE(SUM(amount) FILTER (WHERE direction = 'debit'), 0),
             COALESCE(SUM(amount) FILTER (WHERE direction = 'credit'), 0)
        INTO entry_count, currency_count, debit_total, credit_total
        FROM ledger_entries
       WHERE transaction_id = NEW.transaction_id;

      IF entry_count < 2 OR currency_count <> 1 OR debit_total <> credit_total THEN
        RAISE EXCEPTION 'Ledger transaction % must have at least two entries in one currency with equal debits and credits',
          NEW.transaction_id
          USING ERRCODE = '23514';
      END IF;
      RETURN NULL;
    END;
    $$ LANGUAGE plpgsql;

    CREATE CONSTRAINT TRIGGER ledger_entries_balanced
      AFTER INSERT ON ledger_entries
      DEFERRABLE INITIALLY DEFERRED
      FOR EACH ROW EXECUTE FUNCTION enforce_balanced_ledger_transaction();

    CREATE FUNCTION prevent_ledger_entry_mutation() RETURNS TRIGGER AS $$
    BEGIN
      RAISE EXCEPTION 'ledger_entries is append-only'
        USING ERRCODE = '55000';
    END;
    $$ LANGUAGE plpgsql;

    CREATE TRIGGER ledger_entries_no_update_delete
      BEFORE UPDATE OR DELETE ON ledger_entries
      FOR EACH ROW EXECUTE FUNCTION prevent_ledger_entry_mutation();
    CREATE TRIGGER ledger_entries_no_truncate
      BEFORE TRUNCATE ON ledger_entries
      FOR EACH STATEMENT EXECUTE FUNCTION prevent_ledger_entry_mutation();
  `);
};

exports.down = (pgm) => {
  pgm.sql(`
    DROP TABLE IF EXISTS ledger_entries;
    DROP FUNCTION IF EXISTS enforce_balanced_ledger_transaction();
    DROP FUNCTION IF EXISTS prevent_ledger_entry_mutation();
  `);
};
