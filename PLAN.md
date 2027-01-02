# Analyst Workbench: build plan

From an empty folder to the first tool live on its own domain. Each step is small enough to review in one sitting and ends in something that works. Do them in order. Tick each off when its "done when" is true.

How to use this with Claude Code: start a session and say "Do milestone 5 from PLAN.md". Read the one plan it proposes for the whole milestone, and approve or correct it. It then builds every step without stopping, and comes back with a preview link, the test results, things to test by hand and the choices it made. Nothing reaches `main` until you say so.

## Milestone 0: an empty site, live

| # | Step | Done when |
|---|---|---|
| 0.1 ✅ | Create the folder outside OneDrive, run `git init`, add `PRODUCT.md`, `DESIGN.md`, `CLAUDE.md`, `PLAN.md` and `specs/`. First commit | The five documents are in the repo |
| 0.2 ✅ | Scaffold React and Vite in plain JavaScript. Add React Router | `npm run dev` shows a page that says "Analyst Workbench" |
| 0.3 ✅ | Add ESLint, Prettier, Vitest and Playwright. Add the `check` and `e2e` scripts from `CLAUDE.md` | `npm run check` passes. One sample logic test and one sample browser test pass |
| 0.4 ✅ | Create the GitHub repo and push | The repo is on GitHub |
| 0.5 ✅ | Connect the repo to Vercel. Add the fallback so deep links load the app | The site is live on a Vercel address. Opening a deep link directly works. A second branch gets its own preview link |
| 0.6 ✅ | Set plan mode as the default for this project (see the Claude Code permission modes page) | A new session starts in plan mode |

## Milestone 1: the shell

| # | Step | Done when |
|---|---|---|
| 1.1 ✅ | `tokens.css` and `base.css` from `DESIGN.md`. Self-hosted fonts | A test page shows every color, both fonts and every radius. No request leaves the site |
| 1.2 ✅ | Shared components, first batch: `Button`, `Pill`, `Panel` | A components page shows each variant. They match board D |
| 1.3 ✅ | Header and `ToolList`, driven by `tools/registry.js`. Nine entries, eight marked "Coming soon" | The left rail lists nine tools. Only the story writer is a link |
| 1.4 ✅ | Three-column layout with the smaller-screen behavior from `DESIGN.md` | Correct at 1280, 900 and 390px wide. No sideways scroll |
| 1.5 ✅ | `lib/storage.js` with tests: save, load, failure handling, key format | Tests pass, including the "storage blocked" case |
| 1.6 ✅ | `lib/export.js` with tests: Markdown, CSV (commas, quotes, line breaks), file download, clipboard | Tests pass. A CSV with awkward text opens correctly in Excel |
| 1.7 ✅ | Home page: what the site is, the nine tools, the privacy line | A first-time visitor can tell what this is in ten seconds |

## Milestone 2: user story writer

Spec: `specs/user-story-writer.md`. Approved, with its open questions answered.

| # | Step | Done when |
|---|---|---|
| 2.1 ✅ | `logic.js`: status rules R1 and R2, title rule R3, counts R5. Tests first | Every status and count case in the spec has a passing test |
| 2.2 ✅ | `ItemList` and the stories column: new, select, rename | AC-1 passes |
| 2.3 ✅ | `SentenceBuilder` and the story sentence | AC-2, AC-3, AC-5, AC-6 pass |
| 2.4 ✅ | `ChecksTable`: add, edit in place, change kind, delete | AC-7 to AC-10, AC-12, AC-13 pass |
| 2.5 ✅ | `Callout` and `CountBar` | AC-9, AC-11 pass |
| 2.6 ✅ | Saving, refresh, and the failure message | AC-14, AC-15 pass |
| 2.7 ✅ | Delete with Undo, duplicate story | AC-4 passes |
| 2.8 ✅ | Exports: Markdown, CSV, backup and restore | AC-16 to AC-21 pass |
| 2.9 ✅ | Empty state, and the under-700px flow | AC-23 passes. The empty state matches the spec |
| 2.10 ✅ | Keyboard pass and focus rings | AC-22 passes |
| 2.11 ✅ | Browser test file covering every acceptance criterion | `npm run e2e` passes. Each AC number appears in a test name |
| 2.12 ✅ | Screenshot check at 1280 and 390px against board D | Differences are listed and either fixed or accepted |
| 2.13 ✅ | Import: `lib/import.js` with tests first, then `ImportPanel` with its preview. Both work for any tool and hold nothing about stories. The story columns and text format go in the tool's folder | AC-24 to AC-31 pass. A CSV exported from the tool imports back with nothing lost |
| 2.14 ✅ | Agent instructions and skill: `AgentInstructions` and `lib/zip.js`, both fed by the tool's `SKILL.md`. Both work for any tool and hold nothing about stories | AC-32 to AC-38 pass. The downloaded skill installs in a real agent, and a story it writes imports with no edits |

## Milestone 3: ready for other people

| # | Step | Done when |
|---|---|---|
| 3.1 ✅ | The story writer's guide: two minutes to read, on why the refusing case matters, with a short section on how to add a skill | Linked from the count bar. "How to add a skill" is linked from the agent instructions |
| 3.2 ✅ | The blank template to download | Opens correctly in Word or Excel |
| 3.3 ✅ | Guides and Templates pages | Each lists what exists so far |
| 3.4 ✅ | Page titles, descriptions and a share image | A link pasted into LinkedIn shows a proper preview |
| 3.5 ✅ | Buy the domain and point it at Vercel | The site loads on the real address over HTTPS |
| 3.6 ✅ | Full done checklist on the live site | Every box ticked. Not tested on a Mac: unzipping the skill and opening the template |
| 3.7 ✅ | Write the first project skill, `/add-tool`, from what building this tool involved | Running it on a new tool id creates the right files, including a starter `SKILL.md` and import settings |
| 3.8 ✅ | Sample stories on the live site, on a page of their own | AC-39 to AC-41 pass. The page works on the live site |

## Milestone 4: test case generator

Spec: `specs/test-case-generator.md`. Approved, with its open questions answered.

| # | Step | Done when |
|---|---|---|
| 4.1 ✅ | Set up: the review agent, then the starter files from `/add-tool test-case-generator` | All checks pass and the tool still says "Coming soon" |
| 4.2 ✅ | `logic.js`: status R1, title R2, drafting R3, limits R4, counts R6. Tests first | Every status, count and limit case in the spec has a passing test |
| 4.3 ✅ | The test sets column and the rule | AC-1 to AC-4 pass |
| 4.4 ✅ | The drafting form, with Undo | AC-5 to AC-14 and AC-52 pass |
| 4.5 ✅ | The cases table, callout and counts. Shared parts made for checks learn to take a tool's own words | AC-15 to AC-21 pass. The story writer's tests still pass |
| 4.6 ✅ | Saving, refresh, delete with Undo, duplicate | AC-22 to AC-24 pass |
| 4.7 ✅ | Exports: Markdown, CSV, backup and restore | AC-25 to AC-30 pass. The CSV opens in Excel |
| 4.8 ✅ | Import | AC-31 to AC-39 pass. A CSV saved by Excel comes back with nothing lost |
| 4.8a ✅ | The import preview names a column it does not recognize, in both tools. Restoring from the story writer's first screen keeps the keyboard's place | Tests cover both, in each tool |
| 4.9 ✅ | Agent instructions and skill | AC-40 to AC-46 pass. Test cases from a real agent import with no edits |
| 4.10 ✅ | Empty state, phone flow, keyboard, and a look at 1280 and 390px | AC-47 and AC-48 pass. The screen matches `DESIGN.md` |
| 4.11 ✅ | The guide and the blank template | The template opens in Excel, and a filled-in copy imports |
| 4.12 ✅ | Show it to visitors, with a page of sample test sets | AC-49 to AC-51 pass. The done checklist passes on the live site |

## Milestone 5: traceability matrix

Spec: `specs/traceability-matrix.md`. Approved, with its open questions answered.

| # | Step | Done when |
|---|---|---|
| 5.1 ✅ | Set up: the starter files from `/add-tool traceability-matrix` | All checks pass and the tool still says "Coming soon" |
| 5.2 ✅ | `logic.js`: status R1, title R2, references R3, links R4, the matrix R5, counts R8. Tests first | Every status, link, gap and count case in the spec has a passing test |
| 5.3 ✅ | The matrices column | AC-1 to AC-3 pass |
| 5.4 ✅ | The three lists, links and adding several at once. The shared table learns what the lists need | AC-4 to AC-13 pass. The other tools' tests still pass |
| 5.5 ✅ | The matrix, callout and counts | AC-14 to AC-28 pass |
| 5.6 ✅ | Saving, refresh, delete with Undo, duplicate | AC-29 to AC-34 pass |
| 5.7 ✅ | Exports: Markdown, the table, CSV, backup and restore | AC-35 to AC-41 pass. The CSV and the copied table open in Excel |
| 5.8 ✅ | Import | AC-42 to AC-52 pass. A CSV saved by Excel comes back with nothing lost |
| 5.9 ✅ | Agent instructions and skill | AC-53 to AC-59 pass. A matrix from a real agent imports with no edits |
| 5.10 ✅ | Empty state, phone flow, keyboard, and a look at 1280 and 390px | AC-60 to AC-61 pass. The screen matches `DESIGN.md` |
| 5.11 ✅ | The guide and the blank template | The template opens in Excel, and a filled-in copy imports |
| 5.12 ✅ | Show it to visitors, with a page of sample matrices | AC-62 to AC-64 pass. The done checklist passes on the live site |
| 5.13 ✅ | Fix: the user story writer and the test case generator name a CSV row with text after its last column | AC-42 of the user story writer and AC-53 of the test case generator pass |
| 5.14 ✅ | Fix: references that Excel turns into dates or numbers come back as typed | AC-65 passes, and holds in Excel |

## Milestone 6: data profile queries

Spec: `specs/data-profile-queries.md`. Approved, with its open questions answered.

| # | Step | Done when |
|---|---|---|
| 6.1 ✅ | Set up: the starter files from `/add-tool data-profile-queries` | All checks pass and the tool still says "Coming soon" |
| 6.2 ✅ | `logic.js`: status R1, title R2, names R3, types R4, allowed values R5, "Found in" R6, the checks R7, counts R11. Tests first | Every status, value and check in the spec has a passing test |
| 6.3 ✅ | The SQL from R8, with tests that run it on a real PostgreSQL | The queries behind AC-30 to AC-42 give the right counts there |
| 6.4 ✅ | The tables column | AC-1 to AC-3 pass |
| 6.5 ✅ | The columns, and adding several at once. The shared table learns a second dropdown | AC-4 to AC-12 pass. The other tools' tests still pass |
| 6.6 ✅ | The callout, the counts, the checks and the two queries on screen | AC-13 to AC-42 pass |
| 6.7 ✅ | Saving, refresh, delete with Undo, duplicate | AC-43 to AC-45 pass |
| 6.8 ✅ | Exports: SQL, Markdown, CSV, backup and restore | AC-46 to AC-52 pass. The CSV opens in Excel |
| 6.9 ✅ | Import. Text under a column with no heading is named. The other three tools and their specs get this too | AC-53 to AC-65 pass. A CSV saved by Excel comes back with nothing lost |
| 6.10 ✅ | Agent instructions and skill | AC-66 to AC-72 pass. A table from a real agent imports with no edits |
| 6.11 ✅ | Empty state, phone flow, keyboard, and a look at 1280 and 390px | AC-73 to AC-74 pass. The screen matches `DESIGN.md` |
| 6.12 ✅ | The guide and the blank template. The queries are tried by hand on SQL Server and MySQL | The counts are right on both, or that database is not offered yet. The template opens in Excel, and a filled-in copy imports |
| 6.13 ✅ | Show it to visitors, with a page of sample tables | AC-75 to AC-77 pass. The done checklist passes on the live site |

## Milestone 7: prioritization scorer

Spec: `specs/prioritization-scorer.md`. Approved, with its open questions answered.

| # | Step | Done when |
|---|---|---|
| 7.1 ✅ | Set up: the starter files from `/add-tool prioritization-scorer` | All checks pass and the tool still says "Coming soon" |
| 7.2 ✅ | `logic.js`: status R1, title R2, the methods R3 to R5 and R7, the order R6, counts R11. Tests first | Every status, score and order in the spec has a passing test |
| 7.3 ✅ | The rankings column and the choice of method. `DESIGN.md` no longer names this tool as one without a middle column | AC-1 to AC-5 pass |
| 7.4 ✅ | The options, and adding several at once. The shared table learns a dropdown that can be empty, and `DESIGN.md` says so | AC-6 to AC-15 pass. The other tools' tests still pass |
| 7.5 ✅ | The order, the callout and the counts on screen | AC-16 to AC-43 pass |
| 7.6 ✅ | Saving, refresh, delete with Undo, duplicate | AC-44 to AC-50 pass |
| 7.7 ✅ | Exports: Markdown, ranked list, CSV, backup and restore | AC-51 to AC-56 pass. The CSV opens in Excel |
| 7.8 ✅ | Import | AC-57 to AC-71 pass. A CSV saved by Excel comes back with nothing lost |
| 7.9 ✅ | Agent instructions and skill | AC-72 to AC-78 pass. A ranking from a real agent imports with no edits |
| 7.10 ✅ | Empty state, phone flow, keyboard, and a look at 1280 and 390px | AC-79 to AC-80 pass. The screen matches `DESIGN.md` |
| 7.11 ✅ | The guide and the blank template | The template opens in Excel, and a filled-in copy imports |
| 7.12 ✅ | Show it to visitors, with a page of sample rankings | AC-81 to AC-83 pass. The done checklist passes on the live site |

