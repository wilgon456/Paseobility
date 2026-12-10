"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const test = require("node:test");

const {
  execute,
  main,
  npmClientModule,
  parseArgs,
  printHuman,
} = require("./agent-cleanup.js");
const { allowedCommand, cleanupOrca, parseWorkspacePreview, selectBackend } = require("./orca-cleanup.js");

const idleAgent = {
  id: "agent-idle",
  shortId: "idle",
  name: "customer-session",
  status: "idle",
  cwd: "/projects/product",
  provider: "codex",
  workspaceId: "workspace-test",
  pendingPermissionCount: 0,
};

const testAgent = {
  id: "agent-test",
  shortId: "test",
  name: "cleanup-validation-test",
  status: "idle",
  cwd: "/tmp/cleanup-validation",
  provider: "codex",
  workspaceId: "workspace-test",
  pendingPermissionCount: 0,
};

const activeAgent = {
  id: "agent-active",
  shortId: "active",
  name: "cleanup-validation-test",
  status: "running",
  cwd: "/tmp/cleanup-validation",
  provider: "codex",
  workspaceId: "workspace-test",
  pendingPermissionCount: 0,
};

const testWorkspace = {
  workspaceId: "workspace-test",
  project: "cleanup-validation-test",
  cwd: "/tmp/cleanup-validation",
};

function createRunner(options = {}) {
  let agents = structuredClone(options.agents || []);
  let workspaces = structuredClone(options.workspaces || []);
  const calls = [];

  function response(status, payload = "", stderr = "") {
    return {
      status,
      stdout: typeof payload === "string" ? payload : JSON.stringify(payload),
      stderr,
    };
  }

  function run(command, args) {
    if (command === "snapshot") return response(0, {complete: true, serverId: "server-test", agents, workspaces});
    assert.equal(command, "paseo");
    calls.push([...args]);
    const key = args.join(" ");

    if (key === "ls --json") return response(0, agents);
    if (key === "workspace ls --json") return response(0, workspaces);

    if (args[0] === "archive") {
      const id = args[1];
      const exitCode = options.agentArchiveExitCode ?? 0;
      if (exitCode === 0 && !options.keepArchivedAgentListed) {
        agents = agents.filter((agent) => agent.id !== id);
      }
      const payload = options.invalidArchiveResponse
        ? { archived: id }
        : { agentId: id, status: "archived", archivedAt: "2026-08-27T00:00:00.000Z" };
      return response(exitCode, payload, exitCode === 0 ? "" : "archive failed");
    }

    if (args[0] === "workspace" && args[1] === "archive") {
      const id = args[2];
      const exitCode = options.workspaceArchiveExitCode ?? 0;
      if (exitCode === 0 && !options.keepArchivedWorkspaceListed) {
        workspaces = workspaces.filter((workspace) => workspace.workspaceId !== id);
      }
      const payload = options.invalidWorkspaceArchiveResponse
        ? { archived: id }
        : { workspaceId: id, status: "archived", archivedAt: "2026-08-27T00:00:00.000Z" };
      return response(exitCode, payload, exitCode === 0 ? "" : "archive failed");
    }

    throw new Error(`unexpected command: paseo ${key}`);
  }

  return { calls, run };
}

function assertNoDangerousCommands(calls) {
  const forbidden = /(^|\s)(delete|stop|kill|restart|history|timeline|resume)(\s|$)/i;
  for (const call of calls) {
    assert.doesNotMatch(call.join(" "), forbidden);
  }
}

test("bare invocation is a dry-run and preserves an ordinary idle agent", () => {
  const runner = createRunner({ agents: [idleAgent, testAgent] });
  const opts = parseArgs([]);
  const result = execute(opts, runner.run);

  assert.equal(opts.dryRun, true);
  assert.equal(opts.archive, false);
  assert.equal(result.exitCode, 0);
  assert.equal(result.summary.status, "dry-run");
  assert.deepEqual(result.summary.agentsSelected, [testAgent.id]);
  assert.equal(runner.calls.some((call) => call[0] === "archive"), false);
  assertNoDangerousCommands(runner.calls);
});

test("unfiltered --auto archives only clearly marked disposable agents", () => {
  const runner = createRunner({
    agents: [idleAgent, testAgent],
  });
  const result = execute(parseArgs(["--auto"]), runner.run);

  assert.deepEqual(result.summary.agentsSelected, [testAgent.id]);
  assert.equal(result.summary.status, "success");
  assert.equal(result.exitCode, 0);
  assert.deepEqual(
    runner.calls.filter((call) => call[0] === "archive"),
    [["archive", testAgent.id, "--json"]]
  );
  assertNoDangerousCommands(runner.calls);
});

