"use strict";

const { spawnSync } = require("node:child_process");
const { readFileSync } = require("node:fs");
const { isDeepStrictEqual } = require("node:util");

const DISPATCH_ID = /^[a-zA-Z0-9_][a-zA-Z0-9_-]*$/;
const WORKSPACE_LIMITATION = "Orca workspace apply is disabled. Native cleanup can delete chat history and lacks history preservation and an approved-set precondition.";

const SCHEMA = ["agent-context", "--json"];
const STATUS = ["status", "--json"];
const WORKSPACES = ["workspace", "cleanup", "preview", "--json"];
const WORKERS = ["orchestration", "worker-list"];
const RELEASE = ["orchestration", "worker-release"];
const WORKER_FLAGS = ["--json", "--full", "--limit", "100", "--terminal-state"];
const workerStates = new Set(["reclaimable", "retained"]);
const settledStates = new Set(["succeeded", "failed"]);

function selectBackend(explicit, env = process.env) {
  if (explicit) return explicit;
  return env.ORCA_AGENT_SESSION_ID || env.ORCA_TERMINAL_HANDLE ? "orca" : "paseo";
}

function nonempty(value) {
  return typeof value === "string" && value.length > 0;
}

// Fixed argv shapes constrain both flags and commands, regardless of what a future CLI advertises.
function allowedCommand(args) {
  for (const command of [SCHEMA, STATUS, WORKSPACES]) {
    if (isDeepStrictEqual(command, args)) return command.slice(0, -1);
  }
  const listPrefix = [...WORKERS, ...WORKER_FLAGS];
  const [state, cursorFlag, cursor] = args.slice(listPrefix.length);
  if (isDeepStrictEqual(args.slice(0, listPrefix.length), listPrefix) && workerStates.has(state) &&
      (args.length === listPrefix.length + 1 ||
       (args.length === listPrefix.length + 3 && cursorFlag === "--cursor" && nonempty(cursor) && !cursor.startsWith("-")))) {
    return WORKERS;
  }
  if (isDeepStrictEqual(args.slice(0, 5), [...RELEASE, "--json", "--full", "--dispatch"]) &&
      args.length === 6 && nonempty(args[5]) && DISPATCH_ID.test(args[5])) return RELEASE;
  throw new Error("Unsupported Orca cleanup command or flags");
}

function connect({ env = process.env, platform = process.platform, spawn = spawnSync } = {}) {
  if (platform === "linux" && !env.ORCA_CLI_COMMAND && !env.ORCA_TERMINAL_HANDLE) {
    throw new Error("Set ORCA_CLI_COMMAND to the Orca IDE CLI on Linux outside an Orca terminal");
  }
  const executable = env.ORCA_CLI_COMMAND || "orca";
  const invoke = (args, path) => {
    const result = spawn(executable, args, {
      env,
      encoding: "utf8",
      timeout: path === "workspace cleanup preview" ? 610_000 : 60_000,
      maxBuffer: 32 * 1024 * 1024,
      windowsHide: true,
    });
    const command = `orca ${path}`;
    if (result.error) throw new Error(`${command}: ${result.error.code || result.error.message}`);
    let payload;
    try { payload = JSON.parse(result.stdout); }
    catch {
      throw new Error(`${command}: ${result.status === 0 ? "invalid JSON" : `exited with ${result.status ?? result.signal}`}`);
    }
    // worker-release --full returns a receipt even on exit 1 for release_unknown.
    const uncertainRelease = path === RELEASE.join(" ") && result.status === 1 &&
      payload?.ok === true && payload.result?.state === "release_unknown";
    if (result.status !== 0 && !uncertainRelease) {
      throw new Error(`${command}: ${payload?.error?.code || `exited with ${result.status ?? result.signal}`}`);
    }
    return payload;
  };

  // agent-context is the read-only bootstrap. Its own flag is checked in the returned schema.
  const context = invoke(SCHEMA, allowedCommand(SCHEMA).join(" "));
  if (context?.schemaVersion !== 1 || !Array.isArray(context.commands)) {
    throw new Error("Orca agent-context schema is missing or unsupported");
  }
  const requireCommand = (command, flags) => {
    const path = command.join(" ");
    const matches = context.commands.filter(row => Array.isArray(row?.path) && isDeepStrictEqual(row.path, command));
    if (matches.length !== 1 || !Array.isArray(matches[0].flags)) {
      throw new Error(`Orca agent-context does not advertise ${path}`);
    }
    for (const flag of flags) {
      if (!matches[0].flags.includes(flag.slice(2))) {
        throw new Error(`Orca agent-context does not advertise ${path} ${flag}`);
      }
    }
  };

  requireCommand(["agent-context"], ["--json"]);
  return {
    requireCommand,
    run(args) {
      const command = allowedCommand(args);
      const trailing = args.slice(command.length);
      const flags = trailing.filter(arg => arg.startsWith("--"));
      requireCommand(command, flags);
      const payload = invoke(args, command.join(" "));
      if (payload?.ok !== true || !payload.result) {
        throw new Error(`Orca ${command.join(" ")} did not return a successful JSON receipt`);
      }
      return payload;
    },
  };
}

