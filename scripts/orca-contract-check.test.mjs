import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { checkOrca, missingItems, readContract, undocumentedCommands } from './orca-contract-check.mjs';

const contract = {
  commands: { 'agent-context': ['--json'], 'artifacts share': [] },
  skills: ['orca-cli'],
};
const schema = {
  commands: [
    { path: ['agent-context'], flags: ['help', 'json'] },
    { path: ['artifacts', 'share'], flags: ['help'] },
  ],
};
const catalog = { topics: [{ name: 'orca-cli' }, { name: 'orchestration' }] };

test('accepts a matching schema and bundled catalog with extra items', () => {
  assert.deepEqual(missingItems(contract, schema, catalog), []);
});

test('reports missing command paths, flags, and exact skill names', () => {
  const incomplete = { commands: [{ path: ['agent-context'], flags: ['help'] }] };
  assert.deepEqual(missingItems(contract, incomplete, { topics: [{ name: 'orca-cli-other' }] }), [
    'flag: orca agent-context --json', 'command: orca artifacts share', 'bundled skill: orca-cli',
  ]);
});

test('rejects unformatted JSON and duplicate flags', () => {
  assert.deepEqual(readContract(JSON.stringify(contract, null, 2) + '\n'), contract);
  assert.throws(() => readContract(JSON.stringify(contract)), /two-space JSON/);
  const duplicate = { ...contract, commands: { 'agent-context': ['--json', '--json'] } };
  assert.throws(() => readContract(JSON.stringify(duplicate, null, 2) + '\n'), /unsorted flags/);
});

test('finds undocumented command paths and flags in skill Markdown', () => {
  const markdown = [
    'Read `orca agent-context --json` and use `orca artifacts share <file>`.',
    'Try `orca artifacts share <file> --extra` or `orca artifacts export`.',
    '```sh', 'orca status --json', '```',
  ].join('\n');
  assert.deepEqual(undocumentedCommands(markdown, contract.commands), [
    'artifacts share --extra', 'artifacts export', 'status',
  ]);
});

test('checks contract format and authored skill Markdown in the checkout', () => {
  const script = fileURLToPath(new URL('./orca-contract-check.mjs', import.meta.url));
  assert.match(execFileSync(process.execPath, [script, '--format'], { encoding: 'utf8' }), /skill references OK/);
});

test('exits nonzero and prints missing items when the CLI schema falls short', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'orca-contract-fixture-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  writeFileSync(join(cwd, 'agent-context'), 'console.log(JSON.stringify({ commands: [] }))');
  writeFileSync(join(cwd, 'skills'), 'console.log(JSON.stringify({ topics: [] }))');
  const script = fileURLToPath(new URL('./orca-contract-check.mjs', import.meta.url));
  const result = spawnSync(process.execPath, [script], {
    cwd, env: { ...process.env, ORCA_CLI_COMMAND: process.execPath }, encoding: 'utf8',
  });
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /command: orca agent-context/);
  assert.match(result.stderr, /bundled skill: orca-cli/);
});

test('never starts a bare Orca CLI outside Orca terminals on Linux', () => {
  const spawn = () => assert.fail('Unexpected CLI invocation');
  assert.match(checkOrca(contract, { platform: 'linux', env: {}, spawn }).skipped, /outside Orca terminals/);
});

test('uses the session executable on Linux and reads only the two JSON probes', () => {
  const calls = [];
  const run = (env, executable) => {
    const spawn = (cli, args) => {
      assert.equal(cli, executable);
      calls.push(args);
      return { status: 0, stdout: JSON.stringify(args[0] === 'agent-context' ? schema : catalog) };
    };
    assert.deepEqual(checkOrca(contract, { platform: 'linux', env, spawn }), { missing: [] });
  };
  run({ ORCA_CLI_COMMAND: '/opt/Orca App/orca-ide' }, '/opt/Orca App/orca-ide');
  run({ ORCA_TERMINAL_HANDLE: 'fixture-terminal' }, 'orca');
  const expected = [['agent-context', '--json'], ['skills', 'list', '--json']];
  assert.deepEqual(calls, [...expected, ...expected]);
});

test('skips a missing executable and reports broken CLI output', () => {
  const run = result => checkOrca(contract, { platform: 'darwin', env: {}, spawn: () => result });
  assert.deepEqual(run({ error: { code: 'ENOENT' } }), { skipped: 'Orca CLI not found' });
  assert.throws(() => run({ status: 0, stdout: 'unparseable' }), /invalid JSON/);
  assert.throws(() => run({ status: 1 }), /exited with 1/);
});