test("Windows disposable path components match without selecting lookalike names", () => {
  const agents = [
    {...idleAgent, id: "windows-test", cwd: "C:\\work\\tests\\product"},
    {...idleAgent, id: "windows-ordinary", cwd: "C:\\work\\contest\\product"},
  ];
  const runner = createRunner({agents});
  const result = execute(parseArgs(["--auto"]), runner.run);
  assert.deepEqual(result.summary.agentsSelected, ["windows-test"]);
  assert.deepEqual(runner.calls, [["archive", "windows-test", "--json"]]);
  assert.equal(result.exitCode, 0);
});

test("an explicit inactive agent ID is archived and then rechecked", () => {
  const runner = createRunner({
    agents: [idleAgent, testAgent],
  });
  const result = execute(parseArgs(["--auto", "--agent", idleAgent.id]), runner.run);

  assert.deepEqual(result.summary.agentsSelected, [idleAgent.id]);
  assert.equal(result.summary.verification.agentListRechecked, true);
  assert.equal(result.summary.actions[0].paseoRecordRemoved, true);
  assert.equal(result.summary.actions[0].archiveAcknowledged, true);
  assert.equal(result.exitCode, 0);
});

test("a user pattern archives only matching inactive agents", () => {
  const runner = createRunner({
    agents: [idleAgent, testAgent],
  });
  const result = execute(
    parseArgs(["--auto", "--pattern", "cleanup-validation"]),
    runner.run
  );

  assert.deepEqual(result.summary.agentsSelected, [testAgent.id]);
  assert.deepEqual(
    runner.calls.filter((call) => call[0] === "archive"),
    [["archive", testAgent.id, "--json"]]
  );
  assert.equal(result.exitCode, 0);
});

test("explicit agent archive needs no --yes; workspace archive still does", () => {
  const runner = createRunner({ agents: [idleAgent, testAgent] });
  const result = execute(parseArgs(["--agent", testAgent.id, "--archive"]), runner.run);
  assert.deepEqual(result.summary.agentsSelected, [testAgent.id]);
  assert.equal(result.summary.status, "success");
  assert.throws(
    () => parseArgs(["--agent", testAgent.id, "--workspace", testWorkspace.workspaceId, "--archive"]),
    /workspace --archive requires --yes/
  );
  assertNoDangerousCommands(runner.calls);
});

test("an active agent is never archived even when explicitly selected", () => {
  const runner = createRunner({ agents: [activeAgent] });
  const result = execute(
    parseArgs(["--agent", activeAgent.id, "--archive"]),
    runner.run
  );

  assert.deepEqual(result.summary.agentsSelected, []);
  assert.equal(result.summary.status, "no-op");
  assert.equal(runner.calls.some((call) => call[0] === "archive"), false);
  assertNoDangerousCommands(runner.calls);
});

test("archive exit 0 fails verification when the agent remains listed", () => {
  const runner = createRunner({
    agents: [testAgent],
    keepArchivedAgentListed: true,
  });
  const result = execute(parseArgs(["--auto"]), runner.run);

  assert.equal(result.summary.status, "failed");
  assert.equal(result.summary.actions[0].commandExitCode, 0);
  assert.equal(result.summary.actions[0].paseoRecordRemoved, false);
  assert.equal(result.summary.actions[0].outcome, "verification-failed");
  assert.equal(result.exitCode, 1);
});

test("an invalid Paseo 0.6 archive response is reported as a partial failure", () => {
  const runner = createRunner({ agents: [testAgent], invalidArchiveResponse: true });
  const result = execute(parseArgs(["--auto"]), runner.run);

  assert.equal(result.summary.status, "partial-failure");
  assert.equal(result.summary.actions[0].paseoRecordRemoved, true);
  assert.equal(result.summary.actions[0].archiveAcknowledged, false);
  assert.equal(result.summary.actions[0].outcome, "archive-response-invalid");
  assert.equal(result.exitCode, 1);

  const lines = [];
  const originalLog = console.log;
  console.log = (line = "") => lines.push(String(line));
  try {
    printHuman(result);
  } finally {
    console.log = originalLog;
  }
  const human = lines.join("\n");
  assert.match(human, /archiveAcknowledged=false/);
  assert.match(human, /result: partial-failure/);

  const json = JSON.parse(JSON.stringify(result.summary));
  assert.equal(json.status, "partial-failure");
  assert.equal(json.actions[0].archiveAcknowledged, false);
});

