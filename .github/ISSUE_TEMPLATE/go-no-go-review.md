---
name: Go/No-Go Production Launch Review
about: Phase 2 production launch readiness review checklist
title: "Go/No-Go Review: <YYYY-MM-DD> (<SHA>)"
labels: ["release", "launch-readiness"]
---

## Release Candidate
- **Git SHA (40-char)**: ``
- **Staging Deploy URL**: ``
- **Target Launch Window (UTC)**: ``

## Gate Evidence
- [ ] `payNEXT CI/CD` green (unit, integration, e2e, audit, Trivy)
- [ ] `Semgrep SAST` green
- [ ] `OWASP ZAP baseline` clean (0 High alerts)
- [ ] Staging verified in GitHub Deployments API for this exact SHA
- [ ] Image digests match staging (`image-digest-api-*`, `image-digest-web-*`)
- [ ] All Phase 2 tasks complete
- [ ] Zero reconciliation mismatches on staging for 24 consecutive hours
- [ ] Primary and backup responders assigned for the launch window
- [ ] Load & chaos test results attached (`tests/load/`, `tests/chaos/`)
- [ ] Backup restore drill passed (`ops/backup/verify-restore.sh`)
- [ ] Rollback drill verified (Caddy upstream revert + `.release/state.json`)
- [ ] Confirmed no `.env` on production disk; secrets loaded from secret manager
- [ ] Uptime monitors & on-call routing live (`docs/runbooks/on-call.md`)
- [ ] Security review signed off (`docs/security/review-2026-12.md`)

## Decision
- [ ] **GO**
- [ ] **NO-GO** (blocking issues listed below)

## Sign-off
- Engineering Lead: @
- DevOps / Platform: @
- Security Reviewer: @
