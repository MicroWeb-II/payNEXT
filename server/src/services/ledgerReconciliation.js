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
    ),
    negative_wallets AS (
      SELECT COUNT(*)::int AS cnt FROM wallets WHERE balance < 0
    ),
    orphan_ledger AS (
      SELECT COUNT(*)::int AS cnt
        FROM ledger_entries l
       WHERE l.account_type = 'wallet'
         AND NOT EXISTS (SELECT 1 FROM wallets w WHERE w.id::text = l.account_id)
    ),
    duplicate_idempotency AS (
      SELECT COUNT(*)::int AS cnt
        FROM (
          SELECT idempotency_key, user_id, endpoint
            FROM idempotency_keys
           GROUP BY idempotency_key, user_id, endpoint
          HAVING COUNT(*) > 1
        ) dup
    )
    SELECT COUNT(*)::int AS account_count,
           COUNT(*) FILTER (WHERE difference <> 0)::int AS discrepancy_count,
           (SELECT cnt FROM negative_wallets) AS negative_balance_count,
           (SELECT cnt FROM orphan_ledger) AS orphan_ledger_count,
           (SELECT cnt FROM duplicate_idempotency) AS duplicate_idempotency_count,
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

async function checkLedger(db = pool) {
  const metrics = require('../observability/metrics');
  const logger = require('../observability/logger');
  try {
    const report = await reconcileLedger(db);
    const total = report.discrepancy_count + report.negative_balance_count +
      report.orphan_ledger_count + report.duplicate_idempotency_count;
    metrics.discrepancies.set(report.discrepancy_count);
    metrics.mismatches.set(total);
    if (total) {
      logger.error({ event: 'ledger_reconciliation_discrepancy', total, ...report }, 'Ledger reconciliation discrepancy');
      return false;
    }
    metrics.reconciliationLastSuccess.setToCurrentTime();
    logger.info({ event: 'ledger_reconciliation_ok', account_count: report.account_count, discrepancy_count: 0, totalMismatches: 0 }, 'Ledger reconciliation completed');
    return true;
  } catch (err) {
    logger.error({ err, event: 'ledger_reconciliation_failed' }, 'Ledger reconciliation failed');
    return false;
  }
}

module.exports = { reconcileLedger, checkLedger };
