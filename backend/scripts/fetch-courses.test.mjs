// Parser tests for fetch-courses.mjs, on trimmed copies of real calendar listing markup.
// Run: node --test backend/scripts/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CALENDARS, parseListing, toText } from './fetch-courses.mjs';

const cal = (id) => CALENDARS.find((c) => c.id === id);
const HEADER = '<h3 class="js-views-accordion-group-header">';

// Arts & Science style: the label is a <strong> before the field content.
const ARTSCI = `${HEADER}<div aria-label="x">  ACT240H1 - Mathematics of Investment &amp; Credit</div></h3>
  <div class="views-row">
  <div class="views-field views-field-body"><div class="field-content"><p>Interest, annuities &amp; <strong>bonds</strong>.</p></div></div>
  <span class="views-field views-field-field-prerequisite"><strong class="views-label views-label-field-prerequisite">Prerequisite: </strong><span class="field-content">(<a href="/course/MAT130H1">MAT130H1</a>/ <a href="/course/MAT135H1">MAT135H1</a>, <a href="/course/MAT136H1">MAT136H1</a> )</span></span><br>
  <span class="views-field views-field-field-recommended"><strong class="views-label views-label-field-recommended">Recommended Preparation: </strong><span class="field-content">High school calculus</span></span><br>
  <span class="views-field views-field-field-previous-course-number"><strong class="views-label">Previous Course Number: </strong><span class="field-content">ACT140H1, ACT240H1</span></span>
  <span class="views-field views-field-field-breadth-requirements"><strong class="views-label">Breadth Requirements: </strong><span class="field-content">Creative and Cultural Representations (1), Society and its Institutions (3)</span></span>
  </div>`;

// Engineering style: the label is inside the field content.
const ENGINEERING = `${HEADER}<div aria-label="x">  AER210H1 - Vector Calculus &amp; Fluid Mechanics</div>
</h3>
  <div class="views-row">
  <div class="views-field views-field-field-desc"><div class="field-content"><p>Multiple integrals.</p></div></div><span class="views-field views-field-field-prerequisite"><span class="field-content"><strong>Prerequisite:</strong> <a href="/course/ESC195H1">ESC195H1</a><br></span></span><span class="views-field views-field-field-corequisite"><span class="field-content"><strong>Corequisite:</strong> <a href="/course/MAT292H1">MAT292H1</a><br></span></span><span class="views-field views-field-field-recommended-preparation"><span class="field-content"><strong>Recommended Preparation:</strong> <a href="/course/PHY180H1">PHY180H1</a><br></span></span>
  </div>`;

// UTM style: "•" between code and title, distribution requirement instead of breadth.
const UTM = `${HEADER}<div aria-label="x">  ANT200H5 • Introduction to the Practice of Archaeology</div></h3>
  <div class="views-row"><div class="views-field views-field-field-desc"><div class="field-content"><p>Theory.</p></div></div><span class="views-field views-field-field-exclusion"><strong class="views-label">Exclusions: </strong><span class="field-content"><a href="/course/ANT200Y5">ANT200Y5</a> or  <a href="https://artsci.calendar.utoronto.ca/course/ANT200Y1">ANT200Y1</a></span></span><span class="views-field views-field-field-distribution-requirements"><strong class="views-label">Distribution Requirement: </strong><span class="field-content">Science</span></span></div>`;

test('Arts & Science entries', () => {
  const [c] = parseListing(ARTSCI, cal('artsci'));
  assert.equal(c.code, 'ACT240H1');
  assert.equal(c.title, 'Mathematics of Investment & Credit');
  assert.equal(c.campus, 'UTSG');
  assert.equal(c.division, 'Arts and Science');
  assert.equal(c.description, 'Interest, annuities & bonds.');
  assert.equal(c.prereq, '(MAT130H1/ MAT135H1, MAT136H1)');
  assert.equal(c.recommended, 'High school calculus');
  assert.deepEqual(c.previous, ['ACT140H1']); // its own code is left out
  assert.deepEqual(c.breadth, ['Creative and Cultural Representations (1)', 'Society and its Institutions (3)']);
});

test('Engineering entries (label inside the field)', () => {
  const [c] = parseListing(ENGINEERING, cal('engineering'));
  assert.equal(c.code, 'AER210H1');
  assert.equal(c.description, 'Multiple integrals.');
  assert.equal(c.prereq, 'ESC195H1');
  assert.equal(c.coreq, 'MAT292H1');
  assert.equal(c.recommended, 'PHY180H1');
  assert.equal(c.previous, undefined);
});

test('UTM entries', () => {
  const [c] = parseListing(UTM, cal('utm'));
  assert.equal(c.code, 'ANT200H5');
  assert.equal(c.title, 'Introduction to the Practice of Archaeology');
  assert.equal(c.campus, 'UTM');
  assert.equal(c.exclusion, 'ANT200Y5 or ANT200Y1');
  assert.deepEqual(c.breadth, ['Science']);
});

test('toText decodes entities and drops markup', () => {
  assert.equal(toText('<p>A&nbsp;&amp;&#39;B&#x2019;</p><p>C</p>'), "A &'B’ C");
});
