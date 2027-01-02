# Analyst Workbench

Static website of separate, browser-only tools for business analysts, data analysts and product owners. Read `PRODUCT.md` for what it is and `DESIGN.md` for how it looks before changing anything visible.

## Stack

- React with Vite. Plain JavaScript and JSX. No TypeScript.
- React Router for pages.
- Plain CSS with custom properties from `src/styles/tokens.css`, one CSS Module per component.
- Vitest for logic tests. Playwright for browser tests.
- ESLint and Prettier.
- Hosted on Vercel as a static site. No backend, no database, no server code.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the local site |
| `npm run build` | Production build |
| `npm run test` | Logic tests (Vitest) |
| `npm run e2e` | Browser tests (Playwright), run on a fresh build of the site as it is published |
| `npm run lint` | ESLint and Prettier check |
| `npm run check` | Lint, logic tests and build together. Run before every commit |
| `npm run office` | Has a real spreadsheet program calculate the formulas of the Spreadsheets tools. Needs `OFFICE=soffice`, or `OFFICE=excel` on a computer with Excel. GitHub runs it with LibreOffice |
| `npm run mutation` | Mutation tests (Stryker). They break the code in small ways and check that a test notices. See `docs/mutation-tests.md` |
| `npm run milestone` | Everything above and the run on GitHub, with one report at the end. Needs a clean, pushed branch. Takes 15 to 45 minutes |

## File layout

```
STATUS.md         Where the project stands, in under 40 lines
mutation-floors.json   The lowest mutation score each tool may have
src/
  main.jsx        Starts the site
  app/            Shell, routes and the pages that belong to no tool
    App.jsx       Every route
    meta.js       Every page's title and description
    pages.js      The links to Guides and Templates
    offline.js    Asks the browser to keep a copy of the site. The switch is in vite.config.js
    page.js, NotLoaded.jsx   A page that is loaded when it is opened, and what shows when that fails
    test-pages/   Design, components and layout pages. In previews only, never on the live site
  components/     Shared components (see DESIGN.md)
    SheetTool.jsx, SheetTable.jsx   The whole screen of a tool that uses lib/sheet/
    QueryBox.jsx, CodeLines.jsx     A field for a query with line numbers, and lines of a query to read
    FormulaBox.jsx, FormulaPart.jsx     A field for a formula that can mark its parts, and a step that marks one
    Sidebar.jsx, ToolList.jsx, FindTool.jsx     The sidebar: "Find a tool", the tools and the items
    NextBar.jsx                     The line at the bottom: what is next, and the counts
  lib/            Shared code without a screen
    storage.js, savedWork.js, useSavedWork.js     Saving in the browser
    export.js, import.js, zip.js                  Files and text, in and out
    guide.js, skill.js, ids.js                    Reading guides and skills, making ids
    drawing.js, picture.js                        Diagrams, and saving one as a picture
    questionWords.js                              Leading words, for the interview planner and the survey checker
    sqlNames.js                                   Names in SQL, for the data profile queries and the join checker
    dropped.js                                    What a dragged file is, and what to say about it
    useEditorScreen.js, useRowPlaces.js, useAfterPress.js, useWholeFocus.js, useRest.js, useFormulaMark.js   How the screens behave
    cutText.js                                    Cutting text to its limit
    back/                                         The backup of everything, what the home page remembers, and finding a tool by a need
    sheet/                                        The engine of the tools from the tenth on: saving, import, exports, undo and limits
    sql/                                          Reading SQL: its pieces, its statements and its lines. For the query checker and the SQL translator
    formula/                                      Reading a formula of Excel or Google Sheets, and the functions it knows. For the Spreadsheets tools
  styles/         tokens.css, base.css
  tools/
    registry.js   The list of tools shown in the sidebar
    resources.js  The guides and templates listed on their pages
    saved.js      Finds how each tool describes its saved work
    needs.js      The words people use for what each tool does
    files.previews.js, files.live.js   The files of every tool, loaded when a page needs them
    working-with-ai.previews.js, .live.js   The tools of a group that only previews have
    *.test.js     Checks that hold for every tool, such as its spec, skill and template
    random/       Random work for every tool, sent out and read back in. One <tool-id>.work.js each
    <tool-id>/
      index.jsx       The tool's screen
      logic.js        Pure functions. No React, no storage
      logic.test.js   Tests for logic.js
      exports.js      What leaves the tool. In the first three tools this is in logic.js
      import.js       Reading the tool's own format
                      Tools that use lib/sheet/ have neither. They describe their columns in logic.js
      exchange.test.js   In those tools, the tests for import and exports
      guide.md        The short guide. Guide.jsx shows it
      sample.json     The invented samples. Sample.jsx opens the tool with them
      template.*      The blank template to download
      SKILL.md        What people copy or download for their own agent
      saved.js        What it saves, for the backup of everything and "Your work"
      resources.js    The tool's guide and template, for the Guides and Templates pages
      (others)        Parts of this tool's screen and rules
e2e/              One Playwright file per tool, and one for each shared part of the site
  sheet.js        The tests that every tool on lib/sheet/ shares
  live.js                 The second site of the browser tests, built like the live one
  reveal.js, frame.js     Unfold a row, or open a menu or the sidebar, before a test uses what is in it
  pictures/       The approved pictures that GitHub compares each page with
specs/            One spec per tool. The spec is the source of truth. New ones start from _template.md
scripts/          page-files.js writes a file for each page, the 404 page and the sitemap during the build.
                  as-published.js makes the local preview answer like Vercel, for the browser tests
                  variants.js keeps out of the live site what only previews have: `x.previews.js` has a
                  twin `x.live.js`, and a .md file has marked lines. In use: words to SQL and Working with AI
                  offline/ writes sw.js, the copy of the site that a browser keeps
                  mutation.js and milestone.js are the two long runs under Commands
                  office/ makes a workbook, has LibreOffice or Excel calculate it and reads
                  the answers. Its tests are called *.office.js
                  criteria.js finds the criteria in a spec, for the tests and the milestone report
                  count-screen.js counts what a screen shows, for ui-designer
public/           robots.txt, icons and the picture for shared links
.claude/          Settings, the reviewer, breaker, spec-tester, ui-designer, first-timer,
                  privacy-checker, formula-checker and ai-checker agents, and the /add-tool skill
  hooks/          Check lint and format after each edit, and `npm run check` before a turn ends
.github/          checks.yml runs the checks and the browser tests on every push
docs/             The picture in README.md, mutation-tests.md, and three files to check the formulas by hand:
                  check-in-excel.xlsx, check-in-google-sheets.csv and check-in-power-bi.md
```

