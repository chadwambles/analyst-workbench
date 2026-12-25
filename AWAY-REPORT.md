# Away report: milestones 37 to 59

Started 25 December 2026. Updated after every milestone. Nothing here is on the live site, and nothing is merged.

## The five decisions that matter most

None yet.

## Milestones

### 37. Data request form: passed

**Preview:** https://analyst-workbench-git-milestone-37-chadwambles.vercel.app/tools/data-request/sample

**Tests:** `npm run milestone` passed for commit `de90b65` ([run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51851396257)). Logic tests: 8,969 passed, 0 failed, 2 skipped. Browser tests: 23,023 passed, 0 failed, 1,205 skipped. Pictures: 130 passed, 0 failed, 0 skipped. Criteria without a test: none.

**Mutation score:** 95.7 percent. The floor is 93.

**Bugs found and fixed**

- A real decision such as "Which nice to have features to drop" could not be kept. The finished request left it out.
- The same question about two different parts of the data was called a duplicate.
- "What was found" said that nothing was found while a duplicate was open.
- "In which region do we sell least" counted as a request for data, because it doesn't start with the question word.

**Decisions to confirm**

- A request can hold several questions, up to 50.
- There has to be a decision, or a reason why there is none. Some numbers are required by law.
- Only words such as "ASAP" are refused as a date. The tool doesn't check whether a date is real.
- The tool never says who should pull the data.
- The heading "Data" is now "Data files" and "SQL", as you asked. That makes seven headings.
- All 60 desktop pictures of the older tools changed because of those headings. They wait for your approval, with four pictures of the new tool.

**Unfinished**

- One line in `CLAUDE.md` is out of date: it says that the starter files of `/add-tool` "are still of the older kind, with an `import.js`". They no longer are. I didn't change it, because that file is yours.
- One browser test has another setup: the test that keeps an opened group in view uses a taller window now. Seven headings no longer fit in the old one. What it checks is the same.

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
