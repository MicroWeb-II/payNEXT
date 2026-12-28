#!/usr/bin/env python3
"""Fail-closed pre-deploy gate evaluator for production promotion.

Usage:
  pre-deploy-gate.py <check-runs.jsonl> <staging-deployment-state> <summary-path>
"""

import json
import sys

REQUIRED_CHECKS = [
    "Validate configuration",
    "ZAP baseline / zap",
    "Unit and integration tests",
    "Browser smoke test",
    "Dependency audit",
    "Build and scan api image",
    "Build and scan web image",
    "Semgrep security analysis",
    "Deploy to staging",
]


def load_check_runs(path):
    """Parse newline-delimited check-run JSON objects. Raises on parse errors."""
    runs = []
    with open(path, "r", encoding="utf-8") as fh:
        for lineno, raw in enumerate(fh, start=1):
            line = raw.strip()
            if not line:
                continue
            item = json.loads(line)
            if not isinstance(item, dict) or not isinstance(item.get("id"), int) or "name" not in item:
                raise ValueError(f"Malformed check-run entry on line {lineno}")
            runs.append(item)
    return runs


def evaluate_gate(runs, staging_deployment_state):
    """Return (passed: bool, blocking_reasons: list[str], markdown_lines: list[str])."""
    by_name = {}
    for run in runs:
        name = run["name"]
        if name == "Deploy to staging / deploy staging":
            name = "Deploy to staging"
        run_id = run["id"]
        if name not in by_name or run_id > by_name[name]["id"]:
            by_name[name] = run

    lines = [
        "### Production pre-deploy gate",
        "",
        "| Check | Status |",
        "| --- | --- |",
    ]
    blockers = []

    for req in REQUIRED_CHECKS:
        record = by_name.get(req)
        if not record:
            state = "missing"
            ok = False
        else:
            status = record.get("status")
            conclusion = record.get("conclusion")
            state = f"{status}/{conclusion}"
            ok = status == "completed" and conclusion == "success"
        lines.append(f"| `{req}` | `{state}` |")
        if not ok:
            blockers.append(f"{req} ({state})")

    dep_state = (staging_deployment_state or "missing").strip() or "missing"
    lines.append(f"| `Staging deployment (Deployments API)` | `{dep_state}` |")
    if dep_state != "success":
        blockers.append(f"staging deployment ({dep_state})")

    return (len(blockers) == 0, blockers, lines)


def main(argv=None):
    args = sys.argv[1:] if argv is None else argv
    if len(args) != 3:
        print("::error::Usage: pre-deploy-gate.py <check-runs.jsonl> <staging-deployment-state> <summary-path>")
        return 1

    checks_path, dep_state, summary_path = args
    try:
        runs = load_check_runs(checks_path)
    except Exception as exc:
        msg = f"Pre-deploy gate failed closed due to check-run read/parse error: {exc}"
        print(f"::error::{msg}")
        with open(summary_path, "a", encoding="utf-8") as summary:
            summary.write(f"### Production pre-deploy gate\n\nBLOCKED: {msg}\n")
        return 1

    passed, blockers, lines = evaluate_gate(runs, dep_state)
    with open(summary_path, "a", encoding="utf-8") as summary:
        summary.write("\n".join(lines) + "\n")

    if not passed:
        print("::error::Pre-deploy gate blocked: " + ", ".join(blockers))
        return 1

    print("All required CI, security (including Semgrep), and staging verification checks passed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
