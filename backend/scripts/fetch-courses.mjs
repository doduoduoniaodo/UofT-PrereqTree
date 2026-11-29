// Collects every course from the official UofT academic calendars and writes backend/data/courses.json.
//
// Source: the public, paginated course listing of each calendar (Arts & Science, UTM, UTSC, Engineering,
// Music, Kinesiology, Daniels), 30 courses per page, ~375 pages in all. There is no public course API;
// these pages are the official published source for prerequisites and list every course, including
// ones not offered this year. Pages are fetched one at a time with a short pause between them.
//
// Run:  node backend/scripts/fetch-courses.mjs                 (about 5-10 minutes)
//       node backend/scripts/fetch-courses.mjs --cache <dir>   (keep raw pages in <dir> and reuse them)
// Then: cd frontend && npm run data
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(here, '../data/courses.json');

export const CALENDARS = [
  { id: 'artsci', name: 'Arts & Science', campus: 'UTSG', division: 'Arts and Science', url: 'https://artsci.calendar.utoronto.ca/search-courses' },
  { id: 'utm', name: 'UTM', campus: 'UTM', division: 'UofT Mississauga', url: 'https://utm.calendar.utoronto.ca/course-search' },
  { id: 'utsc', name: 'UTSC', campus: 'UTSC', division: 'UofT Scarborough', url: 'https://utsc.calendar.utoronto.ca/search-courses' },
  { id: 'engineering', name: 'Engineering', campus: 'UTSG', division: 'Applied Science & Engineering', url: 'https://engineering.calendar.utoronto.ca/search-courses' },
  { id: 'music', name: 'Music', campus: 'UTSG', division: 'Music', url: 'https://music.calendar.utoronto.ca/search-courses' },
  { id: 'kpe', name: 'Kinesiology', campus: 'UTSG', division: 'Kinesiology and Physical Education', url: 'https://kpe.calendar.utoronto.ca/search-courses' },
  { id: 'daniels', name: 'Architecture', campus: 'UTSG', division: 'Architecture, Landscape, and Design', url: 'https://daniels.calendar.utoronto.ca/search-courses' },
];

const PAUSE_MS = 250;
const HEADERS = { 'User-Agent': 'UofT-PrereqTree course data script (student project)' };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function download(url, tries = 3) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(45_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (err) {
      if (attempt >= tries) throw new Error(`${url}: ${err.message}`);
      await sleep(2000 * attempt);
    }
  }
}

