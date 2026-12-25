# Away report

Work done while the product owner is away, from 24 December 2026. Newest state first in each part.

## Start here

- Milestones 13 to 24 are built, and `npm run milestone` passed for each. Each is on its own branch from the one before. Nothing was pushed to `main`, so the live site still has nine tools.
- To go through them, read the "Decisions to confirm" of a milestone, open its preview, and approve or change its spec. Then merge in order, 13 first. Branch `milestone-24` holds everything.
- Only you can do two things: allow the two hooks of steps 13.1 and 13.2, and approve the reference pictures.
- Try the preview of `milestone-24` on a real phone before anything goes live.

## Rules for this run

They replace the rules in `CLAUDE.md` about waiting for the product owner, for this run only.

- Finish milestone 13, then do 14 to 24 in order. If milestone 13 is not passing, stop there.
- For each new tool: write the spec from `specs/_template.md` and the notes in `PLAN.md`, with the simplest option that fits `PRODUCT.md`. List each choice under "Decisions to confirm" and mark the spec "Draft, not approved". `spec-tester` writes the tests before any code. Then build, then `breaker`, then `reviewer`. Done when `npm run milestone` passes.
- Commit every step. Keep `STATUS.md` and this file up to date.
- Never merge or push to `main`. Each milestone has its own branch, started from the one before it. Push only those branches.
- No packages beyond the milestone 13 plan. No change to saved data formats. No test skipped, weakened or deleted.
- New reference pictures wait here for approval.
- Stuck after three tries: write it in `STATUS.md`, and go on only if the next milestone does not depend on it.

## Milestone 13: stronger testing

Branch `milestone-13`. Finished, except for the two hooks under "Unfinished".

Preview: https://analyst-workbench-git-milestone-13-chadwambles.vercel.app (sign in to Vercel first)

**`npm run milestone` passed** on 24 December 2026, commit `eb2626b`: 2,232 logic tests and 8,836 browser tests passed, 0 failed. 416 browser tests were skipped, because they are for another width or browser. 38 picture tests passed. No criterion is without a test. It took three tries: each time a few tests failed in Safari's engine only, all three about a field and its ring being in view.

**Bugs found and fixed**

In Safari's engine (WebKit):

- KPI cards froze for 3.6 seconds after each key, and for 7 seconds with the samples. Now 4 milliseconds. The readout builder had a smaller case of the same.
- A dropdown could show one choice and save another: choose one, then the one after it. "Choose" went away after the first choice, so the others moved up one place, and Safari took the new choice for the old one. "Choose" now stays, out of sight.
- A field reached with Tab was not always scrolled fully into view, or the ring around it was cut off by a few pixels.

In every browser:

- A double click on "Delete" deleted two things, and only one could be undone. This was in all nine tools. A double click now counts once, also on "Undo".
- Work saved in another tab while this one was opening gave no warning until the next change. Nothing was lost, because every save looks first.
- A title cut at 80 characters could end in half an emoji.
- User story writer: words such as ", then" or ", so that" inside a part made pasted Markdown split in the wrong place. A last part such as "1." came back with a backslash.
- Traceability matrix: double spaces in a title or a reference were lost. Two references that differ only in spaces made a copied matrix refuse to import.
- Data profile queries: a column such as "1. Key" came back with a backslash. A long list with line breaks grew past its limit when copied. SQL with a line that starts with "#" was taken for tables on import.
- Import: a space after a title in a CSV split one item in two (user story writer, test case generator, traceability matrix, stakeholder map, prioritization scorer).
- Process map and other tables with a "Place" column: leaving the field with Tab could lose the focus in Firefox and Safari.
- Every page: the note under the tool list was outside any named region, and the Delete column had a heading without text.

**Mutation scores** (share of small breaks in the code that a test notices, before and after)

| Tool | Before | After |
|---|---|---|
| User story writer | 92.5 | 98.9 |
| Test case generator | 90.1 | 98.1 |
| Traceability matrix | 90.9 | 98.6 |
| Data profile queries | 88.0 | 97.6 |
| Prioritization scorer | 89.6 | 98.4 |
| Stakeholder map | 91.8 | 99.0 |
| Process map | 85.0 | 98.9 |
| KPI cards | 86.4 | 99.3 |
| Readout builder | 89.0 | 98.2 |

