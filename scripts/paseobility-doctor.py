#!/usr/bin/env python3
"""Deterministic, read-only Paseobility/Paseo diagnostics (Python stdlib only).

Cross-platform: macOS, Linux, and Windows. The bash and PowerShell entry points
(scripts/paseobility-doctor.sh / .ps1) are thin wrappers over this script.

Design rules:
  * Read-only. Nothing is installed, started, stopped, or written. No GUI tool
    is ever invoked and no daemon is ever launched implicitly.
  * Bounded subprocess timeouts on every external command.
  * JSON mode emits only allow-listed, structured fields: statuses, counts,
    validated skill names, and sanitized semantic versions. It never emits
    absolute paths, raw command output, usernames, or arbitrary upstream text,
    so it does not rely on string replacement to hide secrets.

The skill source pack is anchored at the repository that contains this script
(script_dir/..); --root is the *project* under inspection and is independent of
it. --source-root overrides the pack location (used by isolated tests).

Exit code: 0 means "a report was generated", not "everything is ready".
"""

import argparse
import hashlib
import json
import os
import platform
import re
import shutil
import subprocess
import sys
import stat

SCHEMA = "paseobility-doctor/v2"
VERSION_FALLBACK = "dev"
VERSION_PATTERN = re.compile(
    r"(\d{1,4})\.(\d{1,4})\.(\d{1,4})(?:[-+][0-9A-Za-z.\-]{1,32})?")

# Fixed, allow-listed skill names. A manifest naming anything else is not
# trusted, so a compromised or edited manifest cannot smuggle new strings into
# the shareable report.
KNOWN_SKILLS = (
    "ps-agent-cleanup",
    "ps-browser",
    "ps-multi",
    "ps-plan",
    "ps-project",
    "ps-design",
    "ps-god",
    "ps-share",
    "ps-research",
    "ps-spyware-check",
    "ps-toss",
    "ps-write",
)

# Generated artifacts are never part of a shipped skill: they appear when the
# test suite imports/byte-compiles sources or when a macOS checkout is browsed.
# Excluding them keeps a whole-tree install comparison honest instead of
# reporting a false "modified".
TREE_SKIP_DIR_NAMES = frozenset({"__pycache__"})
TREE_SKIP_FILE_NAMES = frozenset({".DS_Store"})
TREE_SKIP_FILE_SUFFIXES = (".pyc",)


# --------------------------------------------------------------------------
# small helpers
# --------------------------------------------------------------------------

def extract_semver(text):
    """Return the first bounded semantic version in text, or None.

    Only the matched x.y.z token (plus an optional short pre-release/build
    suffix) is kept, so arbitrary command output can never reach the report."""
    if not isinstance(text, str):
        return None
    match = VERSION_PATTERN.search(text)
    return match.group(0) if match else None


def _read_tool_version(script_dir):
    version_file = os.path.join(os.path.dirname(script_dir), "VERSION")
    try:
        with open(version_file, "r", encoding="utf-8") as handle:
            value = handle.readline().strip()
    except OSError:
        return VERSION_FALLBACK
    return extract_semver(value) or VERSION_FALLBACK


def _os_token():
    system = platform.system().lower()
    if system == "darwin":
        return "macos"
    if system == "windows":
        return "windows"
    if system == "linux":
        return "linux"
    return system or "unknown"


def _arch_token():
    machine = platform.machine().lower()
    if machine in ("aarch64", "arm64"):
        return "arm64"
    if machine in ("x86_64", "amd64"):
        return "x86_64"
    if machine in ("i386", "i686", "x86"):
        return "x86"
    return machine or "unknown"


def run_command(argv, timeout):
    """Run argv with a bounded timeout. Returns (returncode|None, stdout)."""
    try:
        completed = subprocess.run(
            argv,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            stdin=subprocess.DEVNULL,
            timeout=max(0.1, timeout),
            check=False,
        )
    except (OSError, subprocess.SubprocessError):
        return None, ""
    output = completed.stdout.decode("utf-8", "replace")
    return completed.returncode, output


def first_line(text):
    for line in text.splitlines():
        stripped = line.strip()
        if stripped:
            return stripped
    return None


# --------------------------------------------------------------------------
# discovery
# --------------------------------------------------------------------------

