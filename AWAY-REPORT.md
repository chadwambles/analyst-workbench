# Away report: milestones 37 to 59

Started 25 December 2026. Updated after every milestone. Nothing here is on the live site, and nothing is merged.

## The five decisions that matter most

None yet.

## Milestones

None finished yet.

## Rules of this run

The product owner gave these on 25 December 2026. For this run they replace the rules in `CLAUDE.md` about waiting.

1. Do milestones 37 to 59 in `PLAN.md` in order, after "Before milestone 37".
2. Write each spec from `specs/_template.md` and the notes. Pick the simplest option that fits `PRODUCT.md`, list each choice under "Decisions to confirm", and mark the spec "Draft, not approved".
3. `spec-tester` writes the tests from the spec before any code. Then build, and finish with `breaker` and `reviewer`.
4. A fresh agent reads every word a visitor sees, as a native American English speaker who has never seen the tool. Fix what is stiff, vague or odd.
5. When the tool can be wrong, the visitor can keep it with a reason. No dead ends. The one exception is the safety rules of the CSV masker, which can't be skipped.
6. A tool is done when `npm run milestone` passes. Commit every step and update `STATUS.md`.
7. Never merge or push to `main`. Milestone 37 starts from `milestone-36`, and each one after that from the one before. Push only those branches.
8. No new packages. No changes to saved data formats. Never skip, weaken or delete a test.
9. New reference pictures wait for approval.
10. Stuck after three tries: write it in `STATUS.md`. Go on only if the next milestone doesn't depend on it.
11. If the CSV masker isn't fully passing, or `breaker` finds a real value in any output, leave it as "Coming soon" and go on.
12. For each milestone, report: preview link, tests passed and failed, mutation score, bugs found and fixed, decisions to confirm, and anything unfinished. No before and after lists of wording.