test("mixed archive outcomes are an explicit non-zero partial failure", () => {
  const secondTestAgent = {
    ...testAgent,
    id: "agent-test-2",
    shortId: "test-2",
    name: "second-validation-test",
  };
  let agents = [structuredClone(testAgent), structuredClone(secondTestAgent)];
  const calls = [];
  const run = (_command, args) => {
    if (_command === "snapshot") return {status: 0, stdout: JSON.stringify({complete: true, serverId: "server-test", agents, workspaces: []}), stderr: ""};
    calls.push([...args]);
    if (args.join(" ") === "ls --json") {
      return { status: 0, stdout: JSON.stringify(agents), stderr: "" };
    }
    if (args.join(" ") === "workspace ls --json") {
      return { status: 0, stdout: "[]", stderr: "" };
    }
    if (args[0] === "archive" && args[1] === testAgent.id) {
      agents = agents.filter((agent) => agent.id !== testAgent.id);
      return {
        status: 0,
        stdout: JSON.stringify({
          agentId: testAgent.id,
          status: "archived",
          archivedAt: "2026-08-27T00:00:00.000Z",
        }),
        stderr: "",
      };
    }
    if (args[0] === "archive" && args[1] === secondTestAgent.id) {
      return { status: 1, stdout: "", stderr: "native archive failed" };
    }
    throw new Error(`unexpected command: ${args.join(" ")}`);
  };

  const result = execute(parseArgs(["--auto"]), run);
  assert.equal(result.summary.status, "partial-failure");
  assert.equal(result.exitCode, 1);
  assert.deepEqual(
    result.summary.actions.map((action) => action.outcome),
    ["success", "archive-command-failed"]
  );
  assertNoDangerousCommands(calls);
});

test("workspace archive requires explicit approval and is rechecked", () => {
  const previewRunner = createRunner({ workspaces: [testWorkspace] });
  const preview = execute(parseArgs(["--include-workspaces"]), previewRunner.run);
  assert.deepEqual(preview.summary.workspacesSelected, [testWorkspace.workspaceId]);
  assert.equal(previewRunner.calls.some((call) => call.includes("archive")), false);

  assert.throws(
    () => parseArgs(["--auto", "--workspace", testWorkspace.workspaceId]),
    /never archives workspaces/
  );
  assert.throws(
    () => parseArgs(["--workspace", testWorkspace.workspaceId, "--archive"]),
    /requires --yes/
  );

  const archiveRunner = createRunner({ workspaces: [testWorkspace] });
  const archived = execute(
    parseArgs(["--workspace", testWorkspace.workspaceId, "--archive", "--yes"]),
    archiveRunner.run
  );
  assert.equal(archived.summary.status, "success");
  assert.equal(archived.summary.verification.workspaceListRechecked, true);
  assert.equal(archived.summary.actions[0].paseoRecordRemoved, true);
  assert.equal(archived.exitCode, 0);
  assertNoDangerousCommands([...previewRunner.calls, ...archiveRunner.calls]);
});

test("the default catch-all pattern and unsafe implicit archive are gone", () => {
  const defaults = parseArgs([]);
  assert.equal(defaults.pattern, null);
  assert.equal(defaults.patternProvided, false);
  assert.throws(() => parseArgs(["--archive", "--yes"]), /requires --agent/);
  assert.throws(() => parseArgs(["--archive"]), /requires --agent/);
});

test("initializing agents are protected as active", () => {
  const initializingAgent = { ...testAgent, status: "initializing" };
  const runner = createRunner({ agents: [initializingAgent] });
  const result = execute(parseArgs(["--auto"]), runner.run);

  assert.deepEqual(result.summary.agentsSelected, []);
  assert.equal(result.summary.status, "no-op");
  assert.equal(runner.calls.some((call) => call[0] === "archive"), false);
});

test("unknown, missing and future statuses remain protected", () => {
  for (const status of ["unknown", "waiting", "", undefined, "completed", "exited"]) {
    const runner = createRunner({agents: [{...testAgent, status}]});
    const result = execute(parseArgs(["--auto"]), runner.run);
    assert.deepEqual(result.summary.agentsSelected, [], String(status));
    assert.equal(runner.calls.some(call => call[0] === "archive"), false);
  }
});

test("permission and unfinished attention block even an idle explicit target", () => {
  for (const state of [
    {pendingPermissionCount: 1}, {pendingPermissionCount: undefined},
    {requiresAttention: true, attentionReason: "permission"},
    {requiresAttention: true, attentionReason: "error"},
  ]) {
    const runner = createRunner({agents: [{...testAgent, ...state}]});
    const result = execute(parseArgs(["--agent", testAgent.id, "--archive", "--yes"]), runner.run);
    assert.deepEqual(result.summary.agentsSelected, []);
    assert.equal(runner.calls.some(call => call[0] === "archive"), false);
  }
});

