import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { browserLaunchRestriction, findBrowser, noBrowserMessage, run } from './design-check.mjs';

test('the known macOS Seatbelt marker blocks rendering without treating other platforms as restricted', () => {
  assert.match(browserLaunchRestriction('darwin', { CODEX_SANDBOX: 'seatbelt' }), /No browser was launched; UI verification is incomplete/);
  for (const host of ['linux', 'win32']) assert.equal(browserLaunchRestriction(host, { CODEX_SANDBOX: 'seatbelt' }), null);
  assert.equal(browserLaunchRestriction('darwin', {}), null);
  assert.equal(browserLaunchRestriction('darwin', { CODEX_SANDBOX_NETWORK_DISABLED: '1' }), null);
});

test('a restricted macOS worker stops before browser discovery, profile creation or output', async () => {
  const platform = Object.getOwnPropertyDescriptor(process, 'platform');
  const previous = process.env.CODEX_SANDBOX;
  const stat = fs.statSync;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'design-check-sandbox-test-'));
  let probes = 0;
  try {
    Object.defineProperty(process, 'platform', { value: 'darwin' });
    process.env.CODEX_SANDBOX = 'seatbelt';
    fs.statSync = () => { probes++; throw new Error('browser discovery must not run'); };
    await assert.rejects(run(['about:blank', '--out', path.join(dir, 'output')]), error =>
      error.code === 'BROWSER_SANDBOX_RESTRICTED' && /Stop retrying/.test(error.message));
    assert.equal(probes, 0);
    assert.deepEqual(fs.readdirSync(dir), []);
  } finally {
    Object.defineProperty(process, 'platform', platform);
    fs.statSync = stat;
    if (previous === undefined) delete process.env.CODEX_SANDBOX;
    else process.env.CODEX_SANDBOX = previous;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

const script = fileURLToPath(new URL('./design-check.mjs', import.meta.url));

test('CLI prints help when the skill directory is symlinked', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'design-check-entry-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const linkedSkill = path.join(dir, 'cat-design');
  fs.symlinkSync(path.resolve(path.dirname(script), '..'), linkedSkill, process.platform === 'win32' ? 'junction' : 'dir');
  const linkedScript = path.join(linkedSkill, 'scripts', 'design-check.mjs');

  for (const flags of [[], ['--preserve-symlinks-main']]) {
    const result = spawnSync(process.execPath, [...flags, linkedScript, '--help'], {
      encoding: 'utf8', timeout: 10000,
    });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /^usage: design-check <url\|file\.html>/);
    assert.equal(result.stderr, '');
  }
});

test('importing design-check with a missing entry path does not run the CLI', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'design-check-import-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const url = new URL('./design-check.mjs', import.meta.url).href;
  const result = spawnSync(process.execPath, [
    '--input-type=module', '--eval', `await import(${JSON.stringify(url)}); console.log('imported')`,
    '--', path.join(dir, 'missing.mjs'), '--help',
  ], { encoding: 'utf8', timeout: 10000 });

  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), 'imported');
  assert.equal(result.stderr, '');
});

test('discovery prefers Ego on macOS, never auto-selects Ego on Windows, and never Edge', () => {
  const platform = Object.getOwnPropertyDescriptor(process, 'platform');
  const stat = fs.statSync;
  const saved = [process.env.DESIGN_CHECK_BROWSER, process.env.CHROME_PATH];
  delete process.env.DESIGN_CHECK_BROWSER;
  delete process.env.CHROME_PATH;
  try {
    for (const host of ['darwin', 'win32']) {
      Object.defineProperty(process, 'platform', { value: host });
      const ego = host === 'darwin' ? /ego lite.*MacOS/ : /ego\.exe$/;
      const chrome = host === 'darwin' ? /Google Chrome.*MacOS/ : /chrome\.exe$/;
      const edge = /Microsoft.*Edge|msedge\.exe$/;
      let available = [ego, chrome, edge];
      fs.statSync = p => {
        if (available.some(re => re.test(String(p)))) return { isFile: () => true };
        throw new Error('fixture: absent');
      };
      // Windows Ego opens the Default apps settings window on every launch, so it is skipped.
      assert.match(findBrowser(), host === 'win32' ? chrome : ego);
      available = [chrome, edge];
      assert.match(findBrowser(), chrome);
      available = [ego, edge];
      if (host === 'win32') {
        assert.equal(findBrowser(), null);
        assert.match(noBrowserMessage(), /Ego Lite is installed but is not used on Windows/);
        process.env.DESIGN_CHECK_BROWSER = 'C:\\Program Files\\Citro Labs\\ego lite\\Application\\ego.exe';
        assert.match(findBrowser(), ego, 'an explicit DESIGN_CHECK_BROWSER is still honoured');
        delete process.env.DESIGN_CHECK_BROWSER;
      } else {
        assert.match(findBrowser(), ego);
      }
      available = [edge];
      assert.equal(findBrowser(), null);
    }
  } finally {
    Object.defineProperty(process, 'platform', platform);
    fs.statSync = stat;
    for (const [i, name] of ['DESIGN_CHECK_BROWSER', 'CHROME_PATH'].entries()) {
      if (saved[i] === undefined) delete process.env[name];
      else process.env[name] = saved[i];
    }
  }
});

test('invalid render options fail before launching a browser', async () => {
  for (const args of [
    ['--widths', '0'], ['--widths', '375,nope'], ['--widths', '375px'],
    ['--scheme', ','], ['--scheme', 'sepia'], ['--fail-on', 'typo'],
    ['--timeout', '0'], ['--max-height', '-1'], ['--wait', 'NaN'],
  ]) {
    await assert.rejects(run(['about:blank', ...args]), /invalid/i, args.join(' '));
  }
});

test('a browser spawn failure is a tool error and removes its temporary profile', {
  skip: process.platform === 'win32',
}, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'design-check-spawn-test-'));
  try {
    for (const [name, content, mode, expected] of [
      ['non-executable-browser', '', 0o600, /EACCES/],
      ['missing-interpreter-browser', '#!/nonexistent-design-check-interpreter\n', 0o700, /ENOENT/],
    ]) {
      const binary = path.join(dir, name);
      fs.writeFileSync(binary, content, { mode });
      const result = spawnSync(process.execPath, [script, 'about:blank', '--widths', '375', '--no-sheet'], {
        encoding: 'utf8', timeout: 10000,
        env: { ...process.env, DESIGN_CHECK_BROWSER: binary, TMPDIR: dir },
      });
      assert.equal(result.status, 2, result.stderr);
      assert.match(result.stdout + result.stderr, expected);
      assert.ok(!result.stderr.includes("Unhandled 'error' event"), result.stderr);
      assert.deepEqual(fs.readdirSync(dir).filter(name => name.startsWith('design-check-profile-')), []);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
