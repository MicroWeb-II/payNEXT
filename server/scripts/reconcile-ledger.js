const pool = require('../src/config/db');
const logger = require('../src/observability/logger');
const { reconcileLedger } = require('../src/services/ledgerReconciliation');

async function run() {
  try {
    const report = await reconcileLedger();
    if (report.discrepancy_count > 0) {
      logger.error({ event: 'ledger_reconciliation_discrepancy', ...report }, 'Ledger reconciliation discrepancy detected');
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
