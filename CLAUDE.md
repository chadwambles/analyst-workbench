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

## File layout

```
src/
  app/            Shell, routes, header, tool list. meta.js holds every page's title and description
  components/     Shared components (see DESIGN.md)
  lib/            storage.js, export.js, import.js, zip.js, skill.js, guide.js, ids.js
  styles/         tokens.css, base.css
  tools/
    registry.js   The list of tools shown in the left rail
    resources.js  The guides and templates listed on their pages
    <tool-id>/
      index.jsx       The tool's screen
      logic.js        Pure functions. No React, no storage
      logic.test.js   Tests for logic.js
      guide.md        The short guide
      template.*      The blank template to download
      SKILL.md        What people copy or download for their own agent
      resources.js    The tool's guide and template, for the Guides and Templates pages
e2e/              One Playwright file per tool
specs/            One spec per tool. The spec is the source of truth. New ones start from _template.md
```

A tool's `SKILL.md` is site content, not a skill for this project, so it stays out of `.claude/skills/`.

## Adding a tool

1. Read `specs/<tool-id>.md`. If there is no spec, stop and ask for one. Every spec needs an Import section and an Agent instructions and skill section, each with its own acceptance criteria. If either is missing, stop and ask.
2. Create `src/tools/<tool-id>/` with the files above. The product owner can type `/add-tool <tool-id>`, which checks the spec and makes the starter files.
3. Put every rule in `logic.js` as a pure function and test it there.
4. Leave the tool as "Coming soon" in `src/tools/registry.js` until showing it is approved. Then make it available there, and add its page and guide to `src/app/App.jsx`, its guide and template to `src/tools/resources.js`, and its page titles to `src/app/meta.js`.
5. Add `e2e/<tool-id>.spec.js` covering the spec's acceptance criteria.
6. Run the done checklist.

## Rules

- **Tools are independent.** A tool never imports from another tool's folder and never reads another tool's saved data. Shared code lives in `components/` or `lib/`.
- **Import and agent instructions are shared.** The parts every tool uses live in `src/lib/` and `src/components/`: `import.js`, `zip.js`, `ImportPanel` and `AgentInstructions`. Only the tool's columns, its text format and its `SKILL.md` live in the tool's folder.
- **Import only ever adds.** It never changes or replaces work already there. A tool imports only its own format. Import is not a way to pass work between tools.
- **Nothing leaves the browser.** No fetch to outside hosts, no analytics, no remote fonts, no error reporting service. Fonts come from `@fontsource` packages.
- **Storage goes through `lib/storage.js`.** Key format `aw:<tool-id>:v1`. Every read and write is wrapped so a failure shows a message and never loses what is on screen.
- **Colors, fonts, radii and spacing come from tokens.** No raw hex values or pixel radii in components.
- **Reuse before building.** Check `src/components/` first. A new shared component gets added to `DESIGN.md` in the same change.
- **Wording.** Sentence case. Buttons say what happens. No em dashes anywhere, including comments and commit messages. Follow the wording section of `DESIGN.md`.
- **No new dependencies without asking.** Say what it is for and what it costs in size.
- **Stay inside the step.** Do the step in `PLAN.md` that was asked for. If something else looks wrong, say so and leave it.

## How we work

- Plan first. For each step, propose a short plan and wait for approval before writing code.
- One step from `PLAN.md` at a time. One commit per working step, with a message that says what changed.
- When a spec is unclear or seems wrong, ask. Do not guess and do not change the spec.
- After building anything visible, open it in the browser, look at it at 1280px and 390px wide, and compare it with `DESIGN.md`.
- Before committing a step, once the checks pass, have the `reviewer` agent read the change. Save the diff to a file outside the project, with new files included, and give it that path, the step and the spec. Check each finding, fix the real ones, run the checks again after any fix, and tell the product owner what it found and what was left.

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
