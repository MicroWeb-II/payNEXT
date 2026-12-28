<div align="center">

<img src="assets/payNEXT_logo.png" alt="Project Logo" width="180"/>

# payNEXT

**payNEXT is a next-generation digital wallet platform.**

</div>

## 📖 About The Project

payNEXT is a digital wallet platform developed for Web Programming Lab II.

The project uses an MVC-based backend and provides API-driven features for common wallet operations, including:

- Wallet balance management
- Transaction history
- Peer-to-peer money requests
- Merchant payments
- User authentication

The application runs as a Docker-based multi-container system.

## ✨ Features

- 💳 **Wallets**: one wallet per currency (USD, BDT), top-up, withdrawal, peer-to-peer transfers and merchant payments.
- 🧾 **Ledger**: every money movement posts balanced debit/credit entries to an append-only ledger; wallet transaction history retains resulting balances and uses exact `NUMERIC` arithmetic.
- 🤝 **Payment requests**: request money from another user, who can approve or decline.
- 🔐 **Sessions**: 15-minute access tokens plus rotating, revocable refresh tokens in an httpOnly cookie.
- 🛡️ **Admin tools**: role changes, wallet freeze and unfreeze, balance adjustments with a reason, and an append-only audit log.
- 🔁 **Safe retries**: money endpoints take an `Idempotency-Key`, so a retried request never moves money twice.
- 📈 **Operations**: JSON logs with request IDs, Prometheus metrics, graceful shutdown, daily backups with point-in-time recovery.

## 🛠️ Tech Stack