## Milestone 8: stakeholder map

Spec: `specs/stakeholder-map.md`. Approved, with its open questions answered.

| # | Step | Done when |
|---|---|---|
| 8.1 ✅ | Set up: the starter files from `/add-tool stakeholder-map` | All checks pass and the tool still says "Coming soon" |
| 8.2 ✅ | `logic.js`: status R1, title R2, the groups R4, counts R7. Tests first | Every status, group and count in the spec has a passing test |
| 8.3 ✅ | The maps column | AC-1 to AC-4 pass |
| 8.4 ✅ | The people, and adding several at once | AC-5 to AC-11 pass |
| 8.5 ✅ | The map, the callout and the counts on screen. `DESIGN.md` learns the grid of four groups | AC-12 to AC-37 pass |
| 8.6 ✅ | Saving, refresh, delete with Undo, duplicate | AC-38 to AC-44 pass |
| 8.7 ✅ | Exports: Markdown, the map to share, CSV, backup and restore | AC-45 to AC-52 pass. The CSV opens in Excel |
| 8.8 ✅ | Import | AC-53 to AC-69 pass. A CSV saved by Excel comes back with nothing lost |
| 8.9 ✅ | Agent instructions and skill | AC-70 to AC-77 pass. A map from a real agent imports with no edits |
| 8.10 ✅ | Empty state, phone flow, keyboard, and a look at 1280 and 390px | AC-78 to AC-79 pass. The screen matches `DESIGN.md` |
| 8.11 ✅ | The guide and the blank template | The template opens in Excel, and a filled-in copy imports |
| 8.12 ✅ | Show it to visitors, with a page of sample maps | AC-80 to AC-82 pass. The done checklist passes on the live site |

## Milestone 9: process map

Spec: `specs/process-map.md`. Approved, with its open questions answered.

| # | Step | Done when |
|---|---|---|
| 9.1 ✅ | Set up: the starter files from `/add-tool process-map` | All checks pass and the tool still says "Coming soon" |
| 9.2 ✅ | `logic.js`: status R1, title R2, the lanes and paths, counts R8. Tests first | Every status, path and count in the spec has a passing test |
| 9.3 ✅ | The maps column | AC-1 to AC-4 pass |
| 9.4 ✅ | The steps, moving them, and adding several at once. `DESIGN.md` learns that the shared table's choices can differ by row | AC-5 to AC-19 pass, and the other tools' tests still pass |
| 9.5 ✅ | The callout, the reason field and the counts on screen | AC-20 to AC-41 pass |
| 9.6 ✅ | The diagram, tried on test maps of up to 60 steps. `DESIGN.md` learns how it looks | AC-42 to AC-53 pass |
| 9.7 ✅ | Saving, refresh, delete with Undo, duplicate | AC-54 to AC-66 pass |
| 9.8 ✅ | Exports: the picture, Markdown, CSV, backup and restore | AC-67 to AC-75 pass. The CSV opens in Excel, and the picture in Word |
| 9.9 ✅ | Import | AC-76 to AC-97 pass. A CSV saved by Excel comes back with nothing lost |
| 9.10 ✅ | Agent instructions and skill | AC-98 to AC-105 pass. A map from a real agent imports with no edits |
| 9.11 ✅ | Empty state, phone flow, keyboard, and a look at 1280 and 390px | AC-106 to AC-107 pass. The screen matches `DESIGN.md` |
| 9.12 ✅ | The guide and the blank template | The template opens in Excel, and a filled-in copy imports |
| 9.13 ✅ | Show it to visitors, with a page of sample maps | AC-108 to AC-110 pass. The done checklist passes on the live site |

## Milestone 10: KPI cards

Spec: `specs/kpi-cards.md`. Approved, with its open questions answered.

| # | Step | Done when |
|---|---|---|
| 10.1 ✅ | Set up: the starter files from `/add-tool kpi-cards` | All checks pass and the tool still says "Coming soon" |
| 10.2 ✅ | `logic.js`: status R1, title R2, the numbers R4, the change R5, counts R7. Tests first | Every status, number, change and count in the spec has a passing test |
| 10.3 ✅ | The cards column | AC-1 to AC-4 pass |
| 10.4 ✅ | The fields and the messages under them | AC-5 to AC-16 pass |
| 10.5 ✅ | The callout and the counts on screen | AC-17 to AC-36 pass |
| 10.6 ✅ | The finished card. `DESIGN.md` learns how it looks | AC-37 to AC-48 pass |
| 10.7 ✅ | Saving, refresh, delete with Undo, duplicate | AC-49 to AC-54 pass |
| 10.8 ✅ | Exports: Markdown, CSV, backup and restore | AC-55 to AC-61 pass. The CSV opens in Excel |
| 10.9 ✅ | Import | AC-62 to AC-78 pass. A CSV saved by Excel comes back with nothing lost |
| 10.10 ✅ | Agent instructions and skill | AC-79 to AC-86 pass. A card from a real agent imports with no edits |
| 10.11 ✅ | Empty state, phone flow, keyboard, and a look at 1280 and 390px | AC-87 to AC-88 pass. The screen matches `DESIGN.md` |
| 10.12 ✅ | The guide and the blank template | The template opens in Excel, and a filled-in copy imports |
| 10.13 ✅ | Show it to visitors, with a page of sample cards | AC-89 to AC-91 pass. The done checklist passes on the live site |

## Milestone 11: Readout builder

Spec: `specs/readout-builder.md`. Approved, with its open questions answered.

| # | Step | Done when |
|---|---|---|
| 11.1 ✅ | Set up: the starter files from `/add-tool readout-builder` | All checks pass and the tool still says "Coming soon" |
| 11.2 ✅ | `logic.js`: status R1, title R2, the reasons R4, the two versions R6, counts R10. Tests first | Every status, version and count in the spec has a passing test |
| 11.3 ✅ | The readouts column and the facts | AC-1 to AC-15 pass |
| 11.4 ✅ | What you need, the bottom line, the date and the reasons | AC-16 to AC-24 pass |
| 11.5 ✅ | The callout and the counts on screen | AC-25 to AC-39 pass |
| 11.6 ✅ | The two versions and their copy buttons. `DESIGN.md` learns how they look | AC-40 to AC-60 pass |
| 11.7 ✅ | Saving, refresh, delete with Undo, duplicate | AC-61 to AC-67 pass |
| 11.8 ✅ | Exports: Markdown, CSV, backup and restore | AC-68 to AC-73 pass. The CSV opens in Excel |
| 11.9 ✅ | Import | AC-74 to AC-96 pass. A CSV saved by Excel comes back with nothing lost |
| 11.10 ✅ | Agent instructions and skill | AC-97 to AC-104 pass. A readout from a real agent imports with no edits |
| 11.11 ✅ | Empty state, phone flow, keyboard, and a look at 1280 and 390px | AC-105 to AC-106 pass. The screen matches `DESIGN.md` |
| 11.12 ✅ | The guide and the blank template | The template opens in Excel, and a filled-in copy imports |
| 11.13 ✅ | Show it to visitors, with a page of sample readouts. The site no longer says a tool is still to come | AC-107 to AC-111 pass. The done checklist passes on the live site |

## Milestone 12: Ready to show

Not a tool, so it has no spec. What each step has to do is in this table.

| # | Step | Done when |
|---|---|---|
| 12.1 ✅ | A 404 status for addresses that don't exist, and a real `robots.txt` and `sitemap.xml` | Every page in `meta.js` opens from its own address with status 200, also after a refresh. An unknown address shows "Page not found" with status 404. The sitemap lists every page in `meta.js`, and a test fails if one is missing |
| 12.2 ✅ | A Content-Security-Policy header that lets a page load and send only to this site | The whole browser suite passes with the header on. A test shows the browser refusing a request, a script and an image from another site. Copying, every download and the diagram picture still work |
| 12.3 ✅ | Wide tables, starting with the stakeholder map. `DESIGN.md` learns the approach | At 1280px and up, every column and Delete button in every tool's tables is in view without scrolling sideways. Below 1280px nothing changes. The keyboard order still follows the row |
| 12.4 ✅ | An About page and a small footer link to it | The page names Chad Wambles and links to chadtheanalyst.com, the GitHub repo and the chosen apps. The footer is on every page and works at 390px and by keyboard |
| 12.5 ✅ | A GitHub Actions workflow for `npm run check` and `npm run e2e` | It runs on every push, and both pass on GitHub. A failing test turns the run red |
| 12.6 ✅ | `README.md`, with a screenshot and the badge | It says what the site is, lists the nine tools, and says how it was built and how to run it. Its test counts come from the last full run of this milestone |
| 12.7 ✅ | Check it on the live site | The status codes, the header, `robots.txt` and the sitemap are right there, and the README's links and badge work for someone who is not signed in |

## After the first tool

Each new tool is its own milestone, in the order in `PRODUCT.md`. Write its spec from `specs/_template.md` and approve it before the milestone starts. Then add the milestone here, with the steps from `/add-tool`. Every tool gets an import step and an agent instructions and skill step, before its final browser tests.

| Order | Tool | Spec |
|---|---|---|
| 2 | Test case generator | Approved. See milestone 4 |
| 3 | Traceability matrix | Approved. See milestone 5 |
| 4 | Data profile queries | Approved. See milestone 6 |
| 5 | Prioritization scorer | Approved. See milestone 7 |
| 6 | Stakeholder map | Approved. See milestone 8 |
| 7 | Process map | Approved. See milestone 9 |
| 8 | KPI cards | Approved. See milestone 10 |
| 9 | Readout builder | Approved. See milestone 11 |

## Milestone 13: Stronger testing

Not a tool, so it has no spec. Visitors see only step 13.12, and any fix the new tests lead to. New packages are for development only: `fast-check`, `@axe-core/playwright`, `@stryker-mutator/core` and `@stryker-mutator/vitest-runner`. Check each one works with the versions of Vitest and Playwright already here before adding it. They are approved with this milestone's plan, not by this list.

| # | Step | Done when |
|---|---|---|
| 13.1 ✅ | Stop hook. Claude Code cannot end a turn while `npm run check` fails. Written in Node so it works on Windows. It runs only when something the check reads changed since the last pass, and it cannot loop forever: after three tries it gives way and says what still fails | A test broken on purpose sends Claude back to work. A turn with no code change ends at once |
| 13.2 ✅ | Edit hook. ESLint and Prettier run on each file right after it is edited | A file saved with a lint error is reported in the same turn |
| 13.3 ✅ | Random input tests with `fast-check`, for all nine tools | For each tool, any work the tool can hold survives export and import, by CSV and by text. Any status can be worked out without an error. At least 200 random cases each. A failure prints the seed that repeats it |
| 13.4 ✅ | Accessibility scan with axe on every page, at phone and desktop width, with the import panel open, with a message showing, and on an empty tool | No violations. Any accepted exception has a written reason |
| 13.5 ✅ | Picture tests. Every tool's sample page and empty state at 1280 and 390px, compared with approved pictures. Run them in one place only (GitHub Actions on Linux), because fonts draw differently on Windows | Moving a button by 10px fails the test. New pictures are never approved without the product owner |
| 13.6 ✅ | Every browser test runs in Chromium, Firefox and WebKit, at the three widths used today: desktop, tablet and phone | All pass, or the difference is fixed. Nothing is skipped to get there |
| 13.7 ✅ | Layout guard. At 1280px and up, no table is wider than its box. At 390px, no page scrolls sideways. No request goes to another site on any page. Extends `e2e/tables.spec.js` and `e2e/privacy.spec.js` from milestone 12 | One test covers every page in the registry, so a new tool is covered without new code |
| 13.8 ✅ | Mutation testing with Stryker on each tool's logic, import and export files. It breaks the code in small ways and checks that a test notices | Each tool has a recorded score. Every surviving change in a status rule, a score or an import is covered or explained. Then set the floor at 80 percent, or at the current score if that is higher |
| 13.9 ✅ | Two new agents beside `reviewer`, described below. `/add-tool` learns when to use them | Each finds a problem planted in a copy of an existing tool |
| 13.10 ✅ | GitHub Actions runs check, all browsers, axe and picture tests on every push. The check, and the browser tests in Chromium, are there since step 12.5. Mutation testing runs when a milestone branch is ready | A red run is visible on the branch |
| 13.11 ✅ | `npm run milestone`: runs everything above and writes one short report | The report lists passed, failed, skipped, criteria without a test, axe results, picture differences, mutation score and run time |
| 13.12 ✅ | "Find a tool" in the header, and a tool list that works with 20 entries. The list stays flat | All 20 names can be reached on a 768px tall screen and on a phone, by keyboard too |

### The two new agents

**spec-tester.** Works from the spec only and may not open the tool's source. Before a tool's logic is written, it writes the tests for every acceptance criterion and adds cases the spec leaves out: empty, one, the exact limit, one past the limit, very long text, accents, emoji, pasted line breaks. It lists any criterion that could be read two ways, for the product owner.

**breaker.** Uses the running site in a real browser as an impatient visitor. It does not read the tests first. It tries quick double clicks, Back and Forward, refresh in the middle of typing, two tabs, full storage, blocked storage, a 5,000 row import, a wrong file, a file from another tool, 200 percent zoom, and keyboard only. Every bug it confirms becomes a failing test before it is fixed.

## Milestones 14 to 24: Eleven more tools

One tool per milestone. Same parts as the first nine: samples, guide, template, import, export, agent instructions and skill. Write each spec from `specs/_template.md` and get it approved before its milestone starts. Then its steps get their own section here.

| Milestone | Tool id | Name | What it does | What it insists on |
|---|---|---|---|---|
| 14 | `requirement-checker` | Requirement checker | Paste requirements and see which ones nobody could test, with the words that cause it | Vague words, two needs in one sentence, no actor, and no number where one is needed are each named. It never rewrites for you |
| 15 | `decision-table` | Decision table | List the conditions and outcomes of a business rule, and get every combination | Not ready while a combination has no outcome, or two rows disagree |
| 16 | `status-map` | Status map | List the statuses a thing can have and the moves allowed between them, and get a diagram | Finds dead ends, statuses nothing leads to, and moves with no one allowed to make them. Lists the moves that must be refused |
| 17 | `access-matrix` | Access matrix | Set who can see, create, change, approve and delete each thing | Flags a role that can approve its own work, an action nobody can do, and a delete with no reason |
| 18 | `release-forecaster` | Release forecaster | Type what the team finished each week and how much is left, and get a range of dates | Never gives one date. Shows the 50 and 85 percent dates, and says when there is too little history |
| 19 | `story-splitter` | Story splitter | Take a story that is too big and cut it by path, rule, data, role or step | A slice that gives nobody anything on its own, such as "build the database", counts as a story only with a reason why it can stay |
| 20 | `csv-inspector` | CSV inspector | Open a CSV and see blanks, duplicates, mixed types, odd dates and outliers for each column | Names what to ask the owner of the data. The file never leaves the browser |
| 21 | `field-mapping` | Field mapping | Map old fields to new ones for a migration or an interface | Flags required fields with no source, text that will be cut, codes with no match, and old fields nobody decided on |
| 22 | `experiment-planner` | Experiment planner | Work out how many people and how many days a test needs before it starts | Asks for the smallest change worth acting on, and what you will do for each result. Says so when the test would never finish |
| 23 | `business-case` | Business case | Put a low, likely and high number on costs and benefits, and see when it pays back | Every number needs a source. Shows which single guess changes the answer most, and always compares with doing nothing |
| 24 | `interview-planner` | Interview planner | Turn what you need to learn into questions for a stakeholder | Flags leading questions, two questions in one, and "would you use it". Every question must link to something you need to learn |

### Steps of each tool

Milestones 14 to 24 were built the same way, while the product owner was away. The product owner approved their specs on 25 December 2026.

| Step | Done when |
|---|---|
| N.1 The spec, with its decisions | It has an Import and an Agent instructions section, each with criteria |
| N.2 The tests, written from the spec before the code | They fail because there is no code |
| N.3 The tool, with its guide, template, skill and samples | Every criterion passes at 1280, 900 and 390px |
| N.4 `breaker`, then `reviewer` | What they found is fixed, or written down |
| N.5 `npm run milestone` | It passes |

| Milestone | N.1 | N.2 | N.3 | N.4 | N.5 |
|---|---|---|---|---|---|
| 14, with `src/lib/sheet` and `SheetTool`, which every tool after it uses | ✅ | ✅ | ✅ | ✅ | ✅ |
| 15 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 16 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 17 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 18 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 19 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 20 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 21 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 22 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 23 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 24 | ✅ | ✅ | ✅ | ✅ | ✅ |

### Notes for the specs

- `status-map` reuses the diagram code from the process map. Move what both need into `src/lib/`, and keep the tools apart.
- `release-forecaster` draws random weeks from the history. Use a fixed seed in tests, and show how many runs it did.
- `experiment-planner` needs its sample sizes checked against published values, with the source named in the spec.
- `requirement-checker` works from a written word list and rules. It is not AI, and the page says so.
- `csv-inspector` needs a limit for file size and rows that still feels quick on an ordinary laptop. Work in small batches so the page never freezes. It does not save the file's rows, only the findings. It opens any CSV, while the rules say that a tool imports only its own format and that a refresh keeps the work. Its spec has to settle both.
- `field-mapping` and `csv-inspector` must not become a second data profile tool. That one writes SQL for a table in a database.

### When the tenth tool goes live

In milestone 14, the site stops saying "nine". Work the number out from the registry on the home page, the About page and in the page descriptions. Change `README.md` too, and the tests that expect nine. The share picture gives no number, so it stays.

### Waiting list

Decision record, root cause tree.

## Milestones 25 to 35: eleven more tools

One tool per milestone, in this order, built during the second night run. Each gets the same parts as every other tool: samples, guide, template, import, export, agent instructions and skill. They use the shared engine in `src/lib/sheet/` wherever it fits. The steps are the ones under "Steps of each tool" above. The product owner approved the specs on 25 December 2026.

| Milestone | Tool id | Name | What it does | What it insists on |
|---|---|---|---|---|
| 25 | `data-dictionary` | Data dictionary | Define the terms and fields a team uses: meaning, where it comes from, an example, who owns it | Flags one term with two meanings, two terms with the same meaning, a definition that only repeats the term, a code with no meaning, and a term with no owner |
| 26 | `go-no-go` | Go or no-go checklist | List the conditions for a launch, with evidence and an owner for each | Never says go while a must-have is open. "Done" with no evidence counts as open. A must-have can be waived only with a name and a reason, and the result says so. Asks for a way back if the launch goes wrong |
| 27 | `risk-log` | Risk log | Write each risk as a cause, what could happen and what it would do, with chance, impact, trigger, owner and next step | Flags worries nobody can act on, a high risk with no next step, no trigger to watch for, and something that has already happened, which is an issue and not a risk |
| 28 | `raci-checker` | RACI checker | Say who does each task, who answers for it, who is asked and who is told | Flags a task with nobody or two people answering for it, nobody doing it, one role that answers for nearly everything, and a role with nothing to do |
| 29 | `story-map` | Story map | Lay out activities, the steps under them, and the stories under each step, cut into releases | Flags a first release that can't be used from start to finish, a step with no story, and a story with no release |
| 30 | `outcome-roadmap` | Outcome roadmap | Now, next and later, with the result each item is meant to bring and how you will see it | Flags an item that is only a feature with no result, a result nobody can measure, and too much under "now". No dates under "later" |
| 31 | `release-notes` | Release notes writer | Turn a list of changes into notes people can read: new, improved, fixed, and what you need to do | Flags inside words such as ticket numbers and "refactored", a change that doesn't say who it affects, and a change that needs action but doesn't say what or by when |
| 32 | `survey-checker` | Survey checker | Write survey questions and their answers, and see which ones will give bad data | Flags leading questions, two questions in one, uneven scales, number ranges that overlap or leave gaps, and a missing "other" or "doesn't apply" |
| 33 | `join-checker` | Join checker | Say how two tables link and what one row is in each. See whether rows will multiply, disappear or stay the same, with SQL to prove it | Flags a join that repeats rows before a sum, a filter that turns a left join into an inner one, and keys that can be empty |
| 34 | `metric-tree` | Metric tree | Break one number into the parts that drive it, and see it as a diagram | Flags parts that don't add up or multiply to the whole, a part nobody can influence, a branch with only one part, and a part with no source |
| 35 | `chart-chooser` | Chart chooser | Say what you want to show and what your data is like, and get a chart type with the reason | Gives one first choice, not a list. Says what not to use and why. Warns about a cut axis, too many slices, two scales and color as the only signal |

| Milestone | N.1 | N.2 | N.3 | N.4 | N.5 |
|---|---|---|---|---|---|
| 25 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 26 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 27 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 28 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 29 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 30 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 31 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 32 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 33 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 34 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 35 | ✅ | ✅ | ✅ | ✅ | ✅ |

### Notes for the specs

- **Shared word checks.** The survey checker needs the "leading" and "two in one" rules that the interview planner has. Move what both need into `src/lib/`. The tools still don't import from each other, and the interview planner's tests must still pass.
- **Not a second copy of a tool that exists.**
  - The data dictionary explains words and fields. The field mapping moves fields from one system to another. The data profile queries write quality checks.
  - The join checker writes SQL for how two tables link, and never for one table on its own.
  - The metric tree shows how numbers make up another number. KPI cards describe one number in full.
  - The outcome roadmap orders results. The prioritization scorer ranks options by score.
- **Join checker.** Test the SQL on a real PostgreSQL (`pglite` is already here), with small tables that multiply, lose and keep rows. Offer the same three databases as the data profile queries. Mark SQL Server as not tried. MySQL was tried by hand after the build.
- **Metric tree.** Reuse the shared drawing code. Allow rounding differences, and say how much. At most four levels.
- **Story map.** On a phone it is one list, grouped by activity. It never needs sideways scrolling of the page. Moving a story must work by keyboard and without dragging.
- **Chart chooser.** Draw the example charts with the shared drawing code. No chart package. Name the published guidance the rules come from in the spec.
- **Go or no-go.** The tool shows what is open. People decide. It says "Ready to decide" or "Not ready", and records the decision, who made it and when.
- **Release notes.** It works from lists of words and says that it is not AI, like the requirement checker.
- **Data dictionary.** At most 500 terms, and typing stays quick at that size.

## Milestone 36: Find your way

Not a tool, so it has no spec. The 31 tools get six headings, on the home page, in the list on the left, and on the Guides and Templates pages. They are headings only. There is no order to follow, and no tool depends on another.

| Heading | Tools, in this order |
|---|---|
| Stories and tests | User story writer, requirement checker, story splitter, story map, test case generator, traceability matrix |
| Rules and processes | Process map, decision table, status map, access matrix, RACI checker |
| Planning | Prioritization scorer, business case, outcome roadmap, release forecaster, risk log, go or no-go checklist |
| Data | Data profile queries, CSV inspector, data dictionary, field mapping, join checker |
| Measuring | KPI cards, metric tree, experiment planner, chart chooser |
| People and updates | Stakeholder map, interview planner, survey checker, readout builder, release notes |

| Step | What | Done when |
|---|---|---|
| 36.1 ✅ | The six groups in `src/tools/registry.js` | A test fails when a tool is in no group or in two, or when a group names a tool that doesn't exist |
| 36.2 ✅ | The list on the left, and the menu on smaller screens. `DESIGN.md` learns the groups | On each of the 31 tool pages, the group with the open tool is expanded and that tool is in view, at 1280 by 768, 768 and 390px. The other groups open and close by mouse, touch, Enter and Space, and a screen reader hears whether they are open. A group just opened or closed stays in view, with the open tool too when both fit. Every tool can be reached by keyboard |
| 36.3 ✅ | The home page | Every tool is under its heading, in the order above. Nothing is folded away. No sideways scroll at 390px |
| 36.4 ✅ | The Guides and Templates pages | Every guide and template is under the heading of its tool |
| 36.5 ✅ | `breaker`, `reviewer`, new pictures and `STATUS.md` | `npm run milestone` passes. The product owner approves the pictures |

## Milestones 37 to 59: twenty-three more tools

One tool per milestone, in this order, built while the product owner is away. Each gets the same parts as every other tool: samples, guide, template, import, export, agent instructions and skill. The steps are the ones under "Steps of each tool" above. The site has 50 tools after milestone 55, and 54 after milestone 59. The product owner approved the specs on 26 December 2026, except the one for the CSV masker, which stays a draft.

| Milestone | Tool id | Name | What it does | What it insists on |
|---|---|---|---|---|
| 37 | `data-request` | Data request form | Write down what someone wants to know before anyone pulls data: the question, the decision it is for, who decides, by when, and what they already have | Flags a request for data with no question behind it, "all the data" or "just in case", no decision, no date, and two questions in one |
| 38 | `dashboard-planner` | Dashboard planner | List the charts for a dashboard. Each has a question, who asks it, how often, and what they do when the number moves | Flags a chart nobody would act on, two charts with the same question, a chart with no source, and too many charts on one page |
| 39 | `bug-report` | Bug report writer | Write what you did, what you expected and what happened, so someone else can see the same thing | Flags steps nobody could follow, "it doesn't work", no expected result, two bugs in one, and no place or version |
| 40 | `finding-writer` | Finding writer | Turn a result into a claim, its evidence, its limits and what to do about it | Flags "caused" when the data only shows that two things happened together, a claim with no number, no limits, and a "so what" that is missing |
| 41 | `use-case-writer` | Use case writer | Write the main path of a use case in steps, then what else can happen at each step | Flags a main path with no other paths, a path that never ends or rejoins, a step with no actor, and a screen detail where the goal should be |
| 42 | `gap-analysis` | Gap analysis | Put how it works now next to how it should work, and name the gap and what closes it | Flags a "now" with no source, a gap that is only a solution, a gap nobody owns, and "now" and "wanted" that say the same |
| 43 | `uat-planner` | UAT planner | Plan who tests what, when, with which data, and who signs off | Flags an area no real user will test, a tester who built it, no sign-off, no exit rule, and more tests than the time allows |
| 44 | `vendor-scorecard` | Vendor scorecard | List what you need, then score each product against it, with proof for every score | Flags a score with no proof, a must-have that fails, weights set after the scores, and two totals too close to call. A failed must-have can't be made up for with points |
| 45 | `assumption-tester` | Assumption tester | List what has to be true for an idea to work, how sure you are and how bad it is if you are wrong. See which one to test first, and how | Flags a guess with no evidence written as a fact, a test that can't fail, no line that says when to stop, and a costly test when a cheap one would do |
| 46 | `capacity-planner` | Capacity planner | Work out how much a team can take on in the next period, from days off, meetings and other duties | Never plans people at 100 percent. Flags one person everything depends on, no room for surprises, and more planned than there is time for |
| 47 | `backlog-health` | Backlog health check | Paste your backlog, or open its CSV, and see which items need attention | Flags items that are old, vague, duplicated or far too big, that have no reason, or that have been in progress too long. Suggests closing an item, and never does it for you |
| 48 | `test-result-reader` | Test result reader | Enter the counts of an A/B test and see the difference, its range, and what you can and can't say | Never says "proven". Flags groups that are not the size they should be, a test stopped early, too few people, and a winner picked from many numbers |
| 49 | `category-cleaner` | Category cleaner | Paste a column or open a CSV, and group the spellings of the same thing. Get the lookup table and the SQL | Suggests groups and never merges by itself. Flags a value in no group, and two groups with the same name |
| 50 | `file-comparer` | File comparer | Open two CSV files and see which rows were added, removed and changed, column by column | Asks which columns make a row unique. Flags a key that appears twice, and columns that are in only one file. The files never leave the browser |
| 51 | `csv-masker` | CSV masker | Open a CSV and hide names, emails and IDs before you share it. Get a masked copy | Says "masked" and never "anonymous". Warns about columns that still point to one person, alone or together, and about free text |
| 52 | `test-data-maker` | Test data maker | List your columns and get made-up rows as CSV or SQL, with awkward ones mixed in | Always offers the awkward rows: empty, longest, accents, quotes, limits. Never uses real people, and email addresses can't reach anyone |
| 53 | `table-diagram` | Table diagram | List tables, columns and keys, and get the diagram | Flags a table with no key, a link to a table that isn't there, a many-to-many link with no table between, and a table linked to nothing |
| 54 | `window-function-builder` | Window function builder | Say what you want: a running total, a rank, the row before, a moving average or a share of the total. Get the SQL and a small example of what it returns | Asks how to order, what to restart for, and what to do with ties. Flags an order that leaves ties to chance |
| 55 | `query-checker` | Query checker | Paste a query and see the common traps, each with the line it is on, why it matters and what to check | Works from written rules, not AI, and never runs the query. Any finding can be kept with a reason. "Nothing found" never means "correct" |
| 56 | `definition-of-done` | Definition of done | Build the checklist that every piece of work has to pass | Flags an item nobody could check, such as "good quality", an item with no one to check it, a list too long to use, and an item that belongs to one story only |
| 57 | `scope-line` | Scope line | Say what is in, what is out and what is undecided, with a reason and who agreed | Flags something left out that nobody was told about, an undecided item with no date, the same thing both in and out, and an "in" list with nothing under "out" |
| 58 | `quality-requirements` | Quality requirements | Go through speed, uptime, security, access, privacy and the rest, and write what is needed for each, or why it isn't | Flags a need with no number, no way to measure it, a number nobody asked for, such as 100 percent uptime, and a topic nobody looked at |
| 59 | `data-lineage` | Data lineage map | Show where a report's numbers come from, step by step, as a diagram | Flags a step with no owner, a file someone updates by hand, a source nobody can name, a loop, and one step that every report depends on |

| Milestone | N.1 | N.2 | N.3 | N.4 | N.5 |
|---|---|---|---|---|---|
| 37 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 38 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 39 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 40 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 41 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 42 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 43 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 44 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 45 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 46 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 47 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 48 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 49 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 50 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 51 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 52 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 53 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 54 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 55 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 56 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 57 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 58 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 59 | ✅ | ✅ | ✅ | ✅ | ✅ |

### Before milestone 37

- Update `/add-tool` to make the newer kind of starter files with `src/lib/sheet/`, as `STATUS.md` says.
- Replace the heading "Data" from milestone 36 with two:
  - **Data files:** CSV inspector, data dictionary, field mapping
  - **SQL:** data profile queries, join checker
- As each tool is finished, add it to its heading:
  - **Stories and tests:** use case writer, UAT planner, bug report writer, backlog health check, definition of done, quality requirements
  - **Rules and processes:** gap analysis
  - **Planning:** capacity planner, vendor scorecard, assumption tester, scope line
  - **Data files:** category cleaner, file comparer, CSV masker, test data maker, data lineage map
  - **SQL:** table diagram, window function builder, query checker
  - **Measuring:** test result reader
  - **People and updates:** data request form, dashboard planner, finding writer

### Notes for the specs

- **Reading files.** The category cleaner, file comparer, CSV masker and backlog health check need the file reading that the CSV inspector has. Move it to `src/lib/` once, with the same limits: 10 MB and 100,000 rows for each file. The CSV inspector's tests must still pass unchanged. The page never freezes, and reading can be stopped.
- **Rows are never saved.** For the category cleaner, file comparer and CSV masker, only the settings and the findings are kept in the browser. Say so on the page.
- **Data request form.** Reuse the shared "two in one" word check.
- **Dashboard planner.** It is about which charts and why. The chart chooser picks the type of chart, and KPI cards define a number. Don't repeat either.
- **Test result reader.**
  - Two groups, counting how many people did one thing, as in the experiment planner.
  - Show the difference in points with a 95 percent range. Name the method in the spec, and check it against published values and R's documentation. Use one method for the range and the verdict, so they never disagree.
  - Check the size of the groups against the planned split.
  - Ask for the planned number of people, and whether anyone looked early.
  - Say when there are too few people for the method.
- **Category cleaner.** Suggest groups by letter case, spaces, punctuation, accents and small typing mistakes. "NY" and "New York" can't be found that way, so make it quick to group them by hand. Put quotes in values into the SQL safely. Test the SQL on `pglite`.
- **File comparer.** By default "1.0" and "1" are different, and so are "Paid" and "paid". The visitor can turn either off. Offer the changes as a CSV. Protect it against formulas, the way the other exports are.
- **CSV masker.** This one can hurt people if it is wrong, so be strict:
  - Replace a value with a made-up one, such as "Person 1", the same way each time it appears. Never build it from the real value, such as a hash, because that can be guessed.
  - Every column needs a choice: keep, mask, remove or make less exact, such as only the year. No copy can be made while a column has none.
  - Suggest columns that look like names, emails, phone numbers, addresses, IDs, card numbers or birth dates. Say that the list can miss some.
  - Count how many rows are the only one with their mix of the kept columns, and show it before the download.
  - The table that links real and made-up values is never saved. It can be downloaded only by a separate button, with a warning.
  - Real values never appear in the inspection text, the exports, the backup or a message that is saved.
  - `breaker` tries to find a real value in every output and in the browser's storage.
- **Window function builder.** The example rows shown on the page must be what `pglite` returns for the same query. Cover ties, empty values and the default frame, which surprises people. Offer the same three databases as the join checker. Say on the page that SQL Server was not tried. MySQL was tried by hand after the build.
- **Query checker.**
  - Skip comments and text in quotes, so words inside them are never flagged.
  - Start with these: `NOT IN` with a list that can hold NULL, `= NULL`, `BETWEEN` on a date and time, dividing without a guard, whole-number division, a left join undone by `WHERE`, a comma join with no link, `SELECT *`, `DISTINCT` that may hide repeated rows, `UNION` where `UNION ALL` may be meant, `LIMIT` with no order, `OR` mixed with `AND` and no brackets, and `UPDATE` or `DELETE` with no `WHERE`.
  - Every rule gets at least three queries it must flag and three it must leave alone.
  - Point to the join checker's topic in words, without a link that hands work over.
- **Bug report writer.** The user story writer says what should be built, and this says what went wrong. Warn against pasting passwords or personal data.
- **Use case writer.** The process map shows who does what across teams. This is one person reaching one goal with a system. No diagram.
- **Gap analysis.** The field mapping compares fields. This compares ways of working. A gap can be closed by deciding to leave it, with a reason.
- **UAT planner.** The test case generator writes the cases. This plans the people, days and sign-off, and doesn't repeat the cases.
- **Capacity planner.** Write roles, not names. The release forecaster looks at past output, and this looks at the coming period. Show the sum step by step, so anyone can check it.
- **Finding writer.** The readout builder shapes many facts for two audiences. This makes one claim hold up. Allow "caused" when the visitor says it came from a controlled test.
- **Test data maker.** Use made-up name lists in the code, the reserved domains `example.com` and `example.org`, and phone numbers from 555-0100 to 555-0199. The same settings and seed always give the same rows. Limit it to 10,000 rows. Test the SQL on `pglite`.
- **Table diagram.** Reuse the shared drawing code. Set a limit that still reads well, such as 30 tables. Test maps of the full size for lines that run over boxes.
- **Vendor scorecard.** The prioritization scorer ranks your own options by value. This compares products to buy, with proof. Never include real product names in the samples.
- **Assumption tester.** The stakeholder map holds beliefs about people, and the experiment planner works out one A/B test. This picks which guess to test first, and the cheapest way.
- **Backlog health check.** Reads a CSV with any column names, and asks which column is which. Suggest them from the headings of common tools. Keep item titles in the browser only. Reuse the requirement checker's word list by moving it to `src/lib/`. The limits for "old" and "too big" can be changed.
- **Definition of done.** The go or no-go checklist is for one launch. This list is for every piece of work.
- **Scope line.** "Out" can say "later". No dates or order, because the outcome roadmap does that.
- **Quality requirements.** The requirement checker looks at wording. This looks for topics nobody has thought about. Write the topics in plain words, and name the published model they come from in the spec.
- **Data lineage map.** Reuse the shared drawing code. The table diagram shows how tables link, and this shows how numbers travel. Use the same size limit as the table diagram.

## Milestone 60: Make the CSV masker safe to open

Not a new tool. The check of the CSV masker finds more of what a masked copy still shows, and the visitor sees each match and decides. The tool stays "Coming soon" until the product owner approves opening it, whatever the tests say.

In the columns that people keep or make less exact, the check must also find:

| What | Example, when "Mary Okonkwo" or 123456789 is hidden | Leave alone |
|---|---|---|
| Each part of a masked or removed name by itself, as a whole word | "Okonkwo called back" | "Maryland" |
| A short or common word that is also a name. It asks, once for each word | "Will", "May", "Bo" | |
| A username made from a name | mokonkwo, m.okonkwo, okonkwom, mokonkwo2 | A word that only starts the same |
| The last 4 digits of a hidden ID, phone or card number, in a column with mostly 4-digit values | 6789 | The same digits in a column of prices |
| A hidden number with letters or other text around it | id123456789, 123456789-old | The same digits inside a longer number |

| Step | What | Done when |
|---|---|---|
| 60.1 ✅ | The spec: the new rules, the list of matches, what the page says it can miss, and a criterion for each | The product owner has approved the plan. The spec stays a draft |
| 60.2 ✅ | Tests from the spec, by `spec-tester`, before any code | Each row of the table above has at least three cases to find and three to leave alone, and they fail |
| 60.3 ✅ | Parts of names, and usernames | Their tests pass, and every older test of the check still passes |
| 60.4 ✅ | Last 4 digits, and numbers with text around them | Their tests pass. A file of 100,000 rows can still be checked and stopped, and the page doesn't freeze |
| 60.5 ✅ | The list of matches, with the row of each. Remove the column, or confirm that it's a coincidence | No copy, note or list of real values while a match is open. Every match can be reached, also with thousands. Works by keyboard and at 390px. No match is saved, exported or in a message that is saved |
| 60.6 ✅ | The words: the page, the guide, the note, the skill and the samples | The page says plainly what the check can still miss, before the download. A fresh reader finds nothing stiff or vague |
| 60.7 ✅ | `breaker` with realistic files, then `reviewer` | Files such as a staff list, support tickets, clinic visits, school records and bank payments. What `breaker` finds becomes a failing test, and is fixed or named on the page. Then a fresh `breaker` tries again, until one finds nothing that the page doesn't name |
| 60.8 ✅ | New pictures and `STATUS.md` | `npm run milestone` passes. The tool still says "Coming soon" |
| 60.9 ✅ | Phone numbers as plain digits under "From" and "To", as in a call log. Decided on 27 December 2026, after 60.8. A "Payee" column with shops stays as it is | They look like phone numbers. Dates, prices and years under the same headings don't |

## Milestone 61: A calmer look

The tools stay as they are. This changes how they look and how much shows at once. The product owner likes Notion, iA Writer, Things and Apple Notes for the feeling, and none of them is copied. What they share: few things in view, quiet colors, type and spacing in place of boxes, and a lot of the visitor's own work at once. Nothing of today's look has to stay.