What is left, and why, is in `docs/mutation-tests.md`.

**The two new agents were tried on a copy with a planted fault, and both found it.** `spec-tester` wrote 192 tests from the KPI cards spec, and 13 failed, all from that fault. `breaker` found that Undo put a card back in the wrong place, and three real faults that are in the list above.

**Tests whose expectations changed, and why**

- Process map AC-11 and readout builder AC-5 now count only the choices that can be chosen, because "Choose" stays out of sight.
- Tab-order tests know the new "Find a tool" field in the header.
- Firefox only: after the last control, Tab may leave the footer link marked. Firefox goes on to its own buttons.
- WebKit only: dropdowns are chosen with arrow keys and not letters, and spaces in a downloaded file name may be underscores. That is how WebKit on Linux does it.
- A saved picture may hold two more harmless technical parts (`sBIT`, `deBG`) that WebKit adds. The test still refuses anything that could name a person.
- Process map, a typed place of two digits: the part about leaving the field with Tab now uses another row. Safari puts digits typed in one field within a second together, so 12 and then 3 make 123.
- A page that is refreshed may answer 304 (not changed) as well as 200.

**Decisions to confirm**

- User story writer: a copied story "ends with one period", as an existing test says. So a period typed at the end of "so that" or "then" is not kept by Markdown. The CSV keeps it. Should Markdown keep it too, with a hidden mark, as the other tools do?
- KPI cards: "Which part" and "Out of what" that differ only by a missing space ("on time" and "ontime") count as different. The spec can be read both ways. Left as it is.
- KPI cards: "$12" gets a message about the unit, and "about $12" gets "is not a number". Left as it is.
- KPI cards have no limit on how many. With 5,000 cards each key takes over a second. With 1,000 it is fine. Should there be a limit?
- Data profile queries: SQL in a block named `sql` is left out on import, also when the tables are pasted without a block. The spec did not say.
- "Find a tool" shows "No tool matches. Try another word, such as story." when nothing fits.

**Suggested changes to `CLAUDE.md`** (not made, as asked)

- Commands: `npm run mutation` (mutation tests) and `npm run milestone` (everything, with one report).
- File layout: `src/lib/useWholeFocus.js`, `src/lib/findTools.js`, `src/lib/cutText.js`, `src/components/FindTool.jsx`, `scripts/mutation.js`, `scripts/milestone.js`, `mutation-floors.json`, `docs/mutation-tests.md`, `e2e/pictures/`.

**Unfinished**

- 13.1 and 13.2, the two hooks: Claude Code's safety check blocked the command that writes them. Nothing was written. They need the product owner there to allow it.
- Try a dropdown on a real iPhone. Its own list may show "Choose" in gray after a choice.
- The three pages only previews have (design, components, layout) are not in the accessibility scan.

## Milestone 14: requirement checker, and the shared engine

Branch `milestone-14`. `npm run milestone` passed on commit 9b5892b, with [this run at GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51697655837).

| Logic tests | Browser tests | Pictures | Criteria without a test |
|---|---|---|---|
| 2,848 passed, 0 failed, 2 skipped | 9,370 passed, 0 failed, 449 skipped | 42 passed, 0 failed, 0 skipped | none |

Preview, already filled: https://analyst-workbench-git-milestone-14-chadwambles.vercel.app/tools/requirement-checker/sample

**What is new**

- Requirement checker: paste requirements, and see the words nobody can test, two needs in one sentence, a missing actor and a missing number. It works from a written list of words, and the page says that it is not AI.
- `src/lib/sheet/` and `SheetTool`: one engine and one screen for tools that are fields and tables. Milestones 15 to 24 use it, so saving, undo, import and export work the same in each. The first nine tools don't use it and were not changed.
- The site no longer says "nine". The number comes from the list of tools.

