import { isDeepStrictEqual } from 'node:util';

const schemeOf = (page) => page.scheme ?? 'light';
const selectorsOf = (finding) => finding.targets.map((target) => target.sel).sort();

function groupsOf(pages) {
  const groups = new Map();
  for (const { page, side } of pages) {
    for (const finding of page.findings) {
      const { rule } = finding;
      const url = page.meta?.url;
      const scheme = schemeOf(page);
      const selectors = selectorsOf(finding);
      const key = url && selectors.length && selectors.every(Boolean)
        ? JSON.stringify([url, scheme, rule, selectors]) : Symbol();
      if (!groups.has(key)) groups.set(key, { url, scheme, rule, selectors, entries: [] });
      groups.get(key).entries.push({ page, finding, side });
    }
  }
  return groups.values();
}

function occurrencesByWidth(entries) {
  const widths = new Map();
  for (const entry of entries) {
    const { width } = entry.page;
    if (!widths.has(width)) widths.set(width, []);
    widths.get(width).push(entry);
  }
  return widths;
}

export function summarizeFindings(pages) {
  const rows = [];
  for (const { entries, ...identity } of groupsOf(pages.map((page) => ({ page })))) {
    const refs = entries.map(({ page, finding }) => ({ width: page.width, n: finding.n, level: finding.level }));
    const repeated = new Set(refs.map((ref) => ref.width)).size !== refs.length;
    const occurrences = repeated ? refs.map((ref) => [ref]) : [refs];
    for (const findings of occurrences) rows.push({ ...identity, findings });
  }
  return rows;
}

function compareWidth(before, after, beforePage, afterPage, { rule, selectors }, scopeProblem) {
  if (scopeProblem) return scopeProblem;
  if (!beforePage || !afterPage) return 'capture-missing';
  if (!beforePage.evidence?.stateReached || !afterPage.evidence?.stateReached) return 'state-unverified';
  const { meta: a } = beforePage;
  const { meta: b } = afterPage;
  if (!a?.url || a.url !== b?.url || a.width !== b.width || a.height !== b.height) return 'conditions-changed';
  if (before.length > 1 || after.length > 1) return 'repeated-at-width';
  if (!selectors.length || !selectors.every((sel) => sel &&
      (!before.length || beforePage.evidence.uniqueTargets.includes(sel)) &&
      (!after.length || afterPage.evidence.uniqueTargets.includes(sel)))) return 'target-unverified';

  if (before.length && after.length) return 'maintained';
  const otherPage = before.length ? afterPage : beforePage;
  const source = (before[0] ?? after[0]).finding;
  if (beforePage.evidence.limitedRules.includes(rule) || afterPage.evidence.limitedRules.includes(rule) ||
      Math.max(source.data?.count ?? 0, source.data?.paragraphs ?? 0) > selectors.length) return 'rule-limited';
  // A changed target list can be a regrouped finding, such as a contrast group.
  if (otherPage.findings.some((f) => f.rule === rule &&
      (!f.targets.length || selectorsOf(f).some((sel) => selectors.includes(sel))))) return 'target-unverified';
  if (!before.length) return 'new';
  return selectors.every((sel) => afterPage.evidence.uniqueTargets.includes(sel)) ? 'resolved' : 'target-unverified';
}

const statuses = new Set(['new', 'maintained', 'resolved']);

export function compareFindings(previous, current, priorProblem) {
  const previousPages = previous?.pages ?? [];
  const pageIndex = (pages) => new Map(pages.map((page) => [JSON.stringify([page.width, schemeOf(page)]), page]));
  const beforePages = pageIndex(previousPages);
  const afterPages = pageIndex(current.pages);
  const scopeProblem = priorProblem ?? (!previous.conditions?.state || !current.conditions?.state
    ? 'no-state-evidence'
    : !isDeepStrictEqual(previous.conditions, current.conditions) ? 'conditions-changed' : null);
  const rows = [];
  const inputs = [
    ...previousPages.map((page) => ({ page, side: 'before' })),
    ...current.pages.map((page) => ({ page, side: 'after' })),
  ];
  for (const { entries, ...identity } of groupsOf(inputs)) {
    const widths = [];
    for (const [width, occurrences] of occurrencesByWidth(entries)) {
      const before = occurrences.filter((entry) => entry.side === 'before');
      const after = occurrences.filter((entry) => entry.side === 'after');
      const key = JSON.stringify([width, identity.scheme]);
      const result = compareWidth(before, after, beforePages.get(key), afterPages.get(key), identity, scopeProblem);
      widths.push({
        width,
        status: statuses.has(result) ? result : 'unverified',
        ...(statuses.has(result) ? {} : { reason: result }),
        before: before.map(({ finding }) => finding.n),
        after: after.map(({ finding }) => finding.n),
      });
    }
    const partial = widths.some((w) => w.status === 'resolved') && widths.some((w) => w.status === 'maintained');
    const byStatus = new Map();
    for (const entry of widths) {
      const status = partial && ['resolved', 'maintained'].includes(entry.status) ? 'partially-resolved' : entry.status;
      if (!byStatus.has(status)) byStatus.set(status, []);
      byStatus.get(status).push(entry);
    }
    for (const [status, widths] of byStatus) rows.push({ ...identity, status, widths });
  }
  return { reason: scopeProblem, rows };
}