### Part 1: show, then stop

The directions are test pages in `src/app/test-pages/looks/`, in previews only. Each uses the real rules and samples of the tools. Nothing typed there is saved.

| # | Step | Done when |
|---|---|---|
| 61.1 ✅ | Add the milestone to `PLAN.md`. Add to `CLAUDE.md`, "How we work", that `ui-designer` designs every new screen before it is built and checks it after. Name it in the file layout there. Commit `.claude/agents/ui-designer.md`, which isn't in git yet | Committed |
| 61.2 ✅ | A script that counts a screen, `scripts/count-screen.js`, with the measures of `ui-designer`'s audit. The same script gives every before and after count | Two runs on one page give the same numbers |
| 61.3 ✅ | `ui-designer` audits the home page, user story writer, risk log, vendor scorecard, capacity planner, process map and table diagram, with samples in them | A table of numbers, the five worst problems, and what must stay |
| 61.4 ✅ | `ui-designer` writes a one-page brief for three directions, and I check that they differ in layout | Each has a name, an idea, what it gives up and who would like it |
| 61.5 ✅ | Build the three directions as working pages: home, risk log, vendor scorecard and process map | You can type, add, delete, undo, choose and open details, with the sample work, at 1440, 1280 and 390px, by keyboard too |
| 61.6 ✅ | The switcher page, the counts and the recommendation | Look and screen can be switched from one link, with the counts before and after, and pictures at both widths |
| 61.7 ✅ | `reviewer`, `npm run check`, the browser tests that apply, push | The preview link opens and every switch works |

Then stop, until the product owner picks a direction.

### Part 2: after the pick

The product owner picked Unfold on 26 December 2026, with two parts of Side by side: its home page, and the diagram beside the steps of the process map. They also decided:

- **Typing:** the words in a row can always be typed in. Pressing the number of a row opens its other fields. So there are more fields to count than in the trial.
- **Specs:** lines that say where something is or what it looks like follow the new look. Rules, advice, saving, imports and exports stay word for word.
- **Fields that don't apply** show nothing, also in the process map, the readout builder and the use case writer, where the specs asked for words. One with something in it always shows. Four specs hide a filled field on purpose, and that stays: KPI cards, prioritization scorer, process map and readout builder.

| # | Step | Done when |
|---|---|---|
| 61.8 ✅ | `DESIGN.md` first, with every state and 390px, then `tokens.css`. The picked direction gets the changes the product owner asked for | The token test passes |
| 61.9 ✅ | Shared parts: `Shell`, `Header`, `ToolList`, `Workspace`, `ItemList`, `Panel`, `Button`, `Callout`, `ChecksTable`, `FormField`, `ResultBox`, `CountBar`, and any new one, such as a row menu or "Export" | The component page shows every state. Keyboard and accessibility tests pass |
| 61.10 ✅ | `SheetTool`, `SheetFields` and `SheetTable`, which carry 45 of the 54 tools | Those tools' browser tests pass |
| 61.11 ✅ | The 9 tools with screens of their own: user story writer, test case generator, traceability matrix, data profile queries, prioritization scorer, stakeholder map, process map, KPI cards, readout builder | Their browser tests pass |
| 61.12 ✅ | Each tool's own parts, and fields that don't apply | No field shows that does not apply. One with something in it always shows |
| 61.13 ✅ | Home, Guides, Templates, About, guide pages, and the share picture if it shows the old look | They match `DESIGN.md` |
| 61.14 ✅ | Take the direction pages and the switcher away. Bring the other documents and `/add-tool`'s starter files up to date | No unused code left |
| 61.15 ✅ | `ui-designer`'s check, then `breaker`, then `reviewer`, each with a fresh context | Real findings are fixed and checked again |
| 61.16 ✅ | New pictures, `STATUS.md`, `npm run milestone` | Its report is in the last message. Pictures wait for the product owner. Nothing is merged |

Targets on the seven screens of 61.3, at 1440px and one screen tall: at most half as many things to press or fill in, one filled button, at most 4 text colors and 5 text styles, and no field that doesn't apply. When a target would hurt how a tool works, say so instead of forcing it.

A test may change only how it finds something. What it checks stays the same. Every changed test is listed in the report.

Milestones 62 to 66 were asked for together on 27 December 2026, with one plan and one approval. Each has a branch of its own, built on the one before. The three specs come first, in step 62.1. After the approval there is no stop until all five are built: the safer choice is taken and written in `AWAY-REPORT.md`. A step that fails in three different ways is written down, left out safely, and the work goes on. So is a part that could lose saved work. Both new tools stay "Coming soon", and nothing is merged until the product owner says so, which was on 28 December 2026.

## Milestone 62: Easy to come back to

People use a tool once and don't find their way back, or lose everything when they change computers. This gives the site one backup of everything, the way back to what was open, plain words to find a tool, and use without the internet. The home page stays as calm as it is. Tools still don't pass work to each other, and nothing is uploaded. Spec: `specs/easy-to-come-back.md`.

| # | Step | Done when |
|---|---|---|
| 62.1 ✅ | Milestones 62 to 66 in this file, the agents `first-timer` and `privacy-checker`, and the drafts of `specs/easy-to-come-back.md`, `specs/timeline-builder.md` and `specs/sql-translator.md` | The product owner has approved the plan and the three specs |
| 62.2 ✅ | `ui-designer` designs the home page with and without work, the page "Your work", what shows while a file is dragged, and the place of the pin. Then `DESIGN.md` | A visitor without work sees no more to press or fill in than today, which is 21 |
| 62.3 ✅ | One description for each tool of its saved work: how to check it, and how to add to it. In a file of its own in the tool's folder, tests first. Also, `npm run milestone` leaves out criteria whose step isn't ticked, as `specs.test.js` does | A test fails if a tool in `registry.js` has none. Every tool's samples go in and come out the same. The report still names every criterion of a finished step without a test |
| 62.4 ✅ | One backup file of everything, and restoring it, which only adds | Work from every tool comes back on an empty browser with nothing lost. Restoring the same file twice adds nothing |
| 62.5 ✅ | "Your work" on the home page: what was opened last, in any tool, and pinned tools | A test fails if a tool's work doesn't show there. Deleted work is gone from it too |
| 62.6 ✅ | "What do you need to do?" on the home page, from written rules | An agent that never saw the rules writes needs for every tool. On the half that stays closed until the end, the right tool is in the first three for at least 70 percent. A test fails if a tool has no words |
| 62.7 ✅ | "Tell me what's missing", a link to a new GitHub issue | The address is the same for everyone, and holds nothing from anyone's work |
| 62.8 ✅ | Drag a file onto any tool to import it | Works in every tool. The preview comes first, and the button stays |
| 62.9 ✅ | Works without the internet after the first visit | Every page opens offline. A new version never mixes with an old one, and no work is lost when it comes |
| 62.10 ✅ | `ui-designer`'s check, then `breaker`, `first-timer`, `privacy-checker` and `reviewer`, each with a fresh context, and the full run | What they confirm has a test and is fixed. `npm run milestone` passes |

**The goal of 62.6 was 90 percent.** The product owner made it 70 on 28 December 2026. Four closed sets were each counted once before anyone read them, against the 54 tools and the two of milestones 63 and 65. Another 280 needs were open from the start. The counts: 43 of 56 (77 percent), 98 of 112 (88), 99 of 112 (88) and 82 of 112 (73). After each one the words were improved. What is missed are sentences that describe a situation in words no list has, such as a column name. More words help with what was seen, not reliably with what is new. A fifth set, written after the goal changed, is kept as the test of AC-35: 110 of 112 (98). It is easier than it looks, because the same kind of agent wrote all five and 25 of its needs are almost the same as earlier ones. So 73 to 88 stays the fairest number. Its words are never used to improve the rules.

## Milestone 63: Timeline builder and the three work layouts

Brings the timeline part of Chronos, the product owner's own app, into the site, without accounts or anything social. A timeline should tell the truth about time: it flags dates that can't be right, things that overlap where they shouldn't, and long stretches where nothing is said. Tool id `timeline-builder`, under Planning. Spec: `specs/timeline-builder.md`, for this milestone and the next.

| # | Step | Done when |
|---|---|---|
| 63.1 ✅ | Tests from the spec, by `spec-tester`, and the starter files | Every rule has a failing test |
| 63.2 ✅ | Dates, lanes, eras and findings as pure functions | Every date form and finding in the spec has a passing test |
| 63.3 ✅ | The events table, lanes and eras, on the shared engine, after `ui-designer` designed the screen | Adding, editing, deleting, Undo and saving work as in the other tools |
| 63.4 ✅ | Horizontal, vertical and swimlane | 300 events in 10 lanes draw in under a second, and no labels overlap |
| 63.5 ✅ | Zoom, fit to screen, eras, today marker | Work by mouse, touch and keyboard. The page never scrolls sideways |
| 63.6 ✅ | Colors: a theme for the timeline, a color for a lane or an event | Text is readable on every color. Color is never the only sign |
| 63.7 ✅ | Import, export, samples, guide, template, agent instructions and skill | A timeline exported from Chronos opens here, and the tool says what was left out. `CLAUDE.md` and `PRODUCT.md` name this one exception to "a tool imports only its own format" |
| 63.8 ✅ | `ui-designer`'s check, then `breaker`, `first-timer`, `privacy-checker` and `reviewer`, and the full run | What they confirm has a test and is fixed. `npm run milestone` passes |

**Using the Chronos code.** It is a private repo and this one is public. It is cloned outside this project and only read. Never bring over a key, a password, an address of a server, an `.env` file or anything about its users, and search the change for those before each push. Take the ideas and the math of the layouts, and write them again in this project's way: pure functions, tokens for color, the shared drawing code, no new packages. Chronos itself doesn't change.

## Milestone 64: Timeline story layouts and sharing

| # | Step | Done when |
|---|---|---|
| 64.1 ✅ | Zigzag, storyline and spine | Switching layout keeps the events, colors and place |
| 64.2 ✅ | Download picture, of what is on screen or of the whole timeline | Sharp in a slide, with a title |
| 64.3 ✅ | Download web page: one HTML file with zoom, layouts and details of each event | It opens without the internet, on a computer and a phone, and makes no request to any site. Nothing typed can run as code |
| 64.4 ✅ | Download slides: a zip of PNG files, a cover and one for each event, 1080 x 1350 | Long text is made to fit or named as too long, never cut |
| 64.5 ✅ | `ui-designer`'s check, then `breaker`, which tries to get code to run in the web page, `first-timer`, `privacy-checker` and `reviewer`, and the full run | What they confirm has a test and is fixed. `npm run milestone` passes |

## Milestone 65: SQL translator, SQL to words

SQL becomes plain words here, and a question becomes SQL in the next milestone. This half is the more certain one, and the other uses it to check itself. It works from written rules: nothing is sent, no query is run, and it is never called AI. It never guesses in silence. A wrong query that runs is worse than no query. Tool id `sql-translator`, under SQL. Spec: `specs/sql-translator.md`, for this milestone and the next.

| # | Step | Done when |
|---|---|---|
| 65.1 | An agent that never sees the code writes the 200 questions of the accuracy test. Half stays closed until 66.6 | The questions are in the project before any code that reads them, with a fingerprint of the closed half ✅ |
| 65.2 | Move the query checker's reader, `src/tools/query-checker/read.js`, to `src/lib/`, with its box and its lines, and build on it a reader for whole statements | The query checker's tests pass unchanged ✅ |
| 65.3 | The starter files, with "Explained" and "SQL is ready" where `/add-tool` expects "Ready". Then the explanation, tests first, by `spec-tester` | Every part in the spec's table has at least five queries with the expected words ✅ |
| 65.4 | The screen, on the shared engine, after `ui-designer` designed it: paste, explanation, and which line each part came from | Works at 390px and by keyboard ✅ |
| 65.5 | Import, export, samples, guide, template, agent instructions and skill, for this direction | They match the other tools ✅ |
| 65.6 | `ui-designer`'s check, then `breaker`, `first-timer` and `reviewer`, and the full run | What they confirm has a test and is fixed. `npm run milestone` passes ✅ |

## Milestone 66: SQL translator, words to SQL

| # | Step | Done when |
|---|---|---|
| 66.1 | "Your tables": columns with a type, and how tables link. The reader of `CREATE TABLE` moves from the data profile queries to `src/lib/` | The data profile queries' tests pass unchanged. Pasting `CREATE TABLE` statements or a list of names fills it in ✅ |
| 66.2 | Reading the question, tests first, by `spec-tester` | Every shape in the spec's table gives the right rows on PostgreSQL. SQL Server and MySQL are run too where that is allowed, and otherwise the page says that they weren't ✅ |
| 66.3 | "How I read it": each part of the question, and the column or rule it became | The visitor can change any of them, and the SQL follows ✅ |
| 66.4 | Asking about what is unclear, and naming what wasn't understood | No question ever gives SQL while a word is unaccounted for ✅ |
| 66.5 | "Copy a prompt for your own AI". Import, export, samples, guide, template and skill cover both directions | The visitor sees all of the prompt before copying it. It never asks for rows of data ✅ |
| 66.6 | The accuracy test in the spec, exactly as written | Zero wrong answers. The other counts are in the report ✅ |
| 66.7 | `ui-designer`'s check, then `breaker`, `first-timer`, `privacy-checker` and `reviewer`, and the full run. Then `AWAY-REPORT.md` | What they confirm has a test and is fixed. `npm run milestone` passes ✅ |

