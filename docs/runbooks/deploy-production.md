# Deploy to Production

Production runs the blue-green stack (`docker-compose.blue-green.yml`) under
`/opt/paynext` with zero downtime Caddy upstream switching. Production **never**
deploys automatically on push to `main`, **never** rebuilds images, and **never**
stores a `.env` file on disk.

## GitHub Environment Protection Rules

Configure in **Settings → Environments → `production`**:

1. Enable **Required reviewers** (at least one designated approver).
2. Restrict **Deployment branches** to `main` only.
3. Set non-secret environment variables (`SECRET_MANAGER_PROVIDER`, `SECRET_ID`,
   optional `DEPLOY_PATH`). Do **not** store `DB_PASSWORD` or `JWT_SECRET` in
   plain host `.env` files; store them in the secret manager per
   [secrets-management.md](secrets-management.md).

## Promotion Procedure

1. Confirm `payNEXT CI/CD` is green on `main` (unit/integration tests, Playwright
   e2e, dependency audit, Trivy scan, Semgrep, and `deploy-staging`).
2. Record the full 40-character Git SHA from the verified staging deployment
   and check the `image-digest-api-<sha>` / `image-digest-web-<sha>` artifacts.
3. Run **Actions → Deploy → Run workflow**:
   - `environment`: `production`
   - `action`: `deploy`
   - `image_tag`: `<40-char-git-sha>`
4. The **`pre-deploy-gate`** job (`ops/deploy/pre-deploy-gate.py`) fails closed and verifies via GitHub API:
   - All required CI test and security check-runs — **including `Semgrep security analysis`** — are `completed` with conclusion `success` for that exact SHA (`missing`, `queued`, `in_progress`, `skipped`, `neutral`, `failure`, or API/parse errors all block promotion).
   - GitHub Deployments API shows a `success` deployment for `staging` on that exact SHA.
5. The **`approval`** job pauses until a required reviewer approves promotion.
6. The **`deploy`** job executes `DEPLOY_STRATEGY=blue-green DEFER_DRAIN=true ./ops/deploy/deploy.sh deploy <sha>`:
   - Sources secrets in memory via `ops/secrets/fetch-secrets.sh`.
   - Pulls prebuilt `ghcr.io/<owner>/paynext-api:<sha>` and `paynext-web:<sha>`.
   - Runs one-off expand-contract migrations (`node src/migrate.js`) before starting the inactive slot.
   - Starts the inactive slot (`api-blue`/`web-blue` or `api-green`/`web-green`) and waits for healthy status.
   - Atomically rewrites `ops/caddy/upstreams/api.caddy` and `web.caddy` and runs `caddy reload`.
   - Updates `.release/state.json`.
7. Public smoke tests run against `https://<DOMAIN>/healthz` and `https://<DOMAIN>/api/v1/health`.
   - On success: `deploy.sh drain` stops and removes the old slot and retains the previous image tag.
   - On failure: automatic rollback immediately reverts the Caddy upstream snippet to the previous slot and reloads Caddy.

## Post-Deploy Verification

```bash
cd /opt/paynext
test ! -f .env && echo "OK: no .env on disk"
cat .release/state.json
DEPLOY_STRATEGY=blue-green ops/deploy/deploy.sh status
curl -fsS https://<domain>/healthz
curl -fsS https://<domain>/api/v1/health
```