A tool's `SKILL.md` is site content, not a skill for this project, so it stays out of `.claude/skills/`.

## Adding a tool

1. Read `specs/<tool-id>.md`. If there is no spec, stop and ask for one. Every spec needs an Import section and an Agent instructions and skill section, each with its own acceptance criteria. If either is missing, stop and ask.
2. Create `src/tools/<tool-id>/` with the files above. A new tool uses `src/lib/sheet/` and `SheetTool`, so it needs no `exports.js` or `import.js`. The product owner can type `/add-tool <tool-id>`, which checks the spec and makes the starter files. They use `src/lib/sheet/` and `SheetTool` too.
3. Put every rule in `logic.js` as a pure function and test it there.
4. Leave the tool as "Coming soon" in `src/tools/registry.js` until showing it is approved. Then make it available there, and add its guide and template to `src/tools/resources.js` and its page titles to `src/app/meta.js`. `App.jsx` and the tests find its pages by themselves.
5. Add `e2e/<tool-id>.spec.js` covering the spec's acceptance criteria, and `src/tools/random/<tool-id>.work.js`.
6. Run the done checklist.

## Rules

- **Tools are independent.** A tool never imports from another tool's folder and never reads another tool's saved data. Shared code lives in `components/` or `lib/`.
- **Import and agent instructions are shared.** The parts every tool uses live in `src/lib/` and `src/components/`: `import.js`, `zip.js`, `ImportPanel` and `AgentInstructions`. Only the tool's columns, its text format and its `SKILL.md` live in the tool's folder.
- **Import only ever adds.** It never changes or replaces work already there. A tool imports only its own format, with one exception: the timeline builder also reads one timeline exported from Chronos, and says what it left out. Import is not a way to pass work between tools.
- **Nothing leaves the browser.** No fetch to outside hosts, no analytics, no remote fonts, no error reporting service. Fonts come from `@fontsource` packages.
- **Storage goes through `lib/storage.js`.** Key format `aw:<tool-id>:v1`. Every read and write is wrapped so a failure shows a message and never loses what is on screen.
- **Colors, fonts, radii and spacing come from tokens.** No raw hex values or pixel radii in components.
- **Reuse before building.** Check `src/components/` first. A new shared component gets added to `DESIGN.md` in the same change.
- **Wording.** Sentence case. Buttons say what happens. No em dashes anywhere, including comments and commit messages. Follow the wording section of `DESIGN.md`.
- **No new dependencies without asking.** Say what it is for and what it costs in size.
- **Stay inside the milestone.** Do the milestone in `PLAN.md` that was asked for. If something else looks wrong, say so and leave it.

