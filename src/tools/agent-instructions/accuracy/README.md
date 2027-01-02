# The accuracy test of the agent instructions writer

120 sets of instructions with what should be found in each, written by `ai-checker` on 1 January 2027, before any code of this tool existed. It never sees the code. Everything in them is made up. A "¦" in a key keeps scanners from taking it for a real one, and is taken out before the test.

| File | What it is for |
| --- | --- |
| `open.json` | 60 sets to build with |
| `closed.json` | 60 sets that nobody who writes the code read before step 84.7 |

`files.test.js` has a fingerprint of both, so it shows when one was changed.

At the first opening of the closed half, 57 of the 60 sets were right. Nothing was missed. 4 warnings in three sets were untrue: "message" and "sign" in a list of things, "clear" in "clear headings", and a limit that waits for the yes of somebody with a name. All are repaired, and `opened.test.js` keeps them so.
