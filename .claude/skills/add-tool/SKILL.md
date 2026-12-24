---
name: add-tool
description: Sets up a new Analyst Workbench tool from its approved spec, with starter files, and lists the steps to build it.
argument-hint: <tool-id>
disable-model-invocation: true
---

# Add a tool

Set up the tool `$ARGUMENTS`, the way the user story writer was built. Read `CLAUDE.md`, `PRODUCT.md`, `DESIGN.md` and `specs/$ARGUMENTS.md` first. If no tool id was given, ask for one from `src/tools/registry.js`.

## 1. Check that it can start

Run `node .claude/skills/add-tool/create.js $ARGUMENTS --check`. It writes nothing. It stops if the spec is missing, not approved, not filled in, or has no Import section or Agent instructions and skill section with criteria of their own.

If it stops, tell the user what it said in plain words and wait. Don't write around it:

- **No spec:** offer to draft one from `specs/_template.md`. The product owner approves it. Never mark a spec approved yourself.
- **Something is missing in the spec:** propose the words and ask. Don't change a spec without approval.
- **No step in `PLAN.md`:** propose the tool's milestone from the table in part 4 and ask.

## 2. Propose the plan

Say which files will be made and that the tool stays "Coming soon". This is part of the milestone's plan, which is approved once. Use the milestone's branch.

## 3. Make the files

Run `node .claude/skills/add-tool/create.js $ARGUMENTS`. It never writes over a file. It makes:

| File | What it starts with |
|---|---|
| `src/tools/<tool-id>/logic.js` | The columns, statuses and title limit from the spec |
| `src/tools/<tool-id>/logic.test.js` | A test to write for each rule |
| `src/tools/<tool-id>/import.js` | The import settings, and the messages for a file that can't be used |
| `src/tools/<tool-id>/import.test.js` | Tests for those settings |
| `src/tools/<tool-id>/SKILL.md` | A starter with the parts every tool's skill has |
| `src/tools/<tool-id>/guide.md` | A starter guide, with "How to add a skill" ready |
| `src/tools/<tool-id>/resources.js` | What the Guides and Templates pages show |
| `e2e/<tool-id>.spec.js` | Every acceptance criterion, each waiting for its test |

Text to replace is marked `TO WRITE`. A test fails if any is left when the tool is shown to visitors.

Run `npm run check` and `npm run e2e`. Nothing on the site should have changed. Have the `reviewer` agent read the change, as `CLAUDE.md` says. Then commit, and go on to the next step.

## 4. The steps after that

In order, without stopping, as "How we work" in `CLAUDE.md` says. One commit per step. Before each commit, the `reviewer` agent reads the change, as `CLAUDE.md` says.

Three agents help. Each starts fresh, and gets the spec and the step:

| Agent | When | Give it |
|---|---|---|
| `spec-tester` | Before the code of a step. First for the rules, then for the screen | The spec, and the names of the functions with what each takes and gives back. Run its tests and see them fail before writing the code. Its list of criteria that can be read two ways goes to the product owner |
| `reviewer` | Before each commit, and once more at the end | A file with the diff |
| `breaker` | Once, after the last build step | The address of a running build, and a folder for its scripts. Each fault it confirms becomes a failing test, and then gets fixed |

| Step | Done when |
|---|---|
| Tests from the spec, by `spec-tester` | Every rule has a failing test |
| `logic.js` | Every status and count case in the spec has a passing test |
| The items column: new, select, rename | Its criteria pass |
| The main work in the editor | Its criteria pass |
| Callout and counts | Its criteria pass |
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
| `breaker`, then `reviewer`, on the whole milestone | What they confirm has a test and is fixed |
| Show it to visitors | The done checklist in `CLAUDE.md` passes on the live site |

A tool with one thing to edit leaves out the items column. Use the shared parts in `src/components/` and `src/lib/` before making anything new.

**To show it to visitors**, change all of these together: `available` in `src/tools/registry.js`, `toolPages` and the routes for the guide and the sample page in `src/app/App.jsx`, `src/tools/resources.js`, `src/app/meta.js`, and the lines on the home page and in the tests that say which tools are ready. Tests fail if one is forgotten.

## What we learned from the first tool

- **Previews open already filled.** Add a sample page with about a dozen invented items, in every status. Give that link, never an empty tool or a file to load. Once the tool is public, its first screen links to it, and `SampleNote` sits at the top.
- **Invent the sample data.** Nothing from the user's screenshots or real work goes in the site.
- **Test the site as it is published.** Development mode hid a focus fault on phones. `npm run e2e` tests a fresh build.
- **Check the live site after every merge.** Vercel renamed a downloaded file, and nothing showed it earlier. Import templates with `?url&inline`.
- **Try exports in Excel for real,** and import what Excel saves. Test accents, quotes, line breaks, "=1+1", "+3" and "007".
- **Keep personal details out of downloads.** Office files hold the author's name and printer. A test checks for them.
- **Ask before** changing a spec, adding a dependency, showing a tool to visitors or merging.
- **Say what was not tested,** such as anything on a Mac.