**Bugs found and fixed before this was finished** (none of these are on the live site)

- A pasted numbered list kept its numbers.
- A heading without a list was left out of an import without a word.
- "approx." and "e.g." ended a sentence.
- Rows of one list with different titles were put together. They are refused now, with both row numbers.
- Text in the wrong column was dropped. It is refused by name now.
- Undo of a paste could take away a row that something else used by then.
- A new row that starts with a dropdown did not get the focus.

**Mutation scores:** shared engine 92.9, requirement checker 93.3. The first nine are as in milestone 13. What is left, and why, is in `docs/mutation-tests.md`.

**Decisions to confirm**

- Everything under "Decisions to confirm" in `specs/requirement-checker.md`, and the spec itself.
- A double click on "New list" or "Duplicate" makes two, as in the first nine tools.
- A CSV whose last heading is empty gives two messages about it, as in the first nine tools.

**Suggested changes to `CLAUDE.md`** (not made): `src/lib/sheet/` in the file layout, and step 4 of "Adding a tool", because `App.jsx` and the meta tests find a tool's pages by themselves.

**Unfinished**

- `PRODUCT.md` still says "Nine tools", and so does the spec of the readout builder (AC-111). Both are yours to change.
- By hand: fill in the template in Excel, save it as CSV and import it. Try the skill in a real agent.

## Milestone 15: decision table

Branch `milestone-15`. `npm run milestone` passed on commit 091aeb3, with [this run at GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51699445493).

| Logic tests | Browser tests | Pictures | Criteria without a test |
|---|---|---|---|
| 2,982 passed, 0 failed, 2 skipped | 9,949 passed, 0 failed, 482 skipped | 46 passed, 0 failed, 0 skipped | none |

Preview, already filled: https://analyst-workbench-git-milestone-15-chadwambles.vercel.app/tools/decision-table/sample

**What is new:** list what a rule depends on, and see every combination. The tool names the ones without an outcome, and two rows that disagree. `ResultTable` is a new shared part: a table that a tool worked out.

**Bugs found and fixed before this was finished** (none are on the live site)

- Pasted answers could go to a condition that was not on the screen.
- The field for a third condition went away while its name was being typed again, and what was typed next was lost.
- A paste could quietly change an answer in a row that was already there.
- Fixing an answer that was there twice could leave an old choice in the dropdowns.
- Long names without a space ran over each other above the rows.
- The focus was lost after "Add the missing ones", and when a dropdown took its own column away.
- An answer that is gone was cut off, so that it looked normal. "Not an answer now" comes first now.

**Mutation scores:** decision table 99 or more, shared engine 93.9.

**Decisions to confirm:** the spec `specs/decision-table.md`, with its list at the end.

**Unfinished:** try the template in Excel and the skill in a real agent.

## Milestone 16: status map

Branch `milestone-16`. `npm run milestone` passed on commit 5b3257e, with [this run at GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51704979148).

| Logic tests | Browser tests | Pictures | Criteria without a test |
|---|---|---|---|
| 3,112 passed, 0 failed, 2 skipped | 10,555 passed, 0 failed, 515 skipped | 50 passed, 0 failed, 0 skipped | none |

Preview, already filled: https://analyst-workbench-git-milestone-16-chadwambles.vercel.app/tools/status-map/sample

**What is new:** list the statuses a thing can have and the moves between them. The tool draws the diagram, finds dead ends and statuses nobody can reach, and lists every move that must be refused. The process map and the status map share the code that draws. The drawings and pictures of the process map came out the same, down to the byte.

**Bugs found and fixed before this was finished** (none are on the live site)

- The message with "Undo" could lie over the field that the callout or Tab went to. This was in the first nine tools too, and is fixed for all.
- The callout said that nothing leads to a status when a move did, but from a status that can't be reached itself.
- "Add a move" in the callout could add number 101.
- The test of the downloaded picture would have passed without any name in it. It looks at a name now, and fails when names are left out.

**Mutation scores:** status map 99.2, shared engine 93.9.

**Decisions to confirm:** the spec `specs/status-map.md`, with its list at the end. New during the review: a second message for statuses that only lead to each other.

