exports.up = (pgm) => {
  pgm.sql(`
    CREATE TABLE merchant_accounts (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      merchant_id UUID NOT NULL UNIQUE REFERENCES merchants(id) ON DELETE CASCADE,
      payout_method VARCHAR(40) NOT NULL,
      payout_details JSONB NOT NULL DEFAULT '{}'::jsonb,
      currency VARCHAR(3) NOT NULL DEFAULT 'USD',
      enabled BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    ALTER TABLE merchant_payments ADD COLUMN settled_at TIMESTAMPTZ;
    CREATE INDEX idx_merchant_payments_unsettled ON merchant_payments(merchant_id, currency) WHERE settled_at IS NULL;
  `);
};

exports.down = (pgm) => pgm.sql(`
  DROP INDEX IF EXISTS idx_merchant_payments_unsettled;
  ALTER TABLE merchant_payments DROP COLUMN IF EXISTS settled_at;
  DROP TABLE IF EXISTS merchant_accounts;
`);
