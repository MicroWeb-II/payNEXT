# Data retention and deletion policy

**Status:** Internal baseline, pending privacy/legal review for the jurisdictions
where payNEXT operates. This is an engineering policy, not a statement of
statutory compliance.

| Data | Retention | Deletion / handling |
| --- | --- | --- |
| Active account profile and wallets | While the account is active | On an approved account-deletion request, remove or irreversibly de-identify profile data. Wallet deletion cascades only where the schema permits; preserve required financial records. |
| Transactions, transfers, merchant payments, ledger entries | 7 years from transaction date as an internal baseline | Restrict access and retain for reconciliation/fraud investigations. Do not delete before legal/privacy review confirms applicable periods and holds. |
| Audit log | 7 years from event date as an internal baseline | Append-only in the application database. At expiry, an authorized database operator may use a reviewed archival/retention procedure; the application role cannot update/delete/truncate rows. No automated purge currently exists. |
| Payment requests and payer email | 90 days after terminal status; pending requests until resolved or 1 year after creation | **Not currently enforced.** `payer_email` is presently stored in plaintext; do not treat the 90-day target as implemented until encryption/tokenization and a purge job are deployed. |
| Refresh tokens | Expired tokens are purged after they have been expired for 1 day | Revoked tokens remain until that purge; token values are stored only as SHA-256 hashes. |
| Idempotency records | 24-hour TTL | Expired records are purged by the running API process. |
| Backups | 7 days for daily backups (configurable via `BACKUP_RETENTION_DAYS`) | Expired backup files are removed by the backup job. Restores must inherit the same deletion obligations. |
| CI artifacts | 14 days for coverage and failing browser reports | GitHub Actions artifact retention is configured in CI. ZAP report retention is configured separately. |
| Operational logs | 30 days for uploaded ZAP reports; application log retention depends on the host/platform | Never intentionally log passwords, bearer tokens, cookies, or authorization headers. Review host log retention before production use. |

## Deletion requests and legal holds

Deletion requests must be identity-verified, recorded in the audit trail, and
reviewed by an authorized operator. Before deletion, check for fraud, dispute,
chargeback, accounting, or litigation holds. Preserve only the minimum financial
and audit data needed for the approved retention period; remove direct
identifiers where legally and operationally possible. A restore from backup must
not silently undo a completed deletion: replay the deletion/de-identification
record before returning the restored system to service.

## Required follow-up before compliance sign-off

1. Confirm the retention periods with counsel/privacy owners for every operating
   jurisdiction.
2. Encrypt or tokenize `payment_requests.payer_email`, including an approved
   backfill for existing rows, and implement/test the 90-day purge.
3. Implement an auditable archival and expiry procedure for audit and financial
   records, with legal-hold support and restore-safe deletion propagation.
4. Set and verify production log retention at the host/platform.
