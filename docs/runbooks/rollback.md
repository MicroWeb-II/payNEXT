# Roll back a release

## One-time upgrade to migration 011

An API built before migration 011 cannot read encrypted payment requests.
For an existing database, rehearse the upgrade on an isolated restored copy.
Schedule a maintenance window, block user traffic, stop old API writers and
take a verified, protected backup before starting the upgrade. Keep the same
`PAYER_EMAIL_KEY` across both slots and all restores of the upgraded database.

Keep traffic blocked through smoke tests, payer lookup and reconciliation.
If an automatic rollback starts an incompatible image, keep it offline.
Before any new writes, returning to that version requires restoring the
pre-upgrade backup. After new writes, use a compatible fix and reconcile
the database. Restoring an older dump could lose payments.

Use the normal rollback drill below only with two compatible image tags.
For production CLI commands set `DEPLOY_STRATEGY=blue-green`. In Actions
leave the production rollback image tag empty to select the previous release.

## Automatic rollback

You usually do not need to act:

- `deploy.sh` rolls back if the new container slot does not become healthy
  within `HEALTH_TIMEOUT` seconds (default 180).
- In production (blue-green), the previous slot and its image tag are kept warm
  during post-deploy smoke tests. If smoke tests fail, the Deploy workflow
  automatically reverts `ops/caddy/upstreams/api.caddy` and
  `ops/caddy/upstreams/web.caddy` to the previous slot recorded in
  `.release/state.json`, reloads Caddy, drains the failed slot, and verifies
  `/api/v1/health`.

Verify the rollback state machine offline at any time with:

```bash
./ops/deploy/test-rollback.sh
```

Both cases are visible in the workflow run summary.

## Manual rollback from GitHub

**Actions → Deploy → Run workflow**, then choose the environment and
`action: rollback`. Leave `image_tag` empty to return to the previous
release, or give a specific SHA.

## Manual rollback on the host

```bash
cd /opt/paynext
ops/deploy/deploy.sh status              # current, previous and recent history
ops/deploy/deploy.sh rollback            # back to the previous release
ops/deploy/deploy.sh rollback <sha>      # or to a specific earlier release
ops/deploy/deploy.sh status
```

Then repeat the checks from [deploy-staging.md](deploy-staging.md#checks-after-a-deploy).

## If a migration is the problem

Do not run down-migrations against a database with real data. Restore from
backup instead ([restore-database.md](restore-database.md)), or write a new
forward migration that fixes the schema and ship it as a new release.

## Verifying rollback on a new environment

Do this once per environment, before you rely on it:

1. Deploy SHA A, then SHA B.
2. Run `ops/deploy/deploy.sh rollback` and confirm `status` shows A as
   current and the health checks pass.
3. Deploy B again.
