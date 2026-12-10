# Scope

[한국어](scope.ko.md)

icatdoit keeps only skills that are used and that do something the agent or its
host does not already do.

## Rules

1. **Add a skill only for a failure we actually hit.** There must be a log,
   review or incident where an agent without the skill got it wrong.
2. **Remove a skill that does not beat a plain request.** If the same agent
   does as well without it, or another installed tool already does the job,
   the skill goes.

## Removed in v4.0.0 (2026-12-10)

Usage counts are from the maintainer's agent sessions, 2026-11-10 to 2026-12-10.

| Skill | Why |
| --- | --- |
| `ps-orchestration` | Not used once in 30 days. Orca `orchestration` already runs and supervises workers; only the tournament and debate modes were left. |
| `ps-cua` | Used twice in 30 days, while Orca's `orca-computer-use` did the same job 16 times. Its own description told Orca agents to use `orca-computer-use` first. Removing it also removes the Cua Driver installer and the doctor's Cua and MCP checks, which ran even when only one other skill was installed. |
| `ps` | A local skill catalog. Agents already see their installed skills, and Orca lists them with `orca skills installed`. In a 2026-11-10 retest, four of five runs reported the catalog count wrongly. |
| `ps-spyware-check` | Not used once in 30 days, and no request was found that went wrong without it. |
| `ps-browser` | Ego Lite's own `ego-browser` skill covers Ego Lite, Orca `orca-cli` covers Orca's browser, and `orca-computer-use` covers native apps. |
| `ps-multi` | Orca runs commands on paired computers (`--environment`, remote terminals). |
| `ps-agent-cleanup` | Orca cleans up its own workers and workspaces. |
| `ps-project` | Orca project settings and the repository's `AGENTS.md` hold the repository summary and setup. |
| `ps-toss` | Apps in Toss work is no longer maintained here (owner decision, 2026-12-02). |

The installers move the installed copies of these skills to backup and remove
their Claude links when run again. The last version that contained them is
v3.2.2.

## Not planned

- Hooks that force a skill to run
- Packaging the skills as a Claude Code or Codex plugin (skill names would
  change to `/icatdoit:<name>`)
- New skills without a failure that calls for them
- Splitting the Paseo code into its own repository. Paseo support is frozen at
  0.19.1 instead.
