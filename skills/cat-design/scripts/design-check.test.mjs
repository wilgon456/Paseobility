// Selftest for design-check: renders the fixtures in a real headless browser and
// asserts that planted defects are reported and a clean page stays clean.
// Run: node design-check.mjs --selftest   (or: node design-check.test.mjs)
// Without a Chromium-family browser it prints SKIP and exits 0, unless
// DESIGN_CHECK_REQUIRE_BROWSER=1 (CI) makes that fatal.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:http';
import { run, findBrowser, slugOf } from './design-check.mjs';
import { compareFindings, summarizeFindings } from './finding-report.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FIX = path.join(HERE, 'fixtures');
const browser = findBrowser();
if (!browser) {
  const msg = 'design-check selftest: no Chromium-family browser found (Chrome, Chromium, a Playwright download, or Ego Lite on macOS)';
  if (process.env.DESIGN_CHECK_REQUIRE_BROWSER) { console.error(msg); process.exit(1); }
  console.log('SKIP ' + msg + ' — set DESIGN_CHECK_REQUIRE_BROWSER=1 to make this fatal');
  process.exit(0);
}
console.log('browser: ' + browser);

const out = fs.mkdtempSync(path.join(os.tmpdir(), 'design-check-selftest-'));
const rules = (page, level) => new Set(page.findings.filter((f) => !level || f.level === level).map((f) => f.rule));
let failures = 0;
function check(name, fn) {
  try { fn(); console.log('ok   ' + name); }
  catch (e) { failures++; console.log('FAIL ' + name + '\n     ' + e.message); }
}

