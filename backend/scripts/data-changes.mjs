// Compares two versions of backend/data/courses.json and prints a Markdown summary of what changed:
// courses added and removed, prerequisite text changes, and other field changes. Only the courses
// count; a new fetchedAt on its own is no change. Used by .github/workflows/refresh-data.yml to decide
// whether to open a pull request and what to write in it.
//
// Run:  node backend/scripts/data-changes.mjs <old courses.json> <new courses.json>
// In GitHub Actions it also sets the step outputs `changed` (true/false) and `fetched` (YYYY-MM-DD).
import { appendFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const LIST_MAX = 100; // courses listed per section
const BODY_MAX = 60_000; // GitHub caps a pull request body at 65,536 characters

// Empty strings, empty lists and missing fields all count as "nothing".
const norm = (v) => (v === undefined || v === '' || (Array.isArray(v) && !v.length) ? '' : JSON.stringify(v));

/** What differs between two course lists, matched by course code. */
export function compareCourses(before, after) {
  const old = new Map(before.map((c) => [c.code, c]));
  const now = new Set(after.map((c) => c.code));
  const added = after.filter((c) => !old.has(c.code));
  const removed = before.filter((c) => !now.has(c.code));
  const prereq = [];
  const fields = {}; // field -> number of courses where it changed (prerequisites not included)
  let other = 0; // courses with a change outside the prerequisites
  for (const c of after) {
    const o = old.get(c.code);
    if (!o) continue;
    if (norm(o.prereq) !== norm(c.prereq)) prereq.push({ code: c.code, before: o.prereq || '', after: c.prereq || '' });
    let touched = false;
    for (const k of new Set([...Object.keys(o), ...Object.keys(c)])) {
      if (k === 'prereq' || norm(o[k]) === norm(c[k])) continue;
      fields[k] = (fields[k] || 0) + 1;
      touched = true;
    }
    if (touched) other++;
  }
  const changed = added.length > 0 || removed.length > 0 || prereq.length > 0 || other > 0;
  return { added, removed, prereq, fields, other, changed };
}

const n = (x) => x.toLocaleString('en-US');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const day = (iso) => (typeof iso === 'string' ? iso.slice(0, 10) : 'unknown date');

function courseList(courses) {
  const lines = courses.slice(0, LIST_MAX).map((c) => `- \`${c.code}\` ${esc(c.title || '')}`);
  if (courses.length > LIST_MAX) lines.push(`- …and ${n(courses.length - LIST_MAX)} more`);
  return lines.join('\n');
}

/** Markdown summary for the pull request body and the workflow run page. */
export function summarize(diff, before, after, runUrl) {
  const out = [
    `Course data re-collected from the UofT academic calendars on ${day(after.fetchedAt)} ` +
      `(the committed data is from ${day(before.fetchedAt)}).`,
    '',
  ];
  if (!diff.changed) {
    out.push('No course changed; only the collection date is new.');
  } else {
    out.push(
      '| | Courses |',
      '|---|--:|',
      `| Total | ${n(before.courses.length)} → ${n(after.courses.length)} |`,
      `| Added | ${n(diff.added.length)} |`,
      `| Removed | ${n(diff.removed.length)} |`,
      `| Prerequisite text changed | ${n(diff.prereq.length)} |`,
      `| Other fields changed | ${n(diff.other)} |`,
    );
    const fields = Object.entries(diff.fields).sort((a, b) => b[1] - a[1]);
    if (fields.length) out.push('', `Other changes by field: ${fields.map(([k, v]) => `${k} ${n(v)}`).join(', ')}.`);
    if (diff.added.length) out.push('', `### Added (${n(diff.added.length)})`, '', courseList(diff.added));
    if (diff.removed.length) out.push('', `### Removed (${n(diff.removed.length)})`, '', courseList(diff.removed));
    if (diff.prereq.length) {
      out.push('', `### Prerequisite changes (${n(diff.prereq.length)})`, '', '<details><summary>Before and after</summary>', '');
      let size = out.join('\n').length;
      let shown = 0;
      for (const p of diff.prereq) {
        const item = `- **${p.code}**<br>before: ${esc(p.before) || '(none)'}<br>after: ${esc(p.after) || '(none)'}`;
        if (size + item.length > BODY_MAX - 1000) break;
        out.push(item);
        size += item.length + 1;
        shown++;
      }
      if (shown < diff.prereq.length) out.push(`- …and ${n(diff.prereq.length - shown)} more (see the file diff)`);
      out.push('', '</details>');
    }
  }
  if (runUrl) out.push('', `Workflow run: ${runUrl}`);
  const body = out.join('\n') + '\n';
  return body.length > BODY_MAX ? `${body.slice(0, BODY_MAX)}\n\n…(cut short; see the file diff)\n` : body;
}

function load(file) {
  const data = JSON.parse(readFileSync(file, 'utf8'));
  if (!Array.isArray(data.courses)) throw new Error(`${file}: expected { fetchedAt, courses: [...] }`);
  return data;
}

function main() {
  const [oldFile, newFile] = process.argv.slice(2);
  if (!oldFile || !newFile) throw new Error('usage: node backend/scripts/data-changes.mjs <old courses.json> <new courses.json>');
  const before = load(oldFile);
  const after = load(newFile);
  const diff = compareCourses(before.courses, after.courses);
  const { GITHUB_SERVER_URL: server, GITHUB_REPOSITORY: repo, GITHUB_RUN_ID: run, GITHUB_OUTPUT } = process.env;
  process.stdout.write(summarize(diff, before, after, server && repo && run ? `${server}/${repo}/actions/runs/${run}` : ''));
  if (GITHUB_OUTPUT) appendFileSync(GITHUB_OUTPUT, `changed=${diff.changed}\nfetched=${day(after.fetchedAt)}\n`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}
