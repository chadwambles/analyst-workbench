# The accuracy test of the prompt checker

120 prompts with what should be found in each, written by `ai-checker` on 1 January 2027, before any code of this tool existed. It never sees the code. 42 of them have nothing wrong. Everything in them is made up.

| File | What it is for |
|---|---|
| `open.json` | 60 prompts to build with |
| `closed.json` | 60 prompts that nobody who writes the code read before step 81.8 |

`closed.test.js` has a fingerprint of both, so it shows when one was changed.

At the first opening of the closed half, 45 of the 60 prompts were right. 38 of the 50 findings were found, and 6 warnings were untrue, of which 4 called something missing that was there. All untrue ones are repaired. Four findings are still missed, because the rules stay quiet when they aren't sure. `opened.test.js` has them.
