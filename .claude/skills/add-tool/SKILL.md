---
name: add-tool
description: Sets up a new Analyst Workbench tool from its approved spec, with starter files, and lists the steps to build it.
argument-hint: <tool-id>
disable-model-invocation: true
---

# Add a tool

Set up the tool `$ARGUMENTS`, the way the risk log was built. Read `CLAUDE.md`, `PRODUCT.md`, `DESIGN.md` and `specs/$ARGUMENTS.md` first. If no tool id was given, ask for one from `PLAN.md`.

## 1. Check that it can start

Run `node .claude/skills/add-tool/create.js $ARGUMENTS --check`. It writes nothing. It stops if the spec is missing, not approved, not filled in, or has no Import section or Agent instructions and skill section with criteria of their own.

If it stops, tell the user what it said in plain words and wait. Don't write around it:

- **No spec:** offer to draft one from `specs/_template.md`. The product owner approves it. Never mark a spec approved yourself.
- **Something is missing in the spec:** propose the words and ask. Don't change a spec without approval.
- **No step in `PLAN.md`:** propose the tool's milestone from the table in part 4 and ask.

## 2. Propose the plan

Say which files will be made, and that nothing shows on the site yet. This is part of the milestone's plan, which is approved once. Use the milestone's branch.

## 3. Make the files

Run `node .claude/skills/add-tool/create.js $ARGUMENTS`. It never writes over a file. It makes:

| File | What it starts with |
|---|---|
| `src/tools/<tool-id>/logic.js` | `sheet`, with the names, parts and limits from the spec, and the first and last status |
| `src/tools/<tool-id>/logic.test.js` | A test to write for each rule |
| `src/tools/<tool-id>/exchange.test.js` | Tests for the CSV and the copied text |
| `src/tools/<tool-id>/index.jsx` | `VIEW`, with a column for each part. `SheetTool` shows the rest |
| `src/tools/<tool-id>/sample.json`, `Sample.jsx` | Two samples, and their page |
| `src/tools/<tool-id>/Guide.jsx`, `guide.md` | A starter guide, with "How to add a skill" ready |
| `src/tools/<tool-id>/saved.js` | What it saves, for the backup of everything and "Your work". It is finished |
| `src/tools/<tool-id>/resources.js` | What the Guides and Templates pages show |
| `src/tools/<tool-id>/SKILL.md` | A starter with the parts every tool's skill has |
| `e2e/<tool-id>.spec.js` | Every acceptance criterion, each waiting for its test |

Together they are a small tool that works. Saving, import, exports, undo and limits come from `src/lib/sheet/` and `src/components/SheetTool.jsx`, so don't write those again.

Text to replace is marked `TO WRITE`. A test fails if any is left when the tool is shown to visitors.

Run `npm run check` and `npm run e2e`. Nothing on the site should have changed. Have the `reviewer` agent read the change, as `CLAUDE.md` says. Then commit, and go on to the next step.

## 4. The steps after that

In order, without stopping, as "How we work" in `CLAUDE.md` says. One commit per step. Before each commit, the `reviewer` agent reads the change, as `CLAUDE.md` says.

Five agents help. Each starts fresh, and gets the step and what the table says:

| Agent | When | Give it |
|---|---|---|
| `spec-tester` | Before the code of a step. First for the rules, then for the screen | The spec, and the names of the functions with what each takes and gives back. Run its tests and see them fail before writing the code. Its list of criteria that can be read two ways goes to the product owner |
| `reviewer` | Before each commit, and once more at the very end | A file with the diff |
| `breaker` | Once, after the last build step | The address of a running build, and a folder for its scripts. Each fault it confirms becomes a failing test, and then gets fixed |
| `first-timer` | Once, after `breaker`. It takes the place of the fresh reader | The address of a running build, the name of the tool, a real task and a folder for its scripts. Never the spec or the code |
| `privacy-checker` | Once, after `first-timer`. Only when the tool masks, exports a web page, makes a backup, works offline, links out or copies a prompt | The address of a running build, the tool, its spec and a folder for its scripts. Each leak it confirms becomes a failing test, and then gets fixed |

| Step | Done when |
|---|---|
| Tests from the spec, by `spec-tester` | Every rule has a failing test |
| `logic.js` | Every status and count case in the spec has a passing test |
| The list of items: new, select, rename | Its criteria pass |
| The main work in the editor | Its criteria pass |
| The bottom bar: callout and counts | Its criteria pass |
| Saving, refresh and the failure message | Its criteria pass |
| Delete with Undo, and duplicate | Its criteria pass |
| Exports, backup and restore | Each file opens in the program it is for |
| Import | A CSV from the tool comes back with nothing lost, also after Excel saves it |
| Agent instructions and skill | The example in `SKILL.md` imports with no errors, and the user has tried the skill in a real agent |
| Empty state, phone flow and keyboard | Works at 390px and by keyboard alone |
| Browser tests for every criterion | No `test.fixme` is left |
| Random work in `src/tools/random/<tool-id>.work.js` | 200 random cases go out and come back the same, for each check |
| Mutation tests, with `npm run mutation -- <tool-id>` | At least 80 percent, and what is left is explained |
| Guide and blank template | The template opens in Excel, and a filled-in copy saved as CSV imports |
| `breaker`, `first-timer`, `privacy-checker` if it applies, then `reviewer`, on the whole milestone | What they confirm has a test and is fixed |
| Show it to visitors | The done checklist in `CLAUDE.md` passes on the live site |

A tool with one thing to edit leaves out the list of items. Use the shared parts in `src/components/` and `src/lib/` before making anything new.

**To show it to visitors**, change all of these together. `App.jsx` finds the pages by itself:

- `src/tools/registry.js`: its name, one line about it and `available`, and its place in a group under `groups`. `src/tools/groups.test.js` and `src/tools/registry.test.js` list them too
- `src/tools/resources.js`: its guide and template. `src/tools/templates.test.js` has the columns of the template
- `src/app/meta.js`: the title and description of its three pages
- `src/tools/needs.js`: the words people use for what it does, for "What do you need to do?"
- `e2e/names.js`: its name, guide and template, in the order of the groups, and the number of tools in the group
- `src/tools/random/<tool-id>.work.js`: its random work, as in `risk-log.work.js`

No test notices when one of these is forgotten:

- `mutation-floors.json`: the lowest score it may have
- `README.md` and `PRODUCT.md`: the list of tools and how many there are

## What we learned from the first tool

- **Previews open already filled.** Add a sample page with about a dozen invented items, in every status. Give that link, never an empty tool or a file to load. Once the tool is public, its first screen links to it, and `SampleNote` sits at the top.
- **Invent the sample data.** Nothing from the user's screenshots or real work goes in the site.
- **Test the site as it is published.** Development mode hid a focus fault on phones. `npm run e2e` tests a fresh build.
- **Check the live site after every merge.** Vercel renamed a downloaded file, and nothing showed it earlier. Import templates with `?url&inline`.
- **Try exports in Excel for real,** and import what Excel saves. Test accents, quotes, line breaks, "=1+1", "+3" and "007".
- **Keep personal details out of downloads.** Office files hold the author's name and printer. A test checks for them.
- **Ask before** changing a spec, adding a dependency, showing a tool to visitors or merging.
- **Say what was not tested,** such as anything on a Mac.
