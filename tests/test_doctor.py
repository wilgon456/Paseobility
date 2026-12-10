"""Offline tests for scripts/paseobility-doctor.py.

The doctor is a read-only, deterministic, stdlib-only helper. These tests never
touch the network, the real Paseo CLI, or the host home: every CLI case passes
an explicit non-existent ``--paseo`` and a temporary ``--target-home``.
"""
import importlib.util
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch


ROOT = Path(__file__).resolve().parents[1]
DOCTOR = ROOT / "scripts/paseobility-doctor.py"

def load_doctor_module():
    spec = importlib.util.spec_from_file_location("paseobility_doctor", DOCTOR)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def run_doctor(*args, timeout=90):
    return subprocess.run(
        [sys.executable, str(DOCTOR), *args],
        capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=timeout)


def offline_args(temp_home):
    return ["--paseo", str(ROOT / "no-such-paseo"),
            "--target-home", str(temp_home)]


def iter_strings(value):
    if isinstance(value, str):
        yield value
    elif isinstance(value, list):
        for item in value:
            yield from iter_strings(item)
    elif isinstance(value, dict):
        for item in value.values():
            yield from iter_strings(item)


class DoctorUnitTests(unittest.TestCase):
    """Cross-platform pure-function tests (run on Windows too)."""

    @classmethod
    def setUpClass(cls):
        cls.doctor = load_doctor_module()

    def test_paseo_status_exit_zero_does_not_imply_reachability(self):
        for connected, expected in [("reachable", "reachable"),
                                    ("not_probed", "unreachable"),
                                    ("unreachable", "unreachable")]:
            with self.subTest(connected=connected):
                output = json.dumps({"connectedDaemon": connected})
                with patch.object(self.doctor, "run_command",
                                  side_effect=[(0, "0.13.0"), (0, output)]):
                    result = self.doctor.check_paseo("paseo", 1)
                self.assertEqual(result["reachability"], expected)

    def test_unrecognized_paseo_status_is_unknown(self):
        with patch.object(self.doctor, "run_command",
                          side_effect=[(0, "0.13.0"), (0, "{}")]):
            result = self.doctor.check_paseo("paseo", 1)
        self.assertEqual(result["reachability"], "unknown")

    def test_extract_semver_is_bounded(self):
        self.assertEqual(self.doctor.extract_semver("paseo 0.28.2 (fake)"),
                         "0.28.2")
        self.assertEqual(self.doctor.extract_semver("paseo 0.9.0-beta.2"),
                         "0.9.0-beta.2")
        self.assertIsNone(self.doctor.extract_semver("no version here"))
        self.assertIsNone(self.doctor.extract_semver("secret /home/bob/.aws"))

    def test_manifest_must_be_trusted(self):
        with tempfile.TemporaryDirectory() as temp:
            base = Path(temp)
            (base / "paseobility.json").write_text(json.dumps(
                {"version": "2.8.1", "skills": ["cat-share"]}))
            self.assertIsNotNone(self.doctor.load_manifest(str(base)))
            (base / "paseobility.json").write_text(json.dumps(
                {"version": "2.8.1", "skills": ["not-a-skill"]}))
            self.assertIsNone(self.doctor.load_manifest(str(base)))
            (base / "paseobility.json").write_text(json.dumps(
                {"version": "latest", "skills": ["cat-share"]}))
            self.assertIsNone(self.doctor.load_manifest(str(base)))
            (base / "paseobility.json").write_text("{not json")
            self.assertIsNone(self.doctor.load_manifest(str(base)))

    def test_install_tree_diff_detects_missing_modified_extra(self):
        with tempfile.TemporaryDirectory() as temp:
            base = Path(temp)
            source = base / "skills"
            target = base / "target"
            skill_src = source / "cat-share"
            skill_tgt = target / "cat-share"
            (skill_src / "references").mkdir(parents=True)
            (skill_tgt / "references").mkdir(parents=True)
            (skill_src / "SKILL.md").write_text("same")
            (skill_tgt / "SKILL.md").write_text("same")
            (skill_src / "references" / "a.md").write_text("a")
            (skill_tgt / "references" / "a.md").write_text("changed")
            (skill_tgt / "extra.txt").write_text("extra")
            # Generated cache artifacts are never shipped: they must not appear
            # as differences on either side of the comparison.
            (skill_tgt / "__pycache__").mkdir()
            (skill_tgt / "__pycache__" / "junk.pyc").write_text("cache")
            (skill_src / "generated.pyc").write_text("cache")
            (skill_tgt / ".DS_Store").write_text("junk")
            diff = self.doctor._tree_diff(str(skill_src), str(skill_tgt))
            self.assertEqual(diff["modified"], ["references/a.md"])
            self.assertEqual(diff["extra"], ["extra.txt"])
            self.assertEqual(diff["missing"], [])

    def test_check_skill_install_absent_and_partial(self):
        with tempfile.TemporaryDirectory() as temp:
            base = Path(temp)
            source = base / "skills"
            (source / "cat-share").mkdir(parents=True)
            (source / "cat-share" / "SKILL.md").write_text("x")
            absent = self.doctor.check_skill_install(
                str(base / "missing"), str(source), False, "ok")
            self.assertEqual(absent["status"], "absent")
            self.assertEqual(absent["skills_present"], 0)

    def test_check_skill_install_gated_on_complete_source(self):
        with tempfile.TemporaryDirectory() as temp:
            base = Path(temp)
            source = base / "skills"
            (source / "cat-share").mkdir(parents=True)
            (source / "cat-share" / "SKILL.md").write_text("x")
            target = base / "target"
            (target / "cat-share").mkdir(parents=True)
            (target / "cat-share" / "SKILL.md").write_text("x")
            # An empty/absent source pack must never yield a false "ok".
            empty = self.doctor.check_skill_install(
                str(target), str(source), False, "missing")
            self.assertEqual(empty["status"], "unknown")
            invalid = self.doctor.check_skill_install(
                str(target), str(source), False, "unknown")
            self.assertEqual(invalid["status"], "unknown")

    def test_tree_files_skips_generated_artifacts(self):
        with tempfile.TemporaryDirectory() as temp:
            base = Path(temp)
            (base / "keep.md").write_text("keep")
            (base / "__pycache__").mkdir()
            (base / "__pycache__" / "x.pyc").write_text("cache")
            (base / "stale.pyc").write_text("cache")
            (base / ".DS_Store").write_text("junk")
            self.assertEqual(sorted(self.doctor._tree_files(str(base))),
                             ["keep.md"])


