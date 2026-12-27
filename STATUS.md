# Status

Updated 26 December 2026. Updated in the last commit of every milestone.

Analyst Workbench: free, browser-only tools for business analysts, data analysts and product owners. No account, and work stays on the device. Live at https://www.analystworkbench.app

## Live tools (31)

User story writer, test case generator, traceability matrix, data profile queries, prioritization scorer, stakeholder map, process map, KPI cards, readout builder, requirement checker, decision table, status map, access matrix, release forecaster, story splitter, CSV inspector, field mapping, experiment planner, business case, interview planner, data dictionary, go or no-go checklist, risk log, RACI checker, story map, outcome roadmap, release notes, survey checker, join checker, metric tree, chart chooser.

## Current milestone

None. Milestones 37 to 59, twenty-three more tools, are finished and all on `milestone-59`. The product owner reviewed them on 26 December 2026 and approved every spec except the CSV masker's. Nothing is merged. Milestones 13 to 36 are finished and on the live site. **The live site has two rare bugs in saving, and merging `milestone-59` fixes both.** Typing in the instant before a page has fully started can give a false message that the work was changed in another tab, and saving stops until it is answered. After a change in two tabs at almost the same time, "Load the newer work" can leave automatic saving off, without a message.

## Built, not live (23)

Data request form, dashboard planner, bug report writer, finding writer, use case writer, gap analysis, UAT planner, vendor scorecard, assumption tester, capacity planner, backlog health check, test result reader, category cleaner, file comparer, test data maker, table diagram, window function builder, query checker, definition of done, scope line, quality requirements, data lineage map. They open when `milestone-59` is merged. The CSV masker stays "Coming soon", with a draft spec, and opens in previews only. The breaker found hidden values in a masked copy, twice. Those are fixed. These can still get through: numbers of fewer than 5 digits, names of two letters, nicknames and first names alone, birth dates with a month in another language or without a day, spoiled or encoded text, and amounts or departments that a kept column has too.

## Small things left. None loses work

- **Every tool:** a double click on "New", "Duplicate" or the callout's "Add" makes two. After Undo by keyboard, Tab starts at the top of the page. The Undo message can cover the last button of a page. A second quick press on Undo presses what is under it, and one on "Duplicate" can press the "Add" button. A CSV with an empty last heading gives two messages. "Add several at once" reads a line of headings as a row when they are in another order. In some tools, a pasted number with seven or more spaces in front is cut.
- **The menu on a phone:** Back, after a tool was chosen in the menu, shows the menu open again. Back can also lose the place of the keyboard in the list.
- **Slow:** 100 forecasts of 50 periods open in 2 to 3 seconds. 200 mapped fields are slow in Safari. A story map with 200 stories has 40,000 choices in its "Place" dropdowns, which a slow phone may feel. The category cleaner takes 1.4 seconds with 500 spellings that are almost alike. The largest downloads of the test data maker stop the page for 2 to 4 seconds.
- **Story splitter, interview planner:** some words are still flagged wrongly, and some bad questions pass. A reason closes them. With 50 questions, the callout can still offer "Add a question", which then says there is no room. **Field mapping, interview planner:** a pasted number and text that don't match, such as "2. Phone", go by the text, without a message.
- **CSV inspector:** no drag and drop. A UTF-16 file without its mark is refused. On a phone, leaving while a file is read lets it finish without saying so. **Decision table, business case:** in the decision table's first sample, the last letter of "50 dollars or more" is hidden under the arrow of its dropdown. In the business case, a result less than half a unit below zero shows as 0.
- **SQL Server:** the SQL of the join checker, category cleaner, test data maker and window function builder never ran on a real one. PostgreSQL has tests, and MySQL 8.0 was tried by hand.
- **Data dictionary, risk log, RACI checker, chart chooser:** the first two can't be sorted. In the RACI checker, "Answers for 5 of the 5 tasks" counts only tasks where someone answers, which looks odd in a longer list. The chart chooser has no maps. **Story map, metric tree:** on a phone, choosing a story can scroll the table sideways. In the metric tree, one reason also closes what is found about that part later.
- **Finding writer, use case writer, vendor scorecard, assumption tester:** the first one's bottom bar only counts the facts. "It ends there" keeps the step chosen before it in the CSV. Copied cells with the scorecard's own headings are refused with a message. Soft tests are found from a fixed list. **Capacity planner, backlog health check, test result reader:** with less than a day left, the 5 percent can round to nothing. Archived Trello cards are not left out. A file whose first line has one heading takes the second line as headings, as in the CSV inspector. An emptied "Planned for the new version" comes back as 50 after an import. **Category cleaner, file comparer, test data maker:** a very long column name plus "_groups" can pass MySQL's 64 characters. The page moves up when the last spelling gets its group. After a refresh, the callout can't know that the files aren't open. Two comparisons in one tab keep both files in memory. Tables that belong together are made one by one, and an emptied number of rows comes back as 20.
- **Table diagram, data lineage map:** boxes can't be moved. One reason answers both "no key" and "no link". "shop.customers.id" can be read as a table. Hundreds of links are hard to follow. **Window function builder, query checker:** no row after, no first or last value, no equal groups. MySQL's division of whole numbers isn't looked at inside an UPDATE, and words such as QUALIFY aren't known. **Definition of done, scope line, quality requirements:** a reason can stay after what it was for has changed. In quality requirements, it can then keep a need that would have been flagged.

## Open decisions

- The new reference pictures of milestones 37 to 59, and when to merge
- A license for the public repo
- When Facilitator App, Persona Validator, ReviewLens and Chronos join the site

## Not checked yet

The three preview-only pages in the accessibility scan. By hand: a real phone and real Safari (dropdowns, Copy, downloads), a screen reader, each new template and CSV in Excel, each new skill in a real agent, and unzipping a skill on Windows and Mac.
