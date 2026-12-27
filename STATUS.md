# Status

Updated 26 December 2026. Updated in the last commit of every milestone.

Analyst Workbench: free, browser-only tools for business analysts, data analysts and product owners. No account, and work stays on the device. Live at https://www.analystworkbench.app

## Live tools (31)

User story writer, test case generator, traceability matrix, data profile queries, prioritization scorer, stakeholder map, process map, KPI cards, readout builder, requirement checker, decision table, status map, access matrix, release forecaster, story splitter, CSV inspector, field mapping, experiment planner, business case, interview planner, data dictionary, go or no-go checklist, risk log, RACI checker, story map, outcome roadmap, release notes, survey checker, join checker, metric tree, chart chooser.

## Current milestone

None. 37 to 59, twenty-three more tools, are finished on `milestone-37` to `milestone-59`, and `npm run milestone` passed for each. Each branch starts from the one before, so `milestone-59` has them all. Nothing is merged. `AWAY-REPORT.md` has the results and the decisions for the product owner, who still has to approve the specs and the new pictures. The live site has two rare bugs in saving that `milestone-49` fixes: see that entry in the report. Milestones 13 to 36 are finished and on the live site.

## Built, waiting for the product owner (not live)

Data request form (37), dashboard planner (38), bug report writer (39), finding writer (40), use case writer (41), gap analysis (42), UAT planner (43), vendor scorecard (44), assumption tester (45), capacity planner (46), backlog health check (47), test result reader (48), category cleaner (49), file comparer (50), test data maker (52), table diagram (53), window function builder (54), query checker (55), definition of done (56), scope line (57), quality requirements (58), data lineage map (59). The CSV masker (51) is built and tested, and stays "Coming soon": the breaker found hidden values that were still in a copy. What is fixed and what isn't is in `AWAY-REPORT.md`. It opens in previews.

## Small things left. None loses work

- **Every tool:** a double click on "New", "Duplicate" or the callout's "Add" makes two. After Undo by keyboard, Tab starts at the top of the page. The Undo message can cover the last button of a page. A CSV with an empty last heading gives two messages. In some tools, a pasted number with seven or more spaces in front is cut.
- **The menu on a phone:** Back, after a tool was chosen in the menu, shows the menu open again. Back can also lose the place of the keyboard in the list.
- **Slow:** 100 forecasts of 50 periods open in 2 to 3 seconds. 200 mapped fields are slow in Safari. A story map with 200 stories has 40,000 choices in its "Place" dropdowns, which a slow phone may feel.
- **Story splitter, interview planner:** some words are still flagged wrongly, and some bad questions pass. A reason closes them. With 50 questions, the callout can still offer "Add a question", which then says there is no room.
- **Field mapping, interview planner:** a pasted number and text that don't match, such as "2. Phone", go by the text, without a message.
- **CSV inspector:** no drag and drop. A UTF-16 file without its mark is refused. On a phone, leaving while a file is read lets it finish without saying so.
- **Decision table, business case:** in the decision table's first sample, the last letter of "50 dollars or more" is hidden under the arrow of its dropdown. In the business case, a result less than half a unit below zero shows as 0.
- **Join checker:** its SQL for SQL Server never ran on a real database. PostgreSQL has tests, and MySQL 8.0 was tried by hand.
- **Data dictionary, risk log, RACI checker, chart chooser:** the first two can't be sorted. In the RACI checker, "Answers for 5 of the 5 tasks" counts only tasks where someone answers, which looks odd in a longer list. The chart chooser has no maps.
- **Story map, metric tree:** on a phone, choosing a story can scroll the table sideways. In the metric tree, one reason also closes what is found about that part later.

## Open decisions

- A license for the public repo
- When Facilitator App, Persona Validator, ReviewLens and Chronos join the site

## Not checked yet

The three preview-only pages in the accessibility scan. By hand: a real phone and real Safari (dropdowns, Copy, downloads), a screen reader, each new template and CSV in Excel, each new skill in a real agent, and unzipping a skill on Windows and Mac.
