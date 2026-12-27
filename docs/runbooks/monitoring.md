# Local monitoring

The service objectives are 99.9% monthly availability, wallet read p95 below
300 ms, transfer p95 below 500 ms, and a service error rate below 0.5%. The
100-user staging acceptance run additionally requires zero 5xx responses. See
[load-and-resilience.md](load-and-resilience.md) for the measurement and test
procedure.

Start with the project's local `.env` and Docker Compose setup. Set
`GRAFANA_PASSWORD` in the shell before running these commands.

```sh
docker compose -f docker-compose.yml -f docker-compose.monitoring.yml up -d --build
docker compose -f docker-compose.yml -f docker-compose.monitoring.yml ps
```

Open Grafana on port 3030 of the Docker host's loopback interface. Sign in
as `admin` with the password set above. Prometheus, Loki and Jaeger stay on
the Compose network. Use this stack with test data. It has no external
notification channel or long-term retention configuration.

* **Service** shows request throughput, p50/p95/p99 latency, 5xx rates per
  endpoint and hit/miss ratios for idempotent requests. Conflicting keys
  and requests still in progress are excluded from that ratio.
* **Database** shows checked-out, idle and maximum connections, queued
  requests and queries running longer than 500 ms at scrape time.
* **Business** shows completed movements per minute, counts by type, and
  volume per endpoint and currency. The API reconciles wallets on startup
  and hourly with `RECONCILIATION_ENABLED=true`. Inspect discrepancies with
  `docker compose exec api node scripts/reconcile-ledger.js`.
* In Grafana Explore, query Loki with `{service="paynext-api"} | json` or
  search Jaeger for `paynext-caddy` to see the API and PostgreSQL spans.

Prometheus scrapes every 15 seconds. Use `ALERTS{alertstate="firing"}` in
Explore to see active alerts. An API error rate above 0.5%, wallet-read p95
above 300 ms, or transfer p95 above 500 ms must persist for five minutes.
Pool usage above 80%, a nonzero discrepancy count and failed readiness checks
alert at the next evaluation.

## Check readiness and shutdown

On a disposable local stack, request `/healthz` through Caddy and confirm
HTTP 200 with `database: ok`. Stop the database and repeat the request.
Expect HTTP 503 and a firing `ReadinessFailed` alert. Restart the database
and confirm readiness recovers. The public `/metrics` path should return 404.

```sh
api=$(docker compose ps -q api)
docker stop --timeout 20 "$api"
docker inspect --format '{{.State.ExitCode}}' "$api"
docker logs --tail 5 "$api"
docker start "$api"
```

Check for exit code 0 and the log message
`HTTP server closed and database pool drained`.

## External Uptime Monitoring & Alert Routing

External synthetic checks live in
[`ops/monitoring/uptime-monitors.yml`](../../ops/monitoring/uptime-monitors.yml)
and Alertmanager routing lives in
[`ops/monitoring/alertmanager.yml`](../../ops/monitoring/alertmanager.yml):

- **`paynext-liveness`**: `GET https://<domain>/healthz` every 60 seconds (expects HTTP 200).
- **`paynext-api-readiness`**: `GET https://<domain>/api/v1/health` every 60 seconds (expects HTTP 200 and `"database":"ok"`).
- **Routing**:
  - `ReadinessFailed`, `LedgerDiscrepancy`, and `ReconciliationMismatches` route immediately to PagerDuty (`pagerduty-oncall`).
  - Latency/error-rate/pool warnings route to Slack `#paynext-alerts` (`slack-alerts`).
- **Credentials**: Store `UPTIMEROBOT_API_KEY`, `PAGERDUTY_ROUTING_KEY`, `SLACK_ALERTS_WEBHOOK_URL`, and `ONCALL_ALERT_EMAIL` in your secret manager or CI environment — never commit real tokens.
- See [on-call.md](on-call.md) for escalation timelines and shift handoff.
