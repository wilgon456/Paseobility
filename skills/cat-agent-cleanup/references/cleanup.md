# Cleanup evidence

## Orca receipts

The helper checks the installed Orca CLI schema before using native cleanup
preview and supervised worker commands. Workspace decisions and reasons come
from Orca. The worker inventory follows pagination and checks the runtime and
Run scope on every page. Keep the JSON preview on the machine that produced
it and use it unchanged when releasing the dispatches the user approved.

`released` confirms the approved worker terminal was released.
`already_released` and `retained` mean the command made no release. Pending,
unknown, or unreadable receipts halt further release in this invocation.
Consult fresh Orca state before acting again. Orca can automatically release
settled workers during the approval window.

Workspace apply is unavailable in the helper because the native sweep can
delete chat history and has no approved-set precondition. Orca's workspace
preview still shows what its current rules would do.

## Paseo snapshots

The helper reads complete snapshots through the installed
[Paseo client](https://github.com/getpaseo/paseo/blob/v0.11.2/packages/cli/src/utils/client.ts)
(initial adapter contract: Paseo 0.11.2; snapshot and workspace archive were
also exercised from macOS against 0.13.0, as recorded in the repository's
`docs/compatibility-0.13.0.md`). The
[CLI agent list](https://github.com/getpaseo/paseo/blob/v0.11.2/packages/cli/src/commands/agent/ls.ts)
omits workspace and permission fields and its page cursor, and
[inspect](https://github.com/getpaseo/paseo/blob/v0.11.2/packages/cli/src/commands/agent/inspect.ts)
omits workspaceId, so neither replaces a complete snapshot. A changed or missing
client, invalid page, repeated cursor, timeout or changed daemon identity makes
the helper refuse.

Paseo 0.12 hides background workspaces and their agents from default lists.
The helper asks for them when the installed client supports it (0.12+ client;
the source of `fetchAgents`/`fetchWorkspaces` was compared statically against
[v0.12.0](https://github.com/getpaseo/paseo/blob/v0.12.0/packages/client/src/daemon-client.ts))
and marks workspace rows with `background`. An older client talking to a 0.12+
daemon cannot see them; the snapshot then reports `backgroundCovered: false`,
and an exact ID that only exists there reads as not found.

Archive dispatch goes through the same client with the exact ID (no CLI prefix
resolution, no shell) and repeats the protection and daemon-identity checks
inside that connection. The helper honors `PASEO_HOST`/`PASEO_HOME` via the
client's daemon-target selection without printing them.

Paseo 0.13 resolves an archive target through a complete paginated fetch
([`fetchAllAgents`](https://github.com/getpaseo/paseo/blob/v0.13.0/packages/cli/src/utils/agent-directory.ts)),
so an ID beyond the first 200 agents is found, and an archived agent stays
archived across MCP `list_agents` discovery
([archive discovery test](https://github.com/getpaseo/paseo/blob/v0.13.0/packages/server/src/server/agent/archive-discovery.e2e.test.ts)).
The helper needs no change: it already reads every page and skips `archivedAt`.

A timed-out archive may still have completed on the daemon. Keep its exact ID,
read a fresh snapshot and report the uncertainty instead of repeating it.

## MCP fallback

If the installed client cannot be loaded, use the base `paseo` skill's MCP
tools: read full `list_agents` metadata (on 0.12+ pass `includeBackground: true`
to `list_agents` and `list_workspaces`), resolve workspace ownership from
`workspaceId` (never cwd), skip active/unknown/permission-pending agents,
archive each selected ID with `archive_agent`, and re-read the list to confirm.
Workspace archive affects all its agents and terminals and may remove its
managed worktree ([workspace guide](https://github.com/getpaseo/paseo/blob/v0.11.2/public-docs/workspaces.md));
archive only a workspace the user named.