**Unfinished:** at the very end of a page, the message with "Undo" can still cover the last button, because there is nothing left to scroll. Try the template in Excel and the skill in a real agent.

## Milestone 17: access matrix

Branch `milestone-17`. `npm run milestone` passed on commit ca5f6ae, with [this run at GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51705379532).

| Logic tests | Browser tests | Pictures | Criteria without a test |
|---|---|---|---|
| 3,278 passed, 0 failed, 2 skipped | 11,170 passed, 0 failed, 548 skipped | 54 passed, 0 failed, 0 skipped | none |

Preview, already filled: https://analyst-workbench-git-milestone-17-chadwambles.vercel.app/tools/access-matrix/sample

**What is new:** list each role and each thing, and say who may see, create, change, approve and delete it. The tool finds what nobody decided, who approves their own work, who may delete without a reason, and actions that nobody can do. It shows the whole matrix with a column for each role.

**Bugs found and fixed before this was finished**

- 200 roles with 200 things made each letter slow. The table shows up to 1,000 cells now, and says so beyond that.
- After "Add the missing rows" the first letter you typed replaced the name of a role. The focus goes to the first open answer now.
- "No more can be added" stayed on the page when there was room again. Fixed for every tool of this kind.
- A pasted first line with the headings, such as "Role" and "Thing", became a row. It is left out now, and the message says so. In every tool of this kind.
- "Café" could count as two roles, when the accent was stored in another way. In every tool of this kind.
- `~~` and `&amp;` in your own words were not copied as typed. This was in the first nine tools too.

**Mutation scores:** access matrix 99, shared engine 93.7.

**Decisions to confirm:** the spec `specs/access-matrix.md`, with its list at the end.

**Unfinished:** a double click on "Add this row" in the callout adds the next missing row too. Try the template in Excel and the skill in a real agent.

## Milestone 18: release forecaster

Branch `milestone-18`. `npm run milestone` passed on commit f0a9570, with [this run at GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51711927300).

| Logic tests | Browser tests | Pictures | Criteria without a test |
|---|---|---|---|
| 3,591 passed, 0 failed, 2 skipped | 11,761 passed, 0 failed, 587 skipped | 58 passed, 0 failed, 0 skipped | none |

Preview, already filled: https://analyst-workbench-git-milestone-18-chadwambles.vercel.app/tools/release-forecaster/sample

**What is new:** type what the team finished in each period and how much is left. The tool plays the future 10,000 times from that history, and gives four dates with how sure each one is. It never gives one date alone. The same history always gives the same dates.

**Bugs found and fixed before this was finished**

- The table said "50 percent" for a date that was really 72 percent sure. Only whole periods count, so a date can be surer than its row says. The heading says "At least this sure" now, with a line that explains it.
- "Your periods hardly differ" was shown when little was left, also when they differed a lot.
- The skill let an agent write percentages without working them out. It leaves them to the tool now, unless it really ran the numbers.
- "29. March" lost its 29 when it was pasted, because it looked like a numbered list.
- A pasted list with an empty first column put the numbers in the wrong column.
- The words of a dropdown, such as "1 week", had an apostrophe in front in the CSV.
- With this many tools, the list on the left was taller than a small laptop screen, and the whole page scrolled for it. The list scrolls in its own box now, with the open tool in view.

The dates were compared with exact chances for 18 forecasts, and with other time zones, leap days and year ends. All were right.

**Mutation scores:** release forecaster 92.3, shared engine 93. Two kinds of tests are left out of the mutation runs only, because they can't work there: one time limit, and three time zones. They run in the normal tests.

**Decisions to confirm:** the spec `specs/release-forecaster.md`, with its list at the end.

**Unfinished:** with 100 forecasts of 50 periods each, the page takes two to three seconds to open. Typing stays quick. Try the template in Excel, above all its dates, and the skill in a real agent.

## Milestone 19: story splitter

Branch `milestone-19`. `npm run milestone` passed on commit a8fb272, with [this run at GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51715691419).