def find_paseo_cli(override):
    if override:
        return override if os.path.exists(override) else None
    found = shutil.which("paseo")
    if found:
        return found
    candidates = ["/Applications/Paseo.app/Contents/Resources/bin/paseo"]
    local_appdata = os.environ.get("LOCALAPPDATA")
    if local_appdata:
        candidates.append(os.path.join(
            local_appdata, "Programs", "Paseo", "resources", "bin", "paseo.cmd"))
    for program_files in (os.environ.get("ProgramFiles"),
                          os.environ.get("ProgramFiles(x86)")):
        if program_files:
            candidates.append(os.path.join(
                program_files, "Paseo", "resources", "bin", "paseo.cmd"))
    for candidate in candidates:
        if os.path.exists(candidate):
            return candidate
    return None


# --------------------------------------------------------------------------
# manifest + integrity
# --------------------------------------------------------------------------

def load_manifest(source_root):
    """Return a trusted, normalized manifest, or None.

    Trusted means: a JSON object with a bounded semantic version and a non-empty
    ``skills`` list drawn only from KNOWN_SKILLS."""
    manifest_path = os.path.join(source_root, "paseobility.json")
    try:
        with open(manifest_path, "r", encoding="utf-8") as handle:
            data = json.load(handle)
    except (OSError, ValueError):
        return None
    if not isinstance(data, dict):
        return None
    version = extract_semver(data.get("version"))
    if not version:
        return None
    skills = data.get("skills")
    if not isinstance(skills, list) or not skills:
        return None
    if not all(isinstance(name, str) and name in KNOWN_SKILLS for name in skills):
        return None
    return {"version": version, "skills": list(dict.fromkeys(skills))}


def check_skill_source(source_root, manifest):
    skills_dir = os.path.join(source_root, "skills")
    if not os.path.isdir(skills_dir):
        return {
            "status": "missing",
            "manifest_version": manifest["version"] if manifest else None,
            "skills": 0,
            "missing_skills": list(KNOWN_SKILLS),
            "hint": "skill source directory is absent under the source pack",
        }
    present = sorted(
        entry for entry in os.listdir(skills_dir)
        if os.path.isfile(os.path.join(skills_dir, entry, "SKILL.md"))
    )
    missing = [name for name in KNOWN_SKILLS if name not in present]
    if manifest is None:
        status = "unknown"
        hint = "paseobility.json manifest missing or invalid; cannot verify the pack"
    elif missing:
        status = "incomplete"
        hint = "skill source is missing expected skills"
    else:
        status = "ok"
        hint = None
    return {
        "status": status,
        "manifest_version": manifest["version"] if manifest else None,
        "skills": len([name for name in present if name in KNOWN_SKILLS]),
        "missing_skills": missing,
        "hint": hint,
    }


def _tree_files(root, *, include_generated=False):
    """Relative-path -> absolute-path map for a shipped tree.

    Generated artifacts (``__pycache__``, ``*.pyc``, ``.DS_Store``) are skipped
    because they are never shipped and would otherwise show up as spurious
    differences. Read errors are re-raised (``os.walk`` swallows them by
    default) so an unreadable tree is reported as unknown, not silently clean."""
    files = {}

    def _raise(error):
        raise error

    for dirpath, dirs, names in os.walk(root, onerror=_raise):
        directories = []
        for name in dirs:
            if os.path.islink(os.path.join(dirpath, name)):
                names.append(name)
            elif include_generated or name not in TREE_SKIP_DIR_NAMES:
                directories.append(name)
        dirs[:] = sorted(directories)
        for name in names:
            if not include_generated and (name in TREE_SKIP_FILE_NAMES or name.endswith(TREE_SKIP_FILE_SUFFIXES)):
                continue
            full = os.path.join(dirpath, name)
            rel = os.path.relpath(full, root).replace(os.sep, "/")
            files[rel] = full
    return files


def _same_file(left, right):
    if not all(stat.S_ISREG(os.lstat(path).st_mode) for path in (left, right)):
        return False
    with open(left, "rb") as handle:
        left_bytes = handle.read()
    with open(right, "rb") as handle:
        right_bytes = handle.read()
    return left_bytes == right_bytes


def _tree_diff(source_dir, target_dir):
    source = _tree_files(source_dir)
    target = _tree_files(target_dir)
    missing = [rel for rel in source if rel not in target]
    modified = []
    for rel, path in source.items():
        if rel in target and not _same_file(path, target[rel]):
            modified.append(rel)
    extra = [rel for rel in target if rel not in source]
    return {"missing": missing, "modified": modified, "extra": extra}


