exports.up = (pgm) => {
  pgm.sql(`
    LOCK TABLE wallets IN SHARE ROW EXCLUSIVE MODE;

    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1
          FROM wallets w
          JOIN ledger_entries le
            ON le.account_type = 'wallet'
           AND le.account_id = w.id::text
         WHERE le.currency <> w.currency
      ) THEN
        RAISE EXCEPTION 'Cannot seed ledger opening balances: wallet ledger currency does not match the wallet currency'
          USING ERRCODE = '23514';
      END IF;

      IF EXISTS (
        SELECT 1
          FROM wallets w
          LEFT JOIN ledger_entries le
            ON le.account_type = 'wallet'
           AND le.account_id = w.id::text
           AND le.currency = w.currency
         GROUP BY w.id, w.balance
        HAVING w.balance - COALESCE(
          SUM(CASE WHEN le.direction = 'debit' THEN le.amount ELSE -le.amount END),
          0
        ) < 0
      ) THEN
        RAISE EXCEPTION 'Cannot seed ledger opening balances: existing wallet ledger flow exceeds the wallet balance'
          USING ERRCODE = '23514';
      END IF;
    END $$;

    WITH wallet_openings AS MATERIALIZED (
      SELECT w.id AS wallet_id,
             gen_random_uuid() AS transaction_id,
             w.currency,
             w.balance - COALESCE(
               SUM(CASE WHEN le.direction = 'debit' THEN le.amount ELSE -le.amount END),
               0
             ) AS opening_balance
        FROM wallets w
        LEFT JOIN ledger_entries le
          ON le.account_type = 'wallet'
         AND le.account_id = w.id::text
         AND le.currency = w.currency
       GROUP BY w.id, w.balance, w.currency
      HAVING w.balance - COALESCE(
        SUM(CASE WHEN le.direction = 'debit' THEN le.amount ELSE -le.amount END),
        0
      ) > 0
    )
    INSERT INTO ledger_entries (transaction_id, account_type, account_id, direction, amount, currency)
    SELECT transaction_id, 'wallet', wallet_id::text, 'debit', opening_balance, currency
      FROM wallet_openings
    UNION ALL
    SELECT transaction_id, 'system', 'opening-balance-equity', 'credit', opening_balance, currency
      FROM wallet_openings;
  `);
};

exports.down = () => {
  // Opening balances are immutable financial records and cannot be reversed safely.
};
