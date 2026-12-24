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

Branch `milestone-13`. In progress.

**Bugs found and fixed**

- User story writer: words such as ", then" or ", so that" inside a part made pasted Markdown split in the wrong place.
- User story writer: a last part such as "1." came back with a backslash.
- Traceability matrix: double spaces in a title or a reference were lost. Two references that differ only in spaces made a copied matrix refuse to import.
- Data profile queries: a column such as "1. Key" came back with a backslash. A long list with line breaks grew past its limit when copied.
- Every page: the note under the tool list was outside any named region, and the Delete column had a heading without text.

**Decisions to confirm**

- User story writer: a copied story "ends with one period", as an existing test says. So a period typed at the end of "so that" or "then" is not kept by Markdown. The CSV keeps it. Should Markdown keep it too, with a hidden mark, as the other tools do?

**Unfinished**

- 13.1 and 13.2, the two hooks: Claude Code's safety check blocked the command that writes them. Nothing was written. They need the product owner there to allow it.

## Reference pictures waiting for approval

None yet.
