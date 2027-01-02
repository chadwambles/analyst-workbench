# The accuracy test of the prompt checker

120 prompts with what should be found in each, written by `ai-checker` on 1 January 2027, before any code of this tool existed. It never sees the code. 42 of them have nothing wrong. Everything in them is made up.

| File          | What it is for                                                   |
| ------------- | ---------------------------------------------------------------- |
| `open.json`   | 60 prompts to build with                                         |
| `closed.json` | 60 prompts that nobody who writes the code read before step 81.8 |

`closed.test.js` has a fingerprint of both, so it shows when one was changed.

At the first opening of the closed half, 45 of the 60 prompts were right. 38 of the 50 findings were found, and 6 warnings were untrue, of which 4 called something missing that was there. All untrue ones are repaired. Four findings are still missed, because the rules stay quiet when they aren't sure. `opened.test.js` has them.

## The try in practice

On 1 January 2027, `ai-checker` made 20 prompts that the tool flags and repaired them exactly as it says. Separate agents answered the old and the new ones, twice each, and never saw both versions of one prompt. Another one judged the 40 pairs without knowing which was which.

|                                            | Of 40 |
| ------------------------------------------ | ----- |
| The repaired prompt gave the better answer | 25    |
| The same                                   | 12    |
| The old prompt gave the better answer      | 3     |

Marks around the material and an example that follows its own rule changed nothing in this try. It is a small one, with one AI, and it isn't part of the automatic tests.
