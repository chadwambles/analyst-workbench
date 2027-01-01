# The accuracy test of the formula explainer

Rule R14 in `specs/formula-explainer.md`. 120 formulas with what an explanation of them has to say, written by `formula-checker` on 29 December 2026, before any code that reads a formula existed. It never sees the code.

| File | What it is for |
|---|---|
| `open.json` | 60 formulas to build with |
| `closed.json` | 60 formulas that nobody who wrote the code read until step 70.8 |

`closed.test.js` has a fingerprint of both, so it shows when one was changed.

The closed half was opened on 30 December 2026. At the first try, 59 of the 60 passed what a test can check, and `formula-checker` found the words of 49 fully right. It read them without the code. The other 11 were repaired in the rule behind them, and are in `words.test.js`.
