// Tests for data-changes.mjs, which decides whether refreshed course data is worth a pull request.
// Run: node --test backend/scripts/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareCourses, summarize } from './data-changes.mjs';

const course = (code, extra = {}) => ({ code, title: `${code} title`, campus: 'UTSG', prereq: '', breadth: [], ...extra });
const data = (fetchedAt, courses) => ({ fetchedAt, courses });

test('the same courses in a new order are no change', () => {
  const a = [course('CSC108H1'), course('CSC148H1', { prereq: 'CSC108H1' })];
  const diff = compareCourses(a, [...a].reverse());
  assert.equal(diff.changed, false);
  const body = summarize(diff, data('2026-11-01T08:00:00Z', a), data('2026-12-01T08:00:00Z', a), '');
  assert.match(body, /No course changed/);
  assert.match(body, /on 2026-12-01 \(the committed data is from 2026-11-01\)/);
});

test('missing, empty and blank fields are all treated as nothing', () => {
  const diff = compareCourses([course('MAT137Y1', { previous: [] })], [course('MAT137Y1', { breadth: undefined })]);
  assert.equal(diff.changed, false);
});

test('reports added and removed courses and prerequisite changes', () => {
  const before = [course('CSC108H1'), course('CSC263H1', { prereq: 'CSC236H1' }), course('OLD100H1')];
  const after = [
    course('CSC108H1', { description: 'New text' }),
    course('CSC263H1', { prereq: 'CSC236H1; STA237H1' }),
    course('NEW100H1', { title: 'A <new> course' }),
  ];
  const diff = compareCourses(before, after);
  assert.equal(diff.changed, true);
  assert.deepEqual(diff.added.map((c) => c.code), ['NEW100H1']);
  assert.deepEqual(diff.removed.map((c) => c.code), ['OLD100H1']);
  assert.deepEqual(diff.prereq, [{ code: 'CSC263H1', before: 'CSC236H1', after: 'CSC236H1; STA237H1' }]);
  assert.equal(diff.other, 1);
  assert.deepEqual(diff.fields, { description: 1 });

  const body = summarize(diff, data('2026-11-01', before), data('2026-12-01', after), 'https://example.test/run/1');
  assert.match(body, /\| Added \| 1 \|/);
  assert.match(body, /\| Removed \| 1 \|/);
  assert.match(body, /\| Prerequisite text changed \| 1 \|/);
  assert.match(body, /`NEW100H1` A &lt;new&gt; course/);
  assert.match(body, /\*\*CSC263H1\*\*<br>before: CSC236H1<br>after: CSC236H1; STA237H1/);
  assert.match(body, /Other changes by field: description 1\./);
  assert.match(body, /Workflow run: https:\/\/example\.test\/run\/1/);
});

test('keeps the pull request body under GitHub’s size limit', () => {
  const long = 'x'.repeat(2000);
  const before = Array.from({ length: 300 }, (_, i) => course(`AAA${String(i).padStart(3, '0')}H1`, { prereq: long }));
  const after = before.map((c) => ({ ...c, prereq: `${long}y` }));
  const body = summarize(compareCourses(before, after), data('a', before), data('b', after), '');
  assert.ok(body.length < 65_536, `body is ${body.length} characters`);
  assert.match(body, /…and \d+ more \(see the file diff\)/);
});
