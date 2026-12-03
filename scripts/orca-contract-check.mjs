#!/usr/bin/env node
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, realpathSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const namePattern = /^[a-z][a-z0-9-]*$/;

function sortedNames(values, pattern) {
  return Array.isArray(values) && values.every(value => typeof value === 'string' && pattern.test(value))
    && values.join('\n') === [...new Set(values)].sort().join('\n');
}

export function readContract(source) {
  const contract = JSON.parse(source);
  assert.deepEqual(Object.keys(contract), ['commands', 'skills']);
  const { commands, skills } = contract;
  assert(commands && typeof commands === 'object' && !Array.isArray(commands), 'Expected a commands object');
  const paths = Object.keys(commands);
  assert(paths.length && sortedNames(paths, /^[a-z][a-z0-9-]*( [a-z][a-z0-9-]*)*$/), 'Invalid or unsorted command paths');
  for (const [path, flags] of Object.entries(commands)) {
    assert(sortedNames(flags, /^--[a-z][a-z0-9-]*$/), `Invalid or unsorted flags for ${path}`);
  }
  assert(sortedNames(skills, namePattern) && skills.length, 'Invalid or unsorted bundled skills');
  assert.equal(source.replace(/\r\n/g, '\n'), JSON.stringify(contract, null, 2) + '\n',
    'Expected two-space JSON with a final newline');
  return contract;
}

export function undocumentedCommands(markdown, commands) {
  const references = markdown.matchAll(/\borca[ \t]+([a-z][a-z0-9-]*(?:[ \t]+[a-z][a-z0-9-]*)*)((?:[ \t]+(?:--[a-z][a-z0-9-]*|<[^<>\r\n]+>))*)/g);
  const missing = new Set();
  for (const [, path, argumentsText] of references) {
    const command = path.replace(/[ \t]+/g, ' ');
    if (!Object.hasOwn(commands, command)) {
      missing.add(command);
      continue;
    }
    for (const [flag] of argumentsText.matchAll(/--[a-z][a-z0-9-]*/g)) {
      if (!commands[command].includes(flag)) missing.add(`${command} ${flag}`);
    }
  }
  return [...missing];
}

function checkSkillDocs(directory, commands) {
  const missing = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const file = join(directory, entry.name);
    if (entry.isDirectory() && !['upstream', 'vendor'].includes(entry.name)) {
      missing.push(...checkSkillDocs(file, commands));
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      for (const reference of undocumentedCommands(readFileSync(file, 'utf8'), commands)) {
        missing.push(`${relative(root, file)}: orca ${reference}`);
      }
    }
  }
  return missing;
}

export function missingItems(contract, context, catalog) {
  assert(Array.isArray(context.commands), 'Expected commands in Orca agent-context');
  assert(Array.isArray(catalog.topics), 'Expected topics in Orca skills list');
  const commands = new Map(context.commands.map(command => [command.path.join(' '), command.flags]));
  const skills = new Set(catalog.topics.map(topic => topic.name));
  const missing = [];
  for (const [path, flags] of Object.entries(contract.commands)) {
    if (!commands.has(path)) {
      missing.push(`command: orca ${path}`);
      continue;
    }
    for (const flag of flags) {
      if (!commands.get(path).includes(flag.slice(2))) missing.push(`flag: orca ${path} ${flag}`);
    }
  }
  for (const name of contract.skills) {
    if (!skills.has(name)) missing.push(`bundled skill: ${name}`);
  }
  return missing;
}

export function checkOrca(contract, { platform = process.platform, env = process.env, spawn = spawnSync } = {}) {
  const cli = env.ORCA_CLI_COMMAND || 'orca';
  // The bare executable can be GNOME's screen reader outside Orca terminals.
  if (!env.ORCA_CLI_COMMAND && platform === 'linux' && !env.ORCA_TERMINAL_HANDLE) {
    return { skipped: 'Orca CLI not found (bare orca disabled outside Orca terminals on Linux)' };
  }
  const run = args => spawn(cli, args, { encoding: 'utf8', timeout: 10_000, maxBuffer: 4 * 1024 * 1024 });
  const context = run(['agent-context', '--json']);
  if (context.error?.code === 'ENOENT') return { skipped: 'Orca CLI not found' };

  function parse(result, command) {
    if (result.error) throw new Error(`${command}: ${result.error.code || result.error.message}`);
    if (result.status !== 0) throw new Error(`${command}: exited with ${result.signal || result.status}`);
    try { return JSON.parse(result.stdout); }
    catch { throw new Error(`${command}: invalid JSON`); }
  }
  const schema = parse(context, 'orca agent-context --json');
  const catalog = parse(run(['skills', 'list', '--json']), 'orca skills list --json');
  return { missing: missingItems(contract, schema, catalog) };
}

function main(args) {
  assert(args.length === 0 || (args.length === 1 && args[0] === '--format'),
    'Usage: node scripts/orca-contract-check.mjs [--format]');
  const contract = readContract(readFileSync(join(root, 'config/orca-contract.json'), 'utf8'));
  const drift = checkSkillDocs(join(root, 'skills'), contract.commands);
  assert(drift.length === 0, `Orca commands or flags missing from the contract:\n${drift.join('\n')}`);
  if (args[0] === '--format') {
    console.log('Orca contract format and skill references OK');
    return;
  }
  const { skipped, missing } = checkOrca(contract);
  if (skipped) {
    console.log(`skipped: ${skipped}`);
  } else if (missing.length) {
    console.error(`Missing Orca contract items:\n${missing.join('\n')}`);
    process.exitCode = 1;
  } else {
    console.log(`Orca contract OK: ${Object.keys(contract.commands).length} commands, ${contract.skills.length} bundled skills`);
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(process.argv.slice(2)); }
  catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
