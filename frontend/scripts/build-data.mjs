// Slims backend/data/courses.json (from backend/scripts/fetch-courses.mjs) into the files the app
// fetches at runtime:
//   public/courses.json       everything the map needs (empty fields left out)
//   public/descriptions.json  course descriptions, about 3/4 of the data, loaded after the map is usable
// Run: npm run data  (also runs automatically before dev, build and test)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = resolve(here, '../../backend/data/courses.json');
const out = resolve(here, '../public/courses.json');
const descOut = resolve(here, '../public/descriptions.json');

const FIELDS = ['code', 'title', 'campus', 'division', 'prereq', 'coreq', 'exclusion', 'recommended', 'breadth', 'previous'];

const { fetchedAt, courses } = JSON.parse(readFileSync(src, 'utf8'));
const slim = courses.map((c) => {
  const o = {};
  for (const k of FIELDS) {
    const v = c[k];
    if (v === undefined || v === '' || (Array.isArray(v) && !v.length)) continue;
    o[k] = v;
  }
  return o;
});

const descriptions = Object.fromEntries(courses.filter((c) => c.description).map((c) => [c.code, c.description]));

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify({ fetchedAt, courses: slim }));
writeFileSync(descOut, JSON.stringify(descriptions));
const withRec = slim.filter((c) => c.recommended).length;
console.log(`wrote ${slim.length} courses (${withRec} with recommended preparation, fetched ${fetchedAt.slice(0, 10)}) to ${out}`);
