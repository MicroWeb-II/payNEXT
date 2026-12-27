# Chaos Testing Runbook

Run chaos experiments **only** on the isolated staging host during an approved
window (`CHAOS_CONFIRM_STAGING=YES`). Never run against production.

## Experiments

| Script | Fault Injected | Pass Criteria |
| --- | --- | --- |
| `tests/chaos/api-failure.sh` | Stops the `api` container | Caddy returns `503` (not `502`); after restart `/api/v1/health` is `200` and reconciliation exits `0` |
| `tests/chaos/db-latency-failure.sh` | Pauses PostgreSQL container | Readiness fails (`503`/timeout); after unpause DB reports `ok` and reconciliation exits `0` |
| `tests/chaos/caddy-reload-failure.sh` | Supplies invalid Caddyfile syntax | `caddy validate` exits non-zero before reload, leaving the live proxy unaffected |

## Example

```bash
CHAOS_CONFIRM_STAGING=YES DOMAIN=staging.example.com ./tests/chaos/api-failure.sh
CHAOS_CONFIRM_STAGING=YES DOMAIN=staging.example.com ./tests/chaos/db-latency-failure.sh
./tests/chaos/caddy-reload-failure.sh
```

See [load-and-resilience.md](load-and-resilience.md) for backup restore drills
and recording requirements.
