#!/usr/bin/env bash
# Backward-compatible wrapper delegating to ops/secrets/fetch-secrets.sh.
# shellcheck disable=SC1091
source "$(cd "$(dirname "$0")/.." && pwd)/secrets/fetch-secrets.sh"
