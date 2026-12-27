exports.up = (pgm) => {
  pgm.sql(`
    ALTER TABLE idempotency_keys
      ADD COLUMN IF NOT EXISTS processing_token UUID NOT NULL DEFAULT gen_random_uuid();
  `);
};

exports.down = (pgm) => {
  pgm.sql('ALTER TABLE idempotency_keys DROP COLUMN IF EXISTS processing_token;');
};