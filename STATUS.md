# Status

Updated 25 December 2026. Updated in the last commit of every milestone.

## What this is

Analyst Workbench: free, browser-only tools for business analysts, data analysts and product owners. No account, and work stays on the device. Live at https://www.analystworkbench.app

## Live tools (9)

User story writer, test case generator, traceability matrix, data profile queries, prioritization scorer, stakeholder map, process map, KPI cards, readout builder.

## Current milestone

Milestones 13 to 24 were built while the product owner was away, each on its own branch from the one before. `npm run milestone` passed for each. Nothing went to `main`. The rules for this run and what each milestone gave are in `AWAY-REPORT.md`.

- Milestone 13, stronger testing: `npm run milestone` passed on branch `milestone-13`. Two steps are blocked, see below.
- Milestones 14 to 24: requirement checker, decision table, status map, access matrix, release forecaster, story splitter, CSV inspector, field mapping, experiment planner, business case and interview planner. Each is built on its own branch, such as `milestone-24`.

All of it waits for the product owner to approve and merge, in order.

## Next

The product owner reads `AWAY-REPORT.md`, and approves and merges in order.

## Blockers

- Steps 13.1 and 13.2, the two hooks: Claude Code's safety check refused the command that writes them, because hooks change how Claude Code itself is watched. Nothing was written, and it was not tried another way. The product owner has to be there to allow it. No other milestone depends on it: `npm run milestone` runs the same checks.

## Open decisions

- Everything under "Decisions to confirm" and "Reference pictures waiting for approval" in `AWAY-REPORT.md`
- A license for the public repo
- When Facilitator App, Persona Validator, ReviewLens and Chronos join the site

## Not checked by hand yet

A real phone, real Safari, a screen reader, and unzipping a skill on Windows and Mac.
