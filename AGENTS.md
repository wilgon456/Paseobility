# Paseobility Agent Install Guide

Use this file when a user gives you this repository URL and asks you to install
or set up Paseobility for their local Paseo environment.

This repository is designed for an AI-agent install flow: the user gives Codex,
Claude, or a Paseo agent the GitHub URL, and the agent reads this file before
copying the bundled skills into the local skill directory.

## Paseo Share fast path

If the user gives this repository URL and asks to install `cat-share`, share
files between Paseo computers, or enable mobile artifact viewing, proceed with
the single-skill installation without asking them to choose among the bundled
skills.

Do not confuse the two repositories involved:

- This Paseobility repository is the **skill source** used for installation.
- The user's separate private repository is the **artifact repository** used
  later by `cat-share`.

Installing the skill does not create the artifact repository. On the first
actual share request, run `status`; when unconfigured, use `onboard`. If GitHub
CLI is missing or unauthenticated, ask the user to install `gh` or run
`gh auth login --hostname github.com`. After authentication, onboarding must
target the authenticated account’s private `<login>/paseo_share` repository,
creating it when absent or reusing it only when empty or already recognized as
a Paseo Share repository. Refuse public, unrelated, or incompletely inspected
same-name repositories. Use explicit `setup <repo-url>` for Forgejo or a custom
remote.

Use the convenience installer so an existing installation is backed up:

```bash
./scripts/paseobility-init.sh --skill cat-share --no-context
```

On Windows PowerShell:

```powershell
.\scripts\paseobility-install.ps1 -Skill cat-share
```

When running under Claude Code or when the user requests Claude support, also
install the same skill into the Claude directory:

```bash
./scripts/paseobility-init.sh --skill cat-share --with-claude --no-context
```

```powershell
.\scripts\paseobility-install.ps1 -Skill cat-share -WithClaude
```

After installation, check the receipt in `~/.paseobility/updates/installed.json`.
A relative Claude skill link resolving to the canonical `.agents/skills/<skill>`
directory is a valid installation. Verify the installed `SKILL.md` and
`scripts/paseo-share.js` exist. When Node.js is available, run the installed
`paseo-share.test.js`. Do not restart Orca or the Paseo daemon. Tell the user
to open a new agent session or reload integrations, and give this first-use prompt:

```text
/cat-share 이 파일을 공유해줘.
GitHub 연결이 필요하면 먼저 알려주고, 연결되어 있으면 내 계정의
private paseo_share 저장소를 안전하게 준비해서 사용해줘.
```

Paseobility supports Orca and Paseo through the same skill installation. Copy
each directory under `skills/` into the user's local skills directory. No
package build is required.

## Paseo Multi single-skill install

For a request to operate several Paseo computers or install `cat-multi`, use
`./scripts/paseobility-init.sh --skill cat-multi --no-context` (Windows:
`.\scripts\paseobility-install.ps1 -Skill cat-multi`). Add `--with-claude`
/ `-WithClaude` when Claude support is requested. Installation copies the skill
only; it does not import private host connections, install or restart Paseo,
or run commands on another PC. Register trusted host connections locally as
explained in `skills/cat-multi/references/connections.md`.

The adapter is verified with macOS and Windows controllers using the Paseo
0.11.2 client and Mac/Windows remote hosts. Linux is unverified. See
`docs/paseo-multi-validation.md`; this does not change the older compatibility
records for other skills.

## Consolidated skill migration

