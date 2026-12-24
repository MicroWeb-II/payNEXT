const path = require('path');
const { runner } = require('node-pg-migrate');
const { builtInLoaders } = require('node-pg-migrate/migrationLoader');
const pool = require('./config/db');
const logger = require('./observability/logger');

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
  return migrations;
}

/**
 * Apply pending versioned migrations. node-pg-migrate takes an advisory lock,
 * so concurrent API replicas starting together cannot race each other.
 */
async function migrate() {
  const client = await pool.connect();
  try {
    return await runner({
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
