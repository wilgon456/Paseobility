import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { retry } from './ci-retry.mjs';

const child = `
  const fs = require('node:fs');
  const countPath = process.argv[1];
  const attempt = fs.existsSync(countPath) ? Number(fs.readFileSync(countPath, 'utf8')) + 1 : 1;
  fs.writeFileSync(countPath, String(attempt));
  process.exit(attempt === Number(process.argv[2]) ? 0 : 4 + attempt);
`;

async function runFixture(t, succeedOn) {
  const folder = mkdtempSync(join(tmpdir(), 'ci-retry-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const countPath = join(folder, 'attempt count');
  const waits = [];
  const code = await retry(process.execPath, ['-e', child, countPath, String(succeedOn)],
    async delay => { waits.push(delay); });
  return { code, attempts: Number(readFileSync(countPath, 'utf8')), waits };
}

test('two failures and then success stop at attempt three', async t => {
  assert.deepEqual(await runFixture(t, 3), { code: 0, attempts: 3, waits: [15_000, 45_000] });
});

test('persistent failure returns the last exit code', async t => {
  assert.deepEqual(await runFixture(t, 0), { code: 7, attempts: 3, waits: [15_000, 45_000] });
});

test('the first success needs no retry or delay', async t => {
  assert.deepEqual(await runFixture(t, 1), { code: 0, attempts: 1, waits: [] });
});