The package contains eleven skills. v4.0.0 removed `ps`, `ps-cua`,
`ps-orchestration` and `ps-spyware-check`; see `docs/scope.md`. `cat-plan` and `cat-write` are explicit-only
planning and writing harnesses; install either with `--skill <name>` (PowerShell:
`-Skill <name>`). They retain their own evidence checks. `cat-toss` wraps the official Toss
Apps-in-Toss Harness for planning, scaffolding, development, phone testing and
pre-launch review; install it alone with `--skill cat-toss`. Console OAuth and
provider-specific debugger setup remain separate from copying the skill. `cat-god` is explicit-only task execution,
verification and resumption; install it alone with
`./scripts/paseobility-init.sh --skill cat-god --no-context` (Windows:
`.\scripts\paseobility-install.ps1 -Skill cat-god`). Its Node helper creates
local run records only; it does not execute tasks or save native memory.
`cat-design` is the web and app frontend workflow; its `scripts/design-check.mjs` renders a page at phone, tablet and desktop widths in headless Ego Lite on macOS or Chrome/Playwright Chromium (Ego is never auto-selected on Windows, where every launch opens the Default apps settings window; Microsoft Edge is never auto-selected) and must report zero errors before UI work is called done. `paseo-session-brief` and `paseo-project-bootstrap`
are brief/setup modes in `cat-project`. Ordinary web page work stays with
`cat-browser`, which defaults to
Ego Lite for ordinary web work: one TaskSpace and its existing task tab, reused
across rounds, with explicit completion through Ego's current runtime guide.
An explicitly selected Chrome keeps the existing-window workflow. Missing Ego,
CLI/PATH gaps and connection failures never automatically select Chrome; check
the target host and report the gap. The macOS `chrome-tabs.py` helper
records Chrome tab ownership and recovers uncertain creation without duplicate
tabs. CloakBrowser, Paseo `browser_*` and Playwright CLI are named, requested
alternatives. Connection failures never silently switch browsers. No duplicate alias skills are installed.

For an authorized update, use `--migrate-skills` (PowerShell: `-MigrateSkills`)
to move selected predecessors to backup after installing replacements. This
also handles old `paseo-computer-use` -> `cat-browser` and retired
`paseo-skill-save` on full migration. Without the flag, old directories remain.
v3.0.0 renamed every skill from `paseo-<name>` to `ps-<name>`; the same flag
moves a recognized old copy to backup once its `ps-<name>` replacement is
installed. When the installer warns that an old copy still sits beside the new
one, tell the user: both would load until they approve the migration.
Never delete private skill-library/runtime data. Report the backup path.

Every install run also moves a copy of a removed skill (`ps`, `ps-cua`,
`ps-orchestration`) that declares its own name to the same backup directory and
deletes the Claude link `../../.agents/skills/<name>` that the installer
created. A copy with another name is left in place with a warning. Without
`--with-claude`, the installer leaves `~/.claude/skills` alone and warns about
removed entries there.

## Diagnostics

`./scripts/paseobility-doctor.sh --root /path/to/project` (macOS/Linux) and
`.\scripts\paseobility-doctor.ps1 -Root .` (Windows) are thin wrappers over the
read-only, bounded `scripts/paseobility-doctor.py` (Python 3 stdlib). It reports
skill source/install integrity and Paseo version/reachability separately;
`--json` is a deterministic, redacted, shareable report. A successful `paseo daemon status --json` exit code does not prove
the daemon is reachable: doctor inspects `connectedDaemon`, and `not_probed` or
`unreachable` is never a readiness pass.

## Supported install target

Install for the Paseo/Codex-style skill path:

- macOS/Linux: `~/.agents/skills`
- Windows: `%USERPROFILE%\.agents\skills`

Optional Claude Code install target:

- macOS/Linux: `~/.claude/skills`
- Windows: `%USERPROFILE%\.claude\skills`

## Agent workflow

1. Clone or check out the repository or PR branch the user provided.
2. Confirm the local checkout root.
3. Confirm the repository contains `skills/*/SKILL.md`.
4. Detect the user OS.
5. Before overwriting an existing same-name skill directory, record the backup
   path. The convenience installers back up by default.
6. Prefer a temporary-home install test first when the user asks for validation.
7. Use the platform installer below for the selected skills.
8. For Claude support use `--with-claude` on Unix or `-WithClaude` on Windows.
   Unix creates relative links. Use `--claude-copy` for independent copies.
9. Inspect the receipt and run doctor against the same target home. Report
   any changed files, refused links, and the paths of replacement backups.
