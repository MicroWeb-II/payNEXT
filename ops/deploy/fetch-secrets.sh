#!/usr/bin/env bash
# Fetch runtime secrets from a secret manager into the current shell environment.
# Secrets are kept strictly in memory and are NEVER written to .env on disk.
#
# Supported providers (SECRET_MANAGER_PROVIDER):
#   aws   (default) - AWS Secrets Manager via `aws secretsmanager get-secret-value`
#   gcp             - GCP Secret Manager via `gcloud secrets versions access`
#   vault           - HashiCorp Vault KV v2 via `vault kv get`
#
# Usage: source ops/deploy/fetch-secrets.sh
set -euo pipefail

PROVIDER="${SECRET_MANAGER_PROVIDER:-aws}"
SECRET_ID="${SECRET_ID:-paynext/production/app}"

fetch_secret_json() {
  case "$PROVIDER" in
    aws)
      command -v aws >/dev/null 2>&1 || { echo "[secrets] ERROR: aws CLI is required" >&2; return 1; }
      aws secretsmanager get-secret-value \
        --secret-id "$SECRET_ID" \
        --query SecretString \
        --output text
      ;;
    gcp)
      command -v gcloud >/dev/null 2>&1 || { echo "[secrets] ERROR: gcloud CLI is required" >&2; return 1; }
      gcloud secrets versions access latest --secret="$SECRET_ID"
      ;;
    vault)
      command -v vault >/dev/null 2>&1 || { echo "[secrets] ERROR: vault CLI is required" >&2; return 1; }
      vault kv get -format=json "$SECRET_ID" | python3 -c "import json,sys; print(json.dumps(json.load(sys.stdin)['data']['data']))"
      ;;
    *)
      echo "[secrets] ERROR: unsupported SECRET_MANAGER_PROVIDER '$PROVIDER'" >&2
      return 1
      ;;
  esac
}

SECRET_JSON="$(fetch_secret_json)"
[[ -n "$SECRET_JSON" ]] || { echo "[secrets] ERROR: empty secret payload for '$SECRET_ID'" >&2; return 1; }

# Export each key/value pair into the current process environment in memory only.
while IFS= read -r line; do
  export "${line?}"
done < <(
  SECRET_JSON="$SECRET_JSON" python3 - <<'PY'
import json, os, re

data = json.loads(os.environ["SECRET_JSON"])
if not isinstance(data, dict):
    raise SystemExit("Secret payload must be a JSON object")
for k, v in data.items():
    if not re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*", str(k)):
        continue
    val = "" if v is None else str(v)
    if "\n" in val or "\r" in val:
        raise SystemExit(f"Multiline secret value is not supported for {k}")
    print(f"{k}={val}")
PY
)
unset SECRET_JSON

for req in DB_PASSWORD JWT_SECRET; do
  [[ -n "${!req:-}" ]] || { echo "[secrets] ERROR: required secret '$req' missing from '$SECRET_ID'" >&2; return 1; }
done
