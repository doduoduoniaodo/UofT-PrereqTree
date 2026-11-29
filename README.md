# UofT PrereqTree

An interactive prerequisite map for University of Toronto courses. Pick the courses you want to take,
see everything they need as a graph, mark what you've already done, and find the fastest way to get there.

**▶ Try it: https://doduoduoniaodo.github.io/UofT-PrereqTree/** (runs in the browser on a computer or phone, nothing to install)

Covers ~11,100 courses from seven UofT undergraduate calendars (Arts & Science, UTM, UTSC, Engineering,
Music, Kinesiology, Architecture), including year-long courses and courses not offered this year.

## Features

- **Prerequisite graph.** Prerequisites are drawn as a left-to-right tree with **one of** / **all of** groups,
  so "CSC148H1 or CSC111H1, and MAT223H1" reads the way the calendar means it. Expand or hide branches,
  set the depth, and drag nodes around. You can put several target courses on the map at once.
- **Postrequisites.** See what a course unlocks: everything that lists it as a prerequisite.
- **Track your progress.** Mark courses as completed and the map shows what's done, what you can take
  now, and what's still locked. Taking a course on one campus counts for its equivalent on another
  (e.g. CSC263H1 / CSC263H5 / CSCB63H3), and a course taken under an older number counts for the current one.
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
- **Official calendar link** on every course.
- **Share** a link to your map and completed courses. Progress is also saved in your browser.
- **Works on phones.** On narrow screens the course list, map and course details become tabs.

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

Other commands (from `frontend/` unless noted):

```bash
npm test         # unit tests + checks on the real course data
npm run build    # static site in frontend/dist/
npm run lint
node --test backend/scripts/*.test.mjs   # from the repo root: calendar parser tests
```

## Deployment

[.github/workflows/deploy.yml](.github/workflows/deploy.yml) lints, tests, builds and publishes the site
to GitHub Pages on every push to `master`. One-time setup: **Settings → Pages → Build and deployment →
Source: GitHub Actions**.

The build is a plain static site with relative paths, so the contents of `frontend/dist/` can be
hosted from any folder on any static host. It has to be served over http(s); opening `index.html`
directly from disk won't load the course data.

## Project layout

```
backend/
  data/courses.json           every course from the UofT academic calendars (one per line)
  scripts/fetch-courses.mjs   collects data/courses.json from the calendars (~375 pages, 5-10 minutes)
  scripts/fetch-courses.test.mjs   parser tests
  scripts/data-changes.mjs    what changed between two versions of courses.json (for refresh-data.yml)
frontend/                     React + TypeScript + Vite app
  scripts/build-data.mjs      turns backend/data into public/courses.json and public/descriptions.json
                              (runs automatically before dev, build and test)
  src/prereq.ts               parses prerequisite text into an AND/OR tree
  src/catalog.ts              course index, postrequisites, equivalents, renumbered courses
  src/graph.ts                builds the graph shown on the map
  src/placement.ts            node layout and placement when expanding
  src/path.ts                 fastest route
  src/suggest.ts              "what to take next"
```

There's no server: the app downloads the course data once and does everything in the browser.
Course descriptions are a separate file, loaded after the map is ready, so the first load is about
0.4 MB of data instead of 2 MB.
See [frontend/README.md](frontend/README.md) for how the parsing, equivalents and layout work.

## Where the data comes from

All course information comes from the official **UofT academic calendars**. There is no public UofT
course API, so `backend/scripts/fetch-courses.mjs` reads each calendar's public course listing:

| Calendar | Listing |
|---|---|
| Arts & Science (St. George) | https://artsci.calendar.utoronto.ca/search-courses |
| UTM | https://utm.calendar.utoronto.ca/course-search |
| UTSC | https://utsc.calendar.utoronto.ca/search-courses |
| Engineering | https://engineering.calendar.utoronto.ca/search-courses |
| Music | https://music.calendar.utoronto.ca/search-courses |
| Kinesiology & Physical Education | https://kpe.calendar.utoronto.ca/search-courses |
| Architecture (Daniels) | https://daniels.calendar.utoronto.ca/search-courses |

For each course it keeps the title, description, prerequisites, corequisites, exclusions, recommended
preparation, breadth/distribution requirements and previous course numbers. Pages are fetched one at a
time with a short pause between requests. The data is a saved snapshot: the date it was collected is
stored in `courses.json` and shown at the bottom of the app's course list.

The app parses each course's prerequisite **text** itself; see [frontend/src/prereq.ts](frontend/src/prereq.ts).

### Updating the data

[.github/workflows/refresh-data.yml](.github/workflows/refresh-data.yml) re-collects the data on the 1st
of every month. To run it now: **Actions → Refresh course data → Run workflow**. It runs
`fetch-courses.mjs`, then the frontend tests on the new data, and opens a pull request from the
`data-refresh` branch only if a course changed; a new collection date on its own doesn't count. The pull
request lists the courses added and removed and the prerequisites that changed. Merging it publishes the
new data through the deploy workflow; nothing is pushed to `master` directly. If last month's pull
request is still open, it's updated instead of a second one being opened.

If a calendar's page layout changes so that courses or prerequisites can't be read, the script stops with
an error instead of writing the file: the run fails (GitHub notifies you by default) and no pull request
is opened.

One-time setup: tick **Settings → Actions → General → Workflow permissions → Allow GitHub Actions to
create and approve pull requests**. Without it the last step fails with "GitHub Actions is not permitted
to create or approve pull requests". GitHub also pauses scheduled workflows in a public repository after
60 days without activity; if that happens, re-enable the workflow from the Actions tab.

To update the data by hand instead:

```bash
node backend/scripts/fetch-courses.mjs   # re-collect every course (5-10 minutes)
cd frontend && npm test                  # rebuilds the app data and checks it
```

Then commit the new `backend/data/courses.json`; the deploy workflow publishes it.

## Limitations

- Prerequisites are parsed from the calendar's free text, so some unusual wordings may not come out exactly right.
- Some prerequisites still name courses that are no longer in the calendars (e.g. MAT137Y1). When the
  calendar lists a course's previous number, the app points to the current course instead. Otherwise the
  old course appears as a dashed node that can still be marked completed.
- Requirements that aren't specific courses (credit counts, program enrolment, permission) are shown
  but never checked.
- Graduate courses and divisions without an undergraduate calendar in the list above aren't included.

**Always confirm requirements in the official academic calendar before enrolling.**
This is an independent student project, not affiliated with or endorsed by the University of Toronto.
