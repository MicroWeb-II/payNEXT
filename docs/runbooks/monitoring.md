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
as `admin` with the password set above. Prometheus, Alertmanager, Loki and Jaeger stay on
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

## Staging reconciliation evidence

After deploying the verified images, set the Grafana and alert credentials
described here and start the overlays from the staging deployment directory.
Use an approved window as this can recreate the API and Caddy containers.

```sh
docker compose -f docker-compose.yml -f docker-compose.monitoring.yml \
  -f docker-compose.alerts.yml up -d --no-build
docker compose logs --since 24h --timestamps api | grep 'ledger_reconciliation_'
```

Check that every hour of the full window has a successful run with zero
mismatches. Investigate missing hours, failures and discrepancies. Use Loki
for rotated logs. Save timestamps and the deployed SHA. A manual run or a
single green metric cannot establish 24 hours of coverage. Recheck overlays
after deployments and restart the observation window after drills.

If `METRICS_TOKEN` is set, the overlay passes it to Prometheus. Verify
the API target is up and the dashboard has data.
The staging overlay targets `api:3000`. In production use a private scrape
target for the current blue or green slot, verify it after each switch, and
configure the [production collectors](secrets-management.md). Keep the
public metrics route blocked.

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

Prometheus sends alerts to `alertmanager:9093` on the Compose network.
The default local receiver sends no notifications. To enable delivery on an
approved monitoring host, inject `SLACK_ALERTS_WEBHOOK_URL` and
`PAGERDUTY_ROUTING_KEY` into the shell from the secret manager. Compose
mounts them under `/run/secrets` for Alertmanager only.

```sh
docker compose -f docker-compose.yml -f docker-compose.monitoring.yml \
  -f docker-compose.alerts.yml up -d alertmanager prometheus
```

The [routing configuration](../../ops/monitoring/alertmanager.yml) sends
readiness failures and reconciliation alerts to PagerDuty. Other alerts
go to Slack in `#paynext-alerts`. During an approved test window, confirm
both a test notification and its resolution with the [on-call team](on-call.md).
Record the receipt times before signing off.

Configure the external provider using the [uptime monitor settings](../../ops/monitoring/uptime-monitors.yml).
Set the deployment hostname and actual contact IDs there. Verify that
`/healthz` is checked every minute and that `/api/v1/health` reports
`"database":"ok"`. Starting the local stack does not provision external checks.