## Milestone 67: Open the timeline builder and the SQL translator

Approved on 28 December 2026. Both tools open to everyone, the SQL translator with SQL to words only. On the live site nothing shows that words to SQL exists: not in the samples, guide, template, agent instructions, skill or import, and also not in the tool's line of description, "What do you need to do?", the empty state, the CSV, the "Export" menu or the page titles. Previews keep all of it. Nothing is merged until the product owner says so.

| # | Step | Done when |
|---|---|---|
| 67.1 ✅ | The lines in `specs/sql-translator.md` and `specs/timeline-builder.md` that the product owner approved, with new criteria for what the live site shows | The specs say what is open where |
| 67.2 ✅ | One switch in `vite.config.js` for words to SQL: on in development and previews, off in the live build. A branch whose name ends in `-as-live` gets a preview that is built exactly like the live site | A test makes the live build and finds none of the words, rules, samples or texts of words to SQL in any file of it, also not in the code |
| 67.3 ✅ | The SQL translator without words to SQL, tests first: empty state, menus, samples, guide, template, agent instructions, skill, CSV, import, restore, and the words that find it. The guide, the skill and the samples have their second half in files of their own, so no text is written twice | Both versions pass the tests that apply to them. The example in the live skill, the live template and a live CSV import in both versions. A file with a question in it is named and nothing of it is added |
| 67.4 ✅ | Open both tools: `registry.js`, `resources.js`, `meta.js`, `PRODUCT.md`, the sitemap and the counts. 55 tools are ready then, and the CSV masker is the only one coming soon | Both tools have their pages, guide, template and page titles in a live build |
| 67.5 ✅ | Browser tests on the live build, for both tools, in three browsers at desktop and phone width. New pictures of the SQL translator as it will be live | They run on GitHub with the others. The product owner approves the pictures |
| 67.6 ✅ | `ui-designer`'s check, then `breaker`, `first-timer`, `privacy-checker` and `reviewer`, all on the live build, and the full run | What they confirm has a test and is fixed. `npm run milestone` passes |

## Milestone 68: Tests the CSV masker is missing

The CSV masker stays closed. Its mutation score of 95 counts changes that only make slow tests run out of time. Without those it is 83.6, and the floor is 92: no test notices 637 small changes to its code. This adds tests, and fixes what they find in the check of the copy. Opening it is a decision of its own, after this.

| # | Step | Done when |
|---|---|---|
| 68.1 ✅ | Measure honestly: leave the size tests out of mutation runs only, give each change more time, and don't count a change that runs out of time as noticed for the masker | Two runs in a row give the same score |
| 68.2 ✅ | Sort every change that no test noticed: it lets private data through, it asks too much, or it makes no difference | The list is complete, with the dangerous ones first |
| 68.3 ✅ | Tests for what lets data through: names, usernames, numbers, dates, the last 4 digits, and recognizing a private column | Each has a test, or a reason in `docs/mutation-tests.md` why nobody could notice it |
| 68.4 ✅ | Tests for the rest | The honest score is at least 92. The floor stays at 92 or goes up |
| 68.5 ✅ | Fix the faults that these tests find. Then `breaker`, `privacy-checker` and `reviewer` | Each fault has a test that failed first |
| 68.6 ✅ | `STATUS.md` and the full run | `npm run milestone` passes |

## Milestone 69: No more white page

A new version of the site pushes the older one aside, also while a page is loading. In Chrome, a page that is caught in that moment waits forever for its parts and stays white. The older version can already hand out every page and part of a newer one, so nothing has to be pushed. The spec stays as it is.

| # | Step | Done when |
|---|---|---|
| 69.1 ✅ | A test that catches the white page | It fails on the code of milestone 68 |
| 69.2 ✅ | Take the forced change of version away | That test passes in all three browsers, and at least 150 changes of version in Chrome give no white page |
| 69.3 ✅ | Keep the right copies when several versions come while a tab stays open | An open page still gets all of its own parts, and old copies go |
| 69.4 ✅ | Test the move from the version that is live now, and the off switch | No work is lost, and both work without the internet |
| 69.5 ✅ | `breaker`, `privacy-checker` and `reviewer`, then `STATUS.md` and the full run | `npm run milestone` passes |

## Milestones 70 to 77: a new group, Spreadsheets

Eight tools for formulas and workbooks, one in each milestone, under a new heading "Spreadsheets" after "SQL". Each has the same parts as every other tool. All eight stay "Coming soon", and the live site shows nothing of the group, not even its heading, until the product owner opens the first one. One branch for each milestone, each based on the one before. None is merged before the product owner says so. Plan and specs approved on 29 December 2026. The Excel on the product owner's computer may be used for checks, hidden and with test files only. The home page may have 22 things to press in place of 21 when the eighth heading needs it.

What must not overlap: the decision table asks what a rule should be, and the conditional formula builder starts when the rules are known. The CSV inspector reads rows of data, and the workbook checker reads what a CSV doesn't have. The category cleaner groups spellings, and the date and number fixer only does dates and numbers. The join checker is for SQL, and the lookup builder is for a sheet. The formula explainer works like the query checker and the SQL translator: written rules, nothing is run, a finding can be kept with a reason, "nothing found" never means "correct", and it is never called AI.

How we know that the answers are right:

- **LibreOffice 24.8 or newer, in the tests on GitHub only.** It calculates a workbook with the made formulas, and each cell is compared with what the tool says. It is not part of the site and not a package.
- **Real Excel, by hand, once.** `docs/check-in-excel.xlsx`, made in 77.
- **`formula-checker`** checks every spec before it is built and the finished formulas after. For 70, 73 and 77 it also writes the test questions, with a fresh context and without ever seeing the code. Half of them stay closed until the end. A closed question that gets a wrong answer without a warning blocks the milestone.
- **DAX can't be tested here.** The converter has a short list for it, says so on the page, and the product owner tries ten examples in Power BI.

For all eight: a formula has a "Copy" button and a font in which `l`, `1`, `O` and `0` differ. Excel and Google Sheets are named only to say what a formula works in, without logos. In a CSV, a formula is protected as in the other tools. Rows pasted from a sheet come in with their columns, and results go back into cells.

## Milestone 70: Formula explainer

Paste a formula and read in plain words what it does. This milestone also makes what the whole group needs: the heading, the shared reader of formulas and the tests that calculate with LibreOffice. Spec: `specs/formula-explainer.md`.

| # | Step | Done when |
|---|---|---|
| 70.1 ✅ | `formula-checker` writes the 120 questions of the accuracy test, before any code exists. Half stays closed until the last step | The questions are in the project with a fingerprint of the closed half |
| 70.2 ✅ | The group "Spreadsheets" after "SQL", in development and previews only, with the eight tools as "Coming soon". The live build leaves out the heading, the names and every file of the group | A test makes the live build and finds nothing of the group in any file of it. The counts on the live site stay the same |
| 70.3 ✅ | LibreOffice in the tests on GitHub, 24.8 or newer, in a job of its own: write a workbook, calculate it, compare each cell. And a workbook that a test makes without a package | A wrong formula, put in on purpose, makes the job fail |
| 70.4 ✅ | The shared reader in `src/lib/formula/`, with the list of functions, tests first, by `spec-tester` | Both ways of writing, every form of a cell and both limits have tests. 8,192 characters with an error at the end take under a tenth of a second |
| 70.5 ✅ | The explanation and the 11 traps, tests first | Each function has words. Each trap has three formulas that it flags and three that it leaves alone |
| 70.6 ✅ | The screen, on the shared engine, after `ui-designer` designed it: the formula, the steps that point at their part, and what was found. Then `ui-designer` checks it | Works at 390px and by keyboard, and matches `DESIGN.md` at both widths |
| 70.7 ✅ | Import, export, samples, guide, template, agent instructions, skill, page titles and the words that find it | They match the other tools. The example in the skill imports with no errors |
| 70.8 ✅ | Open the closed half of the questions | Zero wrong answers |
| 70.9 ✅ | `formula-checker` checks the finished formulas and explanations. Then `breaker`, `first-timer` and `reviewer`, each with a fresh context, and the full run | What they confirm has a test and is fixed. What `formula-checker` can't confirm is in the report. `npm run milestone` passes |

## Milestone 71: Formula error helper

Choose the error, paste the formula, and get what to check first. It finds the cause before it hides the error. Spec: `specs/formula-error.md`.

| # | Step | Done when |
|---|---|---|
| 71.1 ✅ | The causes for each error, tests first, by `spec-tester`, with the shared reader | Each cause has a formula that shows it and one that doesn't |
| 71.2 ✅ | Checking, the cause and what fixed it | IFERROR and IFNA are nowhere on the page before the cause is known, unless they are in the formula |
| 71.3 ✅ | The screen, on the shared engine, after `ui-designer` designed it: the error, the formula and the causes to tick off. Then `ui-designer` checks it | Works at 390px and by keyboard, and matches `DESIGN.md` at both widths |
| 71.4 ✅ | Import, export, samples, guide, template, agent instructions, skill, page titles and the words that find it | They match the other tools. The example in the skill imports with no errors |
| 71.5 ✅ | `formula-checker` checks the finished formulas and explanations. Then `breaker`, `first-timer` and `reviewer`, each with a fresh context, and the full run | What they confirm has a test and is fixed. What `formula-checker` can't confirm is in the report. `npm run milestone` passes |

## Milestone 72: Lookup builder

Say what to find and what to bring back, and get the formula. It shows which values have no match, and which are there twice, before you trust the result. Spec: `specs/lookup-builder.md`.

| # | Step | Done when |
|---|---|---|
| 72.1 ✅ | Reading two pasted tables, with the shared reader of pasted cells, and what is saved of them | Nothing that is saved holds a value from a row |
| 72.2 ✅ | The result for each row and what was found, tests first, by `spec-tester` | Every finding in the spec has a test that finds it and one that leaves it alone |
| 72.3 ✅ | XLOOKUP, INDEX with MATCH and VLOOKUP, with the version each one needs | LibreOffice gives the same as the page in every cell |
| 72.4 ✅ | The screen, on the shared engine, after `ui-designer` designed it: two tables, the choices, the result and the formulas. Then `ui-designer` checks it | Works at 390px and by keyboard, and matches `DESIGN.md` at both widths |
| 72.5 ✅ | Import, export, samples, guide, template, agent instructions, skill, page titles and the words that find it | They match the other tools. The example in the skill imports with no errors |
| 72.6 ✅ | `formula-checker` checks the finished formulas and explanations. Then `breaker`, `first-timer`, `privacy-checker` and `reviewer`, each with a fresh context, and the full run | What they confirm has a test and is fixed. What `formula-checker` can't confirm is in the report. `npm run milestone` passes |

## Milestone 73: Conditional formula builder

Fill in a small table of rules and get one formula. It flags the case that no rule covers, and a rule that can never be reached. Spec: `specs/conditional-formula.md`.

| # | Step | Done when |
|---|---|---|
| 73.1 ✅ | `formula-checker` writes the 120 questions of the accuracy test, before any code exists. Half stays closed until the last step | The questions are in the project with a fingerprint of the closed half |
| 73.2 ✅ | The rules, what isn't covered and what is never reached, tests first, by `spec-tester` | Checked against trying every value around every limit, for random rules |
| 73.3 ✅ | The formulas for a label and for a total, and the answers on both sides of each limit | LibreOffice gives the same as the page in every cell |
| 73.4 ✅ | The screen, on the shared engine, after `ui-designer` designed it: the table of rules, what isn't covered and the answers. Then `ui-designer` checks it | Works at 390px and by keyboard, and matches `DESIGN.md` at both widths |
| 73.5 ✅ | Import, export, samples, guide, template, agent instructions, skill, page titles and the words that find it | They match the other tools. The example in the skill imports with no errors |
| 73.6 ✅ | Open the closed half of the questions | Zero wrong answers |
| 73.7 ✅ | `formula-checker` checks the finished formulas and explanations. Then `breaker`, `first-timer` and `reviewer`, each with a fresh context, and the full run | What they confirm has a test and is fixed. What `formula-checker` can't confirm is in the report. `npm run milestone` passes |

## Milestone 74: Date and number fixer

Paste a messy column of dates or numbers, and get clean values and the formula that does it. It never guesses between March 4 and April 3. Spec: `specs/column-fixer.md`.