test("finished attention permits a deliberately selected inactive agent", () => {
  const runner = createRunner({agents: [{...testAgent, requiresAttention: true, attentionReason: "finished"}]});
  assert.equal(execute(parseArgs(["--auto"]), runner.run).exitCode, 0);
  assert.equal(runner.calls.filter(call => call[0] === "archive").length, 1);
});

test("an agent becoming running after preview is protected before archive", () => {
  const runner = createRunner({agents: [{...testAgent, status: "running"}]});
  let reads = 0;
  const run = (command, args) => command === "snapshot" && ++reads === 1
    ? {status: 0, stdout: JSON.stringify({complete: true, serverId: "server-test", agents: [testAgent], workspaces: []})}
    : runner.run(command, args);
  const result = execute(parseArgs(["--auto"]), run);
  assert.equal(result.exitCode, 1);
  assert.equal(result.summary.actions[0].outcome, "protected");
  assert.equal(runner.calls.some(call => call[0] === "archive"), false);
});

test("workspace archive protects active, unknown and permission-pending children", () => {
  for (const state of [{status: "running"}, {status: "unknown"}, {pendingPermissionCount: 1}]) {
    const runner = createRunner({agents: [{...testAgent, ...state}], workspaces: [testWorkspace]});
    const result = execute(parseArgs(["--workspace", testWorkspace.workspaceId, "--archive", "--yes"]), runner.run);
    assert.equal(result.exitCode, 1);
    assert.equal(result.summary.actions[0].outcome, "protected");
    assert.equal(runner.calls.some(call => call.includes("archive")), false);
  }
});

test("workspace archive refuses unproven ownership instead of comparing cwd", () => {
  const runner = createRunner({agents: [{...testAgent, workspaceId: undefined}], workspaces: [testWorkspace]});
  const result = execute(parseArgs(["--workspace", testWorkspace.workspaceId, "--archive", "--yes"]), runner.run);
  assert.equal(result.exitCode, 1);
  assert.match(result.summary.actions[0].reason, /ownership unknown/);
});

test("same cwd does not make another workspace's running agent a child", () => {
  const runner = createRunner({agents: [{...activeAgent, workspaceId: "different-workspace"}], workspaces: [testWorkspace]});
  assert.equal(execute(parseArgs(["--workspace", testWorkspace.workspaceId, "--archive", "--yes"]), runner.run).exitCode, 0);
});

test("incomplete or identity-changing snapshots authorize no archive", () => {
  for (const bad of [{complete: false}, {agents: null}, {agents: [testAgent, testAgent]}]) {
    const run = () => ({status: 0, stdout: JSON.stringify({complete: true, serverId: "server-test", agents: [testAgent], workspaces: [], ...bad})});
    assert.throws(() => execute(parseArgs(["--auto"]), run), /snapshot|record/i);
  }
  let reads = 0, archived = false;
  const run = (command) => {
    if (command !== "snapshot") {archived = true; throw Error("must not archive");}
    return {status: 0, stdout: JSON.stringify({complete: true, serverId: ++reads === 1 ? "server-test" : "server-replaced", agents: [testAgent], workspaces: []})};
  };
  const changed = execute(parseArgs(["--auto"]), run);
  assert.equal(changed.exitCode, 1);
  assert.equal(changed.summary.actions[0].outcome, "precheck-failed");
  assert.equal(archived, false);
});

test("an explicit workspace request never implicitly archives disposable agents elsewhere", () => {
  const runner = createRunner({agents: [{...testAgent, workspaceId: "different-workspace"}], workspaces: [testWorkspace]});
  const result = execute(parseArgs(["--workspace", testWorkspace.workspaceId, "--archive", "--yes"]), runner.run);
  assert.equal(result.exitCode, 0);
  assert.deepEqual(runner.calls, [["workspace", "archive", testWorkspace.workspaceId, "--json"]]);
});

test("a failed fresh snapshot retains prior verified effects as partial failure", () => {
  const second = {...testAgent, id: "second-agent"};
  const runner = createRunner({agents: [testAgent, second]});
  let reads = 0;
  const run = (command, args) => command === "snapshot" && ++reads === 4
    ? {status: 1, stdout: ""} : runner.run(command, args);
  const result = execute(parseArgs(["--auto"]), run);
  assert.equal(result.exitCode, 1);
  assert.equal(result.summary.status, "partial-failure");
  assert.deepEqual(result.summary.actions.map(action => action.outcome), ["success", "precheck-failed"]);
  assert.equal(runner.calls.length, 1);
});

