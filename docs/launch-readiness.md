# Phase 2 Launch Readiness & Go/No-Go Checklist

Use this checklist alongside the [Go/No-Go Review Issue Template](../.github/ISSUE_TEMPLATE/go-no-go-review.md) before approving production launch.

## What the release manager needs to do

1. **Before merging** prepare separate [staging](runbooks/deploy-staging.md)
   and [production](runbooks/deploy-production.md) hosts, DNS, SSH access and
   secrets. Set a different persistent `PAYER_EMAIL_KEY` in each environment.
   In GitHub restrict production deployments to `main` and assign a required
   reviewer. For an existing database rehearse [migration 011](runbooks/rollback.md)
   on a restored copy and agree on a maintenance window.
2. **Deploy to staging** by merging the tested `release` branch into `main`.
   Wait for deployment, health checks and ZAP. Record the full main SHA,
   image digests and run links. Confirm `/api/v1/docs` is available on staging.
3. **Schedule the drills** with the staging operator. Share the staging hostname,
   access to synthetic accounts, latest backup path and approved outage window
   privately. Follow [load and resilience](runbooks/load-and-resilience.md)
   for the 100-user run, replay, database and API interruptions and scratch
   restore. Rehearse [blue-green rollback](runbooks/rollback.md) on an isolated
   staging copy with two compatible images. Return to the candidate SHA.
4. **Verify operations** after the last restart. Collect 24 consecutive hours
   of green [reconciliation logs](runbooks/monitoring.md), confirm dashboards,
   traces, one-minute uptime checks and real alert delivery. Record primary
   and backup responders and a private support contact.
5. **Review the evidence** below. Obtain dated [security sign-off](security/review-2026-12.md)
   from another reviewer. Keep production blocked if any required check fails.
6. **Promote** the verified main SHA via [Actions → Deploy](runbooks/deploy-production.md)
   with reviewer approval. Confirm both health endpoints, an approved synthetic
   top-up and transfer, reconciliation and normal dashboards. Monitor for 24
   hours before closing the release.

## Phase 2 Exit Criteria & Evidence

Implemented entries describe repository support. Attach live results separately.

| Exit Criterion | Status | Evidence / Verification Command |
| --- | --- | --- |
| Automated, versioned, blue-green production deployment with rollback | Implemented | `.github/workflows/ci-cd.yml`, `.github/workflows/deploy.yml`, `docker-compose.blue-green.yml`, `ops/deploy/deploy.sh`, `./ops/deploy/test-rollback.sh` |
| Exact SHA promoted from staging without rebuild | Implemented | `deploy.yml` `pre-deploy-gate` (Deployments API + check-runs), `image-digest-*` artifacts |
| Secrets injected from secret manager (no `.env` on prod disk) | Implemented | `ops/secrets/fetch-secrets.sh`, `ops/secrets/entrypoint.sh`, `docs/runbooks/secrets-management.md` |
| Continuously running reconciliation job | Implemented | `server/src/server.js` runs `server/src/services/ledgerReconciliation.js` on startup and hourly. Check `ReconciliationMismatches` and `ReconciliationOverdue`. |
| Logs, metrics, traces, and alerts | Implemented | `docker-compose.monitoring.yml`, `server/src/observability/`, `ops/monitoring/alerts.yml`, `ops/monitoring/uptime-monitors.yml`, `ops/monitoring/alertmanager.yml` |
| OpenAPI 3.0.3 spec & staging-only docs | Implemented | `docs/openapi.yaml`, `server/src/routes/docsRoutes.js`, `server/tests/integration/docs.test.js` |
| Load and chaos tests defined & runnable | Implemented | `ops/load/staging.js`, `tests/load/k6-wallet-flow.js`, `tests/chaos/*.sh`, `.github/workflows/load-test.yml` |
| User docs & internal runbooks | Implemented | `docs/user/`, `docs/runbooks/deploy-production.md`, `docs/runbooks/on-call.md`, `docs/runbooks/rollback.md` |
| Security review sign-off (no critical/high findings) | **Pending** | See [docs/security/review-2026-12.md](security/review-2026-12.md) — review updated audits, image scans, payer email migration and backup handling |
| Production live with tested rollback & active monitoring | **Pending** | Rehearse rollback on staging and configure the external uptime provider using `ops/monitoring/uptime-monitors.yml` |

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
- [ ] Security review signed off (no open Critical/High findings).
- [ ] Primary and backup responders assigned for the launch window and handoff confirmed.
- [ ] Uptime monitors active and test alerts received and resolved by the on-call team.
- [ ] A private support channel for account issues has been confirmed before public launch.
