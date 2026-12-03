# Paseobility Agent Install Guide

Use this file when a user gives you this repository URL and asks you to install
or set up Paseobility for their local Paseo environment.

This repository is designed for an AI-agent install flow: the user gives Codex,
Claude, or a Paseo agent the GitHub URL, and the agent reads this file before
copying the bundled skills into the local skill directory.

## Paseo Share fast path

If the user gives this repository URL and asks to install `ps-share`, share
files between Paseo computers, or enable mobile artifact viewing, proceed with
the single-skill installation without asking them to choose among the bundled
skills.

Do not confuse the two repositories involved:

- This Paseobility repository is the **skill source** used for installation.
- The user's separate private repository is the **artifact repository** used
  later by `ps-share`.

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
./scripts/paseobility-init.sh --skill ps-share --no-context
```

On Windows PowerShell:

```powershell
.\scripts\paseobility-install.ps1 -Skill ps-share
```

When running under Claude Code or when the user requests Claude support, also
install the same skill into the Claude directory:

```bash
./scripts/paseobility-init.sh --skill ps-share --with-claude --no-context
```

```powershell
.\scripts\paseobility-install.ps1 -Skill ps-share -WithClaude
```

After installation, verify the installed `SKILL.md` and
`scripts/paseo-share.js` exist. When Node.js is available, run the installed
`paseo-share.test.js`. Do not restart Orca or the Paseo daemon. Tell the user
to open a new agent session or reload integrations, and give this first-use prompt:

```text
/ps-share 이 파일을 공유해줘.
GitHub 연결이 필요하면 먼저 알려주고, 연결되어 있으면 내 계정의
private paseo_share 저장소를 안전하게 준비해서 사용해줘.
```

Paseobility supports Orca and Paseo through the same skill installation. Copy
each directory under `skills/` into the user's local skills directory. No
package build is required.

## Paseo Multi single-skill install

For a request to operate several Paseo computers or install `ps-multi`, use
`./scripts/paseobility-init.sh --skill ps-multi --no-context` (Windows:
`.\scripts\paseobility-install.ps1 -Skill ps-multi`). Add `--with-claude`
/ `-WithClaude` when Claude support is requested. Installation copies the skill
only; it does not import private host connections, install or restart Paseo,
or run commands on another PC. Register trusted host connections locally as
explained in `skills/ps-multi/references/connections.md`.

The adapter is verified with macOS and Windows controllers using the Paseo
0.11.2 client and Mac/Windows remote hosts. Linux is unverified. See
`docs/paseo-multi-validation.md`; this does not change the older compatibility
records for other skills.

## Consolidated skill migration

The package contains fifteen skills. `ps-plan` and `ps-write` are explicit-only
planning and writing harnesses; install either with `--skill <name>` (PowerShell:
`-Skill <name>`). They check the local catalog once when available and retain
their own evidence checks. `ps` is the explicit, on-demand local
skill catalog: it lists skills across agent homes and reads a selected skill's
original `SKILL.md` without installing or copying it. Install it alone with
`--skill ps` (PowerShell: `-Skill ps`). `ps-toss` wraps the official Toss
Apps-in-Toss Harness for planning, scaffolding, development, phone testing and
pre-launch review; install it alone with `--skill ps-toss`. Console OAuth and
provider-specific debugger setup remain separate from copying the skill. `ps-god` is explicit-only task execution,
verification and resumption; install it alone with
`./scripts/paseobility-init.sh --skill ps-god --no-context` (Windows:
`.\scripts\paseobility-install.ps1 -Skill ps-god`). Its Node helper creates
local run records only; it does not execute tasks or save native memory.
`ps-design` is the web and app frontend workflow; its `scripts/design-check.mjs` renders a page at phone, tablet and desktop widths in headless Ego Lite on macOS or Chrome/Playwright Chromium (Ego is never auto-selected on Windows, where every launch opens the Default apps settings window; Microsoft Edge is never auto-selected) and must report zero errors before UI work is called done. `paseo-agent-tournament` is comparison mode
in `ps-orchestration`; `paseo-session-brief` and `paseo-project-bootstrap`
are brief/setup modes in `ps-project`. `ps-cua` drives native desktop
apps through the separately installed trycua Cua Driver when a task needs a
native app GUI; ordinary web page work stays with `ps-browser`, which defaults to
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
also handles old `paseo-computer-use` -> `ps-browser` and retired
`paseo-skill-save` on full migration. Without the flag, old directories remain.
v3.0.0 renamed every skill from `paseo-<name>` to `ps-<name>`; the same flag
moves a recognized old copy to backup once its `ps-<name>` replacement is
installed. When the installer warns that an old copy still sits beside the new
one, tell the user: both would load until they approve the migration.
Never delete private skill-library/runtime data. Report the backup path.

## Cua Driver runtime

Selecting `ps-cua`, or installing the full package, also ensures the trycua
Cua Driver runtime through `scripts/paseobility-cua-driver.sh` (Windows:
`scripts/paseobility-cua-driver.ps1`). A driver counts as present only when
`cua-driver --version` succeeds; an existing working driver is reused and never
auto-upgraded. A candidate that exists but fails `--version` is reported as
broken and left untouched (non-zero exit), never overwritten. Selecting only
other skills has no driver side effects.

- The helper fetches the pinned installer scripts (commit
  `81f3e1bbc0d113c1a33a71b4150fb6ece6a5e9cd`, Cua Driver `0.39.0`) and runs
  them from a temp directory. It never edits PATH or registers MCP config, and
  it never starts the daemon: the pinned `install.sh` / `_install-rust.sh` only
  resolve/download a release and stop stale daemons
  (https://github.com/trycua/cua/blob/81f3e1bbc0d113c1a33a71b4150fb6ece6a5e9cd/libs/cua-driver/scripts/).
  An explicit `CUA_DRIVER_RS_VERSION` pin outranks the installer's baked
  version, and the pinned installer refuses withdrawn releases. The pin is a
  source/schema-reviewed contract; `0.28.2` remains the last version exercised
  end-to-end. The 0.39.0 installer stops this user's release-driver processes
  and unregisters other Cua app copies without deleting their files. An
  explicit runtime upgrade needs session/process checks and an archive backup;
  it is distinct from the helper's existing-driver reuse policy. See
  `docs/dependency-validation-2026-11-06.md` for verification and limitations.
- On Windows the helper installs into a private, Paseobility-owned staging bin
  and then publishes only the executable set (`cua-driver.exe`,
  `cua-driver-uia.exe`, `cua-cursor-theme.exe`) into the shared bin dir. It does
  not hand the shared dir to the upstream installer, which requires a free path
  for its directory junction and refuses an existing non-junction directory. It
  never overwrites an existing binary (identical content is left alone; a
  differing collision aborts), rolls back only the files its own run added on
  failure, restores the process environment, and removes a staged junction as a
  link rather than recursing through it.
- `--skip-cua-driver` / `-SkipCuaDriver` installs skills only
  (docs-only/offline).
- A custom `--target-home` / `-TargetHome` skips the real-host runtime by
  default and logs why. `--allow-host-runtime` / `-AllowHostRuntime` allows real
  host runtime installation even when the skills `--target-home` is custom; the
  driver still installs at its normal host location (macOS writes
  `/Applications/CuaDriver.app` and `~/.cua-driver`), so it is not a sandbox.
  Do not repurpose `HOME` for tests.
- A runtime failure exits non-zero and states that skills were copied but the
  runtime setup failed (installation may be incomplete). Re-run or pass the skip
  flag.
- macOS Accessibility and Screen Recording grants stay manual. Binary presence
  is not permission readiness.
- A raw `cp -R` / `Copy-Item` copies documents only and cannot install the
  driver; use the installers for the runtime.

## Diagnostics

`./scripts/paseobility-doctor.sh --root /path/to/project` (macOS/Linux) and
`.\scripts\paseobility-doctor.ps1 -Root .` (Windows) are thin wrappers over the
read-only, bounded `scripts/paseobility-doctor.py` (Python 3 stdlib). It reports
skill source/install integrity, Paseo version/reachability, Cua version,
permissions, and MCP separately; `--json` is a deterministic, redacted, shareable
report. `--check-mcp` is explicit-only and probes MCP protocol/tools discovery
over one stdio connection; it is not a GUI end-to-end test. An absent,
not-checked, or unknown Cua state is never success, and no GUI probe runs
implicitly. A successful `paseo daemon status --json` exit code does not prove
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
7. Create the target skills directory if it does not exist.
8. Copy `skills/*` into the target skills directory.
9. If the user also wants Claude Code support, copy the same `skills/*` into
   the Claude skills directory.
10. If Paseo CLI is available, start a fresh read-only test agent to verify that
    `/ps-project` is recognized, then archive the test agent.
11. Tell the user to start a new agent session or reload integrations if the
   skills do not appear immediately.

## macOS/Linux commands

```bash
mkdir -p "$HOME/.agents/skills"
cp -R skills/* "$HOME/.agents/skills/"
```

Optional Claude Code:

```bash
mkdir -p "$HOME/.claude/skills"
cp -R skills/* "$HOME/.claude/skills/"
```

Convenience installer:

```bash
./scripts/paseobility-init.sh --no-context
./scripts/paseobility-init.sh --with-claude --no-context
./scripts/paseobility-init.sh --skill ps-agent-cleanup --no-context
```

Existing same-name skills are backed up to
`~/.agents/skills-backups/Paseobility-<version>-<timestamp>/` unless
`--no-backup` is passed.

## Windows PowerShell commands

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.agents\skills" | Out-Null
Copy-Item -Recurse -Force ".\skills\*" "$env:USERPROFILE\.agents\skills\"
```

Optional Claude Code:

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.claude\skills" | Out-Null
Copy-Item -Recurse -Force ".\skills\*" "$env:USERPROFILE\.claude\skills\"
```

Convenience installer:

```powershell
.\scripts\paseobility-install.ps1
.\scripts\paseobility-install.ps1 -WithClaude
.\scripts\paseobility-install.ps1 -Skill ps-agent-cleanup
.\scripts\paseobility-install.ps1 -Skill ps-share

# Temp-home install test:
.\scripts\paseobility-install.ps1 -TargetHome $tmp.FullName
```

Use `-Skill <name>` when the user asks to update or validate one bundled skill
without touching the other installed skills.

Existing same-name skills are backed up to
`%USERPROFILE%\.agents\skills-backups\Paseobility-<version>-<timestamp>\`
unless `-NoBackup` is passed.

## Paseo CLI detection

Paseo CLI is useful for diagnosis but not required for copying skills.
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

For a target project, use `/ps-project` after installation, or run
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
