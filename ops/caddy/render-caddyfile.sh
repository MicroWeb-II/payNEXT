#!/usr/bin/env bash
# Render Caddyfile from Caddyfile.template using per-environment variables.
# Usage: ENVIRONMENT=staging DOMAIN=staging.example.com ops/caddy/render-caddyfile.sh [output-path]
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
TEMPLATE="${CADDY_TEMPLATE:-$ROOT_DIR/Caddyfile.template}"
OUTPUT="${1:-$ROOT_DIR/Caddyfile}"
ENV_NAME="${ENVIRONMENT:-${NODE_ENV:-production}}"

[[ -f "$TEMPLATE" ]] || { echo "[caddy] ERROR: template not found: $TEMPLATE" >&2; exit 1; }

DOMAIN="${DOMAIN:-localhost}"
WWW_DOMAIN="${WWW_DOMAIN:-}"
SITE_ADDRESSES="$DOMAIN"
[[ -n "$WWW_DOMAIN" ]] && SITE_ADDRESSES="$DOMAIN $WWW_DOMAIN"

case "$ENV_NAME" in
  local|development)
    API_UPSTREAM="${API_UPSTREAM:-api:3000}"
    WEB_UPSTREAM="${WEB_UPSTREAM:-web:80}"
    HSTS_VALUE="${HSTS_VALUE:-max-age=0}"
    CADDY_LOG_LEVEL="${CADDY_LOG_LEVEL:-INFO}"
    TLS_DEFAULT="tls internal"
    ;;
  staging)
    API_UPSTREAM="${API_UPSTREAM:-api:3000}"
    WEB_UPSTREAM="${WEB_UPSTREAM:-web:80}"
    HSTS_VALUE="${HSTS_VALUE:-max-age=300}"
    CADDY_LOG_LEVEL="${CADDY_LOG_LEVEL:-INFO}"
    TLS_DEFAULT=""
    ;;
  production)
    API_UPSTREAM="${API_UPSTREAM:-api-blue:3000}"
    WEB_UPSTREAM="${WEB_UPSTREAM:-web-blue:80}"
    HSTS_VALUE="${HSTS_VALUE:-max-age=31536000; includeSubDomains}"
    CADDY_LOG_LEVEL="${CADDY_LOG_LEVEL:-WARN}"
    TLS_DEFAULT=""
    ;;
  *)
    echo "[caddy] ERROR: unsupported ENVIRONMENT '$ENV_NAME'" >&2
    exit 1
    ;;
esac

HEALTH_INTERVAL="${HEALTH_INTERVAL:-10s}"

TLS_BLOCK=""
if [[ -n "${TLS_DIRECTIVE:-}" ]]; then
  TLS_BLOCK=$'\n\t'"${TLS_DIRECTIVE}"$'\n'
elif [[ -n "${ACME_EMAIL:-}" || -n "${ACME_CA:-}" ]]; then
  TLS_BLOCK=$'\n\ttls'
  [[ -n "${ACME_EMAIL:-}" ]] && TLS_BLOCK+=" ${ACME_EMAIL}"
  if [[ -n "${ACME_CA:-}" ]]; then
    TLS_BLOCK+=" {"$'\n\t\t'"ca ${ACME_CA}"$'\n\t}'
  fi
  TLS_BLOCK+=$'\n'
elif [[ -n "$TLS_DEFAULT" ]]; then
  TLS_BLOCK=$'\n\t'"${TLS_DEFAULT}"$'\n'
fi

export SITE_ADDRESSES TLS_BLOCK HSTS_VALUE CADDY_LOG_LEVEL API_UPSTREAM WEB_UPSTREAM HEALTH_INTERVAL

TEMPLATE="$TEMPLATE" OUTPUT="$OUTPUT" python3 - <<'PY'
import os
from string import Template

with open(os.environ["TEMPLATE"], "r", encoding="utf-8") as f:
    tpl = Template(f.read())

rendered = tpl.substitute({
    "SITE_ADDRESSES": os.environ["SITE_ADDRESSES"],
    "TLS_BLOCK": os.environ["TLS_BLOCK"],
    "HSTS_VALUE": os.environ["HSTS_VALUE"],
    "CADDY_LOG_LEVEL": os.environ["CADDY_LOG_LEVEL"],
    "API_UPSTREAM": os.environ["API_UPSTREAM"],
    "WEB_UPSTREAM": os.environ["WEB_UPSTREAM"],
    "HEALTH_INTERVAL": os.environ["HEALTH_INTERVAL"],
})

with open(os.environ["OUTPUT"], "w", encoding="utf-8") as f:
    f.write(rendered)
PY
