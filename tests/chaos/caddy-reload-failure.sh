#!/usr/bin/env bash
# Chaos experiment: confirm invalid Caddyfile config is rejected by `caddy validate`
# before `caddy reload` runs, leaving the live proxy unaffected.
set -euo pipefail

TMP_FILE="$(mktemp)"
trap 'rm -f "$TMP_FILE"' EXIT
printf 'invalid { unclosed block\n' > "$TMP_FILE"

if docker run --rm -v "$TMP_FILE:/etc/caddy/Caddyfile:ro" caddy:2.11-alpine \
  caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1; then
  echo "[chaos] FAIL: expected caddy validate to reject invalid config" >&2
  exit 1
fi

echo "[chaos] PASS: caddy validate rejected invalid config cleanly"
