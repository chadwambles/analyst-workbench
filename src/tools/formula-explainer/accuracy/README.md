# The accuracy test of the formula explainer

Rule R14 in `specs/formula-explainer.md`. 120 formulas with what an explanation of them has to say, written by `formula-checker` on 29 December 2026, before any code that reads a formula existed. It never sees the code.

| File | What it is for |
|---|---|
| `open.json` | 60 formulas to build with |
| `closed.json` | 60 formulas that nobody who writes the code reads until step 70.8 |

`closed.test.js` has a fingerprint of both, so it shows when one was changed.