const ENTITIES = { amp: '&', nbsp: ' ', quot: '"', apos: "'", lt: '<', gt: '>', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', hellip: '…' };

/** HTML fragment -> plain text. Inline tags vanish; block tags become spaces. */
export function toText(html) {
  return html
    .replace(/<(br|p|div|li|ul|ol|h\d)\b[^>]*>|<\/(p|div|li|ul|ol|h\d)>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m)
    .replace(/[​﻿]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// "( MAT235H1 , MAT236H1 )" -> "(MAT235H1, MAT236H1)"
const tidy = (s) => s.replace(/([([])\s+/g, '$1').replace(/\s+([,;:.)\]])/g, '$1');

const CODE = /^([A-Z]{3}[A-Z0-9]\d{2}[HY]\d)\s*[-•–—:]\s*(.*)$/;
const FIELD_START = /<(?:span|div) class="views-field views-field-([a-z0-9-]+)"[^>]*>/g;

/** Field name -> text for one course entry. Labels like "Prerequisite:" are removed. */
function fields(chunk) {
  const starts = [...chunk.matchAll(FIELD_START)];
  const out = {};
  starts.forEach((m, i) => {
    const html = chunk.slice(m.index + m[0].length, i + 1 < starts.length ? starts[i + 1].index : undefined);
    let text = toText(html);
    const label = /<strong[^>]*>([\s\S]*?)<\/strong>/.exec(html);
    if (label && m[1] !== 'body' && m[1] !== 'field-desc') {
      const l = toText(label[1]);
      if (l && text.startsWith(l)) text = text.slice(l.length).trim();
    }
    if (text) out[m[1]] = text;
  });
  return out;
}

const list = (s) => (s ? s.split(/(?<=\)),\s*|;\s*/).map((x) => x.trim()).filter(Boolean) : []);
const codes = (s) => [...new Set(s?.match(/[A-Z]{3}[A-Z0-9]\d{2}[HY]\d/g) || [])];

/** All courses on one listing page of a calendar. */
export function parseListing(html, cal) {
  const out = [];
  for (const chunk of html.split('<h3 class="js-views-accordion-group-header">').slice(1)) {
    const heading = toText(chunk.slice(0, chunk.indexOf('</h3>')));
    const m = CODE.exec(heading);
    if (!m) continue;
    const f = fields(chunk);
    const course = {
      code: m[1],
      title: m[2].trim(),
      campus: cal.campus,
      division: cal.division,
      description: f['body'] || f['field-desc'] || '',
      prereq: tidy(f['field-prerequisite'] || ''),
      coreq: tidy(f['field-corequisite'] || ''),
      exclusion: tidy(f['field-exclusion'] || ''),
      recommended: tidy(f['field-recommended'] || f['field-recommended-preparation'] || ''),
      breadth: [...list(f['field-breadth-requirements']), ...list(f['field-distribution-requirements'])],
    };
    const previous = codes(f['field-previous-course-number']).filter((c) => c !== course.code);
    if (previous.length) course.previous = previous;
    out.push(course);
  }
  return out;
}

const lastPage = (html) => Number(/page=(\d+)[^"]*"\s+title="Go to last page/.exec(html)?.[1] ?? 0);

function pageGetter(cacheDir) {
  return async (cal, page) => {
    const file = cacheDir && join(cacheDir, `${cal.id}-${page}.html`);
    if (file && existsSync(file)) return { html: readFileSync(file, 'utf8'), cached: true };
    const html = await download(`${cal.url}?page=${page}`);
    if (file) writeFileSync(file, html);
    return { html, cached: false };
  };
}

async function main() {
  const i = process.argv.indexOf('--cache');
  const cacheDir = i > 0 ? resolve(process.argv[i + 1]) : null;
  if (cacheDir) mkdirSync(cacheDir, { recursive: true });
  const get = pageGetter(cacheDir);

  const byCode = new Map();
  const sources = {};
  for (const cal of CALENDARS) {
    const first = await get(cal, 0);
    const last = lastPage(first.html);
    let found = 0;
    for (let page = 0; page <= last; page++) {
      const { html, cached } = page === 0 ? first : await get(cal, page);
      const parsed = parseListing(html, cal);
      // Every page but the last is full; an empty one means the page layout has changed.
      if (!parsed.length && page < last) throw new Error(`${cal.name}: no courses on page ${page} — has the calendar page layout changed?`);
      for (const c of parsed) {
        found++;
        // A course listed by two calendars (rare) keeps its first, home-calendar entry.
        if (!byCode.has(c.code)) byCode.set(c.code, c);
      }
      process.stdout.write(`\r${cal.name}: page ${page + 1}/${last + 1}, ${found} courses`);
      if (!cached && page < last) await sleep(PAUSE_MS);
    }
    process.stdout.write('\n');
    if (!found) throw new Error(`${cal.name}: no courses parsed — has the calendar page layout changed?`);
    sources[cal.name] = cal.url;
  }

  const courses = [...byCode.values()].sort((a, b) => a.code.localeCompare(b.code));
  // About half of all courses have prerequisites; far fewer means the fields weren't read.
  const withPrereq = courses.filter((c) => c.prereq).length;
  if (withPrereq < courses.length * 0.3) throw new Error(`only ${withPrereq} of ${courses.length} courses have prerequisites — has the field layout changed?`);
  // One course per line keeps git diffs readable when the data is refreshed.
  const body = courses.map((c) => JSON.stringify(c)).join(',\n');
  const meta = JSON.stringify({ fetchedAt: new Date().toISOString(), sources }).slice(0, -1);
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, `${meta},"courses":[\n${body}\n]}\n`);
  console.log(`wrote ${courses.length} courses to ${OUT}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
