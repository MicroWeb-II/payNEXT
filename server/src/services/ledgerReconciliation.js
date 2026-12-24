const pool = require('../config/db');

async function reconcileLedger(db = pool) {
  const result = await db.query(`
    WITH wallet_ledger AS (
      SELECT account_id, currency,
             SUM(CASE WHEN direction = 'debit' THEN amount ELSE -amount END) AS net_flow
        FROM ledger_entries
       WHERE account_type = 'wallet'
       GROUP BY account_id, currency
    ),
    reconciled AS (
      SELECT COALESCE(w.id::text, l.account_id) AS account_id,
             COALESCE(w.currency, l.currency) AS currency,
             COALESCE(w.balance, 0)::numeric AS wallet_balance,
             COALESCE(l.net_flow, 0)::numeric AS ledger_balance,
             COALESCE(w.balance, 0)::numeric - COALESCE(l.net_flow, 0)::numeric AS difference
        FROM wallets w
        FULL OUTER JOIN wallet_ledger l
          ON l.account_id = w.id::text AND l.currency = w.currency
    )
    SELECT COUNT(*)::int AS account_count,
           COUNT(*) FILTER (WHERE difference <> 0)::int AS discrepancy_count,
           COALESCE(SUM(wallet_balance), 0)::text AS wallet_balance_total,
           COALESCE(SUM(ledger_balance), 0)::text AS ledger_balance_total,
           (
             SELECT COALESCE(json_agg(row_to_json(anomaly)), '[]'::json)
               FROM (
                 SELECT account_id, currency,
                        wallet_balance::text AS wallet_balance,
                        ledger_balance::text AS ledger_balance,
                        difference::text AS difference
                   FROM reconciled
                  WHERE difference <> 0
                  ORDER BY account_id, currency
                  LIMIT 100
               ) anomaly
           ) AS discrepancies
      FROM reconciled
  `);
  return result.rows[0];
}

module.exports = { reconcileLedger };