- **Frontend**: React and TypeScript built with Vite in web/ and served by Nginx
- **Backend**: Node.js 24, Express 4, MVC with a service layer
- **Database**: PostgreSQL 16 with versioned `node-pg-migrate` migrations
- **Reverse proxy**: Caddy 2 with automatic HTTPS (Let's Encrypt)
- **Tests**: Jest + Supertest against a real PostgreSQL, Playwright end-to-end
- **Delivery**: Docker Compose, GitHub Actions, GHCR images tagged with the Git SHA, Trivy, OWASP ZAP

## 🏗️ Architecture

```text
Browser ──HTTPS──► Caddy ──┬── /api/* ──► api (Node/Express) ──► db (PostgreSQL 16)
                           │                                        │
                           └── /*  ─────► web (Nginx, static UI)     └─► backup (pg_dump, base backups, WAL)
```

- **Caddy** terminates TLS, redirects HTTP to HTTPS, adds HSTS, hides `/metrics`, and routes traffic.
- **web** serves the single-page frontend with a strict Content Security Policy.
- **api** runs migrations on start, then serves `/api/v1`. It logs JSON to stdout and exposes `/healthz`, `/api/v1/health` and `/metrics`.
- **db** archives WAL continuously; **backup** takes a logical dump and a base backup every day.

## 🚀 Getting Started

### Prerequisites

- [Docker](https://www.docker.com/get-started) with the Compose plugin
- [Node.js 24](https://nodejs.org/) for running the API and tests outside Docker
- [Git](https://git-scm.com/)

### Run the full stack locally

```bash
cp .env.example .env            # DOMAIN=localhost, IMAGE_TAG=local
# set DB_PASSWORD and JWT_SECRET separately (openssl rand -hex 48) in .env
# generate PAYER_EMAIL_KEY once with openssl rand -hex 32 and keep it with this database
docker compose up -d --build
```

Open <https://localhost> and accept the local Caddy certificate warning. Keep the browser origin in ALLOWED_ORIGINS in sync with the address you use.

New users need admin verification before adding money. To create an initial administrator, set ADMIN_NAME, ADMIN_EMAIL and a unique ADMIN_PASSWORD in your local .env before startup. Leave all three blank to skip bootstrap. Existing accounts are never promoted by bootstrap. To promote an existing registered user instead:

```bash
docker compose exec api node scripts/promote-admin.js you@example.com
```

Stop with `docker compose down`. Add `-v` only if you want to delete the local database.

The React app uses /login, /signup, /dashboard and /admin. The separate client/ app is retained for compatibility tests. Migration 012 adds verification and freeze flags. Back up the database before upgrading and keep the existing payer email key. Accounts from earlier versions start unverified.

The versioned API is documented in `docs/openapi.yaml`. Compatibility routes include `/api/me`, `/api/wallet/add-money`, `/api/wallet/transfer`, `/api/wallet/transactions` and `/api/admin/*`.

To include the React browser test locally, build `web/` with `npm ci` and `npm run build`, then set `PW_TEST_WEB=1` when running `npm run test:e2e` in `server/` against a disposable test database. CI runs both clients.

### Tests

From `server/`:

```bash
npm ci
npm run test:db:up                       # disposable PostgreSQL on port 55432
export DB_HOST=localhost DB_PORT=55432 DB_USER=paynext_test DB_PASSWORD=paynext_test DB_NAME=paynext_test
export PAYER_EMAIL_KEY="$(openssl rand -hex 32)"  # reuse until the disposable DB is removed
npm run test:ci                          # Jest, serial, with the coverage gate
npx playwright install chromium
npm run test:e2e                         # browser smoke test of the main money flow
npm run test:db:down
```

The coverage gate fails the run below 80% statements and lines (85% for `src/services/`).

## 📚 API overview

All endpoints are under `/api/v1`. Responses are `{ "success": true, "data": ... }` or `{ "success": false, "error": "...", "requestId": "..." }`.

| Area | Endpoints |
| --- | --- |
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`, admin-only `GET /auth/users` |
| Wallets | `GET/POST /wallets`, `GET /wallets/:id`, `GET /wallets/:id/balance`, `GET /wallets/:id/transactions`, `POST /wallets/:id/top-up`, `POST /wallets/:id/withdraw` |
| Transfers | `POST /transfers` |
| History | `GET /history?walletId=&type=&limit=&offset=` |
| Payment requests | `GET/POST /payment-requests`, `GET/PUT/DELETE /payment-requests/:id`, `POST /payment-requests/:id/approve`, `POST /payment-requests/:id/decline` |
| Merchants | `GET /merchants`, `GET /merchants/:id`, `POST /merchants/pay`; admin: `POST /merchants`, `PUT/DELETE /merchants/:id` |
| Admin | `GET /admin/users`, `PATCH /admin/users/:id/role`, `POST /admin/wallets/:id/freeze`, `POST /admin/wallets/:id/unfreeze`, `POST /admin/wallets/:id/adjustments`, `GET /admin/audit-log`, `POST /admin/users/:id/suspend`, `PUT /admin/merchants/:id/account`, `POST /admin/merchants/:id/settlements` |

Login and register return `{ user, token, tokenType, expiresIn }` and set the refresh cookie. Send the token as `Authorization: Bearer <token>`. Amounts are decimal strings with at most two decimals, for example `"25.50"`.

Money-moving `POST`s (top-up, withdraw, transfers, merchant payments, approving a request, admin adjustments) require an `Idempotency-Key` header (8 to 255 printable characters). Replaying the same key with the same body returns the original response; a different body returns `409`.

The `ledger_entries` table is append-only. Migration 009 seeds every pre-existing wallet's verified opening balance against the `opening-balance-equity` system account, subtracting any wallet ledger activity already posted; it aborts rather than seed if currencies differ or existing ledger flows exceed a wallet balance. Fresh wallets start at zero. Every posting is grouped by its business transaction ID and currency, and a deferred database constraint rejects transactions without at least two entries or with unequal total debits and credits. Wallet movements are paired with another wallet, a merchant account, or a named system clearing account.

The database uniquely scopes idempotency keys to a user and endpoint, validates the stored SHA-256 payload hash, and prevents changing that hash after a key is claimed. Expired keys are reclaimed by deleting the expired claim and inserting a new one.

The Compose API runs reconciliation on startup and every hour. For a manual check, run `cd server && npm run reconcile:ledger` using the API database environment. It checks each wallet balance against that wallet's net ledger flow, logs an ERROR and exits non-zero on any difference (including orphaned wallet ledger accounts); route those error logs or failed job runs to the operations alert channel.

Future payment integrations implement `topUp({ amount, currency, idempotencyKey, metadata })` and `withdraw(...)`, returning a normalized `{ providerTransactionId }` result. Wrap the adapter with `protectPaymentProvider` from `server/src/services/paymentProviders/protectedPaymentProvider.js`; the shared `CircuitBreaker` opens after consecutive classified provider failures, admits one half-open probe after its reset timeout, and rethrows original provider errors. Supply `shouldTrip(error)` to avoid counting business declines as provider outages. No Stripe/PayPal adapter is enabled; breaker state is process-local, so each API replica has its own breaker.

## 🔄 Branches and delivery

Work happens on `devs`, is cherry-picked into `release` for testing, and reaches `main` only after the test suite passes. On every push and pull request, GitHub Actions validates the configuration and runs Jest, Playwright and `npm audit`, then builds both images and scans them with Trivy. On `main`, it pushes `ghcr.io/<owner>/paynext-{api,web}:<git-sha>` (recording image digests), deploys that SHA to **staging** with smoke tests and automatic rollback, and runs an OWASP ZAP baseline scan. Production **never** runs automatically on push to `main`: promote a staging-verified SHA manually via **Actions → Deploy → Run workflow** (`environment: production`), which passes the `pre-deploy-gate` (CI tests, security scans, GitHub Deployments API staging check), waits for required-reviewer approval on the `production` environment, pulls secrets in memory via `ops/secrets/fetch-secrets.sh`, and executes a blue-green deployment (read the [migration 011 precautions](docs/runbooks/rollback.md) before upgrading) (`docker-compose.blue-green.yml`) with atomic Caddy upstream switching (`/etc/caddy/upstreams/{api,web}.caddy`) and automatic rollback.

- **API spec**: [`docs/openapi.yaml`](docs/openapi.yaml) (Swagger UI at `/api/v1/docs` requires `DEPLOY_ENV=staging` and `ENABLE_API_DOCS=true`)
- **User docs**: [`docs/user/`](docs/user/README.md) (FAQ, support contact, wallet recovery)
- **Launch readiness**: [`docs/launch-readiness.md`](docs/launch-readiness.md) and `.github/ISSUE_TEMPLATE/go-no-go-review.md`
- **Operational runbooks**: [`docs/runbooks/`](docs/runbooks/README.md) (staging/production deploy, secrets management, rollback, database restore, monitoring, load & chaos testing, incident response, on-call escalation)
- **Security**: [SECURITY.md](SECURITY.md) and [docs/security/review-2026-12.md](docs/security/review-2026-12.md)

payNEXT - Powering Your Next Move. Next Generation Digital Wallet.