function readIdentity(client) {
  const { result, _meta } = client.run(STATUS);
  if (result.runtime?.reachable !== true || !nonempty(result.runtime.runtimeId) ||
      _meta?.runtimeId !== result.runtime.runtimeId || !nonempty(result.target?.kind) ||
      (result.caller && (result.caller.live !== true || !nonempty(result.caller.orcaSessionId)))) {
    throw new Error("Orca status did not confirm a reachable runtime and caller identity");
  }
  return {
    runtimeId: _meta.runtimeId,
    targetKind: result.target.kind,
    callerId: result.caller?.orcaSessionId ?? null,
  };
}

function resultOnRuntime(payload, identity) {
  if (payload._meta?.runtimeId !== identity.runtimeId) {
    throw new Error("Orca runtime identity changed or is missing. Get a new preview");
  }
  return payload.result;
}

function parseWorkspacePreview(result) {
  if (!Array.isArray(result?.rows)) throw new Error("Invalid Orca workspace preview");
  return result.rows.map(row => {
    const evaluation = row?.evaluation;
    const action = evaluation?.action;
    const reason = action === "keep" ? evaluation.cause : evaluation?.reason;
    if (!nonempty(row?.worktreeId) || !["keep", "delete", "archive"].includes(action) || !nonempty(reason)) {
      throw new Error("Invalid workspace decision in Orca preview");
    }
    return {
      id: row.worktreeId,
      name: row.displayName || row.branch || row.path || row.worktreeId,
      project: row.repoName,
      action,
      reason,
      rule: action === "keep" ? evaluation.reason : undefined,
      waiting: evaluation.waiting,
    };
  });
}

function listWorkers(client, identity, state, expectedScope) {
  const workers = new Map();
  const cursors = new Set();
  let cursor;
  let scope = expectedScope;
  let total;
  do {
    const args = [...WORKERS, ...WORKER_FLAGS, state];
    if (cursor) args.push("--cursor", cursor);
    const result = resultOnRuntime(client.run(args), identity);
    const page = result.page;
    const currentScope = result.scope;
    if (!Array.isArray(result.workers) || !Number.isSafeInteger(page?.total) || page.total < 0 ||
        typeof page.hasMore !== "boolean" ||
        (page.hasMore ? !nonempty(page.nextCursor) : page.nextCursor != null) ||
        (result.partialHostErrors !== undefined &&
         (!Array.isArray(result.partialHostErrors) || result.partialHostErrors.length !== 0)) ||
        !(currentScope?.source === "all" && currentScope.run === undefined ||
          currentScope?.source === "bound" && nonempty(currentScope.run))) {
      throw new Error("Orca returned an incomplete or incompatible worker inventory");
    }
    if ((scope && !isDeepStrictEqual(scope, currentScope)) ||
        (total !== undefined && total !== page.total)) {
      throw new Error("Orca worker inventory or Run scope changed. Get a new preview");
    }
    scope = currentScope;
    total = page.total;
    for (const row of result.workers) {
      if (!row || !nonempty(row.dispatchId) || !DISPATCH_ID.test(row.dispatchId) ||
          workers.has(row.dispatchId) || row.terminalState !== state || !nonempty(row.workerState) ||
          (state === "reclaimable" && !settledStates.has(row.workerState))) {
        throw new Error("Invalid, duplicate or unverified worker in Orca inventory");
      }
      workers.set(row.dispatchId, {
        id: row.dispatchId,
        state: row.workerState,
        workspace: row.projection?.workspace?.id ?? row.resource?.worktreeId,
        reason: row.resource?.retainedReason ?? undefined,
        autoReleaseAt: row.resource?.autoReleaseAt ?? undefined,
      });
    }
    cursor = page.hasMore ? page.nextCursor : undefined;
    if (cursor && (cursors.has(cursor) || workers.size >= total || result.workers.length === 0)) {
      throw new Error("Orca worker inventory did not advance");
    }
    cursors.add(cursor);
  } while (cursor);
  if (workers.size !== total) throw new Error("Orca worker inventory is incomplete");
  return { workers, scope };
}