class DoctorJsonTests(unittest.TestCase):
    def test_json_report_shape(self):
        with tempfile.TemporaryDirectory() as temp:
            result = run_doctor("--source-root", str(ROOT), "--json",
                                *offline_args(temp))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        report = json.loads(result.stdout)
        self.assertEqual(report["schema"], "paseobility-doctor/v2")
        for key in ("tool_version", "platform", "skill_source", "skill_install",
                    "paseo"):
            self.assertIn(key, report)
        self.assertEqual(report["skill_source"]["status"], "ok")
        self.assertEqual(report["skill_source"]["skills"],
                         len(json.loads((ROOT / "paseobility.json").read_text())["skills"]))
        self.assertEqual(report["paseo"]["cli"], "absent")

    def test_json_carries_no_paths_or_raw_output(self):
        with tempfile.TemporaryDirectory() as temp:
            result = run_doctor("--source-root", str(ROOT), "--json",
                                *offline_args(temp))
            report = json.loads(result.stdout)
            home = os.path.expanduser("~")
            username = os.environ.get("USER") or os.environ.get("USERNAME") or ""
            for text in iter_strings(report):
                self.assertNotIn(str(ROOT), text, "source path leaked")
                self.assertNotIn(str(temp), text, "target path leaked")
                self.assertNotIn(home, text, "home path leaked")
                if len(username) >= 3:
                    self.assertNotIn(username, text, "username leaked")

    def test_json_is_deterministic(self):
        with tempfile.TemporaryDirectory() as temp:
            first = run_doctor("--source-root", str(ROOT), "--json",
                               *offline_args(temp))
            second = run_doctor("--source-root", str(ROOT), "--json",
                                *offline_args(temp))
        self.assertEqual(first.returncode, 0)
        self.assertEqual(first.stdout, second.stdout)

    def test_missing_root_is_usage_error(self):
        with tempfile.TemporaryDirectory() as temp:
            result = run_doctor("--json", "--root", str(ROOT / "no-such-dir"),
                                *offline_args(temp))
        self.assertEqual(result.returncode, 2)
        self.assertIn("not a directory", result.stderr)

    def test_text_mode_runs_read_only(self):
        with tempfile.TemporaryDirectory() as temp:
            result = run_doctor("--source-root", str(ROOT), *offline_args(temp))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("Paseobility doctor", result.stdout)
        self.assertIn("Skill source", result.stdout)


if __name__ == "__main__":
    unittest.main()
