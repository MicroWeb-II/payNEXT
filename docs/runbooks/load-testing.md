# Load Testing Runbook

Run load tests **only** against staging (`K6_CONFIRM_STAGING=YES`). See
[load-and-resilience.md](load-and-resilience.md) for the full 100-user acceptance
procedure and idempotency replay checks.

## Target Scale & Thresholds

| Metric | Threshold |
| --- | --- |
| Concurrent virtual users | 100 VUs (staging acceptance) |
| Wallet read p95 (`/wallets`, `/history`) | `< 300 ms` |
| Transfer p95 (`POST /transfers`) | `< 500 ms` |
| Auth p95 (`POST /auth/login`) | `< 500 ms` |
| HTTP error rate | `< 0.5%` (0 5xx responses for acceptance) |

## Scheduled and manual wallet smoke test

Use a funded synthetic sender with a single USD wallet and a separate USD
recipient. Export `K6_TEST_EMAIL`, `K6_TEST_PASSWORD` and `K6_RECIPIENT_WALLET`
from your staging secret store. The workflow uses `LOAD_TEST_EMAIL`,
`LOAD_TEST_PASSWORD` and `LOAD_TEST_RECIPIENT_WALLET` from the staging environment.
The script logs in once and transfers $0.01 per iteration. Confirm funding and
the staging rate limits before running. A missing credential, skipped transfer,
or unexpected HTTP status fails the run. Use the separate 100-wallet procedure
linked above for acceptance.

```bash
K6_CONFIRM_STAGING=YES \
K6_BASE_URL=https://staging.example.com \
PAYNEXT_LOAD_VUS=100 \
k6 run --summary-export=load-summary.json tests/load/k6-wallet-flow.js
```

Nightly and on-demand runs are also available via `.github/workflows/load-test.yml`.
