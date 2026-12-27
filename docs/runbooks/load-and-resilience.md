# Staging load and resilience tests

Run these checks only in the isolated staging environment during an approved
window. They create transactions and intentionally interrupt containers. Never
point the load script at production. Use synthetic accounts with no real funds
or customer data, and notify the on-call operator before starting.

## SLOs

| Indicator | Objective | Measurement |
| --- | --- | --- |
| Availability | 99.9% per calendar month | Successful readiness probes divided by scheduled probes; planned maintenance is reported separately, not silently removed. |
| Wallet read latency | p95 below 300 ms | Authenticated wallet/history API requests, measured at the service boundary. |
| Transfer latency | p95 below 500 ms | Successful transfer API requests, including database commit. |
| Error rate | Below 0.5% | Failed service requests (timeouts, 5xx and unexpected 429s) divided by all service requests; expected validation and business-decline 4xx responses are excluded. |

For the 100-user acceptance run, require zero 5xx responses as well as the
latency thresholds. The zero-5xx load-test gate is stricter than the monthly
error-rate objective. Follow [monitoring.md](monitoring.md) for dashboard and
alert interpretation.

## 100-user k6 run

Install k6 on a dedicated load-generator host, outside the staging Docker
host. Prepare 100 distinct staging users with an access token, USD wallet ID,
and a recipient wallet number for each entry. Fund the wallets before the run.
Also prepare a separate replay sender wallet funded with at least `$0.01` and
a separate recipient. Do not reuse the replay wallet among the 100 load users.
Keep the fixture outside version control; it contains bearer tokens:

```json
{
  "users": [
    { "token": "<access-token>", "walletId": "<wallet-uuid>", "recipientWalletNumber": "<wallet-number>" }
  ],
  "replay": {
    "token": "<dedicated-access-token>",
    "walletId": "<dedicated-wallet-uuid>",
    "recipientWalletNumber": "<dedicated-recipient-wallet-number>",
    "amount": "0.01"
  }
}
```

Include at least 100 entries in `users`. Confirm staging's per-IP rate limits
and the load-generator's source IP distribution are approved for this test;
the production defaults allow only 20 money requests per source IP per 15
minutes. The API also limits each user. In an isolated staging window only,
agree on a sufficient request budget for `RATE_LIMIT_MONEY_MAX` and
`RATE_LIMIT_READ_MAX` with the operator. Apply it to the staging API,
restart and confirm the settings before generating fresh tokens. Restore the
normal limits after the run. Do not weaken production limits or spoof
forwarded-IP headers. Record the settings, Git SHA and UTC times.

```sh
K6_BASE_URL=https://staging.example.com \
K6_CONFIRM_STAGING=YES \
K6_FIXTURE=/secure/path/paynext-staging-users.json \
k6 run --summary-export=staging-load-summary.json ops/load/staging.js
```

Leave `K6_DURATION`, `K6_VUS` and `PAYNEXT_LOAD_DURATION` unset for acceptance.
For a short isolated smoke run only, `PAYNEXT_LOAD_DURATION` shortens the
wallet scenario without replacing the replay scenario.

The run performs top-up, transfer, balance and history requests at 100 VUs for five
minutes, plus 100 concurrent transfers using the same idempotency key and
payload on a dedicated account. The replay check compares the sender's balance
before and after the replay burst; it must decrease by exactly one transfer.
The command fails on p95 latency breaches, an HTTP failure rate of 0.5% or
more, any 5xx response, failed endpoint status checks, or an incorrect replay
balance. Retain the k6 summary with the staging SHA and monitoring snapshots.

## Database interruption

This is destructive to in-flight requests. Confirm the staging backup is
current, capture the balances for the synthetic wallets, and run a sustained
load test before interrupting PostgreSQL. From the staging deployment host:

```sh
docker compose kill -s SIGKILL db
docker compose up -d db
docker compose ps db
docker compose exec api node scripts/reconcile-ledger.js
curl -fsS "https://${DOMAIN}/api/v1/health"
```

The database health check and API health endpoint must recover. Reconciliation
must report zero discrepancies. For any request whose outcome was ambiguous,
replay its original idempotency key and identical payload, then verify balances
and transaction history show at most one movement. Record interrupted request
IDs and confirm no debit lacks its matching ledger posting. Abort and escalate
if reconciliation fails; do not retry ambiguous operations with new keys.

## API container interruption

Capture a readiness baseline, then stop only the staging API container while
requesting `/healthz` through the public staging Caddy endpoint:

```sh
api_id=$(docker compose ps -q api)
docker stop --time 20 "$api_id"
curl -sS -o /dev/null -w '%{http_code}\n' "https://${DOMAIN}/healthz"
docker start "$api_id"
curl -fsS "https://${DOMAIN}/api/v1/health"
```

While API is stopped, requests through Caddy must return HTTP 503 after the
two-second upstream retry window; successful wallet operations must not be
reported. The Caddy error handler maps an exhausted upstream 502 to 503. After
restart, readiness must return to 200 and wallet/ledger reconciliation must
pass. Record the observed outage response and recovery time.

## Scratch restore

On the staging host, restore the latest logical backup to an isolated,
throwaway PostgreSQL container and run the same wallet-to-ledger reconciliation
used by the API:

```sh
ops/backup/verify-restore.sh
```

The command verifies the dump checksum when present, restores the schema and
data, and exits non-zero for missing required tables, stale transaction
balances, or wallet/ledger discrepancies. Record the dump filename, checksum,
row counts and reconciliation result. This drill never connects the scratch
container to the live database.