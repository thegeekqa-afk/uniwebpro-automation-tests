#!/usr/bin/env node
/**
 * Turns Playwright's JSON report into Markdown for the GitHub Actions job summary.
 *
 * Usage: node scripts/ci/summary.mjs <results.json> >> "$GITHUB_STEP_SUMMARY"
 * Optional env: REPORT_URL (published HTML report), ARTIFACT_NAME, BASE_URL, ALLOW_WRITE.
 */
import { readFileSync } from 'node:fs';

const file = process.argv[2] ?? 'results.json';
const report = JSON.parse(readFileSync(file, 'utf8'));

const stripAnsi = (s = '') => s.replace(/\u001b\[[0-9;]*m/g, '');
const escapeCell = (s = '') => String(s).replace(/\|/g, '\\|').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\r?\n/g, ' ');
const fmtDuration = (ms) => {
  const s = Math.round(ms / 1000);
  return s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`;
};

/** Flattens the suite tree into one entry per test (spec × project). */
function collect(suites, path = []) {
  const out = [];
  for (const suite of suites ?? []) {
    const here = suite.title ? [...path, suite.title] : path;
    for (const spec of suite.specs ?? []) {
      for (const test of spec.tests ?? []) out.push({ titlePath: [...here, spec.title], file: spec.file, line: spec.line, ...test });
    }
    out.push(...collect(suite.suites, here));
  }
  return out;
}

const tests = collect(report.suites);

/** Outcome of a test from the suite's point of view. */
const classify = (t) => {
  if (t.status === 'skipped') return 'skipped';
  if (t.status === 'flaky') return 'flaky';
  if (t.expectedStatus === 'failed') return t.status === 'expected' ? 'knownBug' : 'bugFixed';
  return t.status === 'expected' ? 'passed' : 'failed';
};

const KINDS = ['passed', 'knownBug', 'failed', 'bugFixed', 'flaky', 'skipped'];
const LABEL = {
  passed: '✅ Passed',
  knownBug: '🐞 Known bug (expected failure)',
  failed: '❌ Failed',
  bugFixed: '🎉 Passed unexpectedly (bug fixed?)',
  flaky: '🔁 Flaky',
  skipped: '⏭️ Skipped',
};

const totals = Object.fromEntries(KINDS.map((k) => [k, 0]));
const byProject = new Map();
for (const t of tests) {
  const kind = classify(t);
  t.kind = kind;
  totals[kind]++;
  const row = byProject.get(t.projectName) ?? Object.fromEntries(KINDS.map((k) => [k, 0]));
  row[kind]++;
  byProject.set(t.projectName, row);
}

const name = (t) => `\`${t.projectName}\` › ${t.titlePath.slice(1).join(' › ')}`;
const lastError = (t) => {
  const r = [...(t.results ?? [])].reverse().find((x) => x.error || x.errors?.length);
  const msg = stripAnsi(r?.error?.message ?? r?.errors?.[0]?.message ?? '');
  return msg.split('\n').filter(Boolean).slice(0, 6).join('\n').slice(0, 800);
};

const lines = [];
const out = (s = '') => lines.push(s);

const broken = totals.failed + totals.bugFixed + (report.errors?.length ?? 0);
out(`## 🎭 Playwright report — ${broken ? `❌ ${broken} unexpected result(s)` : '✅ all results as expected'}`);
out();
out(
  [
    process.env.BASE_URL && `**Environment:** ${process.env.BASE_URL}`,
    `**Tests:** ${tests.length}`,
    `**Duration:** ${fmtDuration(report.stats?.duration ?? 0)}`,
    `**Writes data:** ${process.env.ALLOW_WRITE === 'true' ? 'yes' : 'no (`@write` tests skipped)'}`,
  ]
    .filter(Boolean)
    .join(' · '),
);
out();
if (process.env.REPORT_URL) out(`📄 **[Open the full HTML report](${process.env.REPORT_URL})** (traces, screenshots and videos of failures)`);
else if (process.env.ARTIFACT_NAME) out(`📄 Full HTML report: download the **\`${process.env.ARTIFACT_NAME}\`** artifact below and open \`index.html\`.`);
out();

out('| Result | Count |');
out('|---|---:|');
for (const k of KINDS) if (totals[k] || k === 'passed' || k === 'failed') out(`| ${LABEL[k]} | ${totals[k]} |`);
out();

out('### By project');
out();
out('| Project | Total | ✅ | 🐞 | ❌ | 🎉 | 🔁 | ⏭️ |');
out('|---|---:|---:|---:|---:|---:|---:|---:|');
for (const [project, r] of [...byProject].sort(([a], [b]) => a.localeCompare(b))) {
  const total = KINDS.reduce((n, k) => n + r[k], 0);
  out(`| \`${project}\` | ${total} | ${r.passed} | ${r.knownBug} | ${r.failed} | ${r.bugFixed} | ${r.flaky} | ${r.skipped} |`);
}
out();
out('<sub>✅ passed · 🐞 known bug reproduced (`knownBug()`, does not break the build) · ❌ failed · 🎉 a known bug no longer reproduces: remove its mark · 🔁 passed on retry · ⏭️ skipped</sub>');
out();

const failed = tests.filter((t) => t.kind === 'failed');
if (failed.length) {
  out(`### ❌ Failures (${failed.length})`);
  out();
  for (const t of failed.slice(0, 30)) {
    out(`<details><summary>${name(t)}</summary>`);
    out();
    out(`\`${t.file}:${t.line}\``);
    out();
    out('```');
    out(lastError(t) || '(no error message)');
    out('```');
    out('</details>');
  }
  if (failed.length > 30) out(`…and ${failed.length - 30} more (see the HTML report).`);
  out();
}

if (report.errors?.length) {
  out('### ⚠️ Errors outside tests');
  out();
  out('```');
  for (const e of report.errors.slice(0, 5)) out(stripAnsi(e.message ?? String(e)).slice(0, 800));
  out('```');
  out();
}

const fixed = tests.filter((t) => t.kind === 'bugFixed');
if (fixed.length) {
  out(`### 🎉 Known bugs that no longer reproduce (${fixed.length})`);
  out();
  out('These tests are marked with `knownBug()` but passed. If the fix is confirmed, remove the mark (and the bug from `src/utils/knownBug.ts`).');
  out();
  for (const t of fixed) out(`- ${name(t)}`);
  out();
}

const flaky = tests.filter((t) => t.kind === 'flaky');
if (flaky.length) {
  out(`### 🔁 Flaky (${flaky.length})`);
  out();
  for (const t of flaky) out(`- ${name(t)}`);
  out();
}

/** Known bugs reproduced in this run, grouped by ID. */
const bugs = new Map();
for (const t of tests.filter((x) => x.kind === 'knownBug')) {
  for (const a of t.annotations ?? []) {
    if (a.type !== 'issue' || !a.description) continue;
    const [id, ...rest] = a.description.split(': ');
    const entry = bugs.get(id) ?? { description: rest.join(': '), count: 0 };
    entry.count++;
    bugs.set(id, entry);
  }
}
if (bugs.size) {
  out(`<details><summary><b>🐞 Known bugs reproduced (${bugs.size})</b></summary>`);
  out();
  out('| ID | Description | Tests |');
  out('|---|---|---:|');
  for (const [id, b] of [...bugs].sort(([a], [b]) => a.localeCompare(b))) out(`| ${id} | ${escapeCell(b.description)} | ${b.count} |`);
  out();
  out('</details>');
  out();
}

/** Metrics attached by the performance tests (`attachMetrics`). */
const metrics = [];
for (const t of tests) {
  for (const a of t.annotations ?? []) {
    if (a.type !== 'metrics' || !a.description) continue;
    const i = a.description.indexOf(': ');
    metrics.push({ project: t.projectName, name: a.description.slice(0, i), data: a.description.slice(i + 2) });
  }
}
if (metrics.length) {
  out(`<details><summary><b>📊 Performance metrics (${metrics.length})</b></summary>`);
  out();
  out('| Metric | Values |');
  out('|---|---|');
  for (const m of metrics) {
    let data = m.data;
    try {
      const obj = JSON.parse(m.data);
      data = Object.entries(obj)
        .filter(([, v]) => typeof v !== 'object')
        .map(([k, v]) => `${k}: ${v}`)
        .join(' · ');
    } catch {
      /* keep the raw text */
    }
    out(`| ${escapeCell(m.name)} | ${escapeCell(data)} |`);
  }
  out();
  out('</details>');
  out();
}

process.stdout.write(lines.join('\n') + '\n');