| Logic tests | Browser tests | Pictures | Criteria without a test |
|---|---|---|---|
| 3,918 passed, 0 failed, 2 skipped | 12,358 passed, 0 failed, 620 skipped | 62 passed, 0 failed, 0 skipped | none |

Preview, already filled: https://analyst-workbench-git-milestone-19-chadwambles.vercel.app/tools/story-splitter/sample

**What is new:** write one big story and cut it into slices. The tool offers five ways to cut, each with a question to ask yourself. It turns away a slice that is only a layer, such as "build the database", because nobody can do anything with it yet. The rest comes out as finished stories, in the order to build them.

**Bugs found and fixed before this was finished**

- A slice for somebody else, such as the baker in a story about a customer, came out as a wish of the customer. A slice has an optional "For" now.
- Good slices were turned away as layers, such as "add a customer to the database list". The words are looked at more closely. The tool can still miss one, and says so.
- A place typed with the keyboard was lost when the page was refreshed within a second. This was in the process map and the readout builder too, and is fixed for all three.
- A row that was moved far away by keyboard left the screen, together with the cursor. Also fixed for all three.
- "Delete" did nothing when it was clicked right after typing a place. Also fixed for all three.
- "As an US customer", "As an usability tester" and "As a unidentified caller" have the right word now.
- "So that" was there twice after two spaces or a space copied from a web page.
- **Two tests measure in hundredths of a pixel now.** The first full run failed because Firefox gave 43.99994 for a link that is 44 pixels high. The link was right, and the tests still ask for 44.

**Mutation scores:** story splitter 97.2, shared engine as in milestone 18.

**Decisions to confirm:** the spec `specs/story-splitter.md`, with its list at the end.

**Unfinished:** the list of words for layers is short on purpose. These good slices are still turned away: "test my server connection", "server can take an order at the table" and "UX course can be booked". Try the template in Excel and the skill in a real agent.

## Milestone 20: CSV inspector

Branch `milestone-20`. `npm run milestone` passed on commit 7b56ffe, with [this run at GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51721563957).

| Logic tests | Browser tests | Pictures | Criteria without a test |
|---|---|---|---|
| 4,381 passed, 0 failed, 2 skipped | 12,982 passed, 0 failed, 653 skipped | 66 passed, 0 failed, 0 skipped | none |

Preview, already filled: https://analyst-workbench-git-milestone-20-chadwambles.vercel.app/tools/csv-inspector/sample

**What is new:** open a CSV file and get the questions to ask its owner. The tool shows for each column what kind it is, how many rows are empty and what is lowest and highest, and writes a question for everything that is odd. The file is read in the browser. It is never uploaded or kept: only the questions and up to one example for each are saved.

**Bugs found and fixed before this was finished**

- Real files were read wrongly: with a title above the headings, with "sep=;" as the first line, with a space before a quote, and with a comma in a heading.
- Columns with "$5", "5%" or "3 May 2027" were called text, so a wrong value in them was never mentioned.
- In a European column 12.000 counted as 12, so lowest and highest were the wrong way around.
- Letters that are damaged, such as "BjÃ¶rn", and mistakes of a formula, such as "#REF!", were passed over.
- Questions that help nobody are gone: 5,000 amounts "far from the others", a compass column with "6 yes or no", and prices that "should be there only once".
- A PDF or a web page that is called .csv is refused.
- A double quote without an end swallowed the rest of the file in silence.
- Rows with very many cells froze the page for a moment.
- After a file that is read quickly, the keyboard was back at the top of the page.
- In Safari a file could be read before "Reading row" and "Stop" were on the screen. The first full run found this.

**A test changed, with a reason:** "Copy questions" was expected to protect signs for Markdown, so `unit_price` came out as `unit\_price` in an email. It copies plain text now. Twelve expectations about money and short dates being text changed with the rule.

**Mutation scores:** CSV inspector 93.5, shared engine as in milestone 19.

**Decisions to confirm:** the spec `specs/csv-inspector.md`, with its list at the end.

