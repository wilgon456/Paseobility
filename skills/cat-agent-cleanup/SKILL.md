---
name: cat-agent-cleanup
description: >-
  Preview Orca workspace cleanup and release explicitly approved, settled
  supervised worker terminals. In Paseo, preview cleanup or archive selected
  or clearly disposable agents. Bare invocation is dry-run. Active work
  and chat history stay protected.
---

# Agent Cleanup

## Runtime

Use `--backend paseo` when the user names Paseo. The helper detects Orca
sessions and verifies the runtime using `orca status --json`. Use
`--backend orca` to select Orca explicitly. If Orca is unavailable or the
installed CLI schema lacks a required command or flag, report the failure.

## In Orca

1. Save a fresh JSON preview locally and show it to the user. Include
   workspaces with Orca's decisions and reasons, reclaimable worker dispatch
   IDs, and workers Orca retains. The worker view covers the terminal's bound
   Run, or all Runs on the selected runtime when unbound.
2. Wait for explicit approval of the worker IDs shown in that preview, even
   when the original request named them. Use the same local preview file,
   `--yes`, and one `--release-worker` per approved ID.
3. Report released, kept, failed, and unconfirmed worker outcomes from the
   receipts. If Orca's automatic worker release already ran or the worker is
   no longer reclaimable, report the skip.

```bash
node "<skill-dir>/scripts/agent-cleanup.js" --backend orca --json > "<local-preview-file>"
node "<skill-dir>/scripts/agent-cleanup.js" --backend orca --preview-file "<local-preview-file>" --release-worker "<approved-dispatch-id>" --yes
```

Orca's own `orca workspace cleanup run` applies every matching rule and can
delete the affected workspaces' chat history. It cannot be limited to the
approved items. Leave that decision and action to the user in Orca. The
helper refuses workspace apply, including with `--yes`. Enable it in a future
version only if Orca can enforce chat history preservation and the approved
candidate set in the same operation.

Worker release uses Orca's supervised worker accounting. The helper checks
the Run scope and a fresh reclaimable listing immediately before each
release. Orca rechecks ownership and whether the terminal can be released.
Use the bundled `orchestration` guide for worker lifecycle questions. See
[cleanup evidence](references/cleanup.md) for receipt handling.

## In Paseo

Archive agents the user selected or that are clearly disposable. Agent archive
is a soft delete: the record stays in Paseo (`paseo agent ls -a`). Run the
bundled helper by its absolute path:

```bash
node "<skill-dir>/scripts/agent-cleanup.js" --json                  # preview (default)
node "<skill-dir>/scripts/agent-cleanup.js" --agent <full-id> --archive
node "<skill-dir>/scripts/agent-cleanup.js" --pattern '<regex>' --archive
node "<skill-dir>/scripts/agent-cleanup.js" --auto                  # disposable markers only
node "<skill-dir>/scripts/agent-cleanup.js" --workspace <full-id> --archive --yes
```

When the user names the agents or the pattern, archive directly; preview only
when the selection is unclear. `--auto` picks agents with test, fixture,
validation, temp or similar markers in their name, cwd or project.

### Guards (enforced by the helper)

- Only `idle`, `error` or `closed` agents can be archived. Running,
  initializing and unknown states stay protected, even with an exact ID.
- Pending permissions or unfinished attention block archive.
- Idle alone never selects an agent; ordinary idle agents stay resumable.
- Workspaces need an exact ID and `--yes`: archive takes their agents and
  terminals and may remove the managed worktree. Any active or
  permission-pending child blocks it. A test-like title alone does not
  authorize a workspace.
- Ambiguous short IDs are refused; use full IDs.
- Never use delete, stop, kill, restart, history, timeline or resume for cleanup.

Each archive gets a fresh precheck and a postcheck against a complete paginated
snapshot from the installed Paseo client. An unacknowledged or unverified
archive halts the rest; inspect fresh state instead of retrying blindly. The
checks narrow but do not close the read-to-archive race, so do not call them
atomic.

### Runtime and fallback

Needs Node and an installed Paseo desktop app or npm CLI. For a custom install,
set both `PASEO_CLEANUP_CLIENT_MODULE` and `PASEO_CLEANUP_NODE`. If the client
cannot be loaded, use the MCP flow in [references/cleanup.md](references/cleanup.md)
with the same guards.

### Report

What was archived (with acknowledgement and postcheck), what was skipped and
why, and any partial or unverified effect.