test("ambiguous short IDs refuse selection and cannot corrupt full-ID verification", () => {
  const other = {...testAgent, id: "other-agent"};
  const runner = createRunner({agents: [testAgent, other]});
  const ambiguous = execute(parseArgs(["--agent", testAgent.shortId, "--archive", "--yes"]), runner.run);
  assert.equal(ambiguous.exitCode, 1);
  assert.match(ambiguous.summary.validationErrors[0], /ambiguous/);
  assert.equal(runner.calls.length, 0);
  const exact = execute(parseArgs(["--agent", testAgent.id, "--archive", "--yes"]), runner.run);
  assert.equal(exact.exitCode, 0);
});

test("a disposable selection that changes before dispatch remains untouched", () => {
  const original = {...testAgent, name:"fixture-test", cwd:"/projects/app"};
  const runner = createRunner({agents:[{...original,name:"normal-work"}]});
  let reads=0;
  const run=(command,args)=>command==="snapshot" && ++reads===1
    ? {status:0,stdout:JSON.stringify({complete:true,serverId:"server-test",agents:[original],workspaces:[]})}
    : runner.run(command,args);
  const result=execute(parseArgs(["--auto"]),run);
  assert.equal(result.exitCode,1);
  assert.match(result.summary.actions[0].reason,/selection no longer/);
  assert.equal(runner.calls.length,0);
});

test("a changed installed client interface surfaces instead of a generic error", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "cleanup-interface-test-"));
  try {
    const clientModule = path.join(root, "client.js");
    fs.writeFileSync(clientModule, "export const connect = () => {};");
    const result = spawnSync(process.execPath, [path.join(__dirname, "agent-cleanup.js"), "--backend", "paseo", "--json"], {
      encoding: "utf8",
      env: {...process.env, PASEO_CLEANUP_CLIENT_MODULE: clientModule, PASEO_CLEANUP_NODE: process.execPath},
    });
    assert.equal(result.status, 1);
    const payload = JSON.parse(result.stdout);
    assert.equal(payload.status, "failed");
    assert.match(payload.error, /^Installed Paseo client interface changed: missing connectToDaemon$/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("hidden background workspaces are reported instead of implying absence", () => {
  const hidden = (command) => command === "snapshot"
    ? {status: 0, stdout: JSON.stringify({complete: true, serverId: "server-test", backgroundCovered: false,
      agents: [idleAgent], workspaces: []}), stderr: ""}
    : assert.fail("must not archive");
  const result = execute(parseArgs(["--archive", "--agent", "agent-background"]), hidden);
  assert.equal(result.exitCode, 1);
  assert.equal(result.summary.verification.backgroundCovered, false);
  assert.match(result.summary.validationErrors[0], /agent-background.*background-workspace records are not visible/);
  const covered = execute(parseArgs([]), createRunner({agents: [idleAgent]}).run);
  assert.equal(covered.summary.verification.backgroundCovered, true);
});

test("finds the client of a Windows npm shim and a POSIX prefix install", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "paseo-npm-"));
  try {
    const shim = path.join(root, "npm", "paseo.cmd");
    fs.mkdirSync(path.dirname(shim), {recursive: true});
    fs.writeFileSync(shim, "@echo off");
    assert.equal(npmClientModule(shim), null);
    const windowsModule = path.join(root, "npm", "node_modules", "@getpaseo", "cli", "dist", "utils", "client.js");
    fs.mkdirSync(path.dirname(windowsModule), {recursive: true});
    fs.writeFileSync(windowsModule, "//");
    assert.equal(npmClientModule(shim), windowsModule);
    const launcher = path.join(root, "prefix", "bin", "paseo");
    fs.mkdirSync(path.dirname(launcher), {recursive: true});
    fs.writeFileSync(launcher, "#!/bin/sh");
    const posixModule = path.join(root, "prefix", "lib", "node_modules", "@getpaseo", "cli", "dist", "utils", "client.js");
    fs.mkdirSync(path.dirname(posixModule), {recursive: true});
    fs.writeFileSync(posixModule, "//");
    assert.equal(npmClientModule(launcher), posixModule);
  } finally {
    fs.rmSync(root, {recursive: true, force: true});
  }
});

const orcaSchema = {
  schemaVersion: 1,
  commands: [
    { path: ["agent-context"], flags: ["json"] },
    { path: ["status"], flags: ["json"] },
    { path: ["workspace", "cleanup", "preview"], flags: ["json"] },
    { path: ["orchestration", "worker-list"], flags: ["json", "full", "limit", "terminal-state", "cursor"] },
    { path: ["orchestration", "worker-release"], flags: ["json", "full", "dispatch"] },
  ],
};

