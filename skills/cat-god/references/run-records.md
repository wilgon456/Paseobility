# Run records

Use for a durable run before creating, resuming or updating its record. A
compact run keeps the same information in the conversation.

## Create, list or resume

Create or find the run record with the installed skill's helper (Node 18+):

```text
node <skill-dir>/scripts/god-run.mjs init   --root <project-root> --goal "<goal>"
node <skill-dir>/scripts/god-run.mjs list   --root <project-root>
node <skill-dir>/scripts/god-run.mjs resume --root <project-root> --id <run-id>
```

Records live in `.paseobility/god/runs/<id>/`; the helper only manages
records. Without Node, copy [RUN.md](../templates/RUN.md) into a new uniquely
named run directory. Keep these local records out of commits.

Reuse the active run when the user steers the same task. To resume, `list` and
pick the run whose goal matches; ask only if several fit.

## Update

Update the `- Status:` line in `RUN.md` yourself; the helper has no status
update or completion command.

Record the loaded God skill's path and version/content digest in `RUN.md`,
including references used; add other skill identities only when they materially
affect the result. This is provenance, not enforced version pinning. A changed
skill prompts an impact check, not automatic invalidation of all earlier work.

## One writer

Each run has one writer. A second writer creates its own run and, when edits
overlap, its own worktree. Do not rewrite another run to resolve a conflict.