try {
  const bad = await run([path.join(FIX, 'bad.html'), '--out', out, '--widths', '375,1440']);
  const [phone, desktop] = bad.results[0].pages;
  check('bad.html at 375 reports the planted errors', () => {
    const e = rules(phone, 'error');
    for (const r of ['overflow-x', 'hangul-break', 'contrast', 'tap-target', 'tiny-text', 'align-x', 'row-height', 'text-overlap', 'image-distorted']) {
      assert.ok(e.has(r), `missing error ${r}; got: ${[...e].join(', ')}`);
    }
  });
  check('bad.html at 375 reports the planted warnings', () => {
    const w = rules(phone, 'warn');
    for (const r of ['type-twins', 'hangul-tracking', 'hangul-font', 'img-alt', 'control-text-center', 'control-heights', 'icon-size-mix', 'infinite-animation', 'focus-invisible']) {
      assert.ok(w.has(r), `missing warn ${r}; got: ${[...w].join(', ')}`);
    }
  });
  check('bad.html at 375 reports the AI tells as info, never as errors or warnings', () => {
    const i = rules(phone, 'info');
    for (const r of ['ai-eyebrow', 'ai-gradient', 'ai-accent-rail']) assert.ok(i.has(r), `missing info ${r}; got: ${[...i].join(', ')}`);
    assert.ok(![...rules(phone, 'warn'), ...rules(phone, 'error')].some((r) => r.startsWith('ai-')));
  });
  check('text inside an open shadow root is measured', () => {
    const tiny = phone.findings.find((f) => f.rule === 'tiny-text');
    assert.ok(tiny && tiny.data.sizes.includes(8), `tiny-text sizes: ${tiny && JSON.stringify(tiny.data.sizes)}`);
  });
  check('bad.html at 1440 drops the phone-only overflow but keeps alignment and contrast', () => {
    const e = rules(desktop, 'error');
    assert.ok(!e.has('overflow-x'), 'overflow-x must not fire at 1440');
    assert.ok(e.has('align-x') && e.has('contrast'), `got: ${[...e].join(', ')}`);
  });
  check('bad.html produces screenshots, a report and a contact sheet, and fails', () => {
    for (const p of bad.results[0].pages) {
      assert.ok(fs.statSync(p.clean).size > 1000, 'clean screenshot too small');
      assert.ok(fs.statSync(p.marked).size > 1000, 'marked screenshot too small');
    }
    const r = bad.results[0];
    assert.ok(fs.existsSync(r.report) && fs.existsSync(r.sheet));
    assert.ok(fs.readFileSync(r.report, 'utf8').includes('hangul-break'));
    assert.ok(fs.existsSync(r.report.replace(/\.md$/, '.json')));
    assert.equal(bad.failing, true);
  });
  check('every finding carries a usable target rect and a fix hint', () => {
    for (const f of phone.findings) {
      if (f.targets.length) { const r = f.targets[0].rect; assert.ok(Number.isFinite(r.x) && Number.isFinite(r.y) && r.w >= 0 && r.h >= 0, `bad rect on ${f.rule}`); }
      assert.ok(f.hint, `no hint for ${f.rule}`);
    }
  });

  const good = await run([path.join(FIX, 'good.html'), '--out', out, '--no-sheet']);
  check('good.html is clean at 375, 768 and 1440 (hidden table header, unit chart, right-anchored label, button in a bar)', () => {
    for (const p of good.results[0].pages) {
      assert.deepEqual(p.findings.map((f) => `${p.width}px ${f.level} ${f.rule}: ${f.msg}`), [], 'unexpected findings');
    }
    assert.equal(good.failing, false);
  });

  const clipped = await run([path.join(FIX, 'clipped.html'), '--out', out, '--widths', '375', '--no-sheet']);
  check('line-clamped text and enlarged touch layers are not reported, a real overlap still is', () => {
    const [page] = clipped.results[0].pages;
    const overlaps = page.findings.filter((f) => f.rule === 'text-overlap');
    assert.equal(overlaps.length, 1, `text-overlap: ${overlaps.map((f) => f.msg).join(' | ')}`);
    assert.match(overlaps[0].msg, /진짜로 겹친 글자/);
    assert.ok(!rules(page, 'error').has('tap-target'), 'a 20px button with a 48px touch layer is not a tiny target');
    assert.ok(!page.findings.some(f => f.rule === 'panel-text-edge' || f.rule === 'panel-empty-space'));
  });

  const panels = await run([path.join(FIX, 'panel-spacing.html'), '--out', out, '--no-sheet']);
  check('text touching a panel border is warned once at each width', () => {
    assert.equal(panels.toolErrors.length, 0);
    for (const page of panels.results[0].pages) {
      const edges = page.findings.filter(f => f.rule === 'panel-text-edge');
      assert.deepEqual(edges.map(f => [f.level, f.targets[0].sel]), [['warn', 'section#flush']], `${page.width}px`);
      assert.equal(edges[0].data.gaps.left, 0);
    }
  });
  check('only the mostly empty panel is warned at tablet and desktop widths', () => {
    const pages = panels.results[0].pages;
    const blank = pages.map(page => page.findings.filter(f => f.rule === 'panel-empty-space'));
    assert.deepEqual(blank.map(entries => entries.map(f => [f.level, f.targets[0].sel])), [
      [], [['warn', 'section#flush']], [['warn', 'section#flush']],
    ]);
    for (const [finding] of blank.slice(1)) {
      assert.ok(finding.data.emptyPixels >= 240);
      assert.ok(finding.data.emptyRatio >= 0.4);
    }
    assert.equal(panels.failing, false);
  });

  check('CLI and report show unverified comparison rows alongside a passing measurement', () => {
    const dir = path.join(out, 'panel-comparison');
    const result = spawnSync(process.execPath, [
      path.join(HERE, 'design-check.mjs'), path.join(FIX, 'panel-spacing.html'),
      '--compare-findings', panels.results[0].dir, '--out', dir, '--no-sheet',
    ], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /현재 검사 결과: 통과 \(exit 0\)/);
    const summary = result.stdout.split(/\r?\n/).find((line) => line.includes('전후 지적 비교'))?.trim();
    assert.match(summary ?? '', /비교 불가 · 미확인 2행 · 전후 상태 진입 근거/);
    const report = path.join(dir, path.basename(panels.results[0].report));
    assert.ok(fs.readFileSync(report, 'utf8').split(/\r?\n/).includes(summary));
    const json = JSON.parse(fs.readFileSync(report.replace(/\.md$/, '.json'), 'utf8'));
    assert.deepEqual(json.findingComparison.rows.map((row) => row.status), ['unverified', 'unverified']);
    assert.equal(json.pages.flatMap((page) => page.findings).filter((finding) => finding.level === 'warn').length, 5);
  });

  const wrap = await run([path.join(FIX, 'inline-wrap.html'), '--out', out, '--widths', '375', '--no-sheet']);
  check('a space in its own text node is a legal break, and wrapped inline code is not an edge', () => {
    const e = rules(wrap.results[0].pages[0], 'error');
    assert.ok(!e.has('hangul-break'), 'break at a separate whitespace node reported as a mid-word break');
    assert.ok(!e.has('align-r') && !e.has('align-x'), `wrapped inline boxes reported as misaligned: ${[...e].join(', ')}`);
  });

  const nometa = await run([path.join(FIX, 'nometa.html'), '--out', out, '--widths', '375', '--no-sheet']);
  check('a page without viewport meta is flagged on the phone width', () => {
    assert.ok(rules(nometa.results[0].pages[0], 'error').has('viewport-meta'));
  });

  const dark = await run([path.join(FIX, 'good.html'), '--out', out, '--widths', '375', '--scheme', 'light,dark', '--no-sheet']);
  check('--scheme light,dark renders both schemes and names the dark files', () => {
    const pages = dark.results[0].pages;
    assert.equal(pages.length, 2);
    assert.deepEqual(pages.map((p) => p.scheme), ['light', 'dark']);
    assert.ok(pages[1].clean.endsWith('-375-dark.png') && fs.existsSync(pages[1].clean));
    for (const p of pages) assert.deepEqual(p.findings, [], 'good.html must stay clean in both schemes');
  });

  const dead = await run(['http://127.0.0.1:9/', '--out', out, '--widths', '375', '--no-sheet']);
  check('a page that cannot load is reported as a tool error, not as a pass', () => {
    assert.equal(dead.toolErrors.length, 1);
    assert.equal(dead.results[0].pages.length, 0);
    assert.equal(dead.failing, false);
  });

  const slow = createServer((req, res) => {
    if (req.url === '/pending.png') return; // Intentionally never reaches the load event.
    res.end('<!doctype html><title>Pending load</title><img src="/pending.png">');
  });
  try {
    await new Promise((resolve, reject) => {
      slow.once('error', reject);
      slow.listen(0, '127.0.0.1', resolve);
    });
    const pending = await run([`http://127.0.0.1:${slow.address().port}/`, '--out', out, '--widths', '375', '--timeout', '1', '--no-sheet']);
    check('a page that never finishes loading is a tool error, not a measured pass', () => {
      assert.equal(pending.results[0].pages.length, 0);
      assert.equal(pending.toolErrors.length, 1);
      assert.match(pending.toolErrors[0].error, /timeout/);
    });
  } finally {
    slow.closeAllConnections();
    await new Promise(resolve => slow.close(resolve));
  }

  const disabled = await run([path.join(FIX, 'bad.html'), '--out', out, '--widths', '375', '--no-sheet', '--disable', 'focus-invisible']);
  check('--disable applies to keyboard-focus findings too', () => {
    assert.ok(!rules(disabled.results[0].pages[0]).has('focus-invisible'));
    assert.ok(rules(disabled.results[0].pages[0]).has('contrast'));
  });

  const ignored = await run([path.join(FIX, 'bad.html'), '--out', out, '--widths', '375', '--no-sheet', '--ignore', 'body']);
  check('--ignore excludes keyboard-focus targets inside ignored containers', () => {
    assert.ok(!rules(ignored.results[0].pages[0]).has('focus-invisible'));
  });

  const base = path.join(out, 'baseline.json');
  const r1 = await run([path.join(FIX, 'bad.html'), '--out', out, '--widths', '375', '--no-sheet', '--baseline', base, '--update-baseline']);
  const r2 = await run([path.join(FIX, 'bad.html'), '--out', out, '--widths', '375', '--no-sheet', '--baseline', base]);
  check('baseline ratchet passes while nothing grows', () => {
    assert.equal(r1.failing, false);
    assert.equal(r2.failing, false);
    assert.deepEqual(r2.regressions, []);
  });
  const b = JSON.parse(fs.readFileSync(base, 'utf8'));
  const url = Object.keys(b)[0];
  b[url]['375'].contrast = 0;
  fs.writeFileSync(base, JSON.stringify(b));
  const r3 = await run([path.join(FIX, 'bad.html'), '--out', out, '--widths', '375', '--no-sheet', '--baseline', base]);
  check('baseline ratchet fails when a rule count grows', () => {
    assert.equal(r3.failing, true);
    assert.ok(r3.regressions.some((x) => x.includes('contrast')), r3.regressions.join('; '));
  });
  check('variants keep separate file names', () => {
    const a = slugOf('http://127.0.0.1:5173/checkout?variant=A'), b2 = slugOf('http://127.0.0.1:5173/checkout?variant=B');
    assert.notEqual(a, b2); assert.ok(a.endsWith('variant_A'), a); assert.ok(a.length <= 60);
    assert.equal(slugOf('file:///C:/site/good.html'), 'C_-site-good');
  });
  const before = path.join(out, 'before'), after = path.join(out, 'after'), changed = path.join(out, 'changed');
  const goodFile = path.join(FIX, 'good.html');
  const first = await run([goodFile, '--out', before, '--widths', '375', '--no-sheet']);
  const same = await run([goodFile, '--out', after, '--widths', '375', '--no-sheet', '--compare', before]);
  check('compare: an unchanged page has no changed pixels and records how to rerun', () => {
    const c = same.results[0].pages[0].compare;
    assert.equal(c.changed, 0, JSON.stringify(c)); assert.equal(same.failing, first.failing);
    assert.ok(fs.existsSync(c.diff));
    const report = JSON.parse(fs.readFileSync(path.join(after, `${same.results[0].pages[0].clean.split(/[\\/]/).pop().replace(/-375\.png$/, '')}-report.json`), 'utf8'));
    assert.ok(report.rerun.args.includes('--compare')); assert.ok(report.rerun.browser);
  });
  // Same last three path parts as fixtures/good.html, so the screenshot name matches the earlier run.
  const twin = path.join(out, 'twin', 'scripts', 'fixtures', 'good.html');
  fs.mkdirSync(path.dirname(twin), { recursive: true });
  fs.writeFileSync(twin, fs.readFileSync(goodFile, 'utf8').replace(/<\/body>/i, '<div style="height:60px;background:#e11d48"></div></body>'));
  const diff = await run([twin, '--out', changed, '--widths', '375', '--no-sheet', '--compare', before]);
  check('compare: a changed page fails with a diff image', () => {
    const c = diff.results[0].pages[0].compare;
    assert.ok(c && !c.missing, JSON.stringify(c)); assert.ok(c.changed > 0, JSON.stringify(c));
    assert.equal(diff.failing, true); assert.ok(fs.existsSync(c.diff));
  });
  const other = path.join(out, 'other.html');
  fs.copyFileSync(goodFile, other);
  const missing = await run([other, '--out', path.join(out, 'missing'), '--widths', '375', '--no-sheet', '--compare', before]);
  check('compare: a screen absent from the earlier run is reported and fails', () => {
    assert.ok(missing.results[0].pages[0].compare.missing);
    assert.equal(missing.failing, true);
  });

  const sample = (width, scheme, url, positions) => ({
    width, scheme, meta: { url },
    findings: positions.map((y, i) => ({
      n: i + 1, rule: 'align-x', level: 'error', targets: [{ sel: '.label', rect: { y } }],
    })),
  });
  check('summary groups only matching URLs, themes and targets with one occurrence per width', () => {
    const phone = sample(375, 'light', 'https://example.test/report', [25]);
    const tablet = sample(768, 'light', phone.meta.url, [35]);
    const darkPhone = sample(375, 'dark', phone.meta.url, [25]);
    const otherRoute = sample(768, 'light', 'https://example.test/other', [35]);
    const otherTarget = sample(1440, 'light', phone.meta.url, [35]);
    otherTarget.findings[0].targets[0].sel = '.heading';
    const rows = summarizeFindings([phone, tablet, darkPhone, otherRoute, otherTarget]);
    assert.deepEqual(rows.map((row) => row.findings.map((f) => f.width)), [[375, 768], [375], [768], [1440]]);
    const repeated = sample(375, 'light', phone.meta.url, [25, 650]);
    assert.deepEqual(summarizeFindings([repeated, tablet]).map((row) => row.findings.map((f) => [f.width, f.n])), [
      [[375, 1]], [[375, 2]], [[768, 1]],
    ]);
    assert.deepEqual(repeated.findings.map((f) => f.targets[0].rect.y), [25, 650]);
  });

  let revised = false;
  const fixture = createServer((_req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">
      <style>
      p { width: 100%; overflow: hidden; white-space: nowrap; }
      .clip { width: 70px; }
      @media (min-width: 501px) { #removed { display: none; } }
      ${revised ? '@media (max-width: 500px) { #partial { width:100%; } } @media (min-width:1000px) { #receipt { display:none; } }' : ''}
      </style>
      <main><h1 id="receipt">Receipt</h1>
      <p id="old" class="${revised ? '' : 'clip'}">An old overflowing receipt label</p>
      <p id="new" class="${revised ? 'clip' : ''}">A new overflowing receipt label</p>
      <p id="wording" class="clip">${revised ? 'A different label of the same length' : 'The initial wording for this sample'}</p>
      <p id="partial" class="clip">This label overflows on two widths</p>
      ${revised ? '' : '<p id="removed" class="clip">This label will be removed</p>'}
      </main>`);
  });
  try {
    await new Promise((resolve, reject) => {
      fixture.once('error', reject);
      fixture.listen(0, '127.0.0.1', resolve);
    });
    const url = `http://127.0.0.1:${fixture.address().port}/receipt`;
    const evidenceBefore = path.join(out, 'findings-before');
    const evidenceAfter = path.join(out, 'findings-after');
    const options = [url, '--widths', '375,768,1440', '--no-sheet', '--state', '#receipt', '--fail-on', 'none'];
    const prior = await run([...options, '--out', evidenceBefore]);
    revised = true;
    const current = await run([...options, '--out', evidenceAfter, '--compare-findings', evidenceBefore]);
    const priorJson = JSON.parse(fs.readFileSync(prior.results[0].report.replace(/\.md$/, '.json'), 'utf8'));
    const currentJson = JSON.parse(fs.readFileSync(current.results[0].report.replace(/\.md$/, '.json'), 'utf8'));
    const widthsFor = (sel, status) => currentJson.findingComparison.rows
      .find((row) => row.rule === 'text-clipped' && row.selectors[0] === sel && row.status === status)?.widths;
    check('finding comparison distinguishes swapped targets, copy changes, and partially resolved widths', () => {
      const before = priorJson.pages[0].findings.filter((f) => f.rule === 'text-clipped');
      const after = currentJson.pages[0].findings.filter((f) => f.rule === 'text-clipped');
      assert.equal(priorJson.pages[1].findings.filter((f) => f.rule === 'text-clipped').length,
        currentJson.pages[1].findings.filter((f) => f.rule === 'text-clipped').length);
      assert.ok(before.some((f) => f.targets[0].sel === 'p#old'));
      assert.ok(after.some((f) => f.targets[0].sel === 'p#new'));
      assert.ok(widthsFor('p#old', 'resolved').every((w) => w.before.length === 1 && w.after.length === 0));
      assert.ok(widthsFor('p#new', 'new').every((w) => w.before.length === 0 && w.after.length === 1));
      const maintained = widthsFor('p#wording', 'maintained')[0];
      assert.notEqual(before.find((f) => f.n === maintained.before[0]).targets[0].text,
        after.find((f) => f.n === maintained.after[0]).targets[0].text);
      assert.deepEqual(widthsFor('p#partial', 'partially-resolved').map((w) => [w.width, w.status]), [
        [375, 'resolved'], [768, 'maintained'],
      ]);
      assert.match(fs.readFileSync(current.results[0].report, 'utf8'), /부분 해결.*p#partial/);
    });
    check('missing target, state, capture, and legacy evidence stay unverified', () => {
      assert.deepEqual(widthsFor('p#removed', 'unverified').map((w) => [w.width, w.reason]), [
        [375, 'target-unverified'],
      ]);
      assert.deepEqual(widthsFor('p#old', 'unverified').map((w) => [w.width, w.reason]), [[1440, 'state-unverified']]);
      assert.deepEqual(current.toolErrors.map((e) => e.width), [1440]);
      assert.equal(current.failing, false);
      const missingWidth = compareFindings(priorJson, { ...currentJson, pages: currentJson.pages.slice(0, 1) });
      assert.ok(missingWidth.rows.some((r) => r.status === 'unverified' &&
        r.widths.some((w) => w.width === 768 && w.reason === 'capture-missing')));
      const legacy = compareFindings({ pages: priorJson.pages }, currentJson);
      assert.equal(legacy.reason, 'no-state-evidence');
      assert.ok(legacy.rows.every((r) => r.status === 'unverified'));
      const changedConditions = compareFindings(priorJson, {
        ...currentJson, conditions: { ...currentJson.conditions, disable: ['text-clipped'] },
      });
      assert.equal(changedConditions.reason, 'conditions-changed');
      assert.ok(changedConditions.rows.every((r) => r.status === 'unverified'));
    });
  } finally {
    fixture.closeAllConnections();
    await new Promise((resolve) => fixture.close(resolve));
  }
} finally {
  fs.rmSync(out, { recursive: true, force: true });
}
console.log(failures ? `\n${failures} check(s) failed` : '\nall design-check selftests passed');
process.exit(failures ? 1 : 0);
