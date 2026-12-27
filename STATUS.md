# Status

Updated 27 December 2026. Updated in the last commit of every milestone.

Analyst Workbench: free, browser-only tools for business analysts, data analysts and product owners. No account, and work stays on the device. Live at https://www.analystworkbench.app

## Live tools (53)

User story writer, test case generator, traceability matrix, data profile queries, prioritization scorer, stakeholder map, process map, KPI cards, readout builder, requirement checker, decision table, status map, access matrix, release forecaster, story splitter, CSV inspector, field mapping, experiment planner, business case, interview planner, data dictionary, go or no-go checklist, risk log, RACI checker, story map, outcome roadmap, release notes, survey checker, join checker, metric tree, chart chooser, data request form, dashboard planner, bug report writer, finding writer, use case writer, gap analysis, UAT planner, vendor scorecard, assumption tester, capacity planner, backlog health check, test result reader, category cleaner, file comparer, test data maker, table diagram, window function builder, query checker, definition of done, scope line, quality requirements, data lineage map.

## Current milestone

Milestones 62 to 66, each on a branch of its own. 62 is built. 13 to 61 are finished and on the live site. Milestone 60 made the CSV masker safer. Milestone 61 gave every tool and page a calmer look, and the product owner approved its pictures on 27 December. In milestone 61, the target "at most half as many things to press or fill in" is not met on any of the seven counted screens. The site's own things went from 29 to 48 down to 17 to 26, and up from 36 to 44 in the table diagram, where 17 rows are in view instead of 6. `e2e/calm.spec.js` keeps the counts from rising.

## Built, not live (2)

Milestone 62, "Easy to come back to", on its branch: one backup of everything, "Your work" and pins, "What do you need to do?", "Tell me what's missing", dropping a file on a tool, and working without the internet. AC-35 is not met: the right tool is in the first three for 73 to 88 percent of needs that nobody read before, and the goal is 90. Step 62.6 stays open for the product owner to decide.

The CSV masker stays "Coming soon", with a draft spec, and opens in previews only, until the product owner approves opening it. Its check now also finds parts of names, usernames, last 4 digits, and numbers with text around them. It shows each match with its row, and nothing can be downloaded while one is open. What it can still miss is on the page and in the spec, under R12.

## Small things left. None loses work

- **The page moves:** at the first letter in a new category cleanup or story map, and in the process map when "Why nothing can go wrong" comes. After "Add several at once" with many rows, the focus is out of view by keyboard. Both were there before milestone 61. An amount that can't be read, such as "1 000" in the business case, is only named in the line at the bottom. On a phone, that line can fill half the screen when texts are at their limit without a space. A double click on "New", "Duplicate" or the callout's "Add" makes two. After Undo by keyboard, Tab starts at the top of the page. The Undo message can cover the last button of a page. A second quick press on Undo presses what is under it, and one on "Duplicate" can press the "Add" button. A CSV with an empty last heading gives two messages. "Add several at once" reads a line of headings as a row when they are in another order. In some tools, a pasted number with seven or more spaces in front is cut.
- **Slow:** 100 forecasts of 50 periods open in 2 to 3 seconds. 200 mapped fields are slow in Safari. A story map with 200 stories has 40,000 choices in its "Place" dropdowns, which a slow phone may feel. The category cleaner takes 1.4 seconds with 500 spellings that are almost alike. The largest downloads of the test data maker stop the page for 2 to 4 seconds.
- **Story splitter, interview planner:** some words are still flagged wrongly, and some bad questions pass. A reason closes them. With 50 questions, the callout can still offer "Add a question", which then says there is no room. **Field mapping, interview planner:** a pasted number and text that don't match, such as "2. Phone", go by the text, without a message.
- **CSV inspector:** a UTF-16 file without its mark is refused. On a phone, leaving while a file is read lets it finish without saying so. **Decision table, business case:** in the decision table's first sample, the last letter of "50 dollars or more" is hidden under the arrow of its dropdown. In the business case, a result less than half a unit below zero shows as 0. **SQL Server:** the SQL of the join checker, category cleaner, test data maker and window function builder never ran on a real one. PostgreSQL has tests, and MySQL 8.0 was tried by hand.
- **Data dictionary, risk log, RACI checker, chart chooser:** the first two can't be sorted. In the RACI checker, "Answers for 5 of the 5 tasks" counts only tasks where someone answers, which looks odd in a longer list. The chart chooser has no maps. **Story map, metric tree:** on a phone, choosing a story can scroll the table sideways. In the metric tree, one reason also closes what is found about that part later.
- **Finding writer, use case writer, vendor scorecard, assumption tester:** the first one's bottom bar only counts the facts. "It ends there" keeps the step chosen before it in the CSV. Copied cells with the scorecard's own headings are refused with a message. Soft tests are found from a fixed list. **Capacity planner, backlog health check, test result reader:** with less than a day left, the 5 percent can round to nothing. Archived Trello cards are not left out. A file whose first line has one heading takes the second line as headings, as in the CSV inspector. An emptied "Planned for the new version" comes back as 50 after an import. **Category cleaner, file comparer, test data maker:** a very long column name plus "_groups" can pass MySQL's 64 characters. The page moves up when the last spelling gets its group. After a refresh, the callout can't know that the files aren't open. Two comparisons in one tab keep both files in memory. Tables that belong together are made one by one, and an emptied number of rows comes back as 20. **Table diagram, data lineage map:** boxes can't be moved. One reason answers both "no key" and "no link". "shop.customers.id" can be read as a table. Hundreds of links are hard to follow. **Window function builder, query checker:** no row after, no first or last value, no equal groups. MySQL's division of whole numbers isn't looked at inside an UPDATE, and words such as QUALIFY aren't known. **Definition of done, scope line, quality requirements:** a reason can stay after what it was for has changed. In quality requirements, it can then keep a need that would have been flagged. **Coming back:** the home page remembers the id of an item that was deleted. A browser that can never finish the download of a new version stays on the old one.

## Open decisions

- AC-35: a lower goal, or another way to find a tool
- When the CSV masker opens. With it: whether a "Payee" column with shops should ask less, and whether phone numbers as plain digits under "From" and "To", as in call logs, should count as private
- A license for the public repo
- When Facilitator App, Persona Validator, ReviewLens and Chronos join the site

## Not checked yet

The three preview-only pages in the accessibility scan. By hand: a real phone and real Safari (dropdowns, Copy, downloads), a screen reader, each new template and CSV in Excel, each new skill in a real agent, and unzipping a skill on Windows and Mac.