10. If Paseo CLI is available, start a fresh read-only test agent to verify that
    `/cat-project` is recognized, then archive the test agent.
11. Tell the user to start a new agent session or reload integrations if the
   skills do not appear immediately.

## macOS/Linux commands

Convenience installer:

```bash
./scripts/paseobility-init.sh --no-context
./scripts/paseobility-init.sh --with-claude --no-context
./scripts/paseobility-init.sh --skill cat-agent-cleanup --no-context
```

Existing same-name skills are backed up to
`~/.agents/skills-backups/Paseobility-<version>-<timestamp>/` unless
`--no-backup` is passed. Changed files retain a backup even with that flag.

## Windows PowerShell commands

Convenience installer:

```powershell
.\scripts\paseobility-install.ps1
.\scripts\paseobility-install.ps1 -WithClaude
.\scripts\paseobility-install.ps1 -Skill cat-agent-cleanup
.\scripts\paseobility-install.ps1 -Skill cat-share

# Temp-home install test:
.\scripts\paseobility-install.ps1 -TargetHome $tmp.FullName
```

Use `-Skill <name>` when the user asks to update or validate one bundled skill
without touching the other installed skills.

Existing same-name skills are backed up to
`%USERPROFILE%\.agents\skills-backups\Paseobility-<version>-<timestamp>\`
unless `-NoBackup` is passed. Changed files retain a backup even with that flag.

## Paseo CLI detection

Paseo CLI is useful for diagnosis but not required for copying skills.
Paseo support is frozen at 0.19.1: the hourly compatibility workflow no longer
runs, and newer Paseo releases are not tracked. The records below are history.
The current local compatibility baseline is Paseo 0.10.2; see
`docs/compatibility-0.10.2.md` for verified layers and limitations (the
`docs/compatibility-0.9.0-beta.2.md` record is retained as history). Paseo
0.12.0 was checked statically only (v0.11.4..v0.12.0 source diff and the
published 0.12.0 CLI's `--help`; no 0.12 daemon was run); the resulting fixes
and open items are in `docs/compatibility-0.12.0.md`. Paseo 0.13.0 was run live
from throwaway homes (plugin install on 0.12.0 and 0.13.0 daemons, cleanup and
multi adapters on 0.13.0); see `docs/compatibility-0.13.0.md`. Paseo 0.15.2 was checked with a throwaway
daemon, live plugin RPCs and cleanup/multi adapters; 0.13.2, 0.14.0 and
0.15.2 compiler/SDK registrations are covered by
`scripts/check-plugin-runtime.mjs`. See `docs/compatibility-0.15.2.md` for
verified layers and UI limits. Refresh
`docs/paseo-cli-surface.json` with `scripts/paseo-cli-surface.py` when a new
Paseo release changes the CLI. When a CLI is found, run
`paseo --version` and report the detected version; do not downgrade, update, or
restart Orca or Paseo as part of skill installation. A future version is not by
itself an install failure, but behavior-sensitive validation should use the tool
names and schemas documented in the installed base `paseo` skill.

Check common locations:

- PATH: `paseo`
- macOS app bundle: `/Applications/Paseo.app/Contents/Resources/bin/paseo`
- Windows app bundle: `C:\Program Files\Paseo\resources\bin\paseo.cmd`
- Windows per-user app bundle:
  `%LOCALAPPDATA%\Programs\Paseo\resources\bin\paseo.cmd`

Do not restart Orca or the Paseo daemon unless the user explicitly asks.
Restarting can terminate running agents.

## Project bootstrap

For a target project, use `/cat-project` after installation, or run
the bash context helper in Unix-like environments:

```bash
./scripts/paseobility-context.sh --root /path/to/project
```

On Windows native PowerShell, do not claim full context-script support. Instead,
read the same sources directly:

- `README*`
- `docs/**/*.md`
- `AGENTS.md`
- `CLAUDE.md`
- `.cursor/rules/**`
- `.github/copilot-instructions.md`
- `package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, `Makefile`

Then summarize install/dev/build/test commands for the user.
