# Status

Updated 25 December 2026. Updated in the last commit of every milestone.

Analyst Workbench: free, browser-only tools for business analysts, data analysts and product owners. No account, and work stays on the device. Live at https://www.analystworkbench.app

## Live tools (9)

User story writer, test case generator, traceability matrix, data profile queries, prioritization scorer, stakeholder map, process map, KPI cards, readout builder.

## Current milestone

Milestones 13 to 24 are built, on branch `milestone-24`: stronger testing and eleven more tools, which makes 20. The product owner approved the eleven specs and the wording of all 20 tools. Nothing is merged.

## Next

A second night run adds milestones 25 to 35 from `PLAN.md`, each on its own branch, `milestone-25` and so on, from the one before. The steps that are done are ticked in `PLAN.md`. Its rules and results are in `AWAY-REPORT.md`. After it, the product owner reads the draft specs, approves the pictures in `e2e/pictures/`, tries the previews, and says when to merge.

- 25, data dictionary: built, tested by `breaker`, `reviewer` and a proofreader

## Small things left. None loses work

- **Every tool:** a double click on "New", "Duplicate" or the callout's "Add" makes two. After Undo by keyboard, Tab starts at the top of the page. The Undo message can cover the last button of a page. A CSV with an empty last heading gives two messages. In some tools, a pasted number with seven or more spaces in front is cut.
- **Slow:** 100 forecasts of 50 periods open in 2 to 3 seconds. 200 mapped fields are slow in Safari.
- **Story splitter, interview planner:** some words are still flagged wrongly, and some bad questions pass. A reason closes them. With 50 questions, the callout can still offer "Add a question", which then says there is no room.
- **Field mapping, interview planner:** a pasted number and text that don't match, such as "2. Phone", go by the text, without a message.
- **CSV inspector:** no drag and drop. A UTF-16 file without its mark is refused. On a phone, leaving while a file is read lets it finish without saying so.
- **Decision table:** in the first sample, the last letter of "50 dollars or more" is hidden under the arrow of its dropdown.
- **Business case:** a result less than half a unit below zero shows as 0.
- **`/add-tool`:** it still makes the older kind of starter files, without `src/lib/sheet/`, and its last step names code that is gone. Update it before the next tool.
- **Testing:** the four preview-only pages are not in the accessibility scan.

## Open decisions

- A license for the public repo
- When Facilitator App, Persona Validator, ReviewLens and Chronos join the site

## Not checked by hand yet

A real phone and real Safari (dropdowns, Copy, downloads), a screen reader, each new template and CSV in Excel, each new skill in a real agent, and unzipping a skill on Windows and Mac.