def check_skill_install(target_dir, source_dir, optional, source_status):
    """Whole-tree comparison of an installed skill set against the source pack.

    Compares every shipped file (not just SKILL.md), so missing, modified, and
    extra files are all accounted for. The comparison is gated on a complete,
    trusted source pack: if the manifest is invalid or the source skills are
    missing, the installed tree cannot be judged, so the status is ``unknown``
    (never a false ``ok``). Unrelated extra skills in the target are ignored."""
    base = {
        "status": "unknown",
        "optional": optional,
        "skills_expected": len(KNOWN_SKILLS),
        "skills_present": 0,
        "missing_skills": [],
        "modified_skills": [],
        "extra_files": 0,
    }
    if source_status != "ok":
        base["hint"] = ("skill source is not a complete, trusted pack "
                        "(invalid/absent manifest or missing source skills); "
                        "install comparison skipped")
        return base
    if not os.path.isdir(target_dir):
        base["status"] = "absent"
        base["missing_skills"] = list(KNOWN_SKILLS)
        base["hint"] = ("optional install target is absent" if optional
                        else "install target directory is absent")
        return base
    missing = []
    modified = []
    extra = 0
    present = 0
    try:
        for name in KNOWN_SKILLS:
            src_skill = os.path.join(source_dir, name)
            if not os.path.isfile(os.path.join(src_skill, "SKILL.md")):
                continue
            tgt_skill = os.path.join(target_dir, name)
            if os.path.islink(tgt_skill):
                canonical = os.path.join(os.path.dirname(os.path.dirname(target_dir)), ".agents", "skills", name)
                if not optional or os.path.islink(canonical) or os.path.realpath(tgt_skill) != os.path.realpath(canonical):
                    modified.append(name)
                    continue
            if not os.path.isdir(tgt_skill):
                missing.append(name)
                continue
            present += 1
            diff = _tree_diff(src_skill, tgt_skill)
            extra += len(diff["extra"])
            if diff["missing"] or diff["modified"]:
                modified.append(name)
    except OSError:
        base["status"] = "unknown"
        base["hint"] = "one or more installed files could not be read"
        return base

    if missing and present == 0:
        status = "empty"
        hint = "no expected skills found in the install target"
    elif missing:
        status = "partial"
        hint = "some expected skills are not installed (selected install?)"
    elif modified or extra:
        status = "incomplete"
        hint = "installed tree differs from the source pack"
    else:
        status = "ok"
        hint = None
    return {
        "status": status,
        "optional": optional,
        "skills_expected": len(KNOWN_SKILLS),
        "skills_present": present,
        "missing_skills": missing,
        "modified_skills": modified,
        "extra_files": extra,
        "hint": hint,
    }


# --------------------------------------------------------------------------
# Paseo probe
# --------------------------------------------------------------------------

def check_paseo(cli, timeout):
    if not cli:
        return {
            "cli": "absent",
            "version": None,
            "reachability": "not_checked",
            "hint": "Paseo CLI not found; skills can still be installed without it",
        }
    code, output = run_command([cli, "--version"], timeout)
    version = extract_semver(output) if code == 0 else None
    daemon_code, daemon_output = run_command([cli, "daemon", "status", "--json"], timeout)
    if daemon_code is None:
        reachability = "unknown"
        hint = "could not run `paseo daemon status --json`"
    elif daemon_code == 0:
        # The status command also exits zero for a stopped daemon.
        data = _load_json(daemon_output)
        connected = data.get("connectedDaemon") if isinstance(data, dict) else None
        if connected == "reachable":
            reachability = "reachable"
            hint = None
        elif connected in ("unreachable", "not_probed"):
            reachability = "unreachable"
            hint = "Paseo daemon is not reachable; start Paseo if you need live tools"
        else:
            reachability = "unknown"
            hint = "Paseo daemon status schema not recognized"
    else:
        reachability = "unreachable"
        hint = "Paseo daemon is not reachable; start Paseo if you need live tools"
    return {"cli": "present", "version": version,
            "reachability": reachability, "hint": hint}


def _load_json(text):
    try:
        return json.loads(text)
    except (ValueError, TypeError):
        return None


# --------------------------------------------------------------------------
# report assembly
# --------------------------------------------------------------------------

def resolve_project_root(root_arg):
    if root_arg:
        candidate = os.path.abspath(os.path.expanduser(root_arg))
        if not os.path.isdir(candidate):
            raise ValueError("root path is not a directory")
        return candidate
    code, output = run_command(["git", "rev-parse", "--show-toplevel"], 5)
    if code == 0:
        toplevel = first_line(output)
        if toplevel and os.path.isdir(toplevel):
            return os.path.abspath(toplevel)
    return os.getcwd()