const orcaWorkspaceRows = [
  {
    worktreeId: "workspace-merged",
    displayName: "Merged branch",
    repoName: "fixture-project",
    evaluation: { action: "delete", reason: "merged" },
  },
  {
    worktreeId: "workspace-active",
    displayName: "Active branch",
    repoName: "fixture-project",
    evaluation: { action: "keep", cause: "agent-running", reason: "inactive" },
  },
  {
    worktreeId: "workspace-waiting",
    branch: "untouched",
    evaluation: { action: "keep", cause: "waiting", waiting: { afterDays: 10, elapsedDays: 2 } },
  },
];

function worker(id, workerState = "succeeded", terminalState = "reclaimable") {
  return { dispatchId: id, workerState, terminalState };
}

function createOrcaFixture(options = {}) {
  const calls = [];
  const runtimeId = options.runtimeId ?? "fixture-runtime";
  const scope = options.scope ?? { source: "bound", run: "fixture-run" };
  const lists = {
    reclaimable: [worker("dispatch-approved"), worker("dispatch-stale", "failed"), worker("dispatch-other")],
    retained: [worker("dispatch-kept", "ready", "retained")],
    ...options.lists,
  };
  const response = (result, status = 0, id = runtimeId) => ({
    status,
    stdout: JSON.stringify({ id: "fixture-request", ok: true, result, _meta: { runtimeId: id } }),
  });
  const runtime = {
    platform: "linux",
    env: { ORCA_CLI_COMMAND: "/fixture/Orca CLI", ORCA_AGENT_SESSION_ID: "fixture-session" },
    spawn(executable, args, { env }) {
      assert.equal(executable, runtime.env.ORCA_CLI_COMMAND);
      assert.equal(env, runtime.env);
      allowedCommand(args);
      calls.push([...args]);
      const key = args.slice(0, args.indexOf("--json")).join(" ");
      if (key === "agent-context") return { status: 0, stdout: JSON.stringify(options.schema ?? orcaSchema) };
      if (key === "status") {
        return response({
          target: { kind: "local" },
          runtime: { reachable: true, runtimeId },
          caller: { orcaSessionId: "fixture-session", live: true },
        });
      }
      if (key === "workspace cleanup preview") {
        return response({ evaluatedAt: 1000, rows: options.workspaces ?? orcaWorkspaceRows });
      }
      if (key === "orchestration worker-list") {
        const state = args[7];
        const current = typeof lists[state] === "function" ? lists[state]() : lists[state];
        const cursor = args[9];
        const start = cursor ? Number(cursor.slice("page-".length)) : 0;
        const size = options.pageSize ?? 100;
        const end = start + size;
        const hasMore = end < current.length;
        return response({
          scope,
          workers: current.slice(start, end),
          page: { limit: 100, total: current.length, hasMore, nextCursor: hasMore ? `page-${end}` : null },
        }, 0, options.listRuntimeId);
      }
      if (key === "orchestration worker-release") {
        assert.ok(options.release, "Fixture must explicitly allow an Orca release");
        const id = args[5];
        const result = options.release(id);
        return response({ dispatchId: id, ...result }, result.state === "release_unknown" ? 1 : 0);
      }
      return assert.fail(`Unexpected fixture command: ${key}`);
    },
  };
  return {
    runtime,
    calls,
    releases: () => calls.filter(args => args[1] === "worker-release").map(args => args[5]),
  };
}

function fixtureApproval(t, preview, encoding = "utf8") {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "orca-cleanup-fixture-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const file = path.join(directory, "preview.json");
  const bom = encoding === "utf16le" ? "\uFEFF" : "";
  fs.writeFileSync(file, bom + JSON.stringify(preview), encoding);
  return file;
}

function orcaReleaseArgs(file, ...ids) {
  return ["--backend", "orca", "--yes", "--preview-file", file, ...ids.flatMap(id => ["--release-worker", id])];
}

test("Orca workspace preview reads native actions, reasons and wait times", () => {
  const rows = parseWorkspacePreview({ rows: orcaWorkspaceRows });
  assert.deepEqual(rows.map(({ id, name, action, reason, rule, waiting }) =>
    [id, name, action, reason, rule, waiting]), [
    ["workspace-merged", "Merged branch", "delete", "merged", undefined, undefined],
    ["workspace-active", "Active branch", "keep", "agent-running", "inactive", undefined],
    ["workspace-waiting", "untouched", "keep", "waiting", undefined, { afterDays: 10, elapsedDays: 2 }],
  ]);
  assert.throws(() => parseWorkspacePreview({ rows: [{ worktreeId: "fixture", evaluation: { action: "new-action" } }] }),
    /invalid workspace decision/i);
  assert.throws(() => parseWorkspacePreview({}), /invalid Orca workspace preview/i);
});

