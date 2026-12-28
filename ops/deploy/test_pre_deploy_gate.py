#!/usr/bin/env python3
import contextlib
import io
import importlib.util
import json
import os
import tempfile
import unittest

_SPEC = importlib.util.spec_from_file_location(
    "pre_deploy_gate",
    os.path.join(os.path.dirname(__file__), "pre-deploy-gate.py"),
)
gate = importlib.util.module_from_spec(_SPEC)
_SPEC.loader.exec_module(gate)


def base_runs(semgrep=None):
    runs = [
        {"id": 8, "name": "Validate configuration", "status": "completed", "conclusion": "success"},
        {"id": 9, "name": "ZAP baseline / zap", "status": "completed", "conclusion": "success"},
        {"id": 1, "name": "Unit and integration tests", "status": "completed", "conclusion": "success"},
        {"id": 2, "name": "Browser smoke test", "status": "completed", "conclusion": "success"},
        {"id": 3, "name": "Dependency audit", "status": "completed", "conclusion": "success"},
        {"id": 4, "name": "Build and scan api image", "status": "completed", "conclusion": "success"},
        {"id": 5, "name": "Build and scan web image", "status": "completed", "conclusion": "success"},
        {"id": 6, "name": "Deploy to staging / deploy staging", "status": "completed", "conclusion": "success"},
    ]
    if semgrep is not None:
        runs.append(semgrep)
    return runs


class PreDeployGateTest(unittest.TestCase):
    def _run_cli(self, content, dep_state="success"):
        with tempfile.TemporaryDirectory() as tmp:
            checks = os.path.join(tmp, "checks.jsonl")
            summary = os.path.join(tmp, "summary.md")
            with open(checks, "w", encoding="utf-8") as fh:
                fh.write(content)
            with contextlib.redirect_stdout(io.StringIO()):
                code = gate.main([checks, dep_state, summary])
            with open(summary, "r", encoding="utf-8") as fh:
                summary_text = fh.read()
            return code, summary_text

    def test_passes_when_all_required_including_semgrep_succeed(self):
        runs = base_runs({"id": 7, "name": "Semgrep security analysis", "status": "completed", "conclusion": "success"})
        passed, blockers, _ = gate.evaluate_gate(runs, "success")
        self.assertTrue(passed)
        self.assertEqual(blockers, [])

    def test_newer_failed_check_blocks_promotion(self):
        for name in ("Validate configuration", "ZAP baseline / zap"):
            runs = base_runs({"id": 7, "name": "Semgrep security analysis", "status": "completed", "conclusion": "success"})
            runs.insert(0, {"id": 10, "name": name, "status": "completed", "conclusion": "failure"})
            passed, blockers, _ = gate.evaluate_gate(runs, "success")
            self.assertFalse(passed)
            self.assertIn(f"{name} (completed/failure)", blockers)

    def test_blocks_when_semgrep_missing(self):
        runs = base_runs(semgrep=None)
        passed, blockers, _ = gate.evaluate_gate(runs, "success")
        self.assertFalse(passed)
        self.assertIn("Semgrep security analysis (missing)", blockers)

    def test_blocks_when_semgrep_queued(self):
        runs = base_runs({"id": 7, "name": "Semgrep security analysis", "status": "queued", "conclusion": None})
        passed, blockers, _ = gate.evaluate_gate(runs, "success")
        self.assertFalse(passed)
        self.assertIn("Semgrep security analysis (queued/None)", blockers)

    def test_blocks_when_semgrep_in_progress(self):
        runs = base_runs({"id": 7, "name": "Semgrep security analysis", "status": "in_progress", "conclusion": None})
        passed, blockers, _ = gate.evaluate_gate(runs, "success")
        self.assertFalse(passed)
        self.assertIn("Semgrep security analysis (in_progress/None)", blockers)

    def test_blocks_when_semgrep_failed(self):
        runs = base_runs({"id": 7, "name": "Semgrep security analysis", "status": "completed", "conclusion": "failure"})
        passed, blockers, _ = gate.evaluate_gate(runs, "success")
        self.assertFalse(passed)
        self.assertIn("Semgrep security analysis (completed/failure)", blockers)

    def test_blocks_when_semgrep_skipped_or_neutral(self):
        for conclusion in ("skipped", "neutral", "cancelled"):
            runs = base_runs({"id": 7, "name": "Semgrep security analysis", "status": "completed", "conclusion": conclusion})
            passed, blockers, _ = gate.evaluate_gate(runs, "success")
            self.assertFalse(passed)
            self.assertIn(f"Semgrep security analysis (completed/{conclusion})", blockers)

    def test_blocks_on_missing_staging_deployment(self):
        runs = base_runs({"id": 7, "name": "Semgrep security analysis", "status": "completed", "conclusion": "success"})
        passed, blockers, _ = gate.evaluate_gate(runs, "missing")
        self.assertFalse(passed)
        self.assertIn("staging deployment (missing)", blockers)

    def test_cli_fails_closed_on_malformed_json(self):
        code, summary = self._run_cli("{not-valid-json\n", "success")
        self.assertEqual(code, 1)
        self.assertIn("BLOCKED", summary)

    def test_cli_fixture_missing_semgrep_cannot_promote(self):
        payload = "\n".join(json.dumps(r) for r in base_runs(semgrep=None))
        code, summary = self._run_cli(payload, "success")
        self.assertEqual(code, 1)
        self.assertIn("`Semgrep security analysis` | `missing`", summary)


if __name__ == "__main__":
    unittest.main()