**Unfinished:** a file in the older coding UTF-16 without its mark is refused. On a phone, leaving while a file is read lets it finish, and the list doesn't say so. A file can't be dropped on the page. Try a real export of yours, the template in Excel and the skill in a real agent.

## Milestone 21: Field mapping

Branch `milestone-21`. `npm run milestone` passed on commit 9551120, with [this run at GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51726545933).

| Logic tests | Browser tests | Pictures | Criteria without a test |
|---|---|---|---|
| 4,650 passed, 0 failed, 2 skipped | 13,570 passed, 0 failed, 686 skipped | 70 passed, 0 failed, 0 skipped | none |

Preview, already filled: https://analyst-workbench-git-milestone-21-chadwambles.vercel.app/tools/field-mapping/sample

**What is new:** put the fields of an old system next to those of a new one, and say for each new field where it comes from. The tool finds what goes wrong in a migration: a required field that nothing fills, text that is cut, a code that the new system doesn't know, and an old field that nobody decided on.

**Bugs found and fixed before this was finished**

- The same code with another meaning counted as fine, such as 1 for "Active" in the old system and "Closed" in the new one. That would have changed every customer in silence. The tool asks about it now.
- "A+ becomes 10" also closed the code "A".
- A field that goes into another one together with a second field was listed under "Stay behind".
- "Copied as it is" was shown for a field with a length that was wrong.
- An old length of 10 with codes of one letter asked a question that made no sense.
- A rule and a list of codes hold 1,000 characters now. With 200, the codes of 14 countries didn't fit.
- An accent that is stored in two ways counted as two different names or codes.
- Import said "a old field".
- With a large table inside, the whole page could move sideways on a phone.

**A test changed, with a reason:** when a code has no match and the field is also shorter, the question is about the code now. Three tests with the old limit of 200 characters changed with it. Three more tests of a size measure in hundredths of a pixel, as in milestone 19: Firefox gave 35.99994 for a link of 36 pixels.

**Mutation scores:** field mapping 94.2, shared engine as in milestone 20.

**Decisions to confirm:** the spec `specs/field-mapping.md`, with its list at the end.

**Unfinished:** with 200 fields on each side, typing gets slow in Safari's engine, up to 0.4 seconds for a letter. With 30 it is quick. When a pasted list says "2. Phone" and field 2 has another name, the field called "Phone" is taken. Try the template in Excel and the skill in a real agent.

## Milestone 22: Experiment planner

Branch `milestone-22`. `npm run milestone` passed on commit 0b074d8, with [this run at GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51726527717).

| Logic tests | Browser tests | Pictures | Criteria without a test |
|---|---|---|---|
| 5,012 passed, 0 failed, 2 skipped | 14,176 passed, 0 failed, 719 skipped | 74 passed, 0 failed, 0 skipped | none |

Preview, already filled: https://analyst-workbench-git-milestone-22-chadwambles.vercel.app/tools/experiment-planner/sample

**What is new:** plan a test with two groups before it starts. Say what you count, the smallest change you would act on and how many people come. The tool works out how many people and days it takes, says so when it would never finish, and asks what you will do for each result. When you would do the same whatever comes out, it says "Then don't test".

The numbers were checked against published ones: the manual of R (77 in each group) and a page of UCLA (121), and by hand for about 700 plans.

**Bugs found and fixed before this was finished**

- "No change is large enough to see in that time" was wrong when a change smaller than 0.1 fits. That happens close to 0 and 100 percent.
- "Then don't test" came when only "better" and "no difference" led to the same. A test that has to show that nothing gets worse can be worth it, so all three have to be the same now.
- With very few people in each group the plan was "Ready" without a word. The tool warns under 30 now.
- The hint for "People a day" let people fill in visits. Somebody who comes back counts once.
- "How sure to see it" was never explained. It has a hint now, and a part in the guide.
- The guide advised to count something that happens more often. That can need more people, so it says something else now.
- One sample had a result that comes a month later, and planned only the days in which people join.
- "2.555 is no percentage" was not true. It says now that there are too many digits.

**A test changed, with a reason:** the four that expected "Then don't test" for two results that are the same.

