# The accuracy test of the formula converter

Rule R14 in `specs/formula-converter.md`. 150 formulas with where they go, the cells and what they give, or what has to be refused, written by `formula-checker` on 30 December 2026, before any code of this tool existed. It never sees the code.

| File | What it is for |
|---|---|
| `open.json` | 75 questions to build with |
| `closed.json` | 75 questions that nobody who writes the code reads until step 77.8 |

`closed.test.js` has a fingerprint of both, so it shows when one was changed.
