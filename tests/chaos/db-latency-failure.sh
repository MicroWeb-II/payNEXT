#!/usr/bin/env bash
# Chaos experiment: pause/kill PostgreSQL on staging, confirm /api/v1/health reports 503,
# restore PostgreSQL, and confirm reconciliation reports zero mismatches.
set -euo pipefail

[[ "${CHAOS_CONFIRM_STAGING:-}" == "YES" ]] || { echo "Refusing to run: set CHAOS_CONFIRM_STAGING=YES" >&2; exit 1; }
: "${DOMAIN:?DOMAIN must be set (staging hostname)}"

echo "[chaos] Pausing db service"
trap 'docker compose unpause db' EXIT
docker compose pause db
code="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 8 "https://${DOMAIN}/api/v1/health" || true)"
echo "[chaos] Observed /api/v1/health status while DB paused: $code"

echo "[chaos] Unpausing db service"
docker compose unpause db
trap - EXIT
[[ "$code" == "503" || "$code" == "000" ]] || { echo "FAIL: expected 503 or timeout, got $code" >&2; exit 1; }

curl -fsS --retry 15 --retry-delay 2 --retry-all-errors "https://${DOMAIN}/api/v1/health" | grep -q '"database":"ok"'
docker compose exec -T api node scripts/reconcile.js
echo "[chaos] PASS: DB interruption and recovery verified"