test("the real cleanup entry point auto-selects Orca and combines paginated read-only results", () => {
  const fixture = createOrcaFixture({ pageSize: 1 });
  const lines = [];
  const original = console.log;
  console.log = line => lines.push(line);
  try {
    assert.equal(main(["--json"], fixture.runtime), 0);
    assert.equal(main([], fixture.runtime), 0);
  } finally {
    console.log = original;
  }
  const preview = JSON.parse(lines[0]);
  assert.equal(preview.backend, "orca");
  assert.equal(preview.status, "preview");
  assert.deepEqual(preview.workspaces.map(row => row.action), ["delete", "keep", "keep"]);
  assert.deepEqual(preview.workers.reclaimable.map(row => row.id), ["dispatch-approved", "dispatch-stale", "dispatch-other"]);
  assert.deepEqual(preview.workers.retained.map(row => row.id), ["dispatch-kept"]);
  assert.match(lines.slice(1).join("\n"), /agent-running[\s\S]+dispatch-approved[\s\S]+dispatch-kept/);
  assert.deepEqual(fixture.calls.filter(args => args[8] === "--cursor").map(args => args[9]),
    ["page-1", "page-2", "page-1", "page-2"]);
  assert.deepEqual(fixture.releases(), []);
});

test("backend override honors Paseo and Linux outside Orca never invokes the screen reader", () => {
  assert.equal(selectBackend(null, {}), "paseo");
  assert.equal(selectBackend(null, { ORCA_TERMINAL_HANDLE: "fixture-terminal" }), "orca");
  assert.equal(selectBackend("paseo", { ORCA_AGENT_SESSION_ID: "fixture-session" }), "paseo");
  assert.equal(selectBackend("orca", {}), "orca");
  assert.throws(() => main(["--backend", "orca"], {
    platform: "linux", env: {}, spawn: () => assert.fail("Spawned bare orca"),
  }), /Set ORCA_CLI_COMMAND/);
});

test("an unknown CLI command or flag, incompatible inventory, or changed runtime fails closed", () => {
  const incompleteSchema = {
    ...orcaSchema,
    commands: orcaSchema.commands.map(row => row.path.at(-1) === "worker-list"
      ? { ...row, flags: row.flags.filter(flag => flag !== "cursor") }
      : row),
  };
  const unsupported = createOrcaFixture({ schema: incompleteSchema, pageSize: 1 });
  assert.throws(() => cleanupOrca(parseArgs([]), unsupported.runtime), /does not advertise orchestration worker-list --cursor/);
  assert.equal(unsupported.calls.some(args => args.includes("--cursor")), false);

  const missingCommand = createOrcaFixture({
    schema: { ...orcaSchema, commands: orcaSchema.commands.filter(row => row.path.at(-1) !== "preview") },
  });
  assert.throws(() => cleanupOrca(parseArgs([]), missingCommand.runtime), /does not advertise workspace cleanup preview/);
  assert.equal(missingCommand.calls.some(args => args[0] === "workspace"), false);

  const active = createOrcaFixture({ lists: { reclaimable: [worker("dispatch-active", "running")] } });
  assert.throws(() => cleanupOrca(parseArgs([]), active.runtime), /unverified worker/);
  const wrongRuntime = createOrcaFixture({ listRuntimeId: "different-runtime" });
  assert.throws(() => cleanupOrca(parseArgs([]), wrongRuntime.runtime), /identity changed/);
});

test("Orca workspace apply always refuses, including with approval or mixed with worker release", () => {
  const fixture = createOrcaFixture();
  for (const args of [
    ["--apply-workspaces"],
    ["--apply-workspaces", "--yes"],
    ["--workspace", "workspace-merged", "--archive", "--yes"],
    ["--apply-workspaces", ...orcaReleaseArgs("preview.json", "dispatch-approved")],
  ]) {
    assert.throws(() => main(args, fixture.runtime), /lacks history preservation and an approved-set precondition/);
  }
  assert.deepEqual(fixture.calls, []);
});

test("worker release requires a shown preview, explicit approval, and IDs present in the preview", t => {
  const preview = cleanupOrca(parseArgs([]), createOrcaFixture().runtime).summary;
  const file = fixtureApproval(t, preview);
  const fixture = createOrcaFixture();
  assert.throws(() => main(["--yes", "--release-worker", "dispatch-approved"], fixture.runtime), /requires --preview-file/);
  assert.throws(() => main(["--preview-file", file, "--release-worker", "dispatch-approved"], fixture.runtime), /requires --preview-file/);
  assert.throws(() => main(["--dry-run", ...orcaReleaseArgs(file, "dispatch-approved")], fixture.runtime), /requires --preview-file/);
  assert.throws(() => main(orcaReleaseArgs(file, "dispatch-approved", "dispatch-kept"), fixture.runtime), /shown preview/);
  assert.throws(() => main(orcaReleaseArgs(file, "dispatch-approved", "dispatch-new"), fixture.runtime), /shown preview/);
  assert.deepEqual(fixture.calls, []);
});

