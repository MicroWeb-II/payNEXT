# Load Testing Runbook

Run load tests **only** against staging (`K6_CONFIRM_STAGING=YES`). See
[load-and-resilience.md](load-and-resilience.md) for the full 100-user acceptance
procedure and idempotency replay checks.

## Target Scale & Thresholds

| Metric | Threshold |
| --- | --- |
| Concurrent virtual users | 100 VUs (staging acceptance) |
| Wallet read p95 (`/wallets`, `/history`, `/health`) | `< 300 ms` |
| Transfer p95 (`POST /transfers`) | `< 500 ms` |
| Auth p95 (`POST /auth/login`) | `< 500 ms` |
| HTTP error rate | `< 0.5%` (0 5xx responses for acceptance) |
| Authenticated steps completed | `paynext_auth_steps_completed > 0` (hard fail if skipped) |

## Running the Full Authenticated Flow

Provide synthetic staging account credentials and a recipient wallet number so
login (`data.token`), wallet listing, history (`?walletId=...`), and transfer
(`HTTP 201`) all execute:

```bash
K6_CONFIRM_STAGING=YES \
K6_BASE_URL=https://staging.example.com \
K6_VUS=100 \
K6_TEST_EMAIL=loadtest@staging.invalid \
K6_TEST_PASSWORD='<synthetic-password>' \
K6_RECIPIENT_WALLET='PAYNX-123456' \
k6 run --summary-export=load-summary.json tests/load/k6-wallet-flow.js
```

Nightly and on-demand runs are also available via `.github/workflows/load-test.yml`.