def receipt_tree(root):
    if os.path.islink(root):
        raise ValueError("linked skill root")
    if not os.path.exists(root):
        return {}
    hashes = {}
    for rel, path in _tree_files(root, include_generated=True).items():
        if stat.S_ISREG(os.lstat(path).st_mode):
            digest = hashlib.sha256()
            with open(path, "rb") as handle:
                for chunk in iter(lambda: handle.read(1024 * 1024), b""):
                    digest.update(chunk)
            hashes[rel] = digest.hexdigest()
        else:
            hashes[rel] = None
    return hashes


def receipt_diff(actual, expected):
    return {
        "modified": sorted(p for p in actual.keys() & expected.keys() if actual[p] != expected[p]),
        "missing": sorted(expected.keys() - actual.keys()),
        "extra": sorted(actual.keys() - expected.keys()),
    }


def check_receipt(target_home):
    physical_home = os.path.realpath(target_home)
    path = os.path.join(target_home, ".paseobility", "updates", "installed.json")
    result = {"status": "absent", "version": None, "skills": {}}
    entries = {}
    try:
        with open(path, encoding="utf-8-sig") as handle:
            receipt = json.load(handle)
        # Never take a filesystem path to inspect from the receipt.
        allowed = {
            os.path.normcase(os.path.join(base, owner, "skills", name)): (owner, name)
            for base in (target_home, physical_home)
            for owner in (".agents", ".claude") for name in KNOWN_SKILLS
        }
        entries = {allowed[os.path.normcase(item["path"])]: item for item in receipt["files"]}
        if not entries or len(entries) != len(receipt["files"]):
            raise ValueError("invalid receipt entries")
        result["version"] = extract_semver(receipt.get("version"))
        result["status"] = "ok" if any("hashes" in item for item in entries.values()) else "legacy"
    except FileNotFoundError:
        pass
    except (OSError, TypeError, KeyError, ValueError):
        entries = {}
        result["status"] = "invalid"
    for skill in KNOWN_SKILLS:
        canonical = os.path.join(target_home, ".agents", "skills", skill)
        claude = os.path.join(target_home, ".claude", "skills", skill)
        agent_entry = entries.get((".agents", skill), {})
        claude_entry = entries.get((".claude", skill), {})
        if not (agent_entry or claude_entry or os.path.lexists(canonical) or os.path.lexists(claude)):
            continue
        info = result["skills"][skill] = {"claude_layout": "missing"}
        try:
            actual = receipt_tree(canonical)
            copies = [("agents", actual, agent_entry)]
            if os.path.islink(claude):
                correct = os.path.isdir(canonical) and os.path.realpath(claude) == os.path.realpath(canonical)
                info["claude_layout"] = "correct_link" if correct else "foreign_link"
            else:
                other = receipt_tree(claude)
                if os.path.isdir(claude):
                    info["claude_layout"] = ("copy" if not claude_entry.get("link") and
                                             actual == other else "stale_copy")
                baseline = agent_entry if claude_entry.get("link") else claude_entry
                if other or claude_entry:
                    copies.append(("claude", other, baseline))
            for owner, files, entry in copies:
                if "hashes" in entry:
                    hashes = entry["hashes"]
                    if not isinstance(hashes, dict) or not hashes or not all(
                        isinstance(h, str) and re.fullmatch(r"[0-9a-f]{64}", h) for h in hashes.values()
                    ):
                        raise ValueError("invalid receipt hashes")
                    info[owner] = receipt_diff(files, hashes)
                    if any(info[owner].values()):
                        result["status"] = "drift"
                        if owner == "claude" and info["claude_layout"] == "copy":
                            info["claude_layout"] = "stale_copy"
            if claude_entry and (info["claude_layout"] in ("missing", "foreign_link", "stale_copy") or
                                 (not claude_entry.get("link") and info["claude_layout"] == "correct_link")):
                result["status"] = "drift"
        except (OSError, ValueError):
            info["status"] = "unknown"
            result["status"] = "unknown"
    return result


