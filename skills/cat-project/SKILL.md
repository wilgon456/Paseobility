---
name: cat-project
description: >-
  Summarize a repo, find how to run it, set up or repair its development
  environment, or generate .paseobility context. In Orca, check native project
  setup first. Use paseo-handoff for Paseo handoffs and paseo-help for Paseo
  product help. Ordinary coding and session resumption do not trigger this skill.
---

# Paseobility Project

This combines `/paseo-session-brief` and `/paseo-project-bootstrap`. Pick the
mode from the requested outcome.

- A readable overview, commands, or a written handoff brief:
  [brief mode](references/brief.md).
- Initial repository setup, environment repair, skill installation, or
  generated context: [setup mode](references/setup.md).

## Runtime

If the user names Paseo or this is a Paseo session, follow the Paseo path.
Otherwise, in an Orca session with the CLI available and a reachable runtime
reported by `orca status`, follow the Orca path. Otherwise proceed without
harness features.

The repository's applicable `AGENTS.md` (or `CLAUDE.md`) is canonical in all modes.
On the Orca path, generate or refresh `.paseobility/` files only when the user
asks. For environment setup on that path, inspect `orca project setups` and
any `orca.yaml` environment recipes before running generic setup steps. Use
`orca-per-workspace-env` when authoring or repairing an Orca recipe.
On the Paseo and standalone paths, use the existing `.paseobility/` refresh
workflow below.

## Shared context

Confirm the project root and git state. Reuse the conversation's verified
context and existing `.paseobility/` files after a freshness check (compare
their date with recent commits and changed manifests). Read only missing or
changed material: README, applicable agent instructions, overview/setup docs,
command manifests. Do not resurvey a repository just because a session began.

In Paseo and standalone sessions, keep `.paseobility/` context current. When
it is missing or stale and you have just learned the project, write or refresh
it so the next session can reuse it
instead of resurveying. It is local state; if the repository does not already
ignore `.paseobility/`, add it to the local exclude file resolved by
`git rev-parse --git-path info/exclude` rather than `.gitignore`; `.git` can be
a file in a worktree.
Generated context is a snapshot and never overrides current `AGENTS.md`
instructions, including nested ones for selected modules.

A Git root, monorepo package and registered Paseo workspace can differ; record
which one each command targets.

Inspect Paseo runtime only when the request concerns it: `paseo --version`,
`paseo daemon status --json`, `paseo project ls --json`,
`paseo workspace ls --json` (0.12+ hides background workspaces unless
`--background` is added; 0.11 rejects that flag). Do not infer workspace identity from `pwd` alone;
aliases/symlinks may differ. If `paseo script ls --cwd <path> --json` reports
`WORKSPACE_NOT_FOUND`, resolve the existing workspace and use
`--workspace <id>`; do not create a duplicate record. An empty script list is
valid; never invent script names.

Never restart Orca or the Paseo daemon. Other agents depend on them. Preserve
unrelated changes, running work and private state. Report secrets only as
redacted metadata.

Return a concise result with actual evidence and limitations. A context file is
not proof that the app works.
