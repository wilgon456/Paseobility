"""Exercise installation/migration in isolated homes; never contact Paseo.

Bash cases drive ``scripts/paseobility-init.sh`` through a POSIX shell and skip
on Windows rather than faking POSIX symlink semantics. Native installer cases
run separately when PowerShell is available.
"""
import errno
import hashlib
import sys
import base64
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[1]
RETIRED = ("paseo-agent-tournament", "paseo-session-brief",
           "paseo-project-bootstrap", "paseo-computer-use", "paseo-skill-save",
           "paseo-cua", "paseo-orchestration", "paseo-spyware-check",
           "paseo-agent-cleanup", "paseo-browser", "paseo-multi", "paseo-project",
           "paseo-toss")

# Only symlink failures that mean "this host cannot create a symlink" are
# skipped; anything else (ENOENT, EIO, ...) is a real regression and re-raised.
SYMLINK_UNSUPPORTED_ERRNOS = {
    value for value in (
        getattr(errno, "EPERM", None),
        getattr(errno, "EACCES", None),
        getattr(errno, "ENOSYS", None),
        getattr(errno, "EINVAL", None),
        getattr(errno, "ENOTSUP", None),
        getattr(errno, "EOPNOTSUPP", None),
    ) if value is not None
}
SYMLINK_UNSUPPORTED_WINERRORS = {5, 1314}


def assert_ps_write_vendor(test, home):
    relative = Path("cat-write/vendor/humanize-korean")
    source = ROOT / "skills" / relative
    installed = home / ".agents/skills" / relative
    for filename in ("LICENSE", "SOURCES.md", "quick-rules.md", "rewriting-playbook.md"):
        with test.subTest(filename=filename):
            test.assertEqual((installed / filename).read_bytes(), (source / filename).read_bytes())


def doctor_receipt(home, details=True):
    args = [sys.executable, str(ROOT / "scripts/paseobility-doctor.py"), "--json",
            "--target-home", str(home), "--paseo", str(home / "absent")]
    if details:
        args.append("--file-details")
    return json.loads(subprocess.check_output(args))["install_receipt"]


def check_receipt(test, home, skill, owner):
    receipt = json.loads((home / ".paseobility/updates/installed.json").read_bytes())
    test.assertEqual(receipt["version"], (ROOT / "VERSION").read_text().strip())
    test.assertEqual(receipt["sha"], subprocess.check_output(
        ["git", "-C", str(ROOT), "rev-parse", "HEAD"], text=True).strip())
    root = (home / owner / "skills" / skill).resolve()
    entry = next(item for item in receipt["files"] if Path(item["path"]).resolve() == root)
    expected = {f.relative_to(root).as_posix(): hashlib.sha256(f.read_bytes()).hexdigest()
                for f in root.rglob("*") if f.is_file()}
    test.assertEqual(entry["hashes"], expected)


@unittest.skipIf(os.name == "nt",
                 "bash-only: exercises POSIX shell and symlink semantics")
class SkillMigrationTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="paseobility-migration-")
        self.addCleanup(self.temp.cleanup)
        self.home = Path(self.temp.name)

    def seed(self, base=".agents"):
        for name in RETIRED:
            dest = self.home / base / "skills" / name
            dest.mkdir(parents=True)
            (dest / "SKILL.md").write_text(f"---\nname: {name}\n---\n")
            (dest / "local-note.txt").write_text(f"preserve {name}")

    def install(self, *args, env=None):
        return subprocess.run(
            ["bash", str(ROOT / "scripts/paseobility-init.sh"),
             "--target-home", str(self.home), "--root", str(ROOT),
             "--no-context", "--no-paseo-check", *args],
            capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=30, env=env)

    def assert_success(self, result):
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

    def test_full_migration_preserves_retired_local_edits_and_private_state(self):
        for base in (".agents", ".claude"):
            self.seed(base)
        private = self.home / ".local/state/ai-skill-library/private-marker"
        private.parent.mkdir(parents=True)
        private.write_text("untouched")
        unrelated = self.home / ".agents/skills/unrelated/SKILL.md"
        unrelated.parent.mkdir(parents=True)
        unrelated.write_text("unrelated")
        self.assert_success(self.install("--migrate-skills", "--with-claude"))
        expected = json.loads((ROOT / "paseobility.json").read_text())["skills"]
        for base in (".agents", ".claude"):
            for name in RETIRED:
                self.assertFalse((self.home / base / "skills" / name).exists())
                copies = list((self.home / base / "skills-backups").glob(f"*/{name}/local-note.txt"))
                self.assertEqual(len(copies), 1)
                self.assertEqual(copies[0].read_text(), f"preserve {name}")
            for name in expected:
                self.assertEqual((self.home / base / "skills" / name / "SKILL.md").read_bytes(),
                                 (ROOT / "skills" / name / "SKILL.md").read_bytes())
        self.assertEqual(private.read_text(), "untouched")
        self.assertEqual(unrelated.read_text(), "unrelated")

    def test_removed_skills_move_to_backup_and_links_are_removed(self):
        self.assert_success(self.install("--skill", "cat-share", "--with-claude"))
        receipt = self.home / ".paseobility/updates/installed.json"
        data = json.loads(receipt.read_bytes())
        for name in ("ps", "ps-cua"):
            dest = self.home / ".agents/skills" / name
            dest.mkdir(parents=True)
            (dest / "SKILL.md").write_text(f"---\nname: {name}\n---\n")
            (dest / "local-note.txt").write_text(f"preserve {name}")
            data["files"].append({"path": str(dest.resolve()), "hashes": {"SKILL.md": "0" * 64}})
        for name in ("ps", "ps-orchestration"):
            (self.home / ".claude/skills" / name).symlink_to(f"../../.agents/skills/{name}")
        foreign = self.home / ".agents/skills/ps-orchestration/SKILL.md"
        foreign.parent.mkdir(parents=True)
        foreign.write_text("---\nname: someone-else\n---\n")
        receipt.write_text(json.dumps(data))

        result = self.install("--skill", "cat-share", "--with-claude")
        self.assert_success(result)
        for name in ("ps", "ps-cua"):
            self.assertFalse((self.home / ".agents/skills" / name).exists())
            copies = list((self.home / ".agents/skills-backups").glob(f"*/{name}/local-note.txt"))
            self.assertEqual([c.read_text() for c in copies], [f"preserve {name}"])
        for name in ("ps", "ps-orchestration"):
            self.assertFalse((self.home / ".claude/skills" / name).is_symlink())
        self.assertEqual(foreign.read_text(), "---\nname: someone-else\n---\n")
        self.assertIn("not recognized", result.stderr)
        paths = [Path(item["path"]).name for item in json.loads(receipt.read_bytes())["files"]]
        self.assertNotIn("ps", paths)
        self.assertNotIn("ps-cua", paths)
        self.assertIn("cat-share", paths)

    def test_old_ps_copy_of_installed_skill_moves_to_backup(self):
        (self.home / ".claude/skills").mkdir(parents=True)
        for name in ("ps-share", "ps-design"):
            dest = self.home / ".agents/skills" / name
            dest.mkdir(parents=True)
            (dest / "SKILL.md").write_text(f"---\nname: {name}\n---\n")
            (self.home / ".claude/skills" / name).symlink_to(f"../../.agents/skills/{name}")
        self.assert_success(self.install("--skill", "cat-share", "--with-claude"))
        self.assertFalse((self.home / ".agents/skills/ps-share").exists())
        self.assertEqual(len(list((self.home / ".agents/skills-backups").glob("*/ps-share/SKILL.md"))), 1)
        self.assertFalse((self.home / ".claude/skills/ps-share").is_symlink())
        self.assertTrue((self.home / ".agents/skills/ps-design/SKILL.md").is_file())
        self.assertTrue((self.home / ".claude/skills/ps-design").is_symlink())
        self.assertTrue((self.home / ".agents/skills/cat-share/SKILL.md").is_file())

    def test_removed_skill_links_are_reported_without_claude_flag(self):
        (self.home / ".claude/skills").mkdir(parents=True)
        (self.home / ".claude/skills/ps-cua").symlink_to("../../.agents/skills/ps-cua")
        result = self.install("--skill", "cat-share")
        self.assert_success(result)
        self.assertTrue((self.home / ".claude/skills/ps-cua").is_symlink())
        self.assertIn("rerun with --with-claude", result.stderr)

    def test_link_receipt_and_reinstall_preserve_link(self):
        args = ("--skill", "cat-write", "--with-claude")
        self.assert_success(self.install(*args))
        claude = self.home / ".claude/skills/cat-write"
        self.assertEqual(os.readlink(claude), "../../.agents/skills/cat-write")
        inode = claude.lstat().st_ino
        check_receipt(self, self.home, "cat-write", ".agents")
        self.assert_success(self.install(*args))
        self.assertEqual(claude.lstat().st_ino, inode)
        self.assertFalse((self.home / ".claude/skills-backups").exists())
        self.assert_success(self.install("--skill", "cat-share"))
        info = doctor_receipt(self.home)
        self.assertEqual(info["status"], "ok")
        self.assertEqual(info["skills"]["cat-write"]["claude_layout"], "correct_link")
        self.assertEqual(info["skills"]["cat-share"]["claude_layout"], "missing")

    def test_missing_perl_modules_force_backups_and_preserve_receipt(self):
        self.assert_success(self.install("--skill", "cat-write", "--claude-copy"))
        receipt = self.home / ".paseobility/updates/installed.json"
        previous = receipt.read_bytes()
        canonical = self.home / ".agents/skills/cat-write/SKILL.md"
        original = canonical.read_bytes()
        canonical.write_bytes(b"local patch")
        shim_dir = self.home / "bin"
        shim_dir.mkdir()
        shim = shim_dir / "perl"
        shim.write_text("#!/bin/sh\nexit 1\n")
        shim.chmod(0o755)
        env = dict(os.environ, PATH=str(shim_dir) + os.pathsep + os.environ["PATH"])

        result = self.install("--skill", "cat-write", "--skill", "cat-share",
                              "--with-claude", "--no-backup", env=env)
        self.assert_success(result)
        self.assertIn("Skipping the receipt and drift check", result.stderr)
        self.assertIn("backed up even with --no-backup", result.stderr)
        self.assertIn("doctor requires Python 3", result.stderr)
        self.assertEqual(receipt.read_bytes(), previous)
        self.assertEqual(canonical.read_bytes(), original)
        self.assertTrue((self.home / ".claude/skills/cat-share").is_symlink())
        for owner, contents in ((".agents", b"local patch"), (".claude", original)):
            backups = (self.home / owner / "skills-backups").glob("*/cat-write/SKILL.md")
            self.assertEqual([p.read_bytes() for p in backups], [contents])

    def test_stale_copy_and_file_drift_are_reported_and_backed_up(self):
        args = ("--skill", "cat-write")
        self.assert_success(self.install(*args, "--claude-copy"))
        canonical = self.home / ".agents/skills/cat-write"
        claude = self.home / ".claude/skills/cat-write"
        self.assertFalse(claude.is_symlink())
        (canonical / "SKILL.md").write_text("hotpatch")
        (canonical / "references/korean-style.md").unlink()
        (canonical / "local-only").write_text("extra")
        (claude / "local-claude").write_text("preserve this")
        report = doctor_receipt(self.home)
        info = report["skills"]["cat-write"]
        self.assertEqual(report["status"], "drift")
        self.assertEqual(info["agents"], {"modified": ["SKILL.md"], "extra": ["local-only"],
                                          "missing": ["references/korean-style.md"]})
        self.assertEqual(info["claude_layout"], "stale_copy")
        self.assertNotIn("local-only", json.dumps(doctor_receipt(self.home, details=False)))
        result = self.install(*args, "--with-claude", "--no-backup")
        self.assert_success(result)
        for name in ("SKILL.md", "references/korean-style.md", "local-only", "local-claude"):
            self.assertIn(name, result.stderr)
        self.assertTrue(claude.is_symlink())
        self.assertEqual(next((self.home / ".agents/skills-backups").glob("*/cat-write/SKILL.md")).read_text(), "hotpatch")
        self.assertEqual(next((self.home / ".claude/skills-backups").glob("*/cat-write/local-claude")).read_text(), "preserve this")
        self.assert_success(self.install(*args, "--claude-copy"))
        self.assertFalse(claude.is_symlink())
        self.assertEqual(doctor_receipt(self.home)["skills"]["cat-write"]["claude_layout"], "copy")

    def test_foreign_and_recognized_claude_links(self):
        args = ("--skill", "cat-write", "--with-claude")
        outside = self.home / "other"
        outside.mkdir()
        manifest = outside / "SKILL.md"
        manifest.write_text("---\nname: cat-write\n---\nForeign skill")
        claude = self.home / ".claude/skills/cat-write"
        claude.parent.mkdir(parents=True)
        claude.symlink_to(outside, target_is_directory=True)
        for mode in ("--with-claude", "--claude-copy"):
            result = self.install(*args, mode)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn("Refusing unrecognized Claude skill link", result.stderr)
            self.assertEqual(claude.resolve(), outside.resolve())
            self.assertFalse((self.home / ".agents/skills/cat-write").exists())
        shutil.copyfile(ROOT / "skills/cat-write/SKILL.md", manifest)
        (outside / "note").write_text("patch")
        self.assert_success(self.install(*args))
        self.assertEqual((outside / "note").read_text(), "patch")
        self.assertEqual(os.readlink(claude), "../../.agents/skills/cat-write")
        self.assertEqual(next((self.home / ".claude/skills-backups").glob("*/cat-write/note")).read_text(), "patch")

    def test_ps_write_install_copies_vendored_references(self):
        self.assert_success(self.install("--skill", "cat-write"))
        assert_ps_write_vendor(self, self.home)

    def test_single_skill_migrates_only_its_predecessors(self):
        self.seed()
        old = self.home / ".agents/skills/paseo-god"
        old.mkdir(parents=True)
        (old / "SKILL.md").write_text("---\nname: paseo-god\n---\n")
        self.assert_success(self.install("--skill", "cat-god", "--migrate-skills"))
        self.assertFalse(old.exists())
        for name in RETIRED:
            self.assertTrue((self.home / ".agents/skills" / name).exists())
        self.assertFalse((self.home / ".claude").exists())

    def test_no_migration_flag_preserves_old_entries(self):
        self.seed()
        self.assert_success(self.install())
        for name in RETIRED:
            self.assertTrue((self.home / ".agents/skills" / name).exists())

    def seed_renamed(self, base=".agents"):
        """Seed the v2 names that v3.0.0 renamed from paseo-<name> to ps-<name>."""
        names = [name.replace("cat-", "paseo-", 1) for name in
                 json.loads((ROOT / "paseobility.json").read_text())["skills"]
                 if name not in ("cat-plan", "cat-write")]
        for name in names:
            dest = self.home / base / "skills" / name
            dest.mkdir(parents=True)
            (dest / "SKILL.md").write_text(f"---\nname: {name}\n---\n")
            (dest / "local-note.txt").write_text(f"preserve {name}")
        return names

    def test_renamed_skills_move_to_backup_when_migrating(self):
        old_names = []
        for base in (".agents", ".claude"):
            old_names = self.seed_renamed(base)
        self.assertEqual(len(old_names), 4)
        self.assert_success(self.install("--migrate-skills", "--with-claude"))
        for base in (".agents", ".claude"):
            for old in old_names:
                new = old.replace("paseo-", "cat-", 1)
                self.assertFalse((self.home / base / "skills" / old).exists())
                self.assertTrue((self.home / base / "skills" / new / "SKILL.md").is_file())
                copies = list((self.home / base / "skills-backups").glob(f"*/{old}/local-note.txt"))
                self.assertEqual(len(copies), 1)
                self.assertEqual(copies[0].read_text(), f"preserve {old}")

    def test_renamed_skills_stay_with_a_warning_without_migration(self):
        old_names = self.seed_renamed()
        result = self.install()
        self.assert_success(result)
        for old in old_names:
            self.assertTrue((self.home / ".agents/skills" / old / "local-note.txt").is_file())
            self.assertIn(f"{old} still sits beside", result.stderr)
        self.assertIn("--migrate-skills", result.stderr)

    def test_single_renamed_skill_moves_only_its_old_name(self):
        old_names = self.seed_renamed()
        self.assert_success(self.install("--skill", "cat-god", "--migrate-skills"))
        for old in old_names:
            self.assertEqual((self.home / ".agents/skills" / old).exists(), old != "paseo-god")
        self.assertTrue((self.home / ".agents/skills/cat-god/SKILL.md").is_file())

    def test_repeated_migration_keeps_original_backup(self):
        self.seed()
        self.assert_success(self.install("--migrate-skills"))
        self.assert_success(self.install("--migrate-skills"))
        for name in RETIRED:
            copies = list((self.home / ".agents/skills-backups").glob(f"*/{name}/local-note.txt"))
            self.assertEqual(len(copies), 1)
            self.assertEqual(copies[0].read_text(), f"preserve {name}")

    def test_no_backup_does_not_discard_retired_entries(self):
        self.seed()
        self.assert_success(self.install("--no-backup", "--migrate-skills"))
        for name in RETIRED:
            self.assertEqual(len(list((self.home / ".agents/skills-backups").glob(f"*/{name}/local-note.txt"))), 1)

    def test_invalid_selection_aborts_before_replacing_existing_skills(self):
        skill = self.home / ".agents/skills/cat-write/SKILL.md"
        skill.parent.mkdir(parents=True)
        skill.write_text("local original")
        result = self.install("--skill", "cat-write", "--skill", "missing")
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(skill.read_text(), "local original")
        self.assertFalse((self.home / ".agents/skills-backups").exists())

    def test_skill_selection_requires_names_not_paths(self):
        result = self.install("--skill", "./cat-write")
        self.assertNotEqual(result.returncode, 0)
        self.assertFalse((self.home / ".agents").exists())

    def test_duplicate_selection_preserves_original_backup_once(self):
        skill = self.home / ".agents/skills/cat-write/SKILL.md"
        skill.parent.mkdir(parents=True)
        skill.write_text("local original")
        self.assert_success(self.install("--skill", "cat-write",
                                         "--skill", "cat-write"))
        backups = list((self.home / ".agents/skills-backups").glob(
            "*/cat-write/SKILL.md"))
        self.assertEqual([backup.read_text() for backup in backups], ["local original"])

    def test_unknown_ownership_aborts_before_installation(self):
        self.seed()
        old = self.home / ".agents/skills/paseo-session-brief/SKILL.md"
        old.write_text("---\nname: unrelated\n---\n")
        self.assertNotEqual(self.install("--migrate-skills").returncode, 0)
        self.assertEqual(old.read_text(), "---\nname: unrelated\n---\n")
        self.assertFalse((self.home / ".agents/skills/cat-write").exists())

    def test_symlink_aborts_without_touching_target(self):
        outside = self.home / "outside"
        outside.mkdir()
        (outside / "marker").write_text("keep")
        skill = self.home / ".agents/skills/paseo-session-brief"
        skill.parent.mkdir(parents=True)
        try:
            skill.symlink_to(outside, target_is_directory=True)
        except OSError as error:
            # Only skip when the host demonstrably cannot create a symlink;
            # on a capable host the assertions below must still run. Any other
            # errno (ENOENT, EIO, ...) is a real regression and re-raised.
            unsupported = (error.errno in SYMLINK_UNSUPPORTED_ERRNOS
                           or getattr(error, "winerror", None)
                           in SYMLINK_UNSUPPORTED_WINERRORS)
            if not unsupported:
                raise
            self.skipTest(f"symlink creation unavailable: {error}")
        self.assertNotEqual(self.install("--migrate-skills").returncode, 0)
        self.assertTrue(skill.is_symlink())
        self.assertEqual((outside / "marker").read_text(), "keep")