| # | Step | Done when |
|---|---|---|
| 74.1 ✅ | Dates: every way of writing in the spec, proof, one question, and a column with both orders. Tests first, by `spec-tester` | No date is changed without proof or an answer |
| 74.2 ✅ | Numbers, and what is never a number | An ID with zeros in front or of more than 15 digits stays as it is |
| 74.3 ✅ | The clean values to copy, and the formula for Excel and Google Sheets | LibreOffice gives what the page says, or an empty cell, for every way of writing |
| 74.4 ✅ | The screen, on the shared engine, after `ui-designer` designed it: the column, the question, what was found and what is left. Then `ui-designer` checks it | Works at 390px and by keyboard, and matches `DESIGN.md` at both widths |
| 74.5 ✅ | Import, export, samples, guide, template, agent instructions, skill, page titles and the words that find it | They match the other tools. The example in the skill imports with no errors |
| 74.6 ✅ | `formula-checker` checks the finished formulas and explanations. Then `breaker`, `first-timer`, `privacy-checker` and `reviewer`, each with a fresh context, and the full run | What they confirm has a test and is fixed. What `formula-checker` can't confirm is in the report. `npm run milestone` passes |

## Milestone 75: Pivot planner

Say your question, and get what goes in rows, columns, values and filters, with the result. It flags a total that means nothing. Spec: `specs/pivot-planner.md`.

| # | Step | Done when |
|---|---|---|
| 75.1 ✅ | The rows, with the shared reader of CSV files, and what each column is | Rows are never saved |
| 75.2 ✅ | The four kinds of question and the result, tests first, by `spec-tester` | The result is the same as a second way of counting, for random rows |
| 75.3 ✅ | What was found, and the steps for Excel and Google Sheets | Every finding has a test that finds it and one that leaves it alone. `formula-checker` confirms the steps from the makers' own pages |
| 75.4 ✅ | The screen, on the shared engine, after `ui-designer` designed it: the question, the result and the steps. Then `ui-designer` checks it | Works at 390px and by keyboard, and matches `DESIGN.md` at both widths |
| 75.5 ✅ | Import, export, samples, guide, template, agent instructions, skill, page titles and the words that find it | They match the other tools. The example in the skill imports with no errors |
| 75.6 ✅ | `formula-checker` checks the finished formulas and explanations. Then `breaker`, `first-timer`, `privacy-checker` and `reviewer`, each with a fresh context, and the full run | What they confirm has a test and is fixed. What `formula-checker` can't confirm is in the report. `npm run milestone` passes |

## Milestone 76: Workbook checker

Open an Excel file and see what could be wrong in it. It never changes the file, and nothing in it is run. Spec: `specs/workbook-checker.md`.

| # | Step | Done when |
|---|---|---|
| 76.1 ✅ | Unpacking and reading an `.xlsx` without a package, with both limits, in three browsers | A small file that unpacks to more than 50 MB is stopped before that in each browser. Files that Excel saved are read, with the formulas of copied columns |
| 76.2 ✅ | The 12 findings, tests first, by `spec-tester` | Each has three cases that it flags and three that it leaves alone |
| 76.3 ✅ | Answers, a newer version of the file, what is kept and the list for the owner | No value of a cell is saved or exported unless the visitor chose it |
| 76.4 ✅ | The screen, on the shared engine, after `ui-designer` designed it: the file, the findings and the answers. Then `ui-designer` checks it | Works at 390px and by keyboard, and matches `DESIGN.md` at both widths |
| 76.5 ✅ | Import, export, samples, guide, template, agent instructions, skill, page titles and the words that find it | They match the other tools. The example in the skill imports with no errors |
| 76.6 ✅ | `formula-checker` checks the finished formulas and explanations. Then `breaker`, `first-timer`, `privacy-checker` and `reviewer`, each with a fresh context, and the full run | What they confirm has a test and is fixed. What `formula-checker` can't confirm is in the report. `npm run milestone` passes |

## Milestone 77: Formula converter

Take a formula from Excel or Google Sheets to the other one, to SQL or to DAX. It says what will behave differently, and says no when there is no equal. Spec: `specs/formula-converter.md`.

| # | Step | Done when |
|---|---|---|
| 77.1 ✅ | `formula-checker` writes the 150 questions of the accuracy test, before any code exists. Half stays closed until the last step | The questions are in the project with a fingerprint of the closed half |
| 77.2 ✅ | Between Excel and Google Sheets, tests first, by `spec-tester` | LibreOffice gives the same for both, where it has the function |
| 77.3 ✅ | To SQL: which column each cell is, a row or a total, and the queries | Each query gives the same as the formula on the databases that the tests can run. The page names only those |
| 77.4 ✅ | To DAX, with a line that nobody ran it | Ten examples for the product owner to try in Power BI |
| 77.5 ✅ | What it refuses and what will differ | No refused formula ever gives a result |
| 77.6 ✅ | The screen, on the shared engine, after `ui-designer` designed it: the formula, the columns, the result and what differs. Then `ui-designer` checks it | Works at 390px and by keyboard, and matches `DESIGN.md` at both widths |
| 77.7 ✅ | Import, export, samples, guide, template, agent instructions, skill, page titles and the words that find it | They match the other tools. The example in the skill imports with no errors |
| 77.8 ✅ | Open the closed half of the questions | Zero wrong answers |
| 77.9 ✅ | `docs/check-in-excel.xlsx`: about 60 formulas that the tools of this group made, next to the expected values, with one cell on top that says how many differ | It opens in Excel and in Google Sheets. The product owner reports that one number |
| 77.10 ✅ | `formula-checker` checks the finished formulas and explanations. Then `breaker`, `first-timer`, `privacy-checker` and `reviewer`, each with a fresh context, and the full run | What they confirm has a test and is fixed. What `formula-checker` can't confirm is in the report. `npm run milestone` passes |
| 77.11 ✅ | `AWAY-REPORT.md` | It has the preview link, the tests, every choice, what to test by hand, and what `formula-checker` couldn't confirm |

## Milestone 78: Your decisions on the Spreadsheets group

The product owner answered the nine questions of `AWAY-REPORT.md` on 31 December 2026. This milestone brings the eight specs up to date and builds what was decided. All eight tools stay "Coming soon", and nothing is merged. Opening the first four is a milestone of its own, after the checks by hand.

| # | Step | Done when |
|---|---|---|
| 78.1 ✅ | The eight specs up to date: what is saved, the facts that were wrong, the new sentences, and the rules for 78.2 to 78.4. `formula-checker` reads the changes | Everything under "Not in the specs" in the report is in a spec, and each new rule has a criterion |
| 78.2 ✅ | Date and number fixer: ask when a short year can be in front, such as 27-03-14, tests first, by `spec-tester` | No such date changes before the answer. Excel and LibreOffice give what the page says, or "check" |
| 78.3 ✅ | Pivot planner: ask what the period means when nothing proves it, such as 1.234, tests first, by `spec-tester` | No result before the answer. The answer survives a refresh, an export and an import |
| 78.4 ✅ | "Copy what was found" in the lookup builder, the date and number fixer, the pivot planner and the workbook checker, tests first, after `ui-designer` designed it | It pastes well into an email and a sheet, and nothing in it runs |
| 78.5 ✅ | Samples, guides, skills and pictures that change | The example in each skill still imports with no errors |
| 78.6 ✅ | `formula-checker`, `breaker`, `first-timer`, `privacy-checker` and `reviewer`, each with a fresh context, and the full run | What they confirm has a test and is fixed. `npm run milestone` passes |

## Milestone 79: Open the first four spreadsheet tools

Approved on 31 December 2026, and started when the product owner's three checks were in: 0 differences in Excel and in Google Sheets, and the answers of Google Sheets to 91 formulas. The formula explainer, formula error helper, lookup builder and conditional formula builder open to everyone. The other four stay in previews only, and the live site says nothing about them. Nothing is merged until the product owner says so.

| # | Step | Done when |
|---|---|---|
| 79.1 ✅ | The specs: what is live, and the repairs of 79.2 | The specs match this plan |
| 79.2 ✅ | What the checks found in these four tools, and the gaps that were known: PERCENTILE.EXC, MODE.MULT, the title for HLOOKUP, and the version in the text of a Google Sheets formula | Each repair has a test that failed first |
| 79.3 ✅ | Open the four: group, search words, page titles, guides, templates, sitemap and counts | A live build has all their pages, and says that 59 tools are ready |
| 79.4 ✅ | Keep the other four out of the live site, and the sentence about the date and number fixer too | A test finds nothing of them in any live file |
| 79.5 ✅ | Browser tests on the live build in three browsers, desktop and phone, and new pictures | They pass on GitHub, and the product owner approves the pictures |
| 79.6 ✅ | The closing checks on the live build, `STATUS.md`, `README.md` and the full run | `npm run milestone` passes |

## Milestone 80: Open the other four spreadsheet tools

Approved on 1 January 2027, with the merge once the full run passes. The CSV masker and words to SQL stay closed. Saved work keeps its format, and there are no new packages.

| # | Step | Done when |
|---|---|---|
| 80.1 ✅ | The specs: from "Coming soon" to live | The specs match this plan |
| 80.2 ✅ | One mistyped date such as 27-02-29 no longer turns a column around in the date and number fixer. The pivot planner already asks what the period in 1.234 means, since milestone 78 | It has a test that failed first |
| 80.3 ✅ | Open the date and number fixer, pivot planner, workbook checker and formula converter, with their guides, templates, search words, page titles, sitemap and counts. The error helper names the fixer everywhere | A live build has all their pages, and says that 63 tools are ready |
| 80.4 ✅ | The closing checks, the full run, the merge and a check of the live site | `npm run milestone` passes |

## Milestones 81 to 88: a new group, Working with AI

Eight tools for people who work with AI, one in each milestone, under a new heading "Working with AI" after "Spreadsheets". Each has the same parts as every other tool. All eight stay "Coming soon", and the live site shows nothing of the group, not even its heading, until the product owner opens the first one. One branch for each milestone, each based on the one before. None is merged before the product owner says so.

**There is still no AI on the site.** These tools use written rules, send nothing anywhere, ask for no key, and say so on the page.

What must not overlap: the requirement checker and the story splitter look for vague words in requirements, and the prompt checker asks what an AI needs: the material, the form of the answer, and what to do without an answer. The CSV masker makes a file to share, by column, and safe to paste is for a piece of text, by word, and can put the values back. The masker stays closed, and nothing about it changes. The finding writer writes what you found, and the answer checker asks where somebody else's claims come from. The test case generator and the UAT planner test software that gives the same answer each time, and the test set builder counts how often an AI was right. The quality requirements cover any system, and the AI feature requirements only ask what is special about AI. The cost estimator gives one amount of a business case. The assumption tester tests an idea with people, and the fit check asks about one job.

How we know that the answers are right:

- **`ai-checker`** checks every spec before it is built, and the finished findings and texts before `breaker` runs. It never sees the code. For 81, 82 and 84 it also writes the test questions, with a fresh context and before any code exists. Half of them stay closed until the end.
- **What blocks 81 and 84:** a closed question where a warning is untrue, or where the tool says that something is missing when it is there.
- **What blocks 82:** a closed question where an email address, a key, a card number or an account number in a form that the spec lists is missed without a word. Names can't be found completely, so the number found and missed goes in the report and on the page.
- **One try in practice,** for the prompt checker, in 81.9. Made-up data only, no API key, and nothing of it in the site or the automatic tests.

For all eight: no tool names a model, a price, a limit of a model or "the best AI". A fact that can change is in one file per tool, with its address and the day, and a test fails when that day is missing. Pasted text is shown as text, is never run, and is never an instruction to anything. Each spec says what is saved. If the code needs more later, it takes the choice that saves less.

## Milestone 81: Prompt checker

Paste a prompt, and see what is vague, missing or contradictory before you send it. This milestone also makes the heading of the group. Spec: `specs/prompt-checker.md`.

| # | Step | Done when |
|---|---|---|
| 81.1 ✅ | `ai-checker` writes the 120 questions of the accuracy test, before any code exists and without ever seeing it. Half stays closed until the end | The questions are in the project with a fingerprint of the closed half |
| 81.2 ✅ | The group "Working with AI" after "Spreadsheets", in development and previews only, with the eight tools as "Coming soon". The live build leaves out the heading, the names and every file of the group | A test makes the live build and finds nothing of the group in any file of it. The counts on the live site stay the same |
| 81.3 ✅ | Cutting a prompt into instructions, material and examples, and the forms of private things in `src/lib/private/`, tests first, by `spec-tester` | A vague word in a pasted text is never a finding. 20,000 characters take under a tenth of a second |
| 81.4 ✅ | The 12 findings, tests first, by `spec-tester` | Each has three prompts that it flags and three that it leaves alone |
| 81.5 ✅ | What to add for each finding, and adding it | Words that were added and filled in close their finding, and make no new one |
| 81.6 ✅ | The screen, on the shared engine, after `ui-designer` designed it: the prompt, and what was found at its place. Then `ui-designer` checks it | Works at 390px and by keyboard, and matches `DESIGN.md` at both widths |
| 81.7 ✅ | Import, export, samples, guide, template, agent instructions, skill, page titles and the words that find it | They match the other tools. The example in the skill imports with no errors |
| 81.8 ✅ | Open the closed half of the questions | No untrue finding, and nothing called missing that is there |
| 81.9 ✅ | The try in practice: `ai-checker` takes 20 made-up prompts that the tool flags, and repairs them as the tool says. Separate agents answer the old and the new version, and another one judges without knowing which is which | The result is in the report, whatever it is. If the advice doesn't help, the advice changes, and not the test |
| 81.10 ✅ | `ai-checker` checks the finished findings and texts, and reads the agent instructions as an agent would. Then `breaker`, `first-timer`, `privacy-checker` and `reviewer`, each with a fresh context, and the full run | What they confirm has a test and is fixed. What `ai-checker` can't confirm is in the report. `npm run milestone` passes |