**Mutation scores:** experiment planner 92.8, shared engine as in milestone 21.

**Decisions to confirm:** the spec `specs/experiment-planner.md`, with its list at the end. The most important one is when to say "Then don't test".

**Unfinished:** a number pasted with seven or more spaces in front is cut without a word. Try the template in Excel and the skill in a real agent.

## Milestone 23: Business case

Branch `milestone-23`. `npm run milestone` passed on commit fac8ae0, with [this run at GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51734930814).

| Logic tests | Browser tests | Pictures | Criteria without a test |
|---|---|---|---|
| 5,317 passed, 0 failed, 2 skipped | 14,773 passed, 0 failed, 752 skipped | 78 passed, 0 failed, 0 skipped | none |

Preview, already filled: https://analyst-workbench-git-milestone-23-chadwambles.vercel.app/tools/business-case/sample

**What is new:** put a low, likely and high number on what a plan costs, what it brings and what it costs to do nothing. The tool shows the worst, likely and best case, when the plan pays back, and which guess matters most. It asks where each number comes from.

**Bugs found and fixed before this was finished**

- A saving could be counted twice: as a benefit, and as a cost of doing nothing that ends. The tool now says to write it once.
- Costs for each month start when the plan works. Nothing said where to put what is paid sooner. It does now.
- Half amounts were rounded down below zero and up above it, so the same plan could show two numbers.
- A plan that doesn't pay back got the advice to look at the largest guess, also when that guess could not change anything. It names one that can now, or says that there is none.
- "Each month" was cut off in its dropdown.
- A number with too many digits was called "no number".
- In a pasted table, a negative worked-out number had a backslash in front. This is fixed in the part that every newer tool shares.
- In every tool, a new item had its name filled in with the cursor behind it. The name is selected now, so that typing replaces it.

**A test changed, with a reason:** those that expected "no number" for a number that is too large or has too many digits. The shared test of a new item also checks that its name is selected. The first full run found two gaps in nine older tests of a failed save: the message could come while a button was being pressed, and the tool could save by itself before the test pressed "Try again". They wait for the first save now, and press at the moment that saving works again. They still check the same things.

**Mutation scores:** business case 93.7, shared engine as in milestone 21.

**Decisions to confirm:** the spec `specs/business-case.md`, with its list at the end. The most important ones are that the worst case takes every cost high and every benefit low at once, and that money later counts the same as money now.

**Unfinished**

- "18,000" with a comma is refused, with a message that says how to write it. In half of the world that comma means something else.
- A plan that ends less than half a unit below zero shows 0 and says that it doesn't pay back.
- Try the template in Excel and the skill in a real agent.

## Milestone 24: Interview planner

Branch `milestone-24`. `npm run milestone` passed on commit 6a3030e, with [this run at GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51737654223).

| Logic tests | Browser tests | Pictures | Criteria without a test |
|---|---|---|---|
| 5,786 passed, 0 failed, 2 skipped | 15,415 passed, 0 failed, 785 skipped | 82 passed, 0 failed, 0 skipped | none |

Preview, already filled: https://analyst-workbench-git-milestone-24-chadwambles.vercel.app/tools/interview-planner/sample

**What is new:** write down what you need to learn, and then the questions for a stakeholder. The tool finds three kinds of questions that get a polite answer: one that gives the answer away, two in one, and "would you use it". It shows which question is for what, and gives you a list to take along without your goals.

**Bugs found and fixed before this was finished**

- Letters with an accent did not count as letters, so half of a word could be found.
- Many good questions were turned away: "How easy or hard was it?", "What did you do when you saw you'd sent it?", "How do you agree on a date?", "Tell me about the last one, and what happened then", and about fifteen more. Each has a test now.
- Bad ones passed: "If you could order online, would you use it?", "Would this help you?", "It is slow, right ?" with a space, "isnt it" without an apostrophe, and "So, isn't it slow?"
- The callout did not say which words asked for a promise. It names them now.
- On a phone, the table of goals was wider than the screen though it has one column.
- At 1280 pixels a long goal left almost no room for the question next to it.
- The list on the screen did not have the first line that "Copy questions" copies.
- A message shared by the newer tools said "a interview".