POWERSHELL = shutil.which("powershell.exe") if os.name == "nt" else shutil.which("pwsh")


@unittest.skipUnless(POWERSHELL, "PowerShell required for native installer tests")
class PowerShellSelectionTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="paseobility-powershell-")
        self.addCleanup(self.temp.cleanup)
        self.home = Path(self.temp.name) / "home [fixture] \ud55c\uae00"

    def install(self, *skills, with_claude=False):
        def quote(value):
            return "'" + str(value).replace("'", "''") + "'"
        script = (
            "$ErrorActionPreference='Stop'; & "
            + quote(ROOT / "scripts/paseobility-install.ps1")
            + " -TargetHome " + quote(self.home)
            + " -Skill @(" + ",".join(quote(skill) for skill in skills) + ")"
            + (" -WithClaude" if with_claude else "")
            + " -NoPaseoCheck"
        )
        encoded = base64.b64encode(script.encode("utf-16le")).decode("ascii")
        return subprocess.run([POWERSHELL, "-NoProfile", "-NonInteractive",
                               "-EncodedCommand", encoded],
                              capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=60)

    def test_windows_copy_receipt_and_drift(self):
        result = self.install("cat-write", with_claude=True)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        for owner in (".agents", ".claude"):
            check_receipt(self, self.home, "cat-write", owner)
        claude = self.home / ".claude/skills/cat-write"
        self.assertFalse(claude.is_symlink())
        (claude / "SKILL.md").write_text("local patch")
        (claude / "references/korean-style.md").unlink()
        report = doctor_receipt(self.home)["skills"]["cat-write"]
        self.assertEqual(report["claude_layout"], "stale_copy")
        self.assertEqual(report["claude"]["modified"], ["SKILL.md"])
        self.assertEqual(report["claude"]["missing"], ["references/korean-style.md"])
        result = self.install("cat-write", with_claude=True)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("modified SKILL.md", result.stdout)
        self.assertIn("missing references/korean-style.md", result.stdout)
        self.assertEqual(next((self.home / ".claude/skills-backups").glob("*/cat-write/SKILL.md")).read_text(), "local patch")

    def test_ps_write_install_copies_vendored_references(self):
        result = self.install("cat-write")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        assert_ps_write_vendor(self, self.home)

    def test_duplicate_selection_preserves_backup_under_literal_home_path(self):
        skill = self.home / ".agents/skills/cat-write/SKILL.md"
        skill.parent.mkdir(parents=True)
        skill.write_text("local original")
        result = self.install("cat-write", "cat-write")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        backups = list((self.home / ".agents/skills-backups").glob(
            "*/cat-write/SKILL.md"))
        self.assertEqual([backup.read_text() for backup in backups], ["local original"])
        self.assertEqual(skill.read_bytes(), (ROOT / "skills/cat-write/SKILL.md").read_bytes())

    def test_path_selection_is_rejected_before_any_writes(self):
        result = self.install("./cat-write")
        self.assertNotEqual(result.returncode, 0)
        self.assertFalse(self.home.exists())


if __name__ == "__main__":
    unittest.main()
