# On-Call Escalation & Handoff

## Rotation and contacts

Before launch, record the primary, backup, escalation contact and UTC shift times in the private team roster. Confirm the test page reached the assigned responder. Keep personal contact details out of this repository.

| Tier | Channel | Target Ack |
| --- | --- | --- |
| Primary On-Call | PagerDuty: `paynext-primary` / Slack `#paynext-alerts` | 5 min (SEV-1), 15 min (SEV-2) |
| Secondary / Backup | PagerDuty: `paynext-secondary` | 10 min after primary unacked |
| Engineering Lead / Security | Private escalation contact in the team roster | Immediate for SEV-1 / security |

## Escalation Path

1. **Alert fires** (`ReadinessFailed`, `HighErrorRate`, `LedgerDiscrepancy`, `ReconciliationMismatches`, or uptime monitor down).
2. Primary acknowledges in PagerDuty and posts in `#paynext-incidents`.
3. Follow [incident-response.md](incident-response.md): classify severity, stabilize (rollback via [rollback.md](rollback.md) if a recent deploy is implicated), and protect customer funds.
4. Escalate to Secondary if unacknowledged after 10 minutes or if dual investigation is needed (e.g., DB + API).
5. Escalate to Security / Engineering Lead immediately for any confirmed `LedgerDiscrepancy`, unauthorized access, or leaked credential.

## Shift Handoff Checklist

- List any open alerts or firing anomalies (`ALERTS{alertstate="firing"}`).
- Confirm latest backup checksum and `ops/backup/verify-restore.sh` drill date.
- Note current active production slot & SHA (`cat /opt/paynext/.release/state.json`).
- Hand over any active incident threads and customer communications.
