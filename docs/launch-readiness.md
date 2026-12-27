# Phase 2 Launch Readiness & Go/No-Go Checklist

Use this checklist alongside the [Go/No-Go Review Issue Template](../.github/ISSUE_TEMPLATE/go-no-go-review.md) before approving production launch.

## Phase 2 Exit Criteria & Evidence

| Exit Criterion | Status | Evidence / Verification Command |
| --- | --- | --- |
| Automated, versioned, blue-green production deployment with rollback | Implemented | `.github/workflows/ci-cd.yml`, `.github/workflows/deploy.yml`, `docker-compose.blue-green.yml`, `ops/deploy/deploy.sh`, `./ops/deploy/test-rollback.sh` |
| Exact SHA promoted from staging without rebuild | Implemented | `deploy.yml` `pre-deploy-gate` (Deployments API + check-runs), `image-digest-*` artifacts |
| Secrets injected from secret manager (no `.env` on prod disk) | Implemented | `ops/secrets/fetch-secrets.sh`, `ops/secrets/entrypoint.sh`, `docs/runbooks/secrets-management.md` |
| Continuously running reconciliation job | Implemented | `server/scripts/reconcile.js`, `server/services/ledgerReconciliation.js`, `docker-compose.yml` `reconcile` profile, `ReconciliationMismatches` alert |
| Logs, metrics, traces, and alerts | Implemented | `docker-compose.monitoring.yml`, `server/src/observability/`, `ops/monitoring/alerts.yml`, `ops/monitoring/uptime-monitors.yml`, `ops/monitoring/alertmanager.yml` |
| OpenAPI 3.0.3 spec & staging-only docs | Implemented | `docs/openapi.yaml`, `server/src/routes/docsRoutes.js`, `server/tests/integration/docs.test.js` |
| Load and chaos tests defined & runnable | Implemented | `ops/load/staging.js`, `tests/load/k6-wallet-flow.js`, `tests/chaos/*.sh`, `.github/workflows/load-test.yml` |
| User docs & internal runbooks | Implemented | `docs/user/`, `docs/runbooks/deploy-production.md`, `docs/runbooks/on-call.md`, `docs/runbooks/rollback.md` |
| Security review sign-off (no critical/high findings) | **Pending** | See [docs/security/review-2026-12.md](security/review-2026-12.md) — dev/test audit findings and payer-email encryption must be closed and signed off before launch |
| Production live with tested rollback & active monitoring | **Pending** | Run end-to-end promotion + rollback drill on staging/production host and populate `ops/monitoring/uptime-monitors.yml` credentials |

## Go/No-Go Sign-Off Checklist

- [ ] All Phase 2 tasks complete with evidence linked in the release review.
- [ ] Staging reconciliation has shown zero mismatches for 24 consecutive hours.
- [ ] The 100-user load test met the latency and error targets, with zero 5xx responses.
- [ ] Database interruption, API recovery and idempotent replay drills passed on staging.
- [ ] CI green on release candidate SHA (`validate`, `test`, `e2e`, `audit`, `images`, `semgrep`).
- [ ] Staging deployment verified for the exact candidate SHA via GitHub Deployments API.
- [ ] OWASP ZAP baseline scan clean (0 High alerts).
- [ ] Trivy scan clean for both `paynext-api:<sha>` and `paynext-web:<sha>` (0 fixable High/Critical).
- [ ] `ops/backup/verify-restore.sh` passed on the staging backup.
- [ ] Blue-green rollback drill tested (`ops/deploy/test-rollback.sh` + live staging drill).
- [ ] No `.env` file exists on production host (`test ! -f /opt/paynext/.env`).
- [ ] Security review signed off (no open unaccepted Critical/High findings).
- [ ] Primary and backup responders assigned for the launch window and handoff confirmed.
- [ ] Uptime monitors active and test alerts received and resolved by the on-call team.
- [ ] A private support channel for account issues has been confirmed before public launch.
