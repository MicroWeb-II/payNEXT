const pool = require('../src/config/db');
const logger = require('../src/observability/logger');
const { checkLedger } = require('../src/services/ledgerReconciliation');

async function run() {
  try {
    if (!(await checkLedger())) process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

run().catch((error) => {
  logger.fatal({ err: error, event: 'ledger_reconciliation_shutdown_failed' }, 'Ledger reconciliation shutdown failed');
  process.exitCode = 1;
});
