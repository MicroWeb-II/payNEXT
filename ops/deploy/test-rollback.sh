#!/usr/bin/env bash
# Scripted verification for blue-green deploy + automatic rollback on smoke test failure.
# Uses a temporary workspace and a mocked `docker` binary so it runs safely offline.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

mkdir -p "$TMP_DIR/ops/deploy" "$TMP_DIR/ops/caddy/upstreams" "$TMP_DIR/ops/secrets" "$TMP_DIR/.release" "$TMP_DIR/bin"
cp "$ROOT_DIR/ops/deploy/deploy.sh" "$TMP_DIR/ops/deploy/deploy.sh"
cp "$ROOT_DIR/ops/caddy/render-caddyfile.sh" "$TMP_DIR/ops/caddy/render-caddyfile.sh"
cp "$ROOT_DIR/Caddyfile.template" "$TMP_DIR/Caddyfile.template"
cp "$ROOT_DIR/docker-compose.blue-green.yml" "$TMP_DIR/docker-compose.blue-green.yml"

cat > "$TMP_DIR/ops/deploy/fetch-secrets.sh" <<'EOF'
export DB_PASSWORD="mock-db-password"
export JWT_SECRET="mock-jwt-secret-at-least-32-characters-long"
EOF

cat > "$TMP_DIR/.release/config.env" <<'EOF'
IMAGE_REGISTRY=ghcr.io/microweb-ii
DOMAIN=staging.example.com
DB_USER=paynext
DB_NAME=paynext
EOF

# Mock docker CLI so deploy.sh can run end-to-end without mutating real containers.
cat > "$TMP_DIR/bin/docker" <<'EOF'
#!/usr/bin/env bash
case "$1" in
  image) exit 0 ;;
  inspect)
    if [[ "$*" == *"Config.Image"* ]]; then
      echo "ghcr.io/microweb-ii/paynext-api:${MOCK_TAG:-test}"
    else
      echo "healthy"
    fi
    ;;
  compose)
    if [[ "$*" == *"ps -q"* ]]; then
      echo "mock-container-id"
    fi
    exit 0
    ;;
  *) exit 0 ;;
esac
EOF
chmod +x "$TMP_DIR/bin/docker" "$TMP_DIR/ops/deploy/deploy.sh" "$TMP_DIR/ops/caddy/render-caddyfile.sh"

TAG_A="1111111111111111111111111111111111111111"
TAG_B="2222222222222222222222222222222222222222"

export PATH="$TMP_DIR/bin:$PATH"
export PAYNEXT_HOME="$TMP_DIR"
export DEPLOY_STRATEGY=blue-green
export DRAIN_SECONDS=0
export SKIP_MIGRATIONS=true

# 1. Deploy release A to blue.
MOCK_TAG="$TAG_A" "$TMP_DIR/ops/deploy/deploy.sh" deploy "$TAG_A" >/dev/null
grep -q 'reverse_proxy api-blue:3000' "$TMP_DIR/ops/caddy/upstreams/api.caddy"
grep -q 'reverse_proxy web-blue:80' "$TMP_DIR/ops/caddy/upstreams/web.caddy"

# 2. Deploy release B to green with deferred drain (simulating smoke-test window).
DEFER_DRAIN=true MOCK_TAG="$TAG_B" "$TMP_DIR/ops/deploy/deploy.sh" deploy "$TAG_B" >/dev/null
grep -q 'reverse_proxy api-green:3000' "$TMP_DIR/ops/caddy/upstreams/api.caddy"
grep -q 'reverse_proxy web-green:80' "$TMP_DIR/ops/caddy/upstreams/web.caddy"

# 3. Simulate failed smoke test -> automatic rollback must restore blue upstream & tag A.
MOCK_TAG="$TAG_A" "$TMP_DIR/ops/deploy/deploy.sh" rollback >/dev/null
grep -q 'reverse_proxy api-blue:3000' "$TMP_DIR/ops/caddy/upstreams/api.caddy"
grep -q 'reverse_proxy web-blue:80' "$TMP_DIR/ops/caddy/upstreams/web.caddy"

python3 - "$TMP_DIR/.release/state.json" "$TAG_A" <<'PY'
import json, sys
state = json.load(open(sys.argv[1]))
assert state["current_tag"] == sys.argv[2], f"expected current_tag={sys.argv[2]}, got {state}"
assert state["active_slot"] == "blue", f"expected active_slot=blue, got {state}"
print("OK: blue-green deploy + automatic rollback verified via state.json and Caddy upstream snippets")
PY

# Rolling deploys render the staging host from the file written by Actions.
printf '%s\n' 'DOMAIN=staging.example.com' 'WWW_DOMAIN=www.staging.example.com' > "$TMP_DIR/.env"
DEPLOY_STRATEGY=rolling MOCK_TAG="$TAG_A" "$TMP_DIR/ops/deploy/deploy.sh" deploy "$TAG_A" >/dev/null
grep -q '^staging.example.com www.staging.example.com {' "$TMP_DIR/Caddyfile"
grep -q 'reverse_proxy api:3000' "$TMP_DIR/ops/caddy/upstreams/api.caddy"
echo "OK: staging hostname and upstream verified"