def build_report(args):
    script_dir = os.path.dirname(os.path.abspath(__file__))
    source_root = os.path.abspath(os.path.expanduser(
        args.source_root)) if args.source_root else os.path.dirname(script_dir)
    project_root = resolve_project_root(args.root)
    target_home = os.path.abspath(os.path.expanduser(
        args.target_home)) if args.target_home else os.path.expanduser("~")

    manifest = load_manifest(source_root)
    source_dir = os.path.join(source_root, "skills")
    source_info = check_skill_source(source_root, manifest)
    install_targets = {
        "agents": (os.path.join(target_home, ".agents", "skills"), False),
        "claude": (os.path.join(target_home, ".claude", "skills"), True),
    }

    paseo_cli = find_paseo_cli(args.paseo)

    report = {
        "schema": SCHEMA,
        "tool_version": _read_tool_version(script_dir),
        "platform": {"os": _os_token(), "arch": _arch_token()},
        "skill_source": source_info,
        "install_receipt": check_receipt(target_home),
        "skill_install": {
            name: check_skill_install(target, source_dir, optional,
                                      source_info["status"])
            for name, (target, optional) in install_targets.items()
        },
        "paseo": check_paseo(paseo_cli, args.timeout),
    }
    return report, project_root, source_root, target_home


def render_text(report, project_root, source_root, target_home):
    lines = []
    add = lines.append
    add("Paseobility doctor")
    add("project root: %s" % project_root)
    add("source pack:  %s" % source_root)
    add("target home:  %s" % target_home)

    source = report["skill_source"]
    add("")
    add("== Skill source ==")
    add("manifest_version: %s" % source["manifest_version"])
    add("skills: %s" % source["skills"])
    add("status: %s" % source["status"])
    if source["missing_skills"]:
        add("missing: %s" % ", ".join(source["missing_skills"]))
    if source.get("hint"):
        add("hint: %s" % source["hint"])

    add("")
    add("== Skill install ==")
    for name, info in sorted(report["skill_install"].items()):
        detail = "status=%s skills=%s/%s" % (
            info["status"], info["skills_present"], info["skills_expected"])
        if info["missing_skills"]:
            detail += " missing=%s" % ",".join(info["missing_skills"])
        if info["modified_skills"]:
            detail += " modified=%s" % ",".join(info["modified_skills"])
        if info["extra_files"]:
            detail += " extra_files=%s" % info["extra_files"]
        add("%s: %s" % (name, detail))
        if info.get("hint"):
            add("    hint: %s" % info["hint"])

    add("")
    receipt = report["install_receipt"]
    add("== Install receipt ==")
    add("status: %s" % receipt["status"])
    for skill, info in sorted(receipt["skills"].items()):
        add("%s: Claude %s" % (skill, info["claude_layout"]))
        for owner in ("agents", "claude"):
            for kind, paths in info.get(owner, {}).items():
                for path in paths:
                    add("    %s %s %s" % (owner, kind, json.dumps(path, ensure_ascii=False)))
    add("")
    add("== Paseo ==")
    paseo = report["paseo"]
    add("cli: %s" % paseo["cli"])
    add("version: %s" % (paseo["version"] or "unknown"))
    add("daemon: %s" % paseo["reachability"])
    if paseo.get("hint"):
        add("hint: %s" % paseo["hint"])

    add("")
    add("Note: exit 0 means a report was generated, not that everything is ready.")
    return "\n".join(lines)


def build_parser():
    parser = argparse.ArgumentParser(
        description="Read-only Paseobility/Paseo diagnostics (JSON or text).")
    parser.add_argument("--root", default=None,
                        help="project root under inspection (default: git "
                             "toplevel or cwd); independent of the pack")
    parser.add_argument("--source-root", default=None,
                        help="override the skill pack root (default: the repo "
                             "containing this script)")
    parser.add_argument("--target-home", default=None,
                        help="home containing installed skills (default: ~)")
    parser.add_argument("--json", action="store_true",
                        help="emit deterministic shareable JSON (allow-listed)")
    parser.add_argument("--file-details", action="store_true",
                        help="include relative drift filenames in JSON (local report)")
    parser.add_argument("--paseo", default=None, help="explicit paseo CLI path")
    parser.add_argument("--timeout", type=float, default=5.0,
                        help="per-command timeout in seconds (default: 5)")
    return parser


def main(argv=None):
    parser = build_parser()
    args = parser.parse_args(argv)
    if args.timeout <= 0:
        parser.error("--timeout must be positive")

    try:
        report, project_root, source_root, target_home = build_report(args)
    except ValueError as error:
        print("[doctor] %s" % error, file=sys.stderr)
        return 2

    if args.json:
        if not args.file_details:
            for info in report["install_receipt"]["skills"].values():
                for owner in ("agents", "claude"):
                    if owner in info:
                        info[owner] = {kind: len(paths) for kind, paths in info[owner].items()}
        print(json.dumps(report, indent=2, sort_keys=True))
    else:
        print(render_text(report, project_root, source_root, target_home))
    return 0


if __name__ == "__main__":
    sys.exit(main())
