const path = require('path');
const { runner } = require('node-pg-migrate');
const { builtInLoaders } = require('node-pg-migrate/migrationLoader');
const pool = require('./config/db');
const logger = require('./observability/logger');
const payerEmail = require('./lib/payerEmail');

// Some development databases already ran the same opening entries as 007.
// Keep their recorded order without rewriting history or posting a second time.
async function loadMigrations(client, files) {
  const migrations = await builtInLoaders.default(files);
  const oldName = '007_ledger_opening_balances';
  const applied = await client.query('SELECT 1 FROM pgmigrations WHERE name = $1', [oldName]);
  if (applied.rowCount) {
    const opening = migrations.find((m) => path.basename(m.id) === '009_ledger_opening_balances.js');
    opening.id = path.join(path.dirname(opening.id), oldName + '.js');
  }
  // Early dev databases ran the verification migration before email protection.
  // Preserve that history and apply both the missing protection and the 012 additions.
  const legacy = '011_rbac_verification_and_freeze';
  const prior = await client.query('SELECT 1 FROM pgmigrations WHERE name = $1', [legacy]);
  if (prior.rowCount) {
    const protection = migrations.find((m) => path.basename(m.id) === '011_protect_payer_email.js');
    // The runner sorts by filename after loading. Keep the old 011 first on this path.
    protection.id = path.join(path.dirname(protection.id), '012_protect_payer_email.js');
    const verification = migrations.find((m) => path.basename(m.id) === '012_rbac_verification_and_freeze.js');
    migrations.push({ ...verification, id: path.join(path.dirname(verification.id), legacy + '.js') });
  }
  return migrations;
}

/**
 * Apply pending versioned migrations. node-pg-migrate takes an advisory lock,
 * so concurrent API replicas starting together cannot race each other.
 */
async function migrate() {
  payerEmail.checkKey();
  const client = await pool.connect();
  try {
    const applied = await runner({
      dbClient: client,
      dir: path.resolve(__dirname, '../migrations'),
      migrationLoaderStrategies: [
        { extensions: ['.js'], loader: (files) => loadMigrations(client, files) },
        { extensions: ['.sql'], loader: 'legacySql' },
      ],
      direction: 'up',
      migrationsTable: 'pgmigrations',
      log: (message) => logger.info({ component: 'migrations' }, message),
    });
    // A lost or accidentally changed key must not silently hide pending requests.
    const sample = await client.query('SELECT id, payer_email FROM payment_requests WHERE payer_email IS NOT NULL LIMIT 1');
    if (sample.rowCount) payerEmail.open(sample.rows[0].payer_email, sample.rows[0].id);
    return applied;
  } finally {
    client.release();
  }
}

if (require.main === module) {
  migrate()
    .then(() => pool.end())
    .catch(async (error) => {
      logger.fatal({ err: error }, 'Database migration failed');
      await pool.end();
      process.exitCode = 1;
    });
}

module.exports = migrate;
