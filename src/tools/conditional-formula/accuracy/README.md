# The accuracy test of the conditional formula builder

Rule R14 in `specs/conditional-formula.md`. 120 rule sets with rows and what each row gets, written by `formula-checker` on 30 December 2026, before any code of this tool existed. It never sees the code.

| File | What it is for |
|---|---|
| `open.json` | 60 rule sets to build with |
| `closed.json` | 60 rule sets that nobody who wrote the code read until step 73.6. Opened on 30 December 2026: all 60 were right at the first try |

`closed.test.js` has a fingerprint of both, so it shows when one was changed.
