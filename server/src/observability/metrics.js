const client = require('prom-client');

const register = new client.Registry();
client.collectDefaultMetrics({ register, prefix: 'paynext_' });

const httpRequestsTotal = new client.Counter({
  name: 'paynext_http_requests_total',
  help: 'Total HTTP requests handled by the API',
  labelNames: ['method', 'route', 'status'],
  registers: [register],
});

const httpRequestDuration = new client.Histogram({
  name: 'paynext_http_request_duration_seconds',
  help: 'HTTP request latency in seconds',
  labelNames: ['method', 'route', 'status'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.3, 0.5, 1, 2.5, 5],
  registers: [register],
});

const moneyMovementsTotal = new client.Counter({
  name: 'paynext_money_movements_total',
  help: 'Completed money movements by type',
  labelNames: ['type'],
  registers: [register],
});

const moneyVolume = new client.Counter({
  name: 'paynext_money_volume_total',
  help: 'Committed amount in major currency units, counted once per movement',
  labelNames: ['route', 'currency'],
  registers: [register],
});

function recordMovement(type, route, { amount, currency }) {
  moneyMovementsTotal.inc({ type });
  moneyVolume.inc({ route: '/api/v1' + route, currency }, Number(amount));
}

const idempotencyLookups = new client.Counter({
  name: 'paynext_idempotency_lookups_total',
  help: 'New idempotency keys and completed replays',
  labelNames: ['result'],
  registers: [register],
});
for (const result of ['hit', 'miss']) idempotencyLookups.inc({ result }, 0);

const discrepancies = new client.Gauge({
  name: 'paynext_reconciliation_discrepancies',
  help: 'Wallet mismatches at the last successful reconciliation',
  registers: [register],
});
discrepancies.set(NaN);

const mismatches = new client.Gauge({
  name: 'paynext_reconciliation_mismatches',
  help: 'Total reconciliation mismatches (ledger diffs, negative balances, orphans, duplicate idempotency keys)',
  registers: [register],
});
mismatches.set(NaN);

const reconciliationLastSuccess = new client.Gauge({
  name: 'paynext_reconciliation_last_success_timestamp_seconds',
  help: 'Unix time of the last completed reconciliation with no mismatches',
  registers: [register],
});

function monitorPool(pool) {
  new client.Gauge({
    name: 'paynext_db_pool',
    help: 'PostgreSQL pool connections, capacity and waiting requests',
    labelNames: ['state'],
    registers: [register],
    collect() {
      this.set({ state: 'active' }, pool.totalCount - pool.idleCount);
      this.set({ state: 'idle' }, pool.idleCount);
      this.set({ state: 'waiting' }, pool.waitingCount);
      this.set({ state: 'max' }, pool.options.max);
    },
  });

  new client.Gauge({
    name: 'paynext_db_slow_queries',
    help: 'Queries currently running for more than 500 ms in this database',
    registers: [register],
    async collect() {
      try {
        const result = await pool.query(`
          SELECT count(*)::int AS slow FROM pg_stat_activity
          WHERE datname = current_database() AND state = 'active'
            AND query_start < now() - interval '500 milliseconds'
        `);
        this.set(result.rows[0].slow);
      } catch {
        this.set(NaN);
      }
    },
  });
}

function observeRequest({ method, route, status, durationSeconds }) {
  const labels = { method, route, status: String(status) };
  httpRequestsTotal.inc(labels);
  httpRequestDuration.observe(labels, durationSeconds);
}

module.exports = {
  register,
  observeRequest,
  recordMovement,
  idempotencyLookups,
  discrepancies,
  mismatches,
  reconciliationLastSuccess,
  monitorPool,
};
