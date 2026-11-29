# UofT PrereqTree

An interactive prerequisite map for University of Toronto courses. Pick the courses you want to take,
see everything they need as a graph, mark what you've already done, and find the fastest way to get there.

**▶ Try it: https://doduoduoniaodo.github.io/UofT-PrereqTree/** (runs in the browser, nothing to install)

Covers ~6,300 courses across St. George, UTM and UTSC.

## Features

- **Prerequisite graph.** Prerequisites are drawn as a left-to-right tree with **one of** / **all of** groups,
  so "CSC148H1 or CSC111H1, and MAT137Y1" reads the way the calendar means it. Expand or hide branches,
  set the depth, and drag nodes around. You can put several target courses on the map at once.
- **Postrequisites.** See what a course unlocks: everything that lists it as a prerequisite.
- **Track your progress.** Mark courses as completed and the map shows what's done, what you can take
  now, and what's still locked. Taking a course on one campus counts for its equivalent on another
  (e.g. CSC263H1 / CSC263H5 / CSCB63H3).
- **Fastest route.** For any course, the fewest credits you still need to qualify for it, step by step,
  and highlighted on the map.
- **What to take next.** Suggests courses you can take now, ranked by how much they move you toward the
  courses on your map and how many new courses they'd open up.
- **Grade minimums.** Requirements like "70% or higher in CSC148H1" appear as **≥70%** badges on the
  arrow and in the side panel.
- **Recommended preparation.** The calendar's recommended (not required) courses are shown separately,
  and can be drawn on the map as dotted arrows.
- **Things to double-check.** Requirements the app can't verify (credit counts, program enrolment,
  instructor permission) are listed as **?** conditions instead of being silently dropped.
- **Search** by code or title (fuzzy, filterable by campus).
- **Share** a link to your map and completed courses. Progress is also saved in your browser.

## How to use

1. Search for a course and click it to add it to the map.
2. Click a course on the map to see its details, prerequisites, fastest route and what it unlocks.
3. Use **Mark as completed** on courses you've taken. The map updates to show what's open to you.
4. Check the **★ Next** tab in the sidebar for suggestions.
5. **Share** copies a link with your map and progress.

## Run it locally

Requires [Node.js](https://nodejs.org/) 20.19+ or 22.12+.

```bash
cd frontend
npm install
npm run dev      # http://localhost:5173
```

Other commands (all from `frontend/`):

```bash
npm test         # unit tests + checks on the real course data
npm run build    # static site in frontend/dist/
npm run lint
```

## Deployment

[.github/workflows/deploy.yml](.github/workflows/deploy.yml) tests, builds and publishes the site to
GitHub Pages on every push to `master`. One-time setup: **Settings → Pages → Build and deployment →
Source: GitHub Actions**.

The build is a plain static site with relative paths, so the contents of `frontend/dist/` can be
hosted from any folder on any static host. It has to be served over http(s); opening `index.html`
directly from disk won't load the course data.

## Project layout

```
backend/
  data/courses.json        course catalog (title, campus, description, prerequisite /
                           corequisite / exclusion text, breadth requirements)
  data/recommended.json    "Recommended Preparation" for each course, from the UofT calendars
  data/unlocks.json        from the original scrape (not used; the app computes its own)
  scripts/fetch-recommended.mjs   refreshes recommended.json (~400 calendar pages, a few minutes)
frontend/                  React + TypeScript + Vite app
  scripts/build-data.mjs   slims backend/data into public/courses.json (runs automatically
                           before dev, build and test)
  src/prereq.ts            parses prerequisite text into an AND/OR tree
  src/catalog.ts           course index, postrequisites, cross-campus equivalents
  src/graph.ts             builds the graph shown on the map
  src/placement.ts         node layout and placement when expanding
  src/path.ts              fastest route
  src/suggest.ts           "what to take next"
```

There's no server: the app loads `courses.json` once and does everything in the browser.
See [frontend/README.md](frontend/README.md) for how the parsing, equivalents and layout work.

### Updating the data

```bash
node backend/scripts/fetch-recommended.mjs   # refresh recommended preparation
cd frontend && npm run data                  # rebuild public/courses.json
```

## Limitations

- Prerequisites are parsed from the calendar's free text, so some unusual wordings may not come out exactly right.
- Most year-long `Y` courses (e.g. MAT137Y1) are missing from the source data. They still show up in
  trees as dashed "not in catalog" nodes, can be found by typing the full code, and can be marked completed.
- Requirements that aren't specific courses (credit counts, program enrolment, permission) are shown
  but never checked.

**Always confirm requirements in the official academic calendar before enrolling:**
[Arts & Science (St. George)](https://artsci.calendar.utoronto.ca/search-courses),
[UTM](https://utm.calendar.utoronto.ca/course-search),
[UTSC](https://utsc.calendar.utoronto.ca/search-courses).
This is an independent student project, not affiliated with or endorsed by the University of Toronto.