test("only approved, still-reclaimable worker dispatches are released and rechecked individually", t => {
  const preview = cleanupOrca(parseArgs([]), createOrcaFixture().runtime).summary;
  const file = fixtureApproval(t, preview, "utf16le");
  let reads = 0;
  const fixture = createOrcaFixture({
    lists: {
      reclaimable: () => {
        const unchanged = [worker("dispatch-new"), worker("dispatch-other")];
        ++reads;
        return reads === 1 ? [...unchanged, worker("dispatch-approved"), worker("dispatch-stale")] : unchanged;
      },
    },
    release: () => ({ state: "released" }),
  });
  const applied = cleanupOrca(parseArgs(orcaReleaseArgs(file, "dispatch-approved", "dispatch-stale")), fixture.runtime);
  assert.equal(applied.exitCode, 0);
  assert.equal(reads, 2);
  assert.deepEqual(fixture.releases(), ["dispatch-approved"]);
  assert.deepEqual(applied.summary.actions.map(({ id, outcome }) => [id, outcome]),
    [["dispatch-approved", "released"], ["dispatch-stale", "kept"]]);
  assert.equal(fixture.calls.some(args => args[0] === "workspace"), false);
});

test("changed Run or runtime and an unsupported release flag prevent all worker release", t => {
  const preview = cleanupOrca(parseArgs([]), createOrcaFixture().runtime).summary;
  const file = fixtureApproval(t, preview);
  const opts = parseArgs(orcaReleaseArgs(file, "dispatch-approved"));
  const changedScope = createOrcaFixture({ scope: { source: "all" } });
  const result = cleanupOrca(opts, changedScope.runtime);
  assert.equal(result.exitCode, 1);
  assert.match(result.summary.actions[0].reason, /Run scope changed/);
  assert.deepEqual(changedScope.releases(), []);
  const changedRuntime = createOrcaFixture({ runtimeId: "new-runtime" });
  assert.throws(() => cleanupOrca(opts, changedRuntime.runtime), /runtime or caller changed/);
  assert.deepEqual(changedRuntime.releases(), []);
  const unsupported = createOrcaFixture({
    schema: {
      ...orcaSchema,
      commands: orcaSchema.commands.map(row => row.path.at(-1) === "worker-release"
        ? { ...row, flags: row.flags.filter(flag => flag !== "dispatch") }
        : row),
    },
  });
  assert.throws(() => cleanupOrca(opts, unsupported.runtime), /does not advertise orchestration worker-release --dispatch/);
  assert.deepEqual(unsupported.releases(), []);
});

test("Orca receipts distinguish retained and already released from unconfirmed", t => {
  const preview = cleanupOrca(parseArgs([]), createOrcaFixture().runtime).summary;
  const opts = parseArgs(orcaReleaseArgs(fixtureApproval(t, preview), "dispatch-approved", "dispatch-other"));
  for (const state of ["retained", "already_released", "release_pending", "release_unknown"]) {
    const fixture = createOrcaFixture({ release: () => ({ state, reason: "Fixture outcome" }) });
    const result = cleanupOrca(opts, fixture.runtime);
    const kept = ["retained", "already_released"].includes(state);
    assert.equal(result.exitCode, kept ? 0 : 1);
    assert.equal(result.summary.actions[0].outcome, kept ? "kept" : "unconfirmed");
    assert.equal(result.summary.actions[0].state, state);
    assert.deepEqual(fixture.releases(), kept ? ["dispatch-approved", "dispatch-other"] : ["dispatch-approved"]);
  }
  const partiallyReleased = createOrcaFixture({
    release: id => ({ state: id === "dispatch-approved" ? "released" : "release_pending" }),
  });
  const result = cleanupOrca(opts, partiallyReleased.runtime);
  assert.equal(result.summary.status, "partial-failure");
  assert.equal(result.exitCode, 1);
});

test("the Orca guard refuses workspace run, stop, close, history and added flags", () => {
  const forbidden = [
    "workspace cleanup run --json",
    "worktree rm fixture --json",
    "orchestration worker-stop --dispatch fixture",
    "terminal close --terminal fixture",
    "chat delete --id fixture",
    ...["stop", "kill", "restart", "history", "timeline", "resume"].map(verb => `agent ${verb} --json`),
    "orchestration worker-release --json --full --dispatch --help",
    "orchestration worker-release --json --full --dispatch fixture --environment other",
  ];
  for (const command of forbidden) {
    assert.throws(() => allowedCommand(command.split(" ")), /unsupported Orca cleanup command/i, command);
  }
});
