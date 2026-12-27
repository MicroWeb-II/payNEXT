#!/usr/bin/env bash
# Verify that a logical backup restores cleanly into a scratch database.
#
#   ops/backup/verify-restore.sh [path/to/backup.dump]
#
# Defaults to the newest dump in ${BACKUP_DIR:-./backups}/daily. Starts a
# throwaway PostgreSQL container (never touches the live database), restores
# the dump, and checks schema, row counts and ledger consistency. Exits
# non-zero on any failure.
set -euo pipefail

backup_dir="${BACKUP_DIR:-./backups}"
dump="${1:-}"
if [[ -z "$dump" ]]; then
  # Dump names embed a UTC timestamp, so the last one in glob order is newest.
  shopt -s nullglob
  dumps=("$backup_dir"/daily/*.dump)
  shopt -u nullglob
  (( ${#dumps[@]} )) && dump="${dumps[-1]}"
fi
if [[ -z "$dump" || ! -f "$dump" ]]; then
  echo "No backup dump found (looked in $backup_dir/daily)." >&2
  exit 1
fi
if [[ -f "$dump.sha256" ]]; then
  (cd "$(dirname "$dump")" && sha256sum -c "$(basename "$dump").sha256")
fi

name="paynext-restore-check-$$"
password="$(head -c 18 /dev/urandom | base64 | tr -dc 'A-Za-z0-9')"
cleanup() { docker rm -f "$name" >/dev/null 2>&1 || true; }
trap cleanup EXIT

echo "Starting scratch PostgreSQL container $name"
docker run -d --name "$name" -e POSTGRES_PASSWORD="$password" -e POSTGRES_DB=restore_check postgres:16-alpine >/dev/null
# The temporary server used by the image during initialization only listens on a socket.
ready=0
for _ in $(seq 1 60); do
  if docker exec "$name" pg_isready -h 127.0.0.1 -U postgres -d restore_check >/dev/null 2>&1; then
    ready=1
    break
  fi
  sleep 1
done
if [[ "$ready" != "1" ]]; then
  echo "Scratch PostgreSQL did not become ready within 60 seconds." >&2
  docker logs --tail 50 "$name" >&2 || true
  exit 1
fi

echo "Restoring $(basename "$dump")"
docker exec -i "$name" pg_restore --no-owner --exit-on-error -U postgres -d restore_check < "$dump"

psql_check() { docker exec -i "$name" psql -U postgres -d restore_check -v ON_ERROR_STOP=1 -At -c "$1"; }

echo "Checking schema"
for table in users wallets transactions transfers payment_requests audit_log idempotency_keys refresh_tokens pgmigrations; do
  psql_check "SELECT to_regclass('public.$table') IS NOT NULL" | grep -qx t || { echo "missing table: $table" >&2; exit 1; }
done

echo "Row counts"
psql_check "SELECT 'users=' || COUNT(*) FROM users UNION ALL SELECT 'wallets=' || COUNT(*) FROM wallets UNION ALL SELECT 'transactions=' || COUNT(*) FROM transactions UNION ALL SELECT 'audit_log=' || COUNT(*) FROM audit_log"

echo "Checking ledger consistency (latest balance_after equals wallet balance)"
mismatches="$(psql_check "
  SELECT COUNT(*) FROM wallets w
  JOIN LATERAL (
    SELECT balance_after FROM transactions t WHERE t.wallet_id = w.id ORDER BY created_at DESC, id DESC LIMIT 1
  ) last ON TRUE
  WHERE last.balance_after <> w.balance")"
if [[ "$mismatches" != "0" ]]; then
  echo "ledger mismatch in $mismatches wallet(s)" >&2
  exit 1
fi

echo "Checking wallet balances against double-entry ledger"
discrepancies="$(psql_check "
  WITH wallet_ledger AS (
    SELECT account_id, currency,
           SUM(CASE WHEN direction = 'debit' THEN amount ELSE -amount END) AS net_flow
      FROM ledger_entries
     WHERE account_type = 'wallet'
     GROUP BY account_id, currency
  ), reconciled AS (
    SELECT COALESCE(w.id::text, l.account_id) AS account_id,
           COALESCE(w.currency, l.currency) AS currency,
           COALESCE(w.balance, 0)::numeric AS wallet_balance,
           COALESCE(l.net_flow, 0)::numeric AS ledger_balance
      FROM wallets w
      FULL OUTER JOIN wallet_ledger l
        ON l.account_id = w.id::text AND l.currency = w.currency
  )
  SELECT COUNT(*) FROM reconciled
   WHERE wallet_balance <> ledger_balance")"
if [[ "$discrepancies" != "0" ]]; then
  echo "wallet/ledger reconciliation failed in $discrepancies account(s)" >&2
  exit 1
fi

echo "Restore verified: $(basename "$dump")"
