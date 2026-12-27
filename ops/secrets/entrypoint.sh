#!/usr/bin/env bash
# Container entrypoint wrapper: when SECRET_MANAGER_ENABLED=true, fetches secrets
# into memory via ops/secrets/fetch-secrets.sh before exec'ing the application.
# Never writes .env to disk and never prints secret values.
set -euo pipefail

if [[ "${SECRET_MANAGER_ENABLED:-false}" == "true" ]]; then
  SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
  # shellcheck disable=SC1091
  source "${SCRIPT_DIR}/fetch-secrets.sh"
fi

exec "$@"