function preview(client, identity) {
  const workspaces = parseWorkspacePreview(resultOnRuntime(client.run(WORKSPACES), identity));
  const reclaimable = listWorkers(client, identity, "reclaimable");
  const retained = listWorkers(client, identity, "retained", reclaimable.scope);
  if ([...retained.workers.keys()].some(id => reclaimable.workers.has(id))) {
    throw new Error("An Orca worker changed state while building the preview. Get a new preview");
  }
  return {
    backend: "orca",
    status: "preview",
    identity,
    workerScope: reclaimable.scope,
    workspaces,
    workers: {
      reclaimable: [...reclaimable.workers.values()],
      retained: [...retained.workers.values()],
    },
    workspaceApply: WORKSPACE_LIMITATION,
  };
}

function readApproval(opts) {
  let approved;
  try {
    const contents = readFileSync(opts.previewFile);
    // Windows PowerShell's redirection writes a UTF-16LE BOM.
    const encoding = contents[0] === 0xff && contents[1] === 0xfe ? "utf16le" : "utf8";
    approved = JSON.parse(contents.toString(encoding).replace(/^\uFEFF/, ""));
  } catch {
    throw new Error("--preview-file must contain the Orca JSON preview shown to the user");
  }
  const reclaimable = approved?.workers?.reclaimable;
  if (approved?.backend !== "orca" || approved.status !== "preview" || !approved.identity ||
      !approved.workerScope || !Array.isArray(reclaimable) ||
      reclaimable.some(row => !row || !nonempty(row.id) || !DISPATCH_ID.test(row.id) || !settledStates.has(row.state))) {
    throw new Error("--preview-file must contain a complete Orca JSON preview");
  }
  const ids = new Set(reclaimable.map(row => row.id));
  if (ids.size !== reclaimable.length || opts.workerIds.some(id => !ids.has(id))) {
    throw new Error("Every approved worker must appear once as reclaimable in the shown preview");
  }
  return approved;
}

function releaseWorker(client, identity, id) {
  const result = resultOnRuntime(client.run([...RELEASE, "--json", "--full", "--dispatch", id]), identity);
  if (result.dispatchId !== id) throw new Error("Orca worker-release receipt has the wrong dispatch ID");
  const outcome = {
    released: "released",
    already_released: "kept",
    retained: "kept",
    release_pending: "unconfirmed",
    release_unknown: "unconfirmed",
  };
  if (!Object.hasOwn(outcome, result.state)) throw new Error("Unrecognized Orca worker-release state");
  return {
    id,
    outcome: outcome[result.state],
    state: result.state,
    processAction: result.processAction,
    reason: result.lastError || result.reason,
  };
}

