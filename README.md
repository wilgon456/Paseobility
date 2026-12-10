<div align="center">

<img src="assets/social-preview.png" alt="icatdoit" width="100%">

# icatdoit

Reusable skills for projects, browsers, artifacts and connected computers in Orca and Paseo.

**English** · [한국어](README.ko.md)

![project: skill pack](https://img.shields.io/badge/project-skill%20pack-a78bfa?style=flat-square) ![runtimes: Orca and Paseo](https://img.shields.io/badge/runtimes-Orca%20and%20Paseo-a78bfa?style=flat-square) [![License](https://img.shields.io/badge/license-MIT-a78bfa?style=flat-square)](LICENSE)

[Install](#install) · [Skills](#included-skills) · [Verification](#verification-status)

[![CI](https://github.com/wilgon456/Paseobility/actions/workflows/ci.yml/badge.svg)](https://github.com/wilgon456/Paseobility/actions/workflows/ci.yml)

</div>

---

Made by [Tuchi](https://tuchiz.kr).

icatdoit (formerly Paseobility) is a set of slash skills for agents in Orca and
Paseo. Orca, Paseo, Codex and Claude Code read the skills from
`~/.agents/skills` (Claude Code from `~/.claude/skills`). **Current package:
v4.0.0.** Paseo support is frozen at 0.19.1.

## Install

```bash
npx skills add wilgon456/icatdoit
```

This needs Node.js. It picks up the skills from this repository and overwrites
existing links without a backup. Update later with `npx skills update`.

The repository installers back up replaced skills, record file hashes in
`~/.paseobility/updates/installed.json` and remove skills dropped from the
package:

```bash
git clone https://github.com/wilgon456/icatdoit.git
cd icatdoit
./scripts/paseobility-init.sh --with-claude --no-context            # all skills, plus Claude Code links
./scripts/paseobility-init.sh --skill cat-share --with-claude --no-context   # one skill
```

```powershell
git clone https://github.com/wilgon456/icatdoit.git
cd icatdoit
.\scripts\paseobility-install.ps1 -WithClaude                       # all skills, plus Claude Code copies
.\scripts\paseobility-install.ps1 -Skill cat-share -WithClaude       # one skill
```

To update, run `git pull` and the same command again. Start a new agent session
afterwards; restarting Orca or the Paseo daemon is not needed.

You can also give an agent this repository URL and ask it to install a skill.
It follows [AGENTS.md](AGENTS.md) (Codex, Orca, Paseo) or [CLAUDE.md](CLAUDE.md)
(Claude Code).

<details>
<summary>Installer details</summary>

- On macOS and Linux, `--with-claude` links each skill, for example
  `~/.claude/skills/cat-share -> ../../.agents/skills/cat-share`. Use
  `--claude-copy` for independent copies. Windows `-WithClaude` always copies.
- Replaced skills go to `~/.agents/skills-backups/Paseobility-<version>-<timestamp>/`
  (Windows: `%USERPROFILE%\.agents\skills-backups\...`). `--no-backup` /
  `-NoBackup` skips the backup unless the installed copy was changed locally.
- `--target-home <dir>` / `-TargetHome <dir>` installs into another home for a
  trial run.
- Before replacing a skill, the installer prints files that differ from the
  receipt. Unix receipts need Perl with JSON::PP, Digest::SHA and Encode;
  without them the installer skips the receipt and backs up every replaced
  skill.
- Without `--no-context`, the Unix installer also writes `.paseobility`
  context files for the project given by `--root` (default: the current Git
  repository).

</details>

## Included skills

Four skills do most of the work:

### `/cat-design` — build and review interfaces

Turns a brief and references into a layout, implements it in the project's
stack, reuses the project's components and design rules, and critiques the
rendered result. Before a UI change is called done,
`scripts/design-check.mjs` renders the page at phone, tablet and desktop widths
and must report zero errors. It uses headless Ego Lite on macOS or
Chrome/Playwright Chromium.

```text
/cat-design Redesign the pricing page from this screenshot and check it on phone and desktop.
```

### `/cat-browser` — operate websites

Navigates, fills forms, takes screenshots and debugs pages in one reusable Ego
Lite TaskSpace, then verifies cleanup. In Orca, local dev pages and previews use
Orca's built-in browser. Chrome is used only when you ask for it, and then in an
existing window with one task tab that is closed afterwards. A missing browser
or a connection failure is reported, never silently replaced.

```text
/cat-browser Log in to the dashboard, export last month's report and tell me the total.
```

### `/cat-research` — answer from primary sources

Answers how, why and compatibility questions from code at a pinned commit, git
history and versioned official docs. It writes one cited Markdown answer and
grades each claim as observed, documented, inferred or unknown.

```text
/cat-research Why does the build cache miss after a lockfile change? Cite the code.
```

### `/cat-share` — move files between your computers

Publishes files of any type up to 50 MiB to your own private `paseo_share` Git
repository and returns a share ID with preview and download links. Another
computer or a phone can list, preview and fetch them. On first use it checks
GitHub CLI login and creates the private repository; it refuses public or
unrelated repositories with the same name. Forgejo and other remotes use
`setup <repo-url>`. In Orca, view-only HTML or Markdown reports can be shared
through your Orca account instead.

```text
/cat-share Share this report so I can open it on my phone.
/cat-share Fetch the latest file I shared from my other computer.
```

### Other skills

| Skill | Use |
| --- | --- |
| `/cat-god` | Explicit task mode: plan, TODO list, verification evidence and a resume point when work remains |
| `/cat-plan` | Explicit planning: one Markdown plan with current state, options, testable criteria and risks |
| `/cat-write` | Explicit writing: reader-facing documents with source tracing; Korean drafts use a pinned `humanize-korean` rulebook |
| `/cat-project` | Repository brief or environment setup (writes `.paseobility` context on request) |
| `/cat-multi` | Run status checks and commands on your registered Orca or Paseo computers in parallel |
| `/cat-agent-cleanup` | Preview and archive disposable agents and test workspaces; active agents are protected |
| `/cat-toss` | Apps in Toss mini-apps with the official Apps-in-Toss Harness workflows |

`cat-god`, `cat-plan` and `cat-write` run only when called by name. What belongs in
this set, and why three skills were removed in v4.0.0, is in
[docs/scope.md](docs/scope.md).

## Use with Orca

Orca agents read the same `~/.agents/skills` directory. Inside Orca the skills
prefer Orca's tools where they fit: `cat-browser` uses Orca's browser for local
pages, `cat-god` uses Orca `orchestration` for independent review workers,
`cat-multi` resolves hosts through Orca, `cat-agent-cleanup` previews Orca
workspaces and workers, and `cat-toss` can drive Orca's Android and iOS
emulators. In a Paseo session, or when you name Paseo, the skills use the Paseo
paths.

`node scripts/orca-contract-check.mjs` checks the Orca commands, flags and
bundled skill names that the skills reference against the installed Orca CLI;
`--format` runs the offline part.

## Upgrading

**From v3.x to v4.0.0.** Skills were renamed from `ps-<name>` to `cat-<name>`
(`/ps-god` is now `/cat-god`); change the old names in your own prompts and
settings. `ps`, `ps-cua`, `ps-orchestration` and `ps-spyware-check` were
removed. Running either installer again moves the removed skills' copies and
the old `ps-<name>` copy of each skill it installs to the backup directory, and
deletes the Claude links it created. A copy that does not declare its own name
is left in place with a warning. Without `--with-claude` the installer does not
touch `~/.claude/skills`, but it warns about removed entries there. If you
installed with `npx skills`, run `npx skills add wilgon456/icatdoit` again and
delete the old `ps-<name>` folders.

**From v2.x.** Skills were renamed from `paseo-<name>` to `ps-<name>` in
v3.0.0. Run the installer once with `--migrate-skills` (PowerShell:
`-MigrateSkills`) to move the old folders to backup, then rename the skills you
mention in your own prompts or settings (`/paseo-god` is now `/cat-god`).

## Requirements

- Orca or Paseo, or any agent that reads `~/.agents/skills` or `~/.claude/skills`
- Git, plus Bash (macOS/Linux) or PowerShell (Windows) for the installers
- `cat-design` checks: Node.js 20+ and a Chromium-family browser
- `cat-share`: Node.js and Git; GitHub auto-onboarding needs an authenticated
  GitHub CLI (`gh`)
- `cat-multi`: registered hosts in Orca or the private Paseo registry
- Doctor: Python 3

## Verification status

Doctor reports skill source and install integrity, the install receipt and the
Paseo CLI state. It is read-only, and `--json` contains only allow-listed
fields. Exit code 0 means a report was generated, not that everything is ready.

```bash
./scripts/paseobility-doctor.sh --root /path/to/project
python3 scripts/paseobility-doctor.py --target-home /tmp/trial-home --json --file-details
python3 -m unittest discover -s tests -p "test_*.py"
```

```powershell
.\scripts\paseobility-doctor.ps1 -Root .
pwsh -NoProfile -File tests/test_install.ps1
```

CI runs the offline suites on macOS and Windows. Per-platform verification
records, older compatibility reports and the v3 per-skill guides are in the
[v3.2.2 README](docs/readme-v3.md); release notes are in the
[release history](docs/release-history.md).

## Paseo plugin

[`plugin/`](plugin/) adds a skill picker above Paseo's conversation input and a
version screen with updates. Install it with
`paseo plugin add git:wilgon456/Paseobility:plugin`. Paseo support is frozen at
0.19.1: the [manifest](plugin/paseo-plugin.json) allows the versions verified up
to then, and newer Paseo releases are not checked. See the
[plugin overview](plugin/OVERVIEW.md).

## Docs

- [Scope](docs/scope.md): what goes into this set and what was removed
- [v3.2.2 README](docs/readme-v3.md): verification records, per-skill details and earlier release notes
- [Release history](docs/release-history.md)
- [Paseo compatibility automation](docs/paseo-release-automation.md) (frozen)
- The resident Paseo bot is a separate project; see the [separation notice](docs/paseo-bot.md)

## License

[MIT License](LICENSE).

- `cat-design` bundles third-party guides and data under the licenses in
  [design sources](skills/cat-design/vendor/SOURCES.md).
- `cat-write` bundles two `humanize-korean` references under the upstream
  [MIT license](skills/cat-write/vendor/humanize-korean/LICENSE)
  ([sources](skills/cat-write/vendor/humanize-korean/SOURCES.md)).