## How we work

- Work one milestone from `PLAN.md` at a time. Start with one plan that covers every step in it, including any new dependencies and any questions about the spec. Wait for approval once.
- After approval, do every step in order without stopping. Use one branch for the milestone and one commit per step, with a message that says what changed.
- After each step, run `npm run check` and the browser tests that apply, and check it against its "Done when". Fix any failure before the next step. Never skip, weaken or delete a test to get past it. A failing test means the code is wrong until shown otherwise. Changing what a test expects needs a reason in the final report. Do not use a tool that repairs failing tests by itself. Tick the step off in `PLAN.md`.
- `ui-designer` designs every new screen before it is built, and checks it after.
- After building anything visible, look at it at 1280px and 390px wide and compare it with `DESIGN.md`.
- Before committing a step, once the checks pass, have the `reviewer` agent read the change. Save the diff to a file outside the project, with new files included, and give it that path, the step and the spec. Check each finding, fix the real ones and run the checks again. Keep what it found and what was left for the end.
- Stop early only if: the spec is wrong or contradicts itself, an unplanned dependency is needed, saved work could be lost or the saved data format has to change, or the same problem is still there after three tries.
- For smaller questions, choose the simplest option that fits the spec and write it down for the end. Do not change the spec without approval.
- A step that needs the product owner or the live site stays unticked and goes on the list of things to test by hand.
- Before stopping at the end of a milestone, run `npm run check` and the full browser test suite for the whole site. Take screenshots at 1280px and 390px and compare them with `DESIGN.md`. Go through the done checklist. Fix anything that fails and run it all again.
- From milestone 14 on, once milestone 13 has made these:
  - For a new tool, `spec-tester` writes the tests first. Watch them fail, then write the code.
  - At the end of a milestone, after its last build step, run `breaker`, `first-timer`, `privacy-checker` and then `reviewer`, in that order and each with a fresh context. `first-timer` takes the place of the fresh reader. `reviewer` still reads every step too.
  - `formula-checker` runs in every milestone of the Spreadsheets group: on the spec before it is built, and on the finished formulas and explanations before `breaker`. For 70, 73 and 77 it also writes the test questions before any code exists, and half of them stay closed until the end. Each job gets a fresh context, and it never sees the code. Its instructions are in `.claude/agents/formula-checker.md`.
  - `ai-checker` runs in every milestone of the Working with AI group: on the spec before it is built, and on the finished findings and texts before `breaker`. For 81, 82 and 84 it also writes the test questions before any code exists, and half of them stay closed until the end. Each job gets a fresh context, and it never sees the code. Its instructions are in `.claude/agents/ai-checker.md`.
  - `privacy-checker` runs only when something masks, exports a web page, makes a backup, works offline, links out or copies a prompt.
  - Run quick checks after each step, and the full run at the end. A milestone is finished when `npm run milestone` passes in this session. Paste its report in the final message.
- Update `STATUS.md` in the last commit of every milestone. Keep it under 40 lines.
- Then stop and give the product owner: the Vercel preview link, the number of tests passed and failed, any acceptance criterion without a test, a short list of things to test by hand, every choice made, and anything unfinished. Only report a test as passed if it ran in this session. Never merge to `main` until the product owner says so.

## Done checklist

A change is finished only when all of these are true:

- [ ] `npm run check` passes
- [ ] The tool's browser tests pass
- [ ] Every acceptance criterion in the spec is covered by a test
- [ ] Works at 390px wide with no sideways page scroll
- [ ] Every control is reachable and usable by keyboard
- [ ] Refreshing the page keeps the work
- [ ] Each export opens correctly in the program it is meant for
- [ ] A file exported from the tool imports back with nothing lost
- [ ] The example in the tool's `SKILL.md` imports with no errors
- [ ] No requests to outside hosts (check the network tab)
- [ ] The screen matches `DESIGN.md` at both widths
- [ ] No em dashes in anything the visitor reads
