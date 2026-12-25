# Away report

Work done while the product owner is away, from 24 December 2026. Newest state first in each part.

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
| Data profile queries | 88.0 | 97.4 |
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

## Reference pictures waiting for approval

They are in `e2e/pictures/`, taken at GitHub on Linux. From now on, a change in how a page looks fails the picture tests until somebody approves a new picture.

- Milestone 13: 36 pictures. For each of the nine tools, the sample page and the first screen, at 1280px and 390px. I looked at them on sheets: nothing cut off or overlapping.
