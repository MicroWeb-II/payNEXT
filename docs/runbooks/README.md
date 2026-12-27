# payNEXT runbooks

| Runbook | Use it when |
| --- | --- |
| [deploy-staging.md](deploy-staging.md) | Setting up the staging host for the first time, or deploying a release by hand |
| [deploy-production.md](deploy-production.md) | Promoting a verified SHA to production with manual approval and blue-green deploy |
| [secrets-management.md](secrets-management.md) | Configuring AWS/GCP/Vault secret manager and IAM permissions for production |
| [rollback.md](rollback.md) | A release is unhealthy or misbehaving and you need the previous one back |
| [restore-database.md](restore-database.md) | Data was lost or corrupted, or you are running the monthly restore drill |
| [monitoring.md](monitoring.md) | Checking dashboards, uptime monitors, alerts, traces and shutdown |
| [load-testing.md](load-testing.md) | Running k6 load tests against staging and evaluating SLO thresholds |
| [chaos-testing.md](chaos-testing.md) | Running API, database, and Caddy reload failure experiments on staging |
| [load-and-resilience.md](load-and-resilience.md) | Staging load, failure-injection and SLO acceptance tests |
| [incident-response.md](incident-response.md) | Something is wrong in staging or production and you need a process |
| [on-call.md](on-call.md) | On-call escalation path, contacts, and shift handoff checklist |

All commands assume the deployment directory `/opt/paynext` (the `DEPLOY_PATH`
repository variable) and a shell user in the `docker` group.
