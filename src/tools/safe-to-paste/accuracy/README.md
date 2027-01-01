# The accuracy test of Safe to paste

120 texts with what should be found in each, written by `ai-checker` on 1 January 2027, before any code of this tool existed. It never sees the code. Everything in them is made up. A "¦" in a key keeps scanners from taking it for a real one, and is taken out before the test.

| File          | What it is for                                                 |
| ------------- | -------------------------------------------------------------- |
| `open.json`   | 60 texts to build with                                         |
| `closed.json` | 60 texts that nobody who writes the code read before step 82.8 |

`files.test.js` has a fingerprint of both, so it shows when one was changed.

At the first opening of the closed half, 57 of the 60 texts were right. Nothing ordinary was replaced. What went wrong: a piece of a key was missed, a date of birth in front of the words "date of birth" was missed, and "AI" was taken for a name. All three are repaired, and `opened.test.js` keeps them so.

Names are counted apart, because no rule can find them all: 42 of 76 were found, and 34 missed. Almost all of those are first names that aren't common in English, without a greeting or a title. The page says these numbers too, from `names.found.js`.