## Milestone 82: Safe to paste

Find private things in a text and put a made-up word in their place. Later, put the real ones back in the answer. It never says that a text is safe. Spec: `specs/safe-to-paste.md`.

| # | Step | Done when |
|---|---|---|
| 82.1 ✅ | `ai-checker` writes the 120 questions of the accuracy test, before any code exists and without ever seeing it. Half stays closed until the end | The questions are in the project with a fingerprint of the closed half |
| 82.2 ✅ | The parts that the CSV masker already has move to `src/lib/private/` | A fingerprint of the masker's answers is made before the move, and is the same after it. None of its tests changes |
| 82.3 ✅ | The forms and the suggestions, tests first, by `spec-tester` | Each form has five ways of writing that are found, and what looks like it is left alone. Each form of a key has its address and day |
| 82.4 ✅ | Choosing, one person with several names, the made-up words and the copy | Everything that is not replaced is letter for letter the same, for random texts |
| 82.5 ✅ | Putting them back | A text that comes back unchanged gives the first text again, for random texts, apart from what the spec names. A word that was given never gets another value. What was changed is listed |
| 82.6 ✅ | The screen, on the shared engine, after `ui-designer` designed it: the text with its matches, the copy, and the answer with the real values. Then `ui-designer` checks it | Works at 390px and by keyboard, and matches `DESIGN.md` at both widths |
| 82.7 ✅ | Import, export, samples, guide, template, agent instructions, skill, page titles and the words that find it | They match the other tools. The example in the skill imports with no errors |
| 82.8 ✅ | Open the closed half of the questions | No email address, key, card or account number in a listed form is missed without a word. The number of names found and missed, at the first opening, is in the report and on the page |
| 82.9 ✅ | `ai-checker` checks the finished findings and texts, and reads the agent instructions as an agent would. Then `breaker`, `first-timer`, `privacy-checker` and `reviewer`, each with a fresh context, and the full run | What they confirm has a test and is fixed. What `ai-checker` can't confirm is in the report. `npm run milestone` passes |

## Milestone 83: AI answer checker

Split an answer into claims, and keep track of which ones you checked, and where. Another answer from an AI doesn't count as proof. Spec: `specs/answer-checker.md`.

| # | Step | Done when |
|---|---|---|
| 83.1 ✅ | Sentences and claims, tests first, by `spec-tester` | Every kind of claim has sentences that come up and sentences that don't. No letter of the answer is lost |
| 83.2 ✅ | The six findings, with sums that don't add up, tests first, by `spec-tester` | Each has three claims that it flags and three that it leaves alone |
| 83.3 ✅ | Adding, joining, changing and removing claims, with Undo | Finding the claims again changes no claim that is there. Joining never calls an unchecked claim right |
| 83.4 ✅ | The list of what was checked, and the note for under a report | The numbers in the note add up to all claims, for random answers |
| 83.5 ✅ | The screen, on the shared engine, after `ui-designer` designed it: the claims with their checks, and what was found. Then `ui-designer` checks it | Works at 390px and by keyboard, and matches `DESIGN.md` at both widths |
| 83.6 ✅ | Import, export, samples, guide, template, agent instructions, skill, page titles and the words that find it | They match the other tools. The example in the skill imports with no errors |
| 83.7 ✅ | `ai-checker` checks the finished findings and texts, and reads the agent instructions as an agent would. Then `breaker`, `first-timer` and `reviewer`, each with a fresh context, and the full run | What they confirm has a test and is fixed. What `ai-checker` can't confirm is in the report. `npm run milestone` passes |

## Milestone 84: Agent instructions writer

Write instructions or a skill for an agent: when to use it, steps, limits, when to stop. Every action that can't be undone has a stop before it. Spec: `specs/agent-instructions.md`.

| # | Step | Done when |
|---|---|---|
| 84.1 ✅ | `ai-checker` writes the 120 questions of the accuracy test, before any code exists and without ever seeing it. Half stays closed until the end | The questions are in the project with a fingerprint of the closed half |
| 84.2 ✅ | Steps that can't be undone, and their stop, tests first, by `spec-tester` | Each word has a step that needs a stop, and one that doesn't |
| 84.3 ✅ | The other seven findings, tests first, by `spec-tester` | Each has three cases that it flags and three that it leaves alone |
| 84.4 ✅ | The text, the `SKILL.md` in a zip and the `AGENTS.md`, with the limits of the specification in one file with its address and day | A test reads each made file back and gets the same parts, also with colons and quotes |
| 84.5 ✅ | The screen, on the shared engine, after `ui-designer` designed it: the steps with their stops, and the files. Then `ui-designer` checks it | Works at 390px and by keyboard, and matches `DESIGN.md` at both widths |
| 84.6 ✅ | Import, export, samples, guide, template, agent instructions, skill, page titles and the words that find it | They match the other tools. The example in the skill imports with no errors |
| 84.7 ✅ | Open the closed half of the questions | No untrue finding, and nothing called missing that is there |
| 84.8 ✅ | `ai-checker` checks the finished findings and texts, and reads the agent instructions as an agent would. Then `breaker`, `first-timer`, `privacy-checker` and `reviewer`, each with a fresh context, and the full run | What they confirm has a test and is fixed. What `ai-checker` can't confirm is in the report. `npm run milestone` passes |

## Milestone 85: AI fit check

Is AI right for this job, or is a simple rule enough? It shows what speaks for and against, and never decides. Spec: `specs/ai-fit.md`.

| # | Step | Done when |
|---|---|---|
| 85.1 ✅ | The eight questions and the three lists, tests first, by `spec-tester` | Each answer gives the line of the spec. No set of answers gives a score or a yes |
| 85.2 ✅ | The first step, who checks it, and the decision | A mistake that can hurt somebody needs a person who checks |
| 85.3 ✅ | The screen, on the shared engine, after `ui-designer` designed it: the questions, the three lists and the decision. Then `ui-designer` checks it | Works at 390px and by keyboard, and matches `DESIGN.md` at both widths |
| 85.4 ✅ | Import, export, samples, guide, template, agent instructions, skill, page titles and the words that find it | They match the other tools. The example in the skill imports with no errors |
| 85.5 ✅ | `ai-checker` checks the finished findings and texts, and reads the agent instructions as an agent would. Then `breaker`, `first-timer` and `reviewer`, each with a fresh context, and the full run | What they confirm has a test and is fixed. What `ai-checker` can't confirm is in the report. `npm run milestone` passes |

## Milestone 86: AI test set builder

Questions with the answers you expect, and a result for each version. It has questions that the AI should refuse or can't know, and keeps some closed until the end. Spec: `specs/ai-test-set.md`.

| # | Step | Done when |
|---|---|---|
| 86.1 ✅ | The questions and the seven findings, tests first, by `spec-tester` | Each finding has three sets that it flags and three that it leaves alone |
| 86.2 ✅ | Closed questions | They are in no copy for the AI before they are opened |
| 86.3 ✅ | Versions, results, and pasting results and answers | No pasted answer is saved |
| 86.4 ✅ | The numbers and their ranges, with the code of the test result reader moved to `src/lib/`, and the files for an AI | The published values come out, with the range for paired data for two versions. The test result reader gives the same as before |
| 86.5 ✅ | The screen, on the shared engine, after `ui-designer` designed it: the questions, the results of each version and what got worse. Then `ui-designer` checks it | Works at 390px and by keyboard, and matches `DESIGN.md` at both widths |
| 86.6 ✅ | Import, export, samples, guide, template, agent instructions, skill, page titles and the words that find it | They match the other tools. The example in the skill imports with no errors |
| 86.7 ✅ | `ai-checker` checks the finished findings and texts, and reads the agent instructions as an agent would. Then `breaker`, `first-timer` and `reviewer`, each with a fresh context, and the full run | What they confirm has a test and is fixed. What `ai-checker` can't confirm is in the report. `npm run milestone` passes |

## Milestone 87: AI feature requirements

What should happen when the AI is wrong, unsure, slow or down? A person can always take over, and someone is named for it. Spec: `specs/ai-requirements.md`.

| # | Step | Done when |
|---|---|---|
| 87.1 ✅ | The 13 topics and the six findings, tests first, by `spec-tester` | Each finding has three answers that it flags and three that it leaves alone |
| 87.2 ✅ | The risks of the newest OWASP list, in one file with its address, year and day | `ai-checker` compares it with the list itself. The page names the year |
| 87.3 ✅ | The requirements, and the files for the requirement checker and the traceability matrix | Both tools import their file with no message |
| 87.4 ✅ | The screen, on the shared engine, after `ui-designer` designed it: the topics, the risks and the requirements. Then `ui-designer` checks it | Works at 390px and by keyboard, and matches `DESIGN.md` at both widths |
| 87.5 ✅ | Import, export, samples, guide, template, agent instructions, skill, page titles and the words that find it | They match the other tools. The example in the skill imports with no errors |
| 87.6 ✅ | `ai-checker` checks the finished findings and texts, and reads the agent instructions as an agent would. Then `breaker`, `first-timer` and `reviewer`, each with a fresh context, and the full run | What they confirm has a test and is fixed. What `ai-checker` can't confirm is in the report. `npm run milestone` passes |

## Milestone 88: AI cost estimator

Cost per month, as low, likely and high. You type the prices, with the day you looked them up. The tool knows none. Spec: `specs/ai-cost.md`.

| # | Step | Done when |
|---|---|---|
| 88.1 ✅ | `ai-checker` works out at least 40 examples by hand. Then the sums, tests first, by `spec-tester` | Every example is the same to the cent |
| 88.2 ✅ | The prices, where they are from and their day | No price, model or maker is anywhere in the tool |
| 88.3 ✅ | Which guess matters most, twice as many people, and how it was worked out | Doing the shown sums by hand gives the result |
| 88.4 ✅ | The screen, on the shared engine, after `ui-designer` designed it: the guesses, the prices and the cost. Then `ui-designer` checks it | Works at 390px and by keyboard, and matches `DESIGN.md` at both widths |
| 88.5 ✅ | Import, export, samples, guide, template, agent instructions, skill, page titles and the words that find it | They match the other tools. The example in the skill imports with no errors |
| 88.6 ✅ | `ai-checker` checks the finished findings and texts, and reads the agent instructions as an agent would. Then `breaker`, `first-timer` and `reviewer`, each with a fresh context, and the full run | What they confirm has a test and is fixed. What `ai-checker` can't confirm is in the report. `npm run milestone` passes |
| 88.7 ✅ | `AWAY-REPORT.md` | It has the preview links, the tests, how often each tool was right on the closed questions, the try in practice, every choice, what is unfinished, and what to test by hand |

## Milestone 89: Open the tools for working with AI

Approved on 2 January 2027. All eight open together, because the prompt checker sends people to Safe to paste. The live home page may have 23 things to press, one more than before, for the new group. The seven small choices in `AWAY-REPORT.md` stay as they are. The CSV masker and words to SQL stay closed. Saved work keeps its format, and there are no new packages. Nothing is merged until the product owner says so.

| # | Step | Done when |
|---|---|---|
| 89.1 ✅ | The specs: from "Coming soon" to live | The specs match this plan |
| 89.2 ✅ | What the product owner finds when trying the tools, and the days in the samples of the test set builder that are still to come | Each repair of a rule has a test that failed first |
| 89.3 ✅ | Open the eight: the group, search words, page titles, guides, templates, sitemap and counts. Before this, the product owner tries Safe to paste with a real text | A live build has all their pages, and says that 71 tools are ready |
| 89.4 ✅ | Browser tests on the live build in three browsers, desktop and phone, and new pictures | They pass at GitHub, and the product owner approves the pictures |
| 89.5 | The closing checks on the live build, above all `privacy-checker` on Safe to paste, then `README.md`, `STATUS.md` and the full run | `npm run milestone` passes |

## Decisions already made

| Decision | Choice |
|---|---|
| Name | Analyst Workbench |
| Structure | Separate tools under nine headings. The eighth is Spreadsheets, and the ninth is Working with AI. The headings only help to find a tool. No phases, no shared project |
| Import | Every tool imports the CSV and text it exports. Import only ever adds and never replaces |
| AI agents | Every tool has instructions to copy and a skill to download. No AI on the site |
| Saving | Browser only. No accounts |
| One tool open in two tabs | The tab with the older work stops saving and asks which version to keep |
| Stack | React, Vite, plain JavaScript, static on Vercel |
| Testing | Logic tests, browser tests, screenshot checks. Milestone 13 adds random input, accessibility, picture and mutation tests, and three browsers |
| Way of working | One plan and one approval per milestone, one commit per step, a preview link before merging. `STATUS.md` is updated in the last commit of a milestone |
| Look | Board D: workbench layout, field guide style |
| "Find a tool" in the header | Yes, before the tenth tool. See step 13.12 |

## Still to decide

| Question | Needed by |
|---|---|
| A license for the public repo. Without one, people can read the code but have no stated right to reuse it | No date |
| When Facilitator App, Persona Validator, ReviewLens and Chronos join the site | No date |