**A test changed, with a reason:** those of words that no longer count anywhere, such as "clearly" and "would you say", and of "and is" without somebody after it. The spec changed with them. The shared browser test says "an" before a vowel. The test with 20 tools looks for the last tool in the list. Before, it looked for an invented one, and there are 20 real ones now.

**Mutation scores:** interview planner 96, shared engine as in milestone 21.

**Decisions to confirm:** the spec `specs/interview-planner.md`, with its list at the end. The most important one is that the questions are found with lists of words, so the tool can miss one or be wrong. Then somebody says why they keep the question.

**Unfinished**

- Some still pass: "You hate it right?" without a comma, "What do you do, how long does it take?" and "and roughly how long". Some good ones are still found, such as "How often would you get that call last month?"
- With 50 questions and a goal without one, the callout offers "Add a question", which then says that there is no room.
- When "For" has a number and a text that don't fit together in a pasted list or a file, the text counts.
- Try the template in Excel and the skill in a real agent.

## Reference pictures waiting for approval

They are in `e2e/pictures/`, taken at GitHub on Linux. From now on, a change in how a page looks fails the picture tests until somebody approves a new picture.

- Milestone 13: 36 pictures. For each of the nine tools, the sample page and the first screen, at 1280px and 390px. I looked at them on sheets: nothing cut off or overlapping.
- Milestone 14: 4 new ones, for the requirement checker. 18 changed ones, all at 1280px, because the list of tools on the left has one more.
- Milestone 15: 4 new ones, for the decision table. Those at 1280px of the other tools changed, because the list of tools has one more.
- Milestone 16: 4 new ones, for the status map. Those at 1280px of the other tools changed, because the list of tools has one more.
- Milestone 17: 4 new ones, for the access matrix. Those at 1280px of the other tools changed, because the list of tools has one more.
- Milestone 18: 4 new ones, for the release forecaster. Those at 1280px of the other tools changed, because the list of tools has one more.
- Milestone 19: 4 new ones, for the story splitter. Those at 1280px of the other tools changed, because the list of tools has one more.
- Milestone 20: 4 new ones, for the CSV inspector. Those at 1280px of the other tools changed, because the list of tools has one more.
- Milestone 21: 4 new ones, for the Field mapping. Those at 1280px of the other tools changed, because the list of tools has one more.
- Milestone 22: 4 new ones, for the Experiment planner. Those at 1280px of the other tools changed, because the list of tools has one more.
- Milestone 23: 4 new ones, for the Business case. Those at 1280px of the other tools changed, because the list of tools has one more.
- Milestone 24: 4 new ones, for the Interview planner. Those at 1280px of the other tools changed, because the list of tools has one more.

I looked at all of them on sheets before they were added.

## Small things left, in more than one tool

None of these loses work.

- A double click on "New ..." or "Duplicate" makes two. A double click on "Add ..." in the callout can add the next thing too.
- After "Undo" of a deleted item or a pasted list by keyboard, the next Tab starts at the top of the page.
- On a phone, the "Undo" message can cover the last link of a page for a few seconds.
- A CSV with an empty last heading gives two messages for one problem.
- A number that is pasted with seven or more spaces in front can be cut without a word.
- 100 forecasts of 50 periods take 2 to 3 seconds to open, and a field mapping with 200 fields on each side is slow in Safari.
- `PRODUCT.md` and one sentence in the readout builder's spec speak of nine tools. That was right for version one. I left them, because they are yours to change.

## To test by hand

- A real phone and real Safari, mostly dropdowns, "Copy" and downloads.
- A screen reader on one of the new tools. They share their parts, so one says a lot about all.
- The template of each new tool in Excel, filled in and saved as CSV, then imported.
- A CSV of each new tool, opened in Excel.
- The skill of each new tool in a real agent, and unzipping it on Windows and Mac.

## Suggested changes to CLAUDE.md

They are under milestones 13 and 14. None was made.
