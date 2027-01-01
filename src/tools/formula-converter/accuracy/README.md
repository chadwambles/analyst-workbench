# The accuracy test of the formula converter

Rule R14 in `specs/formula-converter.md`. 150 formulas with where they go, the cells and what they give, or what has to be refused, written by `formula-checker` on 30 December 2026, before any code of this tool existed. It never sees the code.

| File | What it is for |
|---|---|
| `open.json` | 75 questions to build with |
| `closed.json` | 75 questions that nobody who wrote the code read until step 77.8 |

On 30 December 2026 the closed half was opened, when the converter was finished. 74 of the 75 were as expected at the first try. The other one, `c11`, was written with INDEX in place of the range. A real Excel gave the same answer for both. No answer was wrong, and nothing that has to be refused gave a result.

`questions.test.js` runs both halves, and `sheets.office.js` puts those between the two sheet programs in a real Excel. `closed.test.js` has a fingerprint of both, so it shows when one was changed.
