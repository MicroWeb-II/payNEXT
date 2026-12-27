# Phase 2 Launch Readiness & Go/No-Go Checklist

Use this checklist alongside the [Go/No-Go Review Issue Template](../.github/ISSUE_TEMPLATE/go-no-go-review.md) before approving production launch. Do not check an item until dated evidence is linked.

## Phase 2 Exit Criteria & Evidence

| Exit Criterion | Status | Evidence / Verification Command |
| --- | --- | --- |
| Automated, versioned, blue-green production deployment with rollback | Implemented | `.github/workflows/ci-cd.yml`, `.github/workflows/deploy.yml`, `docker-compose.blue-green.yml`, `ops/deploy/deploy.sh`, `./ops/deploy/test-rollback.sh` |
| Exact SHA promoted from staging without rebuild | Implemented | `deploy.yml` `pre-deploy-gate` (`ops/deploy/pre-deploy-gate.py`), `image-digest-*` artifacts |
| Secrets injected from secret manager (no `.env` on prod disk) | Implemented | `ops/secrets/fetch-secrets.sh`, `ops/secrets/entrypoint.sh`, `docs/runbooks/secrets-management.md` |
| Continuously running reconciliation job (green 24h on staging) | **Pending evidence** | Code exists (`server/scripts/reconcile.js`, `docker-compose.yml` `reconcile` profile), **not yet proven 24h green on staging**. *Owner: Platform/Backend Lead — attach 24h clean log/metric snapshot from staging.* |
| Logs, metrics, traces, and alerting live | **Pending evidence** | Config exists (`docker-compose.monitoring.yml`, `ops/monitoring/alertmanager.yml`, `ops/monitoring/prometheus.yml`, `ops/monitoring/uptime-monitors.yml`), **test alert receipt not yet confirmed**. *Owner: On-Call Lead — attach confirmed test alert screenshot/link from `#paynext-alerts` / PagerDuty.* |
| OpenAPI 3.0.3 spec & staging-only docs | Implemented | `docs/openapi.yaml`, `server/openapi.yaml`, `server/openapi.json`, `server/src/routes/docsRoutes.js`, `server/tests/integration/docs.test.js` |
| Load and chaos tests defined & runnable | Implemented (run evidence pending) | `ops/load/staging.js`, `tests/load/k6-wallet-flow.js`, `tests/chaos/*.sh`, `.github/workflows/load-test.yml` |
| User docs & internal runbooks | Implemented (support contact pending) | `docs/user/` (replace `TODO` support address before launch), `docs/runbooks/deploy-production.md`, `docs/runbooks/on-call.md`, `docs/runbooks/rollback.md` |
| On-call rotation assigned | **Pending evidence** | *Owner: Engineering Lead — link active PagerDuty/on-call schedule and populated contacts in `docs/runbooks/on-call.md`.* |
| Security review sign-off (no critical/high findings) | **Pending** | See [docs/security/review-2026-12.md](security/review-2026-12.md) — dev/test audit findings and payer-email encryption must be closed and signed off before launch |
| Production live with tested rollback & active monitoring | **Pending** | Run end-to-end promotion + rollback drill on staging/production host and populate `ops/monitoring/uptime-monitors.yml` credentials |

## Go/No-Go Sign-Off Checklist

- [ ] CI green on release candidate SHA (`validate`, `test`, `e2e`, `audit`, `images`, `semgrep`).
- [ ] Staging deployment verified for the exact candidate SHA via GitHub Deployments API.
- [ ] OWASP ZAP baseline scan clean (0 High alerts).
- [ ] Trivy scan clean for both `paynext-api:<sha>` and `paynext-web:<sha>` (0 fixable High/Critical).
- [ ] Reconciliation job green for 24 consecutive hours on staging *(Evidence required / Owner: Platform Lead)*.
- [ ] Alerting live and test alert confirmed received on the on-call channel *(Evidence required / Owner: On-Call Lead)*.
- [ ] On-call rotation assigned with real contacts in `docs/runbooks/on-call.md` *(Evidence required / Owner: Engineering Lead)*.
- [ ] Real monitored support email populated in `docs/user/support.md` *(Evidence required / Owner: Product/Support Lead)*.
- [ ] `ops/backup/verify-restore.sh` passed on the staging backup.
- [ ] Blue-green rollback drill tested (`ops/deploy/test-rollback.sh` + live staging drill).
- [ ] No `.env` file exists on production host (`test ! -f /opt/paynext/.env`).
- [ ] Security review signed off (no open unaccepted Critical/High findings).
