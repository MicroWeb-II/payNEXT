#!/usr/bin/env bash
# Chaos experiment: stop the staging API container and confirm Caddy returns 503,
# then restore the API and confirm readiness + reconciliation recover cleanly.
set -euo pipefail

[[ "${CHAOS_CONFIRM_STAGING:-}" == "YES" ]] || { echo "Refusing to run: set CHAOS_CONFIRM_STAGING=YES" >&2; exit 1; }
: "${DOMAIN:?DOMAIN must be set (staging hostname)}"

api_id="$(docker compose ps -q api)"
[[ -n "$api_id" ]] || { echo "ERROR: api container not running" >&2; exit 1; }

echo "[chaos] Stopping api container $api_id"
restore_api() { docker start "$api_id" >/dev/null; }
trap restore_api EXIT
docker stop --time 20 "$api_id" >/dev/null
code="$(curl -sS --max-time 10 -o /dev/null -w '%{http_code}' "https://${DOMAIN}/healthz" || true)"
echo "[chaos] Observed /healthz status while API down: $code"
[[ "$code" == "503" ]] || { echo "FAIL: expected 503, got $code" >&2; exit 1; }

echo "[chaos] Restarting api container $api_id"
restore_api
trap - EXIT
curl -fsS --retry 15 --retry-delay 2 --retry-all-errors "https://${DOMAIN}/api/v1/health" >/dev/null
docker compose exec -T api node scripts/reconcile.js
echo "[chaos] PASS: API failure and recovery verified"
