const pool = require('../src/config/db');
const logger = require('../src/observability/logger');
const { reconcileLedger } = require('../src/services/ledgerReconciliation');

async function run() {
  try {
    const report = await reconcileLedger();
    const totalMismatches =
      (report.discrepancy_count || 0) +
      (report.negative_balance_count || 0) +
      (report.orphan_ledger_count || 0) +
      (report.duplicate_idempotency_count || 0);
    if (totalMismatches > 0) {
      logger.error({ event: 'ledger_reconciliation_discrepancy', totalMismatches, ...report }, 'Ledger reconciliation discrepancy detected');
      process.exitCode = 1;
    } else {
      logger.info({ event: 'ledger_reconciliation_ok', ...report }, 'Ledger reconciliation completed');
    }
  } catch (error) {
    logger.error({ err: error, event: 'ledger_reconciliation_failed' }, 'Ledger reconciliation failed');
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

run().catch((error) => {
  logger.fatal({ err: error, event: 'ledger_reconciliation_shutdown_failed' }, 'Ledger reconciliation shutdown failed');
  process.exitCode = 1;
});
