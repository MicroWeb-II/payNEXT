#!/usr/bin/env bash
# Offline test verifying tests/chaos/api-failure.sh passes ONLY on HTTP 503 and fails on 502.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT
mkdir -p "$TMP_DIR/bin"

cat > "$TMP_DIR/bin/docker" <<'EOF'
#!/usr/bin/env bash
if [[ "$*" == *"ps -q api"* ]]; then echo "fake-api-id"; fi
exit 0
EOF

cat > "$TMP_DIR/bin/curl" <<'EOF'
#!/usr/bin/env bash
if [[ "$*" == *"-w %{http_code}"* ]]; then
  printf '%s' "${MOCK_HTTP_CODE}"
fi
exit 0
EOF
chmod +x "$TMP_DIR/bin/docker" "$TMP_DIR/bin/curl"

# Must PASS on 503
PATH="$TMP_DIR/bin:$PATH" CHAOS_CONFIRM_STAGING=YES DOMAIN=staging.local MOCK_HTTP_CODE=503 \
  bash "$ROOT_DIR/tests/chaos/api-failure.sh" >/dev/null

# Must FAIL on 502
if PATH="$TMP_DIR/bin:$PATH" CHAOS_CONFIRM_STAGING=YES DOMAIN=staging.local MOCK_HTTP_CODE=502 \
  bash "$ROOT_DIR/tests/chaos/api-failure.sh" >/dev/null 2>&1; then
  echo "FAIL: api-failure.sh accepted HTTP 502 instead of requiring 503" >&2
  exit 1
fi

echo "OK: api-failure.sh passes on 503 and rejects 502"