function applyWorkerApproval(client, identity, approved, ids) {
  if (!isDeepStrictEqual(identity, approved.identity)) {
    throw new Error("Orca runtime or caller changed since approval. Get a new preview");
  }
  client.requireCommand(RELEASE, ["--dispatch", "--full", "--json"]);
  const actions = [];
  let halted = false;
  for (const id of ids) {
    if (halted) {
      actions.push({ id, outcome: "kept", reason: "Skipped after earlier failure" });
      continue;
    }
    let releaseAttempted = false;
    try {
      const current = listWorkers(client, identity, "reclaimable", approved.workerScope);
      if (!current.workers.has(id)) {
        actions.push({ id, outcome: "kept", reason: "Orca no longer lists this dispatch as reclaimable" });
        continue;
      }
      releaseAttempted = true;
      const action = releaseWorker(client, identity, id);
      actions.push(action);
      halted = action.outcome === "unconfirmed";
    } catch (error) {
      actions.push({ id, outcome: releaseAttempted ? "unconfirmed" : "failed", reason: error.message });
      halted = true;
    }
  }
  const status = !halted ? "complete" : actions.some(action => action.outcome === "released")
    ? "partial-failure" : "failed";
  return {
    summary: {
      backend: "orca",
      status,
      actions,
      workspaceApply: WORKSPACE_LIMITATION,
    },
    exitCode: halted ? 1 : 0,
  };
}

function cleanupOrca(opts, runtime) {
  // Re-enable workspace apply only after Orca can enforce history preservation
  // and the approved candidate set in the mutation itself.
  if (opts.applyWorkspaces || (opts.workspaceIds.length && opts.archive)) throw new Error(WORKSPACE_LIMITATION);
  if (opts.archive || opts.auto || opts.patternProvided || opts.agentIds.length ||
      opts.workspaceIds.length || opts.includeWorkspaces) {
    throw new Error("Paseo archive and selection options require --backend paseo");
  }
  if (opts.workerIds.length || opts.previewFile || opts.yes) {
    if (opts.explicitDryRun || !opts.yes || !opts.previewFile || !opts.workerIds.length ||
        opts.workerIds.some(id => !DISPATCH_ID.test(id)) || new Set(opts.workerIds).size !== opts.workerIds.length) {
      throw new Error("Orca worker release requires --preview-file, --yes, and unique --release-worker IDs from the shown preview");
    }
    const approved = readApproval(opts);
    const client = connect(runtime);
    return applyWorkerApproval(client, readIdentity(client), approved, opts.workerIds);
  }
  const client = connect(runtime);
  return { summary: preview(client, readIdentity(client)), exitCode: 0 };
}

function display(value) {
  return String(value ?? "").replace(/[\u0000-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069]/g, " ");
}

function printOrca(summary) {
  console.log("# Orca Agent Cleanup");
  if (summary.status === "preview") {
    console.log("\n## Workspaces");
    if (!summary.workspaces.length) console.log("- none");
    for (const workspace of summary.workspaces) {
      const action = workspace.action === "keep" ? "kept" : `would ${workspace.action}`;
      const name = display(workspace.name);
      const project = workspace.project ? `${display(workspace.project)} / ` : "";
      const waiting = workspace.waiting
        ? ` (${display(workspace.waiting.elapsedDays)} of ${display(workspace.waiting.afterDays)} days)`
        : "";
      const rule = workspace.rule ? `, rule ${display(workspace.rule)}` : "";
      console.log(`- ${action} · ${project}${name} [${display(workspace.id)}] · ${display(workspace.reason)}${waiting}${rule}`);
    }
    console.log(`\n## Worker terminals · ${summary.workerScope.run ? `Run ${display(summary.workerScope.run)}` : "all Runs"}`);
    for (const state of workerStates) {
      const rows = summary.workers[state];
      console.log(`\n${state} (${rows.length})`);
      for (const row of rows) {
        const reason = row.reason ? ` · ${display(row.reason)}` : "";
        const autoRelease = row.autoReleaseAt ? ` · auto-release ${display(row.autoReleaseAt)}` : "";
        console.log(`- ${row.id} · ${display(row.state)}${reason}${autoRelease}`);
      }
    }
  } else {
    console.log("\n## Worker release results");
    for (const action of summary.actions) {
      const state = action.state ? ` · ${display(action.state)}` : "";
      const reason = action.reason ? ` · ${display(action.reason)}` : "";
      console.log(`- ${action.outcome} · ${action.id}${state}${reason}`);
    }
  }
  console.log(`\n${summary.workspaceApply}`);
}

module.exports = { allowedCommand, cleanupOrca, parseWorkspacePreview, printOrca, selectBackend };
