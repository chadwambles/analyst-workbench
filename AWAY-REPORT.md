# Away report

Work done while the product owner was asleep, on 25 December 2026. The fix round and milestones 25 to 35 are finished, and `npm run milestone` passed for each. Nothing was pushed to `main`. The last commit on `milestone-35`, with this report, came after its full run and changes only this file, `PLAN.md` and `STATUS.md`.

## The five decisions that matter most

1. **Merge everything at once, or in parts?** Nothing is merged. `milestone-35` has all the work since milestone 13: 22 new tools, which makes 31. My advice: try the previews below, then merge `milestone-35` in one go. Merging one milestone at a time also works, in order.
2. **Do you approve the eleven draft specs?** They are `specs/<tool>.md`, marked "Draft, not approved". Each has its choices under "Decisions to confirm". The ones that matter most are repeated below.
3. **Do you approve the new pictures?** GitHub compares every page with the pictures in `e2e/pictures/`. I added pictures of the eleven new tools, and new ones of pages where the longer tool list shows. The checks pass against them, so they only prove something once you have looked at them.
4. **Can the join checker give SQL that never ran?** Its SQL was run on PostgreSQL. The SQL for SQL Server and MySQL was only read, and the tool says so under the queries. You can leave it like that, try it on a real database, or offer only PostgreSQL until then.
5. **Are 31 tools too many for one list?** The list on the left scrolls now, and tools are in the order they were built. "Find a tool" helps. Groups, such as "Stories", "Data" and "Planning", would help more. I changed nothing, because it touches the whole site.

## Rules for this run

These replace the rules in `CLAUDE.md` about waiting for the product owner, for this run only. A fresh session follows them and starts from `STATUS.md`.

- First finish the fix round on `milestone-24`. `npm run milestone` has to pass before going on.
- Then add milestones 25 to 35 from `night-two-tools.md` to `PLAN.md`, delete that file, and do them in order.
- For each tool:
  1. Write the spec from `specs/_template.md` and the notes. Ask no questions. Choose the simplest option that fits `PRODUCT.md`, list each choice under "Decisions to confirm", and mark the spec "Draft, not approved".
  2. `spec-tester` writes the tests from the spec before any code. Then build. Finish with `breaker` and `reviewer`.
  3. A fresh agent reads every word a visitor sees, as a native American English speaker who has never seen the tool. Fix anything stiff, vague or odd.
  4. When the tool can be wrong about something, the visitor can keep it with a reason. No dead ends.
  5. The tool is done when `npm run milestone` passes. Commit every step, and update `STATUS.md`.
- Never merge or push to `main`. Milestone 25 starts from `milestone-24`, and each one after that from the one before. Push only those branches.
- No new packages. No changes to saved data formats. Never skip, weaken or delete a test.
- New reference pictures wait for the product owner.
- Stuck after three tries: write it in `STATUS.md`. Go on only if the next milestone doesn't depend on it.
- For each milestone, write here: preview link, tests passed and failed, mutation score, bugs found and fixed, decisions to confirm, and anything unfinished.

## Milestone 24: the fix round

**Preview:** https://analyst-workbench-git-milestone-24-chadwambles.vercel.app

**What changed**

- Business case: commas in groups of three are accepted. An amount with commas reaches Excel as text, as 12.50 already did.
- Story splitter: "Why it can stay" keeps a slice that is a layer. It then counts as a story, also in the exports. Older saved work opens with the field empty.
- KPI cards: no new cards past 500, by New, Duplicate or import. Someone who has more keeps them all.
- CSV inspector: the decisions list says that "3 May 2027" is a date.
- Wording: the before and after list is at the end of this file.
- The eleven specs are approved. `PRODUCT.md`, the readout builder's spec and `CLAUDE.md` are updated.
- The two hooks of steps 13.1 and 13.2 were written while the product owner was there.

**Tests:** `npm run milestone` passed on 25 December 2026, for commit `cd69b72`, in 23 minutes.

- Logic tests: 5,839 passed, 0 failed, 2 skipped.
- Browser tests: 15,469 passed, 0 failed, 785 skipped, in Chromium, Firefox and WebKit. Skipped tests are for another width or browser.
- Accessibility checks: 639. Picture tests: 82. No criterion without a test.
- [The run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51760520213)

**Mutation scores, in percent:** story splitter 99.4, status map 99.4, access matrix 99.5, decision table 100, KPI cards 99.3, process map 99, stakeholder map 99, user story writer 98.9, traceability matrix 98.6, prioritization scorer 98.4, readout builder 98.2, test case generator 98.1, data profile queries 97.6, interview planner 96, experiment planner 95.4, field mapping 94.7, business case 94.6, CSV inspector 94.4, requirement checker 93.3, release forecaster 92.6. The shared engine has 93.9.

**Decisions to confirm**

- 51 new pictures of 18 tools in `e2e/pictures/` wait for you. They changed because the wording did.
- The readout builder's spec says "all 20 tools" now. There will be 31 after this run.

**Unfinished:** one thing you can see. In the decision table's first sample, the last letter of "50 dollars or more" is under the arrow of its dropdown.

**Where the wording differs from the list the product owner approved.** A review found that these had changed the meaning, or said something untrue:

- Decision table: "is not an answer for", not "is no longer an answer for". An imported row may never have had that answer.
- CSV inspector: "Can the file be sent again", not "Can they send the file again". The question goes to the owner of the file.
- Interview planner's guide: "write something you wouldn't mind them reading", not "write something they can read".
- Status map's skill: "each move that doesn't say who can make it", not "each move that nobody can make".
- Experiment planner: "Count each person once, even if they come back", not "Count someone who comes back only once".

## Milestone 25: data dictionary

**Preview:** https://analyst-workbench-git-milestone-25-chadwambles.vercel.app/tools/data-dictionary/sample

**Tests:** `npm run milestone` passed for commit `40ad906`, in 20 minutes.

- Logic tests: 6,059 passed, 0 failed, 2 skipped.
- Browser tests: 16,021 passed, 0 failed, 818 skipped, in Chromium, Firefox and WebKit.
- Accessibility checks: 669. Picture tests: 86. No criterion without a test.
- [The run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51765687661)

**Mutation score:** 94.9 percent. The shared engine has 93.9.

**Bugs found and fixed before it was done**

- Reviewer: a term copied on purpose had no way out. It can now stay with a reason. The skill left out the status "Duplicate".
- Breaker: "-5", "5%" and ".5" counted as the same code. A capital "The" at the start of a term was missed.
- Reader: 34 of 36 suggested wordings are used.

**A test expects something else than spec-tester wrote:** AC-15 follows the new rule for a term copied on purpose. Other changes are wording only.

**Decisions to confirm**

- One reason closes everything found about a term, as in the requirement checker.
- "Customer" and "Customers" are two terms. Saying that they are the same would be wrong for "Good" and "Goods".
- Codes go in one cell, as "A = Active, X = Closed".
- The other choices are in `specs/data-dictionary.md`.

**Unfinished:** terms can't be sorted yet.

## Milestone 26: go or no-go checklist

**Preview:** https://analyst-workbench-git-milestone-26-chadwambles.vercel.app/tools/go-no-go/sample

**Tests:** `npm run milestone` passed for commit `a5bda65`, in 10 minutes.

- Logic tests: 6,197 passed, 0 failed, 2 skipped.
- Browser tests: 16,600 passed, 0 failed, 851 skipped, in Chromium, Firefox and WebKit.
- Accessibility checks: 699. Picture tests: 90. No criterion without a test.
- [The run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51767906142)

**Mutation score:** 95 percent. The shared engine has 94.

It took three runs. In the first, a browser download at GitHub was too slow. In the second, the connection dropped while the script waited for GitHub. No test had failed in either.

**Bugs found and fixed before it was done**

- Reviewer: 2 real problems and 4 small ones, all fixed.
- Breaker: nothing broke.
- Reader: 40 suggested wordings, worked in.

**A test expects something else than spec-tester wrote:** the line with the result has clearer words.

**Decisions to confirm**

- "Done" without evidence counts as open, and can't be kept with a reason. Any text under "Evidence" is enough, such as "I saw it myself on Monday".
- Someone can choose "Go" too early. The choice is kept, but the result says that it doesn't count yet.
- A no-go needs only a name and a day.
- The other choices are in `specs/go-no-go.md`.

**Unfinished:** nothing.

## Milestone 27: risk log

**Preview:** https://analyst-workbench-git-milestone-27-chadwambles.vercel.app/tools/risk-log/sample

**Tests:** `npm run milestone` passed for commit `f3b6593`, in 19 minutes.

- Logic tests: 6,444 passed, 0 failed, 2 skipped.
- Browser tests: 17,233 passed, 0 failed, 884 skipped, in Chromium, Firefox and WebKit.
- Accessibility checks: 729. Picture tests: 94. No criterion without a test.
- [The run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51770820922)

**Mutation score:** 96.5 percent. The shared engine has 94.

**Bugs found and fixed before it was done**

- Reviewer: a risk that is there twice was not in the counts.
- Breaker: 3 small faults, all fixed.
- Reader: the suggested wordings are worked in.

**A test expects something else than spec-tester wrote:** two rules about flagged words, and the counts, which now include a risk that is there twice.

**Decisions to confirm**

- Chance and impact have three steps: low, medium and high.
- A low chance with a high impact is a medium risk.
- Only a high risk must have a next step.
- The other choices are in `specs/risk-log.md`.

**Unfinished:** the table can't be sorted. "Highest risks first" shows the risks in order under it.

## Milestone 28: RACI checker

**Preview:** https://analyst-workbench-git-milestone-28-chadwambles.vercel.app/tools/raci-checker/sample

**Tests:** `npm run milestone` passed for commit `7e21f14`, in 24 minutes.

- Logic tests: 6,611 passed, 0 failed, 2 skipped.
- Browser tests: 17,884 passed, 0 failed, 917 skipped, in Chromium, Firefox and WebKit.
- Accessibility checks: 759. Picture tests: 98. No criterion without a test.
- [The run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51776789268)

**Mutation score:** 94 percent. The shared engine has 94.

**Bugs found and fixed before it was done**

- Reviewer: 4 real problems and 3 small ones, all fixed.
- Breaker: 5 faults, of which 4 are fixed. The fifth is under "Unfinished".
- Reader: 39 suggested wordings, worked in.

**A test expects something else than spec-tester wrote:** the status after importing a CSV with a comma in the name of a role.

**Decisions to confirm**

- The page says "Does it" and "Answers for it", and not "Responsible" and "Accountable". People mix those two up.
- Nobody answering for a task can't be kept with a reason. Two people answering for it can.
- "Nearly everything" is more than 80 percent, from 5 tasks on.
- When a role gets another name, the tasks keep the old one, and the tool asks about it.
- The other choices are in `specs/raci-checker.md`.

**Unfinished:** "Answers for 5 of the 5 tasks" counts only the tasks where someone answers. In a chart of 8 tasks, that can look odd.

## Milestone 29: story map

**Preview:** https://analyst-workbench-git-milestone-29-chadwambles.vercel.app/tools/story-map/sample

**Tests:** `npm run milestone` passed for commit `388bd93`, in 26 minutes.

- Logic tests: 6,728 passed, 0 failed, 2 skipped.
- Browser tests: 18,526 passed, 0 failed, 950 skipped, in Chromium, Firefox and WebKit.
- Accessibility checks: 789. Picture tests: 102. No criterion without a test.
- [The run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51794085428)

**Mutation score:** 96.5 percent. The shared engine has 93.8.

**Bugs found and fixed before it was done**

- Reviewer: 3 real problems and 3 small ones, all fixed.
- Breaker: 4 faults, of which 3 are fixed. The fourth is under "Unfinished".
- Reader: 31 suggested wordings, worked in.

**A test expects something else than spec-tester wrote:** the reason of an activity also counts for its steps. "Find a tool" now finds three tools for "story".

**Also in this milestone**

- The release forecaster's guide showed its three steps as one paragraph. They are a list now.
- The random test of the KPI cards failed about once in 15,000 files. No work was lost. The tool writes ".5" as "0.5" on purpose, and the test didn't know that. After the fix, 800,000 random files came back right.
- One browser test gives Firefox 15 seconds, not 5, to open a dictionary with 500 terms. It took too long once on a slow computer at GitHub. Here it takes 3 seconds.

**Decisions to confirm**

- Stories are moved with dropdowns and "Place", not by dragging.
- A first release works from start to finish when every activity has a story in it. Not every step needs one.
- An activity can be left out with a reason, such as "People pay at the desk for now".
- The other choices are in `specs/story-map.md`.

**Unfinished:** on a phone, choosing a story in the map can scroll the table sideways.

**Found by the first full run at GitHub:** the map of the first sample has six steps, and its table scrolled at 1280px, where every table should fit. The columns are narrower now, and the sample has five steps. A map with six or more steps scrolls inside its own box, as the spec says. No test was changed for this.

**It took more than one full run.** Besides the map, two things at GitHub got in the way. No tool was at fault.

- Ubuntu's server was so slow that two machines spent half an hour on setup and were cut off. The setup now stops after 5 minutes and tries again. The same slowness cost milestone 26 a run.
- The test of a story map with 200 stories ran out of time in Firefox, here and again in milestone 31. The map itself opens in under a second. It has 40,000 choices in its "Place" dropdowns, and the test program needs seconds to look through them at each step. That test now gets up to a minute for each step. What it expects is the same. A slow phone may feel this too. A lighter "Place" dropdown would help, but I didn't build one, because it has to be tried on a real iPhone.

## Milestone 30: outcome roadmap

**Preview:** https://analyst-workbench-git-milestone-30-chadwambles.vercel.app/tools/outcome-roadmap/sample

**Tests:** `npm run milestone` passed for commit `2d6d2e3`, in 1 minutes.

- Logic tests: 7,009 passed, 0 failed, 2 skipped.
- Browser tests: 19,159 passed, 0 failed, 983 skipped, in Chromium, Firefox and WebKit.
- Accessibility checks: 819. Picture tests: 106. No criterion without a test.
- [The run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51797339851)

**Mutation score:** 96 percent. The shared engine has 93.8.

**Bugs found and fixed before it was done**

- Reviewer: 3 real problems and 3 small ones, all fixed.
- Breaker: nothing broke. Four ideas for the rules came out of it.
- Reader: 39 suggested wordings, worked in.

**A test expects something else than spec-tester wrote:** some messages, dates and numbers that count as a way to see the result, and where the focus goes in AC-22.

**Decisions to confirm**

- More than three items under "Now" is too much, unless there is a reason.
- A way to see the result needs a number, or a reason.
- A date under "Later" needs a reason, such as a law that starts on a day.
- The other choices are in `specs/outcome-roadmap.md`.

**Unfinished:** nothing.

The tests at GitHub had passed when my connection dropped. I started the script again, and it used that run. That is why it says 1 minute.

## Milestone 31: release notes writer

**Preview:** https://analyst-workbench-git-milestone-31-chadwambles.vercel.app/tools/release-notes/sample

**Tests:** `npm run milestone` passed for commit `d4a90f9`, in 28 minutes.

- Logic tests: 7,284 passed, 0 failed, 2 skipped.
- Browser tests: 19,774 passed, 0 failed, 1,016 skipped, in Chromium, Firefox and WebKit.
- Accessibility checks: 849. Picture tests: 110. No criterion without a test.
- [The run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51808890836)

**Mutation score:** 96.5 percent. The shared engine has 93.8.

**Bugs found and fixed before it was done**

- Reviewer: 3 real problems and 3 small ones, all fixed.
- Breaker: 4 faults, all fixed.
- Reader: 29 suggested wordings, worked in.

**A test expects something else than spec-tester wrote:** the counts now include a change that is there twice, and some wording.

**Decisions to confirm**

- The kinds are "New", "Better" and "Fixed", as in the plan. "Changed" would be more usual than "Better". Which one do you want?
- A change nobody notices gets the kind "Not in the notes". It is not deleted.
- Ticket numbers are flagged, not taken out.
- The other choices are in `specs/release-notes.md`.

**Unfinished:** nothing.

It passed in the second full run. The first stopped at the slow test described under milestone 29.

## Milestone 32: survey checker

**Preview:** https://analyst-workbench-git-milestone-32-chadwambles.vercel.app/tools/survey-checker/sample

**Tests:** `npm run milestone` passed for commit `d840648`, in 27 minutes.

- Logic tests: 7,701 passed, 0 failed, 2 skipped.
- Browser tests: 20,362 passed, 0 failed, 1,049 skipped, in Chromium, Firefox and WebKit.
- Accessibility checks: 879. Picture tests: 114. No criterion without a test.
- [The run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51812329473)

**Mutation score:** 93 percent. The shared engine has 93.8.

**Bugs found and fixed before it was done**

- Reviewer and breaker: ranges with units, thousands or "or more years" were read wrongly, and so were scales with words such as "very" and "somewhat". All fixed.
- Reader: the suggested wordings are worked in.

**A test expects something else than spec-tester wrote:** the counts include a question that is there twice or empty, "Choose all that apply" is not two questions, and some wording. The tests of the words that lead are now with the shared list.

**Also in this milestone:** the lists of leading words are shared with the interview planner, in `src/lib/questionWords.js`. A test checks that both tools use them.

**Decisions to confirm**

- "Fair" is in the middle of a scale.
- "Yes, No" without another answer is fine.
- "How satisfied are you?" doesn't lead when the answers have both sides.
- The other choices are in `specs/survey-checker.md`.

**Unfinished:** nothing.

## Milestone 33: join checker

**Preview:** https://analyst-workbench-git-milestone-33-chadwambles.vercel.app/tools/join-checker/sample

**Tests:** `npm run milestone` passed for commit `9983145`, in 25 minutes.

- Logic tests: 8,025 passed, 0 failed, 2 skipped.
- Browser tests: 20,968 passed, 0 failed, 1,082 skipped, in Chromium, Firefox and WebKit.
- Accessibility checks: 909. Picture tests: 118. No criterion without a test.
- [The run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51815798427)

**Mutation score:** 96.3 percent. The shared engine has 93.8.

**Bugs found and fixed before it was done**

- Reviewer: 2 that had to be fixed, 6 real problems and 2 small ones. The worst: a filter on the second table turns a left join into an inner join, and the tool didn't say so in every case.
- Breaker: 7 faults, all worked in.
- Reader: 37 suggested wordings, worked in.

**A test expects something else than spec-tester wrote:** the first queries already show while a question is open, there is a row for what a filter takes out, empty links are counted for each column, and some names of columns.

**Decisions to confirm**

- Only left and inner joins.
- Columns are written as `a.name` and `b.name`. The tool never guesses.
- The tool says in words how to fix a join. It doesn't rewrite the query.
- The other choices are in `specs/join-checker.md`.

**Unfinished:** the SQL was run on PostgreSQL only. SQL Server and MySQL are not tried on a real database.

## Milestone 34: metric tree

**Preview:** https://analyst-workbench-git-milestone-34-chadwambles.vercel.app/tools/metric-tree/sample

**Tests:** `npm run milestone` passed for commit `829412f`, in 36 minutes.

- Logic tests: 8,317 passed, 0 failed, 2 skipped.
- Browser tests: 21,601 passed, 0 failed, 1,115 skipped, in Chromium, Firefox and WebKit.
- Accessibility checks: 939. Picture tests: 122. No criterion without a test.
- [The run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51818880074)

**Mutation score:** 94.9 percent. The shared engine has 93.8.

**Bugs found and fixed before it was done**

- Reviewer: 2 that had to be fixed. Rounded numbers made a right sum look wrong, and 0.1 + 0.2 - 0.3 was "100% off". Also 3 real problems and 4 small ones, all fixed.
- Breaker: long numbers were shown rounded, and a long value ran out of its box in the picture. Both fixed.
- Reader: 35 suggested wordings, worked in.

**A test expects something else than spec-tester wrote:** typed numbers are never rounded, a number with one part has a line of its own, and some wording.

**Decisions to confirm**

- A sum can be 1 percent off, and the tool says how much it is. More needs a reason.
- Only the numbers at the end of a branch need a source and an answer to "Can you change it?".
- A part belongs to one number only.
- The other choices are in `specs/metric-tree.md`.

**Unfinished:** one reason closes everything about a part, also something found later. The reason stays in sight beside it.

## Milestone 35: chart chooser

**Preview:** https://analyst-workbench-git-milestone-35-chadwambles.vercel.app/tools/chart-chooser/sample

**Tests:** `npm run milestone` passed for commit `7c53396`, in 28 minutes.

- Logic tests: 8,637 passed, 0 failed, 2 skipped.
- Browser tests: 22,198 passed, 0 failed, 1,148 skipped, in Chromium, Firefox and WebKit.
- Accessibility checks: 969. Picture tests: 126. No criterion without a test.
- [The run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51823319918)

**Mutation score:** 98.9 percent. The shared engine has 93.8.

**Bugs found and fixed before it was done**

- Reviewer and breaker, each on their own, found advice that contradicted itself. The first version of the rules said "Use lines" for 40 lines, and warned about the same lines when you chose them yourself. One date got a chart of change over time. The rules in the draft spec are rewritten, and a test now checks that the first choice never gets a warning.
- Breaker: importing "compare THINGS" and "Compare things" in two rows of one chart was refused. Fixed for every tool that uses the shared engine.
- Reader: 50 suggested wordings, worked in.
- While I rewrote the draft spec, a script of mine cut 9 of its rules. I put them back from a copy before anything was committed.

**A test expects something else than spec-tester wrote:** the rows for the new rules, four more charts to choose from, and the wording.

**Decisions to confirm**

- One chart, never a list.
- Above 30 of anything, the answer is a table or a top ten. That limit is our own.
- A pie only for two or three parts. A warning comes above five slices.
- For change over time, a second number is a line of its own. Next to a target it is not, because it is often the target.
- The other choices are in `specs/chart-chooser.md`.

**Unfinished:** there are no maps. The readout builder's approved spec still says "all 20 tools". It should say 31 when you approve these, and I left it because it is approved.

## Wording: before and after

### shared

| Where | Before | After |
|---|---|---|
| Site | Short reads on doing the work well. Each takes four minutes at most. | Short reads on doing the work well. None takes more than four minutes. |
| Site | List the steps and who does them, and get a swimlane diagram that asks what happens after a no. No account, nothing uploaded. | List the steps and who does them, and get a swimlane diagram that asks what happens when the answer is no. No account, nothing uploaded. |
| Site | Half of the process is what happens when it goes wrong | Half the process is what happens when it goes wrong |
| Site | Who may do what | Who can do what |
| Site | A four-minute read on roles, rights, and why nobody should approve their own work. | A four-minute read on roles, permissions, and why nobody should approve their own work. |
| Site | A four-minute read on why one date is always wrong, and what to say in its place. | A four-minute read on why one date is always wrong, and what to say instead. |
| Site | Cut a user story that is too big into slices that each do something for somebody, and never into layers. Free, and your work stays in your browser. | Cut a user story that is too big into slices that each do something useful for someone, not into layers. Free, and your work stays in your browser. |
| Site | Open a CSV file and get a question for everything odd in it: blanks, duplicates, mixed kinds and outliers. Free, and the file never leaves your browser. | Open a CSV file and get a question for everything odd in it: blanks, duplicates, mixed types and outliers. Free, and the file never leaves your browser. |
| Site | Ask before you repair | Ask before you fix it |
| Site | A four-minute read on what to look for in a CSV file, and why to ask the owner before you repair it. | A four-minute read on what to look for in a CSV file, and why to ask the owner before you fix it. |
| Site | Map the fields of an old system to a new one. Finds required fields without a source, text that is cut, and codes without a match. Free and private. | Map the fields of an old system to a new one. Finds required fields with no source, text that gets cut off, and codes with no match. Free and private. |
| Site | A four-minute read on what goes wrong when data moves to a new system, and the round through the old fields that finds it. | A four-minute read on what goes wrong when data moves to a new system, and the second pass that finds it. |
| Site | Try the field mapping with 13 sample mappings already in it. Change anything you like. Nothing is uploaded. | Try field mapping with 13 sample mappings already in it. Change anything you like. Nothing is uploaded. |
| Site | A four-minute read on guessing in ranges, finding the one number that decides, and what doing nothing costs. | A four-minute read on guessing in ranges, finding the one number that decides it, and what doing nothing costs. |
| Site | Try the business case with 14 sample cases already in it. Change anything you like. Nothing is uploaded. | Try the business case tool with 14 sample cases already in it. Change anything you like. Nothing is uploaded. |
| Site | Plan questions for a stakeholder from what you need to learn. Finds leading questions, two in one, and "would you use it". Free and private. | Plan questions for a stakeholder from what you need to learn. Finds leading questions, two questions in one, and "would you use it". Free and private. |
| Site | Short reads on doing analyst work well. Each takes four minutes at most. | Short reads on doing analyst work well. None takes more than four minutes. |
| Site | , one on each line | , one per line |
| Site | No tool matches. Try another word, such as story. | No tools match. Try another word, such as story. |
| Site | That is over 1 MB, which is the most. Nothing was added. | That is over the limit of 1 MB. Nothing was added. |
| Site | This is full: {names.limit} {names.items} is the most. | This is full. The limit is {names.limit} {names.items}. |
| Site | No more can be added. {limit} {rows} is the most. | No more can be added. The limit is {limit} {rows}. |
| Site | {long.name} is {long.text.length} characters. The most is {long.limit}. | {long.name} is {long.text.length} characters. The limit is {long.limit}. |
| Site | There are {number} {items}. The most is {limit}. | There are {number} {items}. The limit is {limit}. |
| Site | A column is there more than once. | A column appears more than once. |
| Site | That would make {total} {names.items}. The most is {names.limit}. Nothing was added. | That would make {total} {names.items}. The limit is {names.limit}. Nothing was added. |
| Site | Cut a story that is too big into slices that each do something | Cut a story that is too big into slices that each do something useful |
| Site | Say where each field goes, and find what gets lost on the way | Say where each field goes, and find what gets lost along the way |
| Site | Turn what you need to learn into questions that get a true answer | Turn what you need to learn into questions that get an honest answer |

### access-matrix

| Where | Before | After |
|---|---|---|
| Screen | Who may do what? | Who can do what? |
| Screen | One row for each role and each thing. "N/A" means that nobody ever does it, such as approving a log. | One row for each role and each thing. "N/A" means nobody ever does it, such as approving a log. |
| Screen | Say why they may delete | Say why they can delete |
| Screen | Row {number} has no thing. What is it that they may see or change? | Row {number} has no thing. What can they see or change? |
| Screen | What may {quoted(pair.role)} do with {quoted(pair.thing)}? Nobody has said. | What can {quoted(pair.role)} do with {quoted(pair.thing)}? Nobody has said. |
| Screen | May {role} {action} {thing}? | Can {role} {action} {thing}? |
| Screen | {role} may {action} {thing}, but not see it. Is that right? | {role} can {action} {thing}, but not see it. Is that right? |
| Screen | {role} may {action} {thing} and approve it too. Who checks their work? | {role} can {action} {thing} and approve it too. Who checks their work? |
| Screen | Why may {role} delete {thing}? What if it is a mistake? | Why can {role} delete {thing}? What if it is a mistake? |
| Screen | Nobody may {action} {quoted(thing)}. Who can, or does it never happen? | Nobody can {action} {quoted(thing)}. Who should, or does it never happen? |
| Screen | The tool can't see if an answer is right. Ask the person who owns the data. | The tool can't tell if an answer is right. Ask the person who owns the data. |
| Guide | # Who may do what | # Who can do what |
| Guide | It is a list of roles and things. For each pair it answers five questions. May this role: | It is a list of roles and things. For each pair it answers five questions. Can this role: |
| Guide | Each answer is "Yes", "No" or "N/A". "N/A" means that it never happens with this thing, for anybody. Nobody approves a log. | Each answer is "Yes", "No" or "N/A". "N/A" means it never happens with this thing. Nobody approves a log. |
| Guide | A shop has clerks, managers and auditors. They work with invoices. | A company has clerks, managers and auditors. They work with invoices. |
| Guide | - A clerk may see, create and change an invoice. | - A clerk can see, create and change an invoice. |
| Guide | - A manager may see and approve it, and delete one that was never sent. | - A manager can see and approve it, and delete one that was never sent. |
| Guide | - An auditor may only see it. | - An auditor can only see it. |
| Guide | "Kim approves the invoices" is true until Kim is on vacation. Write what Kim is when doing that: "Manager". | "Kim approves the invoices" is true until Kim is on vacation. Write the role Kim has when doing that: "Manager". |
| Guide | One person can have two roles. Then look at both rows together. A clerk who is also a manager can approve their own work, even though neither row says so. | One person can have two roles. If so, look at both rows together. A clerk who is also a manager can approve their own work, even though neither row says so. |
| Guide | Sometimes it is right. In a bakery with one owner, nobody else is there. Then write that under "Why", so the next person knows that it was a choice. | Sometimes it is right. In a bakery with one owner, there is nobody else. Write that under "Why", so the next person knows it was a choice. |
| Guide | Delete is the only one of the five that can't be taken back. So the tool asks for a reason each time. Good reasons are small: "Only a draft of their own" or "Only one that was never sent". | Delete is the only one of the five that can't be undone. So the tool asks for a reason each time. Good reasons are narrow: "Only their own drafts" or "Only if it was never sent". |
| Guide | If you can't think of a reason, the answer is often "No", with a status such as "Canceled" in its place. | If you can't think of a reason, the answer is often "No", with a status such as "Canceled" instead. |
| Guide | A permit has to be approved, and every role has "No". That happens when each person thinks that somebody else does it. Find who, or say "N/A" if it never happens. | A permit has to be approved, and every role has "No". That happens when everyone thinks someone else does it. Find who, or say "N/A" if it never happens. |
| Guide | Look at "The whole matrix" with the person who owns the data. Go through it one thing at a time, and read each cell out loud as a sentence: "A clerk may not delete a supplier." | Go over "The whole matrix" with the person who owns the data. Take it one thing at a time, and read each cell out loud as a sentence: "A clerk can't delete a supplier." |
| Guide | Excel changes some text when it opens a CSV file, such as "1-2" to a date. The tool protects text like that with an apostrophe in front, and import takes it off again. Leave it there. | Excel changes some text when it opens a CSV file. For example, "1-2" becomes a date. The tool protects text like that with an apostrophe in front, and import takes it off again. Leave the apostrophe there. |
| Sample | why Only one that was never sent | why Only if it was never sent |
| Sample | why Only one without invoices | why Only if it has no invoices |
| Sample | why Only a draft of their own | why Only their own drafts |
| Sample | title Online shop | title Online store |
| Skill | You turn my notes into a table that says what each role may do with each thing in a system. A matrix is ready when every role has an answer for every thing, every action has somebody who can do it, and nobody approves their own work without a reason. | You turn my notes into a table that says what each role can do with each thing in a system. A matrix is ready when every role has an answer for every thing, every action has someone who can do it, and nobody approves their own work without a reason. |
| Skill | 5. Say for each action whether that role may do it. Leave the cell empty when my notes don't say it. | 5. Say for each action whether that role can do it. Leave the cell empty when my notes don't say it. |
| Skill | - When a role may delete something, write my reason under "Why", or ask for it. | - When a role can delete something, write my reason under "Why", or ask for it. |
| Skill | - Two rows are never about the same role and the same thing. | - Never write two rows for the same role and thing. |
| Skill | - A role and a thing have 60 characters at most, "why" 200 and a title 80. A matrix has 200 rows at most. | - Keep a role and a thing to 60 characters, "why" to 200 and a title to 80. A matrix can have up to 200 rows. |
| Skill | ## Holiday planner | ## Time off planner |
| Skill | 1. Give the matrix a status. Use the first one that fits: Add a row, Name the role and the thing, Say it once, Cover every role, Decide every action, Let them see it, Check who approves, Say why they may delete, Find who can do it, Ready. | 1. Give the matrix a status. Use the first one that fits: Add a row, Name the role and the thing, Say it once, Cover every role, Decide every action, Let them see it, Check who approves, Say why they can delete, Find who can do it, Ready. |
| Skill | 2. Ask one question for each empty cell, such as "May a clerk delete an invoice?". Start with approve and delete, because a mistake there costs the most. | 2. Ask one question for each empty cell, such as "Can a clerk delete an invoice?". Start with approve and delete, because a mistake there costs the most. |
| Template | "matrix" can have 80 characters at most. | "matrix" can be up to 80 characters. |
| Template | "role" can have 60 characters at most. | "role" can be up to 60 characters. |
| Template | "thing" can have 60 characters at most. | "thing" can be up to 60 characters. |
| Template | "why" can have 200 characters at most. | "why" can be up to 200 characters. |
| Template | 6. Write under "why" when a role may delete something. | 6. Write under "why" when a role can delete something. |
| Template | Nobody can delete an invoice here. Is that right, or did somebody forget? The tool asks that. | Nobody can delete an invoice here. Is that right, or did someone forget? The tool asks about that. |

### business-case

| Where | Before | After |
|---|---|---|
| Screen | Put a low, a likely and a high number on what a plan costs and brings. The tool shows when it pays back, and which guess changes the answer most. | Give a low, a likely and a high number for what a plan costs and what it brings in. The tool shows when it pays back, and which guess changes the answer most. |
| Screen | All in the same currency. Low and high are what you would be surprised to go under or over. | Use one currency. Low and high are the numbers you would be surprised to go below or above. |
| Screen | Write each saving once: as a benefit, or as a cost of doing nothing that ends. What you pay each month counts from the month it works. If you pay it sooner, add that part as a cost once. | List each saving once: as a benefit, or as a cost of doing nothing that goes away. What you pay each month counts from the month it works. If you start paying sooner, add that part as a one-time cost. |
| Screen | It works after {Number(digits)} months, and you look {yearsWords(years)} ahead. Nothing would come back. | It works after {Number(digits)} months, but you only look {yearsWords(years)} ahead. You would get nothing back. |
| Screen | "{digits}" is no number of months. Write it like 6. | "{digits}" isn't a number of months. Write it like 6. |
| Screen | "{text}" has too many digits. Use two after the period, such as 12.50. | "{text}" has too many digits. Use up to two after the decimal point, such as 12.50. |
| Screen | "{text}" is no amount. Write it like 1500 or 12.50. | "{text}" isn't an amount. Write it like 1500 or 12.50. |
| Screen | How many months until it works? Write 0 if it works at once. | How many months until it works? Write 0 if it works right away. |
| Screen | In "{amount.name.trim()}" the {words}. | In "{amount.name.trim()}", the {words}. |
| Screen | low number is more than the likely one | low number is higher than the likely one |
| Screen | likely number is more than the high one | likely number is higher than the high one |
| Screen | What does it bring, or what does doing nothing cost? | What does it bring in, or what does doing nothing cost? |
| Screen | Where does "{amounts[noSource].name.trim()}" come from? A guess is fine, if you say whose. | Where does "{amounts[noSource].name.trim()}" come from? A guess is fine, as long as you say whose it is. |
| Screen | In the likely case it does not pay back in {yearsWords(years)}. Is there another reason to do it? | In the likely case, it doesn't pay back in {yearsWords(years)}. Is there another reason to do it? |
| Screen | At once | Right away |
| Screen | Between them | Difference |
| Guide | A business case says: "This saves 43,750 a year." Everybody nods, because a number like that must have been worked out. | A business case says: "This saves 43,750 a year." Everyone nods, because surely someone did the math. |
| Guide | Then somebody asks where it comes from. It turns out to be 25 hours a week, times 35, times 50 weeks. And the 25 hours? "That's what we thought it would be." | Then someone asks where it comes from. It turns out to be 25 hours a week, times 35, times 50 weeks. And the 25 hours? "That's what we thought it would be." |
| Guide | If it is 10 hours, the plan loses money. The whole case hangs on that one guess, and it was not in the slides. | If it is 10 hours, the plan loses money. The whole case hangs on that one guess, and it wasn't on the slides. |
| Guide | Ask for each amount: how low can it be, what is likely, and how high can it be? | For each amount, ask: how low could it be, what is likely, and how high could it be? |
| Guide | People find this easier than one number. "Between 10 and 30 hours, probably 20" is honest. "25" sounds exact, and nobody dares to ask. | People find this easier than one number. "Between 10 and 30 hours, probably 20" is honest. "25" sounds exact, and nobody questions it. |
| Guide | Add who says so. "Quote of 3 May" is a source. "A guess of the front desk" is one too. It tells the reader how much to trust it, and who to ask. | Add who says so. "Quote from May 3" is a source. So is "The front desk's guess". It tells the reader how much to trust the number, and who to ask. |
| Guide | Most cases compare a plan with zero. But if nobody does anything, the old contract goes on, and so do the calls and the mistakes. Write down what that costs, with the kind "Cost of doing nothing". Only write what your plan would end. A cost that goes on either way changes nothing. | Most cases compare a plan with zero. But if nobody does anything, the old contract goes on, and so do the calls and the mistakes. Write down what that costs, with the kind "Cost of doing nothing". Only list what your plan would end. A cost you pay either way changes nothing. |
| Guide | It works the other way too. If doing nothing costs nothing, then the plan has to be worth it by itself. | It works the other way too. If doing nothing costs nothing, then the plan has to be worth it on its own. |
| Guide | - **The hours of your own people.** They are not free because they are paid already. | - **Your own people's time.** It isn't free just because you already pay them. |
| Guide | - **The months before it works.** It brings nothing until it is there. The tool counts what you pay each month from the moment it works. If you pay for the license sooner, add those months as a cost once. | - **The months before it works.** It brings in nothing until it is up and running. The tool counts what you pay each month from the moment it works. If you pay for the license sooner, add those months as a one-time cost. |
| Guide | - **What it costs afterwards.** Somebody has to look after it, every month. | - **What it costs afterward.** Someone has to maintain it, every month. |
| Guide | That is a good result. It cost you an hour, and not a year. | That is a good result. It cost you an hour, not a year. |
| Guide | Sometimes there is another reason, such as a law or the safety of people. Write that down as the reason, instead of making the numbers fit. | Sometimes there is another reason, such as a law or people's safety. Write that down as the reason, instead of making the numbers fit. |
| Guide | It leaves out interest and taxes, and money later counts the same as money now. That makes a plan look better than it is, and more so the further you look ahead. When the result is close to zero or the plan is large, ask somebody from finance. | It leaves out interest and taxes, and money later counts the same as money now. That makes a plan look better than it is, especially over many years. When the result is close to zero or the plan is large, ask someone in finance. |
| Guide | "Worst" means that every amount goes wrong at once, and "best" that every amount goes right. Neither is likely. A delay is not part of it, and plans are often late. Put a few more months under "Months until it works", and see if it still pays back. | "Worst" means that every amount goes wrong at once, and "best" that every amount goes right. Neither is likely. It doesn't include a delay, and plans often run late. Add a few months under "Months until it works", and see if it still pays back. |
| Sample | source Quote of 3 May | source Quote from May 3 |
| Sample | source Guess of the front desk | source The front desk's guess |
| Sample | source Guess of the clinic manager | source The clinic manager's guess |
| Sample | source Invoice of March | source March invoice |
| Sample | title Parcel lockers at the station | title Package lockers at the station |
| Sample | what Customers pick up parcels day and night | what Customers pick up packages day and night |
| Sample | nothing We keep the shop open until nine | nothing We keep the store open until nine |
| Sample | name Rent of the spot | name Rent for the space |
| Sample | source Payroll of last year | source Last year's payroll |
| Sample | source Guess of the shop manager | source The store manager's guess |
| Sample | what Members change their contract themselves | what Members update their own contracts |
| Sample | nothing We break the law from January on | nothing We break the law starting in January |
| Sample | reason The law asks for it, and patients can trust us | reason The law requires it, and patients can trust us |
| Sample | source Guess of the IT team | source The IT team's guess |
| Sample | source Invoice of the data center | source Data center invoice |
| Sample | nothing We say no to 20 orders a week | nothing We turn down 20 orders a week |
| Sample | source Meter of the old oven | source Meter on the old oven |
| Sample | nothing Rental stays by key | nothing People still rent with a key |
| Sample | source Guess of the owner | source The owner's guess |
| Sample | title Water meters that report by themselves | title Smart water meters |
| Sample | source Tender | source Bid |
| Sample | name Reading rounds | name Meter reading trips |
| Sample | nothing Children bring cash | nothing Kids bring cash |
| Sample | title Tennis club canteen | title Tennis club snack bar |
| Skill | - what it brings, once and each month or year | - what it brings in, once and each month or year |
| Skill | - Ask me for a low, a likely and a high number, and where each one comes from. "A guess of the front desk" is a source. "Industry average" is not, unless I tell you which. | - Ask me for a low, a likely and a high number, and where each one comes from. "The front desk's guess" is a source. "Industry average" is not, unless I tell you which. |
| Skill | - Ask what I pay before it works, such as a license. That part is a cost once. | - Ask what I pay before it works, such as a license. That part is a one-time cost. |
| Skill | - Ask what happens if it is some months late, and say if it still pays back then. | - Ask what happens if it runs a few months late, and say if it still pays back. |
| Skill | - Don't leave out the hours of my own people. Ask who does the work. | - Don't leave out my own people's time. Ask who does the work. |
| Skill | - A name has 80 characters at most. What you want, doing nothing, another reason and a source have 200. | - Keep a name to 80 characters. Keep what I want, doing nothing, another reason and a source to 200. |
| Skill | - A cost that comes once counts at the start. Everything else counts from the month after "Months until it works". | - A one-time cost counts at the start. Everything else counts from the month after "Months until it works". |
| Skill | - A cost of doing nothing each month or year counts every month if I do nothing, and until it works if I do it. One that comes once counts only if I do nothing, in the first month in which the plan would work. | - A cost of doing nothing each month or year counts every month if I do nothing, and until it works if I do it. A one-time one counts only if I do nothing, in the first month in which the plan would work. |
| Skill | - The difference is what doing it brings, compared with doing nothing. Money later counts the same as money now. | - The difference is what I gain by doing it, compared with doing nothing. Money later counts the same as money now. |
| Skill | - To find the guess that matters most, take one amount at its low and at its high, with all others likely. Look at how far the two results are apart, and if one is below zero and the other is not. | - To find the guess that matters most, take one amount at its low and at its high, with all others likely. Look at how far apart the two results are, and if one is below zero and the other is not. |
| Skill | - It pays back after the first month from which the difference so far is zero or more, and stays so. When that is so from the start, write "At once". When it is never so, write "Not in 3 years", with the years I look ahead. | - It pays back after the first month when the difference so far is zero or more and stays that way. If that is true from the start, write "Right away". If it never is, write "Not in 3 years", with the years I look ahead. |
| Skill | \| Building it \| Cost \| Once \| 14000 \| 18000 \| 26000 \| Quote of 3 May \| | \| Building it \| Cost \| Once \| 14000 \| 18000 \| 26000 \| Quote from May 3 \| |
| Skill | \| Phone contract \| Cost of doing nothing \| Each month \| 300 \| 400 \| 500 \| Invoice of March \| | \| Phone contract \| Cost of doing nothing \| Each month \| 300 \| 400 \| 500 \| March invoice \| |
| Skill | \| A number is missing or not right \| Fix a number \| | \| A number is missing or wrong \| Fix a number \| |
| Template | "case" can have 80 characters at most. | "case" can be up to 80 characters. |
| Template | "what you want" can have 200 characters at most. | "what you want" can be up to 200 characters. |
| Template | "if you do nothing" can have 200 characters at most. | "if you do nothing" can be up to 200 characters. |
| Template | "months until it works" can have 10 characters at most. | "months until it works" can be up to 10 characters. |
| Template | "another reason" can have 200 characters at most. | "another reason" can be up to 200 characters. |
| Template | "amount" can have 80 characters at most. | "amount" can be up to 80 characters. |
| Template | "low" can have 15 characters at most. | "low" can be up to 15 characters. |
| Template | "likely" can have 15 characters at most. | "likely" can be up to 15 characters. |
| Template | "high" can have 15 characters at most. | "high" can be up to 15 characters. |
| Template | "source" can have 200 characters at most. | "source" can be up to 200 characters. |
| Template | 4. Then write what it brings, and what doing nothing costs. | 4. Then write what it brings in, and what doing nothing costs. |
| Template | 6. Say where each one comes from. A guess is fine, if you say whose. | 6. Say where each one comes from. A guess is fine, as long as you say whose it is. |
| Template | Quote of 3 May | Quote from May 3 |
| Template | Invoice of March | March invoice |
| Template | 3. Open the Business case, choose "Import cases" and pick that file. | 3. Open the business case tool, choose "Import cases" and pick that file. |

### csv-inspector

| Where | Before | After |
|---|---|---|
| Screen | Different kinds are mixed: {listWords(parts)}. | Different kinds of values are mixed: {listWords(parts)}. |
| Screen | Some dates have the day first and some the month, such as {example(first.day.text)} in row {count(first.day.row)} and {example(first.month.text)} in row {count(first.month.row)}. | Some dates put the day first and others the month, such as {example(first.day.text)} in row {count(first.day.row)} and {example(first.month.text)} in row {count(first.month.row)}. |
| Screen | Some texts differ only in capitals or spaces, such as {quoted(alike[0])} and {quoted(alike[1])}. | Some values differ only in capital letters or spaces, such as {quoted(alike[0])} and {quoted(alike[1])}. |
| Screen | Nearly every value is there once, but {count(back.length)} {back.length === 1 ? 'comes' : 'come'} back, such as {quoted(text)} in rows {count(row)} and {count(second)}. | Nearly every value appears once, but {count(back.length)} {back.length === 1 ? 'repeats' : 'repeat'}, such as {quoted(text)} in rows {count(row)} and {count(second)}. |
| Screen | Should each one be there only once? | Should each one appear only once? |
| Screen | Only this and the questions are saved, and not the file. | Only this table and the questions are saved, not the file. |
| Screen | For inspections, not for the file to look into. Paste text from "Copy as Markdown", or from an AI agent that used the instructions. | This is for inspections, not for the file you want to check. Paste text from "Copy as Markdown", or from an AI agent that used the instructions. |
| Screen | What is odd in this file? | What looks odd in this file? |
| Screen | Open a CSV and see blanks, duplicates, mixed kinds, odd dates and numbers that stand out. The tool turns each one into a question for the owner of the data. The file never leaves your browser. | Open a CSV and see blanks, duplicates, mixed types, odd dates and numbers that stand out. The tool turns each one into a question for the owner of the data. The file never leaves your browser. |
| Screen | a file to be checked | a file to check |
| Screen | Without it, nobody can say if a row is there twice. | Without it, nobody can tell if a row is a duplicate. |
| Screen | What the tool found odd, and what you want to know yourself. | What the tool flagged, and anything else you want to know. |
| Screen | A double quote in row {count(unclosed)} is never closed, so all that comes after it is in one cell. | A double quote in row {count(unclosed)} is never closed, so everything after it is in one cell. |
| Screen | Does a text with a comma miss its quotes? | Is a value with a comma missing its quotes? |
| Screen | Which file do you want to look into? It stays on this device. | Which file do you want to check? It stays on this device. |
| Screen | What is one row in this file: an order, a line of an order, or something else? | What is one row in this file: an order, one line of an order, or something else? |
| Screen | Orders of May | May orders |
| Screen | To ask the owner | Questions for the owner |
| Guide | # Ask before you repair | # Ask before you fix it |
| Guide | Somebody sends you a file. You open it, and in the column with prices one cell says "abc". You make it 0, because the sum has to work. | Someone sends you a file. You open it, and one cell in the price column says "abc". You change it to 0, so the total works. |
| Guide | Now the average is wrong, and nobody knows why. The cell was wrong in a way that everybody could see. You made it wrong in a way that nobody can. | Now the average is wrong, and nobody knows why. The cell was wrong in a way that everyone could see. Now it's wrong in a way that nobody can. |
| Guide | You see an empty cell. It can mean that nobody knows, that there is nothing, or that somebody forgot. Those are three different things, and the file doesn't say which. | You see an empty cell. It can mean that nobody knows, that there is nothing, or that someone forgot. Those are three different things, and the file doesn't say which. |
| Guide | - **Words for empty.** Is "n/a" the same as empty, or did somebody choose it? | - **Words for empty.** Is "n/a" the same as empty, or did someone choose it? |
| Guide | - **Words among numbers.** "12 pcs" and "abc" break every sum. | - **Words among numbers.** "12 pcs" and "abc" break every total. |
| Guide | - **1 January 1900.** Nobody was born then. It is what a program writes when it has no date. | - **January 1, 1900.** Nobody was born then. It is what a program writes when it has no date. |
| Guide | - **A number far from the others.** A big customer, or a slip of the finger? | - **A number far from the others.** A big customer, or a typo? |
| Guide | It is the first question to ask, and the one people forget. "One order" or "one line of an order" makes the difference between 340 sales and 1,200. | It is the first question to ask, and the one people forget. "One order" or "one line of an order" is the difference between 340 sales and 1,200. |
| Guide | It reads the file on your device, up to 10 MB and 100,000 rows, and makes a question of everything odd. Copy the questions and send them to the owner. Then write down the answers. | It reads the file on your device, up to 10 MB and 100,000 rows, and turns everything odd into a question. Copy the questions and send them to the owner. Then write down the answers. |
| Guide | The file itself is not saved, and it goes nowhere. What is kept are the names of the columns with their counts, and the questions. The names come from the first row, also when that row is data. A question can name a value from the file as an example, and so can the lowest and highest. Think of that before you share an inspection. | The file itself is not saved, and it never leaves your device. The tool keeps only the column names, their counts and the questions. The names come from the first row, even when that row is data. A question can quote a value from the file as an example, and the lowest and highest are real values too. Keep that in mind before you share an inspection. |
| Guide | "Ready" means that every question has an answer. It doesn't mean that the file is good. The tool knows some kinds of odd, and not all. | "Ready" means that every question has an answer. It doesn't mean that the file is good. The tool catches some odd things, not all of them. |
| Guide | To add inspections to what is already there, use "Import inspections". It takes the file from "Download CSV" or the text from "Copy as Markdown". It is not for the file that you want to look into. For that, there is "Open a CSV file". | To add inspections to what is already there, use "Import inspections". It takes the file from "Download CSV" or the text from "Copy as Markdown". It is not for the file you want to check. For that, use "Open a CSV file". |
| Sample | found Nearly every value is there once, but 1 comes back, such as "1007" in rows 8 and 20. | found Nearly every value appears once, but 1 repeats, such as "1007" in rows 8 and 20. |
| Sample | found 1 of 340 values is no number, such as "gift" in row 12. | found 1 of 340 values isn't a number, such as "gift" in row 12. |
| Sample | found Some texts differ only in capitals or spaces, such as "Paid" and "paid". | found Some values differ only in capital letters or spaces, such as "Paid" and "paid". |
| Sample | found Some texts differ only in capitals or spaces, such as "Utrecht" and "utrecht". | found Some values differ only in capital letters or spaces, such as "Boston" and "boston". |
| Sample | answer It was read by phone, and nobody noted the day | answer It was read over the phone, and nobody wrote down the day |
| Sample | title Course sign-ups | title Class sign-ups |
| Sample | name Name of course | name Class name |
| Sample | title Stock count | title Inventory count |
| Sample | found 1 of 80 values is no number, such as "12 pcs" in row 14. | found 1 of 80 values isn't a number, such as "12 pcs" in row 14. |
| Sample | found Some dates have the day first and some the month, such as 14/6/2027 in row 3 and 6/13/2027 in row 2. | found Some dates put the day first and others the month, such as 14/6/2027 in row 3 and 6/13/2027 in row 2. |
| Sample | found Different kinds are mixed: 26 numbers and 14 texts. | found Different kinds of values are mixed: 26 numbers and 14 texts. |
| Sample | about Remarks | about Notes |
| Sample | title Parcel weights | title Package weights |
| Sample | one one parcel | one one package |
| Sample | name Parcel | name Package |
| Skill | description: Looks into a CSV file and turns everything odd in it into questions for the person who owns the data, such as blanks, duplicates, mixed kinds, odd dates and outliers. Use before data is used or moved. | description: Checks a CSV file and turns everything odd in it into questions for the person who owns the data, such as blanks, duplicates, mixed types, odd dates and outliers. Use before data is used or moved. |
| Skill | You look into a CSV file for me and name what is odd in it, as questions for the person who owns the data. You don't repair anything. A wrong repair is worse than a question. | You check a CSV file for me and point out what is odd in it, as questions for the person who owns the data. You don't fix anything. A wrong fix is worse than a question. |
| Skill | 2. Read the whole file with code if you can. If you can only see a part of it, say how many rows you saw. | 2. Read the whole file with code if you can. If you can only see part of it, say how many rows you saw. |
| Skill | 3. Ask what one row is: an order, a line of an order, or something else. | 3. Ask what one row is: an order, one line of an order, or something else. |
| Skill | - headings that are missing, or there twice | - headings that are missing or appear twice |
| Skill | - texts that differ only in capitals or spaces | - values that differ only in capital letters or spaces |
| Skill | - a number that should be there once and comes back | - a number that should appear once but repeats |
| Skill | - Never repair a value. Don't give me a changed file. | - Never fix a value. Don't give me a changed file. |
| Skill | - Say in which row each odd thing is. The first row under the headings is row 2. | - Say which row each odd thing is in. The first row under the headings is row 2. |
| Skill | - Count, and don't estimate. If you can't count, say so. | - Count. Don't estimate. If you can't count, say so. |
| Skill | - Columns, "One row is" and "About" have 80 characters at most. "Found", a question and an answer have 200. "Lowest" and "Highest" have 40. | - Keep columns, "One row is" and "About" to 80 characters. Keep "Found", a question and an answer to 200, and "Lowest" and "Highest" to 40. |
| Skill | ## Orders of May | ## May orders |
| Skill | \| Price \| 3 of 340 values are no number, such as "gift" in row 12. \| What should they be? \| They are gifts, so 0 \| | \| Price \| 3 of 340 values aren't numbers, such as "gift" in row 12. \| What should they be? \| They are gifts, so 0 \| |
| Skill | - "Kind" is Number, Date, Yes or no, Code, Text, Mixed or None. A code has only digits and can start with a 0, such as a zip code. | - "Kind" is Number, Date, Yes or no, Code, Text, Mixed or None. A code has only digits, but can start with a 0, such as a zip code. |
| Template | "inspection" can have 80 characters at most. | "inspection" can be up to 80 characters. |
| Template | "file" can have 100 characters at most. | "file" can be up to 100 characters. |
| Template | "rows in it" can have 10 characters at most. | "rows in it" can be up to 10 characters. |
| Template | "one row is" can have 80 characters at most. | "one row is" can be up to 80 characters. |
| Template | "about" can have 80 characters at most. | "about" can be up to 80 characters. |
| Template | "found" can have 200 characters at most. | "found" can be up to 200 characters. |
| Template | "question" can have 200 characters at most. | "question" can be up to 200 characters. |
| Template | "answer" can have 200 characters at most. | "answer" can be up to 200 characters. |
| Template | 4. Say in which row of the file it is. | 4. Say which row of the file it is in. |
| Template | 6. Don't repair anything before you have an answer. | 6. Don't fix anything until you have an answer. |
| Template | Orders of May | May orders |
| Template | 1 value is no number: "gift" in row 12 | 1 value isn't a number: "gift" in row 12 |
| Template | The second question is still open. Until somebody answers it, nobody knows if 12 people did not pay, or if somebody forgot. | The second question is still open. Until someone answers it, nobody knows if 12 people did not pay, or if someone forgot. |

### data-profile-queries

| Where | Before | After |
|---|---|---|
| Screen | A table has {COLUMN_LIMIT} columns at most, and this one is full. | This table is full. The limit is {COLUMN_LIMIT} columns. |
| Screen | It has {columns.length} columns. The most is {COLUMN_LIMIT}. | It has {columns.length} columns. The limit is {COLUMN_LIMIT}. |
| Screen | {where} has more than a type: {quote(typeText.trim())}. Put what is allowed, and "Key" or "Required", in a place of its own. | {where} has more than a type: {quote(typeText.trim())}. Put what is allowed, and "Key" or "Required", in its own column. |
| Screen | "{LABELS[part]}:" is there more than once. Put a backslash before the colon of one that is part of the text: {quote(point)} | "{LABELS[part]}:" appears more than once. Put a backslash before the colon of one that is part of the text: {quote(point)} |
| Screen | The name of the table is {read.name.length} characters. The most is {NAME_LIMIT}. | The name of the table is {read.name.length} characters. The limit is {NAME_LIMIT}. |
| Screen | Line {line}: {words} is {column[part].length} characters. The most is {LIMITS[part]}. | Line {line}: {words} is {column[part].length} characters. The limit is {LIMITS[part]}. |
| Screen | That would make {total} columns. The most is {COLUMN_LIMIT}. | That would make {total} columns. The limit is {COLUMN_LIMIT}. |
| Screen | the name has {parts.length} parts. The most is {most}. | the name has {parts.length} parts. The limit is {most}. |
| Guide | Excel changes some text when it opens a CSV file, such as "mar2" to a date. The tool protects text like that with an apostrophe in front, and import takes it off again. Leave it there. | Excel changes some text when it opens a CSV file. For example, "mar2" becomes a date. The tool protects text like that with an apostrophe in front, and import takes it off again. Leave the apostrophe there. |
| Sample | allowed email, phone, shop | allowed email, phone, store |
| Sample | notChecked Customers write what they like | notChecked Customers write whatever they like |
| Skill | You plan how to find out if a table can be trusted. For each column, you say what would be wrong. A column that nothing can be wrong with has no check, so name it instead of hiding it. | You plan how to find out if a table can be trusted. For each column, you say what would be wrong. If nothing could be wrong with a column, it has no check, so name it instead of hiding it. |
| Skill | - A title has 80 characters at most, a column's name 128, "Allowed" 500, "Found in" 330 and a reason 240. A table has 200 columns at most. Never shorten a list of allowed values. If it is too long, leave it out and name it after the code block. | - Keep a title to 80 characters, a column's name to 128, "Allowed" to 500, "Found in" to 330 and a reason to 240. A table can have up to 200 columns. Never shorten a list of allowed values. If it is too long, leave it out and name it after the code block. |
| Skill | - **Text:** words and codes, also codes made of digits, such as a phone number. | - **Text:** words and codes, including codes made of digits, such as a phone number. |

### decision-table

| Where | Before | After |
|---|---|---|
| Screen | "{name}" has the answer "{twice}" twice. | "{name}" lists the answer "{twice}" twice. |
| Screen | There are {count} combinations, and {MOST} is the most. Which condition can have a rule of its own? | There are {count} combinations, and the limit is {MOST}. Which condition could be its own rule? |
| Screen | The tool can't see if an outcome is right. Ask the person who owns the rule. | The tool can't tell if an outcome is right. Ask the person who owns the rule. |
| Screen | Not an answer now: {own} | Not an answer: {own} |
| Screen | Answers of condition {number} | Answers for condition {number} |
| Screen | What does the outcome depend on? Put a comma between the answers, or a semicolon when an answer has a comma in it. | What does the outcome depend on? Separate the answers with commas, or with semicolons if an answer has a comma in it. |
| Screen | "Any" covers every answer of that condition. | "Any" covers every answer for that condition. |
| Screen | {says}, which is not an answer of "{condition.name}" now. | {says}, which is not an answer for "{condition.name}". |
| Guide | "Members get free shipping, and so do orders of 50 dollars or more." Everyone nods. Then a developer asks what a guest pays for an order of 20 dollars. Nobody has said. Until then nobody had noticed. | "Members get free shipping, and so do orders of 50 dollars or more." Everyone nods. Then a developer asks what a guest pays for a 20-dollar order. Nobody has said. Until then nobody had noticed. |
| Guide | The sentence sounded complete. Only the list shows the hole. A developer who finds it on a Friday afternoon will fill it with a guess, and the guess becomes the rule. | The sentence sounded complete. Only the list shows the gap. A developer who finds it on a Friday afternoon will fill it with a guess, and the guess becomes the rule. |
| Guide | A condition is something that changes the outcome. Ask it as a short name: "Member", "Order", "Country". | A condition is something that changes the outcome. Give it a short name: "Member", "Order", "Country". |
| Guide | Leave out what makes no difference. If the day of the week changes nothing, it isn't a condition. Each one you add at least doubles the work, so four is the most here. If you need five, look for a part that can be a rule of its own. | Leave out what makes no difference. If the day of the week changes nothing, it isn't a condition. Each one you add at least doubles the work, so the limit here is four. If you need five, look for a part that could be its own rule. |
| Guide | The answers of a condition must cover everything, and never overlap. | A condition's answers must cover everything, and never overlap. |
| Guide | The tool compares words and not numbers, so it can't see a gap like this. You can. | The tool compares words, not numbers, so it can't see a gap like this. You can. |
| Guide | One row says members ship for free. Another says that orders to an island cost 10 dollars. What does a member on an island pay? | One row says members ship for free. Another says that shipping to an island costs 10 dollars. What does a member on an island pay? |
| Guide | "Ready" means that every combination has one outcome. The tool can't see if it is the right one. | "Ready" means that every combination has one outcome. The tool can't tell if it is the right one. |
| Guide | Excel changes some text when it opens a CSV file, such as "1-7" to a date. The tool protects text like that with an apostrophe in front, and import takes it off again. Leave it there. | Excel changes some text when it opens a CSV file. For example, "1-7" becomes a date. The tool protects text like that with an apostrophe in front, and import takes it off again. Leave the apostrophe there. |
| Sample | title Returns at the shop | title Store returns |
| Sample | answers2 Up to 30 days ago, Longer ago | answers2 Up to 30 days ago, More than 30 days ago |
| Sample | outcome Money back | outcome Full refund |
| Sample | when2 Longer ago | when2 More than 30 days ago |
| Sample | condition2 Places left | condition2 Spots left |
| Sample | outcome Grant | outcome Approve |
| Sample | condition3 Was planned | condition3 Was planned ahead |
| Sample | outcome Pay at once | outcome Pay right away |
| Sample | answers1 Before 17:00, 17:00 or later | answers1 Before 5 PM, 5 PM or later |
| Sample | answers1 Fixed, Temporary | answers1 Permanent, Temporary |
| Skill | - The answers of a condition must cover everything that can happen, and never overlap. "Under 50" and "over 50" leave out 50 itself. If my notes do that, ask where the limit belongs. | - A condition's answers must cover everything that can happen, and never overlap. "Under 50" and "over 50" leave out 50 itself. If my notes do that, ask where the limit belongs. |
| Skill | - Each condition needs at least two answers, and has 10 at most. A rule has four conditions at most, and 200 combinations at most. If it needs more, tell me which part could be a rule of its own. | - Each condition needs 2 to 10 answers. A rule can have up to four conditions and 200 combinations. If it needs more, tell me which part could be its own rule. |
| Skill | - Put a comma between answers. If an answer has a comma in it, put semicolons between all of them. | - Separate answers with commas. If an answer has a comma in it, use semicolons between all of them. |
| Skill | - An answer in a row is written exactly as in the list of its condition. Leave it empty when any answer will do. | - Write an answer in a row exactly as it is in its condition's list. Leave it empty when any answer will do. |
| Skill | - A title has 80 characters at most, a condition and an answer 60, all answers of a condition 300 together, and an outcome 200. | - Keep a title to 80 characters, a condition and an answer to 60, all the answers for one condition to 300 together, and an outcome to 200. |
| Skill | - "When 1" is the answer for condition 1, and so on. Leave out the lines of conditions that are not there, and keep all four "When" columns. | - "When 1" is the answer for condition 1, and so on. Leave out the lines for conditions you don't use, and keep all four "When" columns. |
| Skill | - Say it once (two conditions have the same name, or an answer is there twice) | - Say it once (two conditions have the same name, or an answer is listed twice) |
| Skill | - Fix a row (an answer is not one of its condition) | - Fix a row (an answer is not in its condition's list) |
| Template | "rule" can have 80 characters at most. | "rule" can be up to 80 characters. |
| Template | "condition 1" can have 60 characters at most. | "condition 1" can be up to 60 characters. |
| Template | "answers 1" can have 300 characters at most. | "answers 1" can be up to 300 characters. |
| Template | "condition 2" can have 60 characters at most. | "condition 2" can be up to 60 characters. |
| Template | "answers 2" can have 300 characters at most. | "answers 2" can be up to 300 characters. |
| Template | "condition 3" can have 60 characters at most. | "condition 3" can be up to 60 characters. |
| Template | "answers 3" can have 300 characters at most. | "answers 3" can be up to 300 characters. |
| Template | "condition 4" can have 60 characters at most. | "condition 4" can be up to 60 characters. |
| Template | "answers 4" can have 300 characters at most. | "answers 4" can be up to 300 characters. |
| Template | "outcome" can have 200 characters at most. | "outcome" can be up to 200 characters. |
| Template | "when 1" can have 60 characters at most. | "when 1" can be up to 60 characters. |
| Template | "when 2" can have 60 characters at most. | "when 2" can be up to 60 characters. |
| Template | "when 3" can have 60 characters at most. | "when 3" can be up to 60 characters. |
| Template | "when 4" can have 60 characters at most. | "when 4" can be up to 60 characters. |
| Template | 2. Put a comma between the answers: Yes, No. Use a semicolon when an answer has a comma in it. | 2. Separate the answers with commas: Yes, No. Use semicolons when an answer has a comma in it. |
| Template | 5. Count the combinations: multiply the number of answers of each condition. Is each one covered? | 5. Count the combinations: multiply the number of answers for each condition. Is each one covered? |
| Template | 6. Look for two rows that cover the same case with another outcome. | 6. Look for two rows that cover the same case with different outcomes. |

### experiment-planner

| Where | Before | After |
|---|---|---|
| Screen | Say what you want to try, and the smallest change you would act on. The tool works out how many people and days it takes, and says so when it would never finish. | Say what you want to try, and the smallest change you would act on. The tool works out how many people and days it takes, and tells you if it would never finish. |
| Screen | What you try | What to test |
| Screen | One group sees it, and the other sees what is there now. | One group sees it. The other sees what you have now. |
| Screen | How many people do one thing. Choose it now, and not after the test. | Count the people who do one thing. Choose it now, not after the test. |
| Screen | How many of 100 people do it now. | How many people out of 100 do it now. |
| Screen | In points. From 10 to 12 percent is 2. | In percentage points. From 10 to 12 percent is 2. |
| Screen | How sure to see it | How sure you want to be |
| Screen | The chance that the test finds a change that is really there. | The chance that the test catches a change that is really there. |
| Screen | New people, both groups together. Who comes back counts once. | New people, both groups together. Count each person once, even if they come back. |
| Screen | Most days you can wait | Days you can wait |
| Screen | such as everybody gets it | such as everyone gets it |
| Screen | the result that most tests have | how most tests end |
| Screen | Write it down now. After the result, everybody finds a reason for what they wanted. | Write it down now. Once the result is in, everyone finds a reason for what they already wanted. |
| Screen | such as more than 8 of 100 | such as more than 8 out of 100 |
| Screen | Say what you try | Say what to test |
| Screen | Say what is worth it | Say what change is worth it |
| Screen | Then don't test | Skip the test |
| Screen | Say when you stop | Say when to stop |
| Screen | {number} percent can't be compared. It has to be more than 0 and less than 100. | {number} percent won't work. It has to be more than 0 and less than 100. |
| Screen | A change of 0 is no change. | A change of 0 isn't a change. |
| Screen | How many of 100 people do it now? | How many people out of 100 do it now? |
| Screen | This needs {count(days)} days, and you can wait {count(most)}. | This takes {count(days)} days, but you can only wait {count(most)}. |
| Screen | A test takes at least a whole week. | A test takes at least one full week. |
| Screen | In that time you only see a change of {change} or more. | In that time, you can only see a change of {change} or more. |
| Screen | Go to what you try | Go to what to test |
| Screen | You do the same, whatever comes out. Do it now, or change what you will do. | You would do the same thing no matter what. Do it now, or change what you will do. |
| Screen | what you try | what to test |
| Screen | Two groups of the same size. Whole weeks, so that every day of the week counts the same. 5 percent chance of a difference that is not there. | Two groups of the same size. Full weeks, so that every day of the week counts the same. There is a 5 percent chance of seeing a difference that isn't there. |
| Screen | In more than 8 weeks many people come back on another device and see both. Trust it less. | Over more than 8 weeks, many people come back on another device and see both versions. Trust the result less. |
| Guide | A team tests a new order form. After two weeks 10.4 percent of the visitors order, and with the old form it was 10.1. "It's better!" says one. "That's luck," says the other. They let it run for another two weeks. Then somebody puts the new form live anyway, because it was finished. | A team tests a new order form. After two weeks, 10.4 percent of visitors order, up from 10.1 with the old form. "It's better!" says one person. "That's luck," says another. They let it run for two more weeks. Then someone launches the new form anyway, because it was finished. |
| Guide | **What is the smallest change you would act on?** Not what you hope for. The new form costs time to look after. If it brings 1 more order in 1,000 visitors, would you keep it? If not, then you don't need a test that can see that. | **What is the smallest change you would act on?** Not the one you hope for. The new form takes time to maintain. If it brings 1 more order in 1,000 visitors, would you keep it? If not, then you don't need a test that can see that. |
| Guide | This one number decides how large the test is. To see a change half as small, you need about four times as many people. | This one number decides how big the test is. To see a change half the size, you need about four times as many people. |
| Guide | **What will you do for each result?** Better, worse, and the one that nobody writes down: no clear difference. Most tests end there. | **What will you do for each result?** Better, worse, and the one nobody writes down: no clear difference. Most tests end there. |
| Guide | If you would put the new form live whatever comes out, then don't test. Do it now, and use the weeks for something else. A test that only has to show that nothing gets worse can be worth it, when "worse" would stop you. | If you would launch the new form no matter what, don't test. Launch it now, and use those weeks for something else. A test that only has to show that nothing gets worse can still be worth it, if "worse" would stop you. |
| Guide | A form where 10 of 100 visitors order, and you want to see 12. That takes 3,841 people in each group. With 600 visitors a day it is done in two weeks. With 20 a day it takes more than a year. | Say 10 out of 100 visitors order, and you want to see 12. That takes 3,841 people in each group. With 600 visitors a day it is done in two weeks. With 20 a day it takes more than a year. |
| Guide | - Wait longer, if you can. Above 8 weeks a test gets worse, because people come back on another device and see both. | - Wait longer, if you can. Past 8 weeks, a test gets less reliable, because people come back on another device and see both. |
| Guide | 600 visits a day are not 600 people. Somebody who comes back is in the test already. Use the number of new people a day, or the test will be too short. | 600 visits a day are not 600 people. Someone who comes back is already in the test. Use the number of new people a day, or the test will be too short. |
| Guide | The days are those in which people come in. If you count something that happens later, such as who is still a member after a month, add that month. | The days only cover the time when people join the test. If you count something that happens later, such as who is still a member after a month, add that month. |
| Guide | With "80 percent" the test finds a change as large as yours in 8 of 10 cases, when it is really there. With "90 percent" it is 9 of 10, and it takes about a third more people. It says nothing about how sure you can be of the winner. | With "80 percent", the test catches a change the size of yours 8 times out of 10, if it is really there. With "90 percent", it is 9 out of 10, and it takes about a third more people. It doesn't tell you how sure you can be of the winner. |
| Guide | Look at the end, and not every day. A test that you stop as soon as it looks good finds winners that are none. Choose the numbers that would make you stop, such as more returns, and write them down before you start. | Look at the end, not every day. If you stop a test as soon as it looks good, you will find winners that aren't real. Choose the numbers that would make you stop, such as more returns, and write them down before you start. |
| Guide | It plans, and it doesn't tell you who won. It works for two groups of the same size where you count how many people do something. For an average, such as the amount of an order, you need another calculation. | It plans the test. It doesn't tell you who won. It works for two groups of the same size where you count how many people do something. For an average, such as the size of an order, you need a different calculation. |
| Guide | The numbers come from the usual formula for comparing two shares, and they agree with the values that R and UCLA publish. Another calculator can differ by a few percent. "Ready" means that the plan is complete. It doesn't mean that the idea is good. | The numbers come from the standard formula for comparing two shares, and they match the values that R and UCLA publish. Other calculators can differ by a few percent. "Ready" means that the plan is complete. It doesn't mean that the idea is good. |
| Sample | better Everybody gets the short form | better Everyone gets the short form |
| Sample | stop More than 3 of 100 orders | stop More than 3 out of 100 orders |
| Sample | stop More than 10 of 100 | stop More than 10 out of 100 |
| Sample | idea Free delivery from 30 instead of 50 | idea Free delivery starting at 30 instead of 50 |
| Sample | better Free from 30 for everybody | better Free starting at 30 for everyone |
| Sample | idea The order button in green | idea A green order button |
| Sample | count Visitors who press it | count Visitors who click it |
| Sample | better It becomes green | better It turns green |
| Sample | title Trial without a bank card | title Trial without a credit card |
| Sample | idea A trial that asks for no bank card | idea A trial that doesn't ask for a credit card |
| Sample | better No card for everybody | better Nobody needs a card |
| Sample | same Nine questions stay | same We keep the nine questions |
| Sample | better Friday | better We switch to Friday |
| Sample | same Monday stays | same We keep Monday |
| Sample | better The chat stays | better We keep the chat |
| Sample | same The chat goes | same We remove the chat |
| Sample | better The price stays there | better We keep the price there |
| Sample | title Two sizes of box | title Two box sizes |
| Sample | better Both sizes stay | better We keep both sizes |
| Sample | same Only the large one | same We keep only the large one |
| Skill | - how many of 100 people do it now | - how many people out of 100 do it now |
| Skill | - how many new people a day can be in the test, both groups together. Somebody who comes back counts once | - how many new people a day can be in the test, both groups together. Someone who comes back counts once |
| Skill | - Ask me what happens for each result before the test starts. If I do the same whatever comes out, tell me not to test. | - Ask me what happens for each result before the test starts. If I would do the same thing no matter what, tell me not to test. |
| Skill | - What you try, what you count, each result and "Stop when" have 200 characters at most. A number to watch has 80. | - Keep what to test, what you count, each result and "Stop when" to 200 characters, and a number to watch to 80. |
| Skill | For each group, with a and b as parts of 1 (10 percent is 0.1), and m in the middle of the two: | For each group, with a and b as decimals (10 percent is 0.1), and m halfway between them: |
| Skill | - Days: 2 × n divided by the people a day, rounded up, and then up to whole weeks. | - Days: 2 × n divided by the people a day, rounded up, and then rounded up to full weeks. |
| Skill | - **What you try:** An order form without the phone number | - **What to test:** An order form without the phone number |
| Skill | - **If better:** Everybody gets the short form | - **If better:** Everyone gets the short form |
| Skill | \| Failed deliveries \| More than 3 of 100 orders \| | \| Failed deliveries \| More than 3 out of 100 orders \| |
| Skill | - "Now" and "Change" are in percent and in points, with a period and two digits at most, such as 2.5. | - "Now" is in percent and "Change" is in points. Use up to two decimal places, such as 2.5. |
| Skill | \| "What you try" is empty \| Say what you try \| | \| "What to test" is empty \| Say what to test \| |
| Skill | \| A number is not right \| Fix a number \| | \| A number is wrong \| Fix a number \| |
| Skill | \| "Change" is empty \| Say what is worth it \| | \| "Change" is empty \| Say what change is worth it \| |
| Skill | \| A result has nothing to do \| Say what you will do \| | \| A result has no action \| Say what you will do \| |
| Skill | \| All three results lead to the same \| Then don't test \| | \| All three results lead to the same action \| Skip the test \| |
| Skill | \| A number to watch has no "Stop when" \| Say when you stop \| | \| A number to watch has no "Stop when" \| Say when to stop \| |
| Template | "plan" can have 80 characters at most. | "plan" can be up to 80 characters. |
| Template | "what you try" can have 200 characters at most. | "what to test" can be up to 200 characters. |
| Template | "what you count" can have 200 characters at most. | "what you count" can be up to 200 characters. |
| Template | "now" can have 10 characters at most. | "now" can be up to 10 characters. |
| Template | "change" can have 10 characters at most. | "change" can be up to 10 characters. |
| Template | "people a day" can have 10 characters at most. | "people a day" can be up to 10 characters. |
| Template | "days you can wait" can have 10 characters at most. | "days you can wait" can be up to 10 characters. |
| Template | "if better" can have 200 characters at most. | "if better" can be up to 200 characters. |
| Template | "if no difference" can have 200 characters at most. | "if no difference" can be up to 200 characters. |
| Template | "if worse" can have 200 characters at most. | "if worse" can be up to 200 characters. |
| Template | "number to watch" can have 80 characters at most. | "number to watch" can be up to 80 characters. |
| Template | "stop when" can have 200 characters at most. | "stop when" can be up to 200 characters. |
| Template | what you try | what to test |
| Template | 3. Under "now", write how many of 100 people do it now. Under "change", write the smallest change you would act on, in points. From 10 to 12 is 2. | 3. Under "now", write how many people out of 100 do it now. Under "change", write the smallest change you would act on, in points. From 10 to 12 is 2. |
| Template | 5. Write what you will do if it is better, if there is no clear difference, and if it is worse. If the first two are the same, don't test. | 5. Write what you will do if it is better, if there is no clear difference, and if it is worse. If all three are the same, skip the test. |
| Template | Everybody gets the short form | Everyone gets the short form |
| Template | More than 3 of 100 orders | More than 3 out of 100 orders |
| Template | 3. Open the Experiment planner, choose "Import plans" and pick that file. | 3. Open the experiment planner, choose "Import plans" and pick that file. |

### field-mapping

| Where | Before | After |
|---|---|---|
| Screen | Copied as it is | Copied as is |
| Screen | To decide | Still to decide |
| Screen | List the old and the new fields, and say what comes from what. The tool finds required fields without a source, text that will be cut, codes without a match, and old fields nobody decided on. | List the old and the new fields, and say what comes from what. The tool finds required fields with no source, text that will be cut off, codes with no match, and old fields nobody decided on. |
| Screen | What is there now. A length and codes are optional. A length is a whole number of characters, without commas. | The fields you have now. Length and codes are optional. A length is a whole number of characters, without commas. |
| Screen | What the new system wants to know, and where it comes from. | What the new system needs, and where it comes from. |
| Screen | such as Mobile | such as Cell phone |
| Screen | what happens on the way? | what changes along the way? |
| Screen | "{name}" goes from {from} to {to} characters. What happens to a longer one? | "{name}" goes from {from} to {to} characters. What happens to longer ones? |
| Screen | "{source}" has the code "{codes[0]}", and the new field doesn't know it. What does it become? | "{source}" has the code "{codes[0]}", but the new field doesn't have it. What does it become? |
| Screen | Nobody decided on "{olds[index].name.trim()}". Does it move, or stay behind? | Nobody has decided on "{olds[index].name.trim()}". Does it move, or stay behind? |
| Screen | What does the new system want to know? | What does the new system need? |
| Screen | What is there now? | What fields do you have now? |
| Guide | You move customers from an old system to a new one. In the meeting you talk about names, addresses and orders. It takes an hour, and everybody agrees. | You move customers from an old system to a new one. In the meeting you talk about names, addresses and orders. It takes an hour, and everyone agrees. |
| Guide | Two weeks after the move, somebody calls. "Where are the remarks? I wrote there which customers must pay first." The old system had a field called "Remarks". Nobody said that it would stay behind, because nobody said anything about it. | Two weeks after the move, someone calls. "Where are the notes? That's where I wrote down which customers have to pay up front." The old system had a field called "Notes". Nobody said that it would be left behind, because nobody said anything about it. |
| Guide | **A required field that nothing fills.** The new system wants a country, and the old one never had it. Somebody has to say what goes there. Better now than on the night of the move. | **A required field that nothing fills.** The new system wants a country, and the old one never had it. Someone has to say what goes there. Better now than on the night of the move. |
| Guide | **Text that is cut.** A street had 60 characters and now has 40. Most of them fit. The ones that don't lose the house number, and nothing warns you. | **Text that gets cut off.** The street field held 60 characters and now holds 40. Most streets fit. The ones that don't lose the apartment number, and nothing warns you. |
| Guide | **A code without a match.** The old system has "A", "B" and "X". The new one knows "Active" and "Closed". A and X are easy. What was B again? | **A code with no match.** The old system has "A", "B" and "X". The new one knows "Active" and "Closed". A and X are easy. What was B again? |
| Guide | **The same code with another meaning.** In the old system 1 is "Active", and in the new one 1 is "Closed". Everything fits, and every customer is wrong. Write the meaning with the code, such as "1 = Active", and the tool sees it. | **The same code with a different meaning.** In the old system 1 is "Active", and in the new one 1 is "Closed". Everything fits, and every customer is wrong. Write the meaning with the code, such as "1 = Active", and the tool sees it. |
| Guide | **An old field that nobody decided on.** This is the one from the meeting. "It stays behind" is a fine answer, as long as somebody gave it. | **An old field that nobody decided on.** This is the one from the meeting. "It stays behind" is a fine answer, as long as someone gave it. |
| Guide | What does it want to know? Go through its fields, and ask for each: where does this come from? | What does it need? Go through its fields, and ask about each one: where does this come from? |
| Guide | Then turn it around, and go through the old fields: where does this go? The second round finds what the first one can't. It is the round that most people leave out. | Then turn it around, and go through the old fields: where does this go? The second pass finds what the first one can't. It is the one most people skip. |
| Guide | ## Write what happens on the way | ## Write what happens along the way |
| Guide | - **"Rule"** is for everything that isn't a copy: "Cut after 40 characters", "Always NL", "A becomes Active". A field that stays empty has a rule too: "Stays empty". | - **"Rule"** is for everything that isn't a copy: "Cut after 40 characters", "Always US", "A becomes Active". A field that stays empty has a rule too: "Stays empty". |
| Guide | It also can't read a rule. When a rule names the code "B", the tool is happy, whatever the rule says about it. | It also can't read a rule. When a rule names the code "B", the tool accepts it, whatever the rule says. |
| Guide | "Ready" means that every field was decided on. It doesn't mean that the decisions are good. | "Ready" means that every field has a decision. It doesn't mean that the decisions are good. |
| Sample | title Customers to the new shop | title Customers to the new store |
| Sample | name Customer no | name Customer number |
| Sample | why Read by the front desk first. What matters goes on a list | why The front desk reads them first. Anything important goes on a list |
| Sample | rule Always NL | rule Always US |
| Sample | title Webshop orders to the warehouse | title Online orders to the warehouse |
| Sample | name Born on | name Birthday |
| Sample | name Mobile | name Cell phone |
| Sample | rule Only numbers that start with 06 | rule Only cell phone numbers |
| Sample | name Staff no | name Staff number |
| Sample | name Hours a week | name Hours per week |
| Sample | name Plate | name License plate |
| Sample | name Pupil | name Student |
| Sample | name Mark | name Score |
| Sample | rule 1 becomes E, 2 becomes D, 3 becomes C, 4 becomes B and 5 becomes A | rule 1 becomes F, 2 becomes D, 3 becomes C, 4 becomes B and 5 becomes A |
| Sample | name Given by | name Teacher |
| Skill | description: Maps the fields of an old system to a new one. Finds required fields without a source, text that is cut, codes without a match and forgotten old fields. Use for a migration or an interface. | description: Maps the fields of an old system to a new one. Finds required fields with no source, text that gets cut off, codes with no match and forgotten old fields. Use for a migration or an interface. |
| Skill | You map the fields of an old system to those of a new one with me. The fields that everybody talks about go well. You look for the ones that nobody talks about. | You map the fields of an old system to those of a new one with me. The fields everyone talks about turn out fine. You look for the ones nobody talks about. |
| Skill | - Never guess where a field comes from. Two names that are alike prove nothing. "Date" and "Order date" can be two things. | - Never guess where a field comes from. Two similar names prove nothing. "Date" and "Order date" can be two things. |
| Skill | - Ask me what happens to each code and each text that does not fit. Name every code in the rule, and don't write "cut" because it is easy. | - Ask me what happens to each code and each text that does not fit. Name every code in the rule, and don't write "cut" just because it is easy. |
| Skill | - A new field without a source needs a rule, such as "Always NL" or "Stays empty". | - A new field without a source needs a rule, such as "Always US" or "Stays empty". |
| Skill | - A name has 80 characters at most. A reason has 200, and codes and a rule have 1000. | - Keep a name to 80 characters, a reason to 200, and codes and a rule to 1000. |
| Skill | \| Country \| Yes \| 2 \| \| \| Always NL \| | \| Country \| Yes \| 2 \| \| \| Always US \| |
| Skill | \| Two old fields, or two new fields, have the same name, also in other letter case \| Say it once \| | \| Two old fields, or two new fields, have the same name, even with different capital letters \| Say it once \| |
| Skill | \| A length is not a whole number from 1 \| Fix the length \| | \| A length is not a whole number of 1 or more \| Fix the length \| |
| Template | "mapping" can have 80 characters at most. | "mapping" can be up to 80 characters. |
| Template | "old field" can have 80 characters at most. | "old field" can be up to 80 characters. |
| Template | "old length" can have 10 characters at most. | "old length" can be up to 10 characters. |
| Template | "old codes" can have 1000 characters at most. | "old codes" can be up to 1000 characters. |
| Template | "left behind because" can have 200 characters at most. | "left behind because" can be up to 200 characters. |
| Template | "new field" can have 80 characters at most. | "new field" can be up to 80 characters. |
| Template | "length" can have 10 characters at most. | "length" can be up to 10 characters. |
| Template | "codes" can have 1000 characters at most. | "codes" can be up to 1000 characters. |
| Template | "rule" can have 1000 characters at most. | "rule" can be up to 1000 characters. |
| Template | 5. Write a rule for everything that is not a plain copy: a text that is cut, a code that changes, a fixed value. | 5. Write a rule for everything that is not a plain copy: text that gets cut off, a code that changes, a fixed value. |
| Template | The fax number stays behind, and somebody said why. Without that reason, nobody knows if it was a choice or a mistake. | The fax number stays behind, and someone said why. Without that reason, nobody knows if it was a choice or a mistake. |
| Template | 3. Open the Field mapping, choose "Import mappings" and pick that file. | 3. Open field mapping, choose "Import mappings" and pick that file. |

### interview-planner

| Where | Before | After |
|---|---|---|
| Screen | Write that first, and then the questions. The tool finds questions that give the answer away, that ask two things, and that ask what somebody would do. | Write that first, and then the questions. The tool finds questions that give the answer away, that ask two things, and that ask what someone would do. |
| Screen | Who you talk to | Who you will talk to |
| Screen | One goal on each line. | One goal per line. |
| Screen | Questions to look at are found with a list of words, not with AI. It can miss one, or be wrong. Then say why you keep it. | The tool flags questions with a list of words, not with AI. It can miss one or be wrong. If it is wrong, say why you are keeping the question. |
| Screen | For nothing yet: {loose.join(', ')}. | Not for a goal yet: {loose.join(', ')}. |
| Screen | Say who you talk to | Say who you will talk to |
| Screen | Question {number} asks with "{wouldWords(text)}" what somebody would do. They don't know that either. When did it last happen, and what did they do then? | Question {number} uses "{wouldWords(text)}" to ask what someone would do. They don't know either. When did it last happen, and what did they do? |
| Screen | What do you learn from question {index + 1}? Choose a goal, or leave it out. | What will you learn from question {index + 1}? Choose a goal, or leave it out. |
| Screen | Who do you talk to, and what do they do all day? | Who will you talk to, and what do they do all day? |
| Screen | who you talk to | who you will talk to |
| Screen | To take along | To take with you |
| Screen | Without what you need to learn. The other person can read across the table. | Your goals are left out, because the other person can read across the table. |
| Guide | You show somebody your idea and ask: "Would you use this?" They look at you, and see how much work you put in. "Sure," they say. "Looks great." | You show someone your idea and ask: "Would you use this?" They look at you and see how much work you put in. "Sure," they say. "Looks great." |
| Guide | Nobody knows what they would do. Everybody knows what they did. | Nobody knows what they would do. Everyone knows what they did. |
| Guide | "Would you book online?" becomes "How did you book the last time?" And then: "What did you do before that?" Now you hear about the paper calendar, the two calls and the message to a friend. | "Would you book online?" becomes "How did you book last time?" And then: "What did you do before that?" Now you hear about the paper calendar, the two calls and the message to a friend. |
| Guide | If it never happened, then that is an answer too. A problem that nobody had this year is not a large one. | If it never happened, then that is an answer too. A problem that nobody had this year is not a big one. |
| Guide | **The one that gives it away.** "How hard is it to find a file?" Now it is hard, because you said so. Try "How did you find the last file you needed?" The same goes for "Isn't it slow?" and for a small ", right?" at the end. | **The one that gives it away.** "How hard is it to find a file?" Now it is hard, because you said so. Try "How did you find the last file you needed?" The same goes for "Isn't it slow?" and for a little ", right?" at the end. |
| Guide | **The two in one.** "What goes wrong, and who fixes it?" You get the answer to one of them, and you find out at your desk which one is missing. Ask the first, wait, and ask the second. | **Two in one.** "What goes wrong, and who fixes it?" You get the answer to one of them, and you find out back at your desk which one is missing. Ask the first, wait, and ask the second. |
| Guide | You will find a question that is for nothing. It is often the one you like best. Leave it out, because the hour is short. | You will find a question that serves no goal. It is often the one you like best. Leave it out. An hour goes by fast. |
| Guide | You will also find something you need to learn and have no question for. Better now than in the train home. | You will also find something you need to learn and have no question for. Better now than on the way home. |
| Guide | - Take the questions along, and not the goals. The other person can read across the table, and then they help you. | - Bring the questions, not the goals. The other person can read across the table, and then they will try to help you. |
| Guide | - Leave a silence after an answer. The second half of it is often the best part. | - Stay quiet for a moment after an answer. The second half of it is often the best part. |
| Guide | It finds these questions with lists of words, not with AI. It can miss one, and it can be wrong. "Which rules are there, and who may change them?" can be fine when you want both in one breath. Then say why you keep it, and the tool leaves it alone. | It finds these questions with lists of words, not with AI. It can miss one, and it can be wrong. "Which rules are there, and who may change them?" can be fine when you want both at once. Then say why you are keeping it, and the tool leaves it alone. |
| Guide | - **"Copy questions"** gives you the questions without the goals, to print or to send to yourself. The first line says who you talk to, so write that the way they may read it. | - **"Copy questions"** gives you the questions without the goals, to print or to send to yourself. The first line says who you will talk to, so write something you wouldn't mind them reading. |
| Sample | who Somebody who ended their contract last month | who Someone who canceled last month |
| Sample | text When they started to come less | text When they started coming less often |
| Sample | who A teacher of the last year | who A teacher of the graduating class |
| Sample | title Supplier of the lockers | title Locker supplier |
| Sample | who Somebody who waited more than two weeks | who Someone who waited more than two weeks |
| Skill | description: Plans interview questions for a stakeholder from what you need to learn. No question gives the answer away, asks two things or asks what somebody would do, and each one is for a goal. | description: Plans interview questions for a stakeholder from what you need to learn. No question gives the answer away, asks two things or asks what someone would do, and each one is for a goal. |
| Skill | You help me prepare a conversation with somebody who knows more about the work than I do. First what I need to learn, and then the questions. A good question asks what happened, and not what somebody thinks of my idea. | You help me prepare a conversation with someone who knows more about the work than I do. First what I need to learn, and then the questions. A good question asks what happened, not what someone thinks of my idea. |
| Skill | 2. Ask who I talk to, and what they do all day. The same question is good for one person and useless for another. | 2. Ask who I will talk to, and what they do all day. The same question is good for one person and useless for another. |
| Skill | - Never ask what somebody would do. Ask what they did last time. "Would you use an app?" gets a friendly yes. "What did you do when it happened last week?" gets the truth. | - Never ask what someone would do. Ask what they did last time. "Would you use an app?" gets a friendly yes. "What did you do when it happened last week?" gets the truth. |
| Skill | - Link every question to a goal. If a question is for none, leave it out. | - Link every question to a goal. If a question has no goal, leave it out. |
| Skill | - A goal, who I talk to and "Keep it because" have 200 characters at most, and a question has 300. There are at most 20 goals and 50 questions. | - Keep a goal, who I will talk to and "Keep it because" to 200 characters, and a question to 300. Write up to 20 goals and 50 questions. |
| Skill | - "and", "or" or "but", and then what, why, how, when, where, who, which, or a word such as do, did, is, can or will with somebody or something after it. | - "and", "or" or "but", and then what, why, how, when, where, who, which, or a word such as do, did, is, can or will with someone or something after it. |
| Skill | **It asks what somebody would do:** | **It asks what someone would do:** |
| Skill | - **Who you talk to:** The person at the front desk, on a busy Monday | - **Who you will talk to:** The person at the front desk, on a busy Monday |
| Skill | \| I did not say who I talk to \| Say who you talk to \| | \| I did not say who I will talk to \| Say who you will talk to \| |
| Skill | \| A question asks what somebody would do, and has no reason to stay \| Ask what they did \| | \| A question asks what someone would do, and has no reason to stay \| Ask what they did \| |
| Skill | \| A question is for no goal \| Say what it is for \| | \| A question has no goal \| Say what it is for \| |
| Template | "interview" can have 80 characters at most. | "interview" can be up to 80 characters. |
| Template | "who you talk to" can have 200 characters at most. | "who you will talk to" can be up to 200 characters. |
| Template | "goal" can have 200 characters at most. | "goal" can be up to 200 characters. |
| Template | "question" can have 300 characters at most. | "question" can be up to 300 characters. |
| Template | "keep it because" can have 200 characters at most. | "keep it because" can be up to 200 characters. |
| Template | who you talk to | who you will talk to |
| Template | 1. On the first row, write the name of the interview and who you talk to. | 1. On the first row, write the name of the interview and who you will talk to. |
| Template | 5. Read each question again. Does it give the answer away, ask two things, or ask what somebody would do? | 5. Read each question again. Does it give the answer away, ask two things, or ask what someone would do? |

### kpi-cards

| Where | Before | After |
|---|---|---|
| Screen | "{LABELS.outOf}" and "{DIVIDED_BY}" are the same part, and it is there more than once. | "{LABELS.outOf}" and "{DIVIDED_BY}" are the same part, and it appears more than once. |
| Screen | "{LABELS[part] ?? CHANGE_LABEL}" is there more than once. | "{LABELS[part] ?? CHANGE_LABEL}" appears more than once. |
| Screen | Both parts are the same, so the answer is always 100%. Out of what is it a share? | Both parts are the same, so the answer is always 100%. What is it a share of? |
| Screen | Which role answers for this number? | Which role is responsible for this number? |
| Screen | such as the middle value of all waiting times | such as the middle value of all wait times |
| Screen | Type the number only. The unit has a field of its own. | Type the number only. The unit has its own field. |
| Screen | Use two decimals at most. | Use up to two decimal places. |
| Guide | People work toward the number you pick. That is what it is for. It is also the danger: they work toward the number, and not toward what you meant by it. | People work toward the number you pick. That is what it is for. It is also the danger: they work toward the number, not toward what you meant by it. |
| Guide | A library wants to help people faster on the phone. The waiting time is 6 minutes, and the target is 2. Three months later it is 2, and everyone is proud. | A library wants to help people faster on the phone. The wait time is 6 minutes, and the target is 2. Three months later it is 2, and everyone is proud. |
| Guide | - **What counts.** "Orders delivered on or before the promised day" and not "good deliveries". | - **What counts.** "Orders delivered on or before the promised day", not "good deliveries". |
| Guide | - **Where the numbers come from.** Name the system or the report. Two systems seldom agree. | - **Where the numbers come from.** Name the system or the report. Two systems rarely agree. |
| Guide | - **Another way** is for everything else, such as the middle value of all waiting times. | - **Another way** is for everything else, such as the middle value of all wait times. |
| Guide | Write down the number of today and when it is from. If you don't have it, that is your first job, and the target can wait. | Write down today's number and when it is from. If you don't have it, that is your first job, and the target can wait. |
| Guide | - **More parcels on time:** drivers rush. Watch the damaged parcels. | - **More packages on time:** drivers rush. Watch the damaged packages. |
| Guide | Write down what could get worse and how you would notice. If you can't think of anything, ask someone who does the work. They often know straight away. | Write down what could get worse and how you would notice. If you can't think of anything, ask someone who does the work. They often know right away. |
| Guide | An owner is the one who answers for the number: who can explain it, and does something when it goes the wrong way. Choose one role or team, such as "Delivery manager". If two are responsible, each waits for the other. | An owner is the one responsible for the number: who can explain it, and does something when it goes the wrong way. Choose one role or team, such as "Delivery manager". If two are responsible, each waits for the other. |
| Guide | Write a role and not a name. Roles stay when people move on. | Write a role, not a name. Roles stay when people move on. |
| Guide | "Ready" means that nothing is missing. The tool can't see if your numbers are true, or if a colleague would understand your words. | "Ready" means that nothing is missing. The tool can't tell if your numbers are true, or if a colleague would understand your words. |
| Guide | It can't see if this is the right thing to measure either. For that, ask what you would do differently if the number changed. If the answer is "nothing", you don't need it. | It can't tell if this is the right thing to measure either. For that, ask what you would do differently if the number changed. If the answer is "nothing", you don't need it. |
| Guide | Excel changes some text when it opens a CSV file, such as "Mar 2027" to a date. The tool protects text like that with an apostrophe in front, and import takes it off again. Leave it there. | Excel changes some text when it opens a CSV file. For example, "Mar 2027" becomes a date. The tool protects text like that with an apostrophe in front, and import takes it off again. Leave the apostrophe there. |
| Sample | title Parcels delivered on the promised day | title Packages delivered on the promised day |
| Sample | what Parcels delivered on or before the promised day | what Packages delivered on or before the promised day |
| Sample | outOf all parcels sent | outOf all packages sent |
| Sample | leftOut Parcels with a wrong address from the customer | leftOut Packages with a wrong address from the customer |
| Sample | watch Drivers may rush. Watch damaged parcels and the calls about them. | watch Drivers may rush. Watch damaged packages and the calls about them. |
| Sample | title Waiting time on the library phone | title Wait time on the library phone |
| Sample | source Returns list of the web shop | source Returns list from the online store |
| Sample | owner Web shop manager | owner Online store manager |
| Sample | leftOut Bikes that wait for a part from abroad | leftOut Bikes waiting for a part from overseas |
| Sample | source Repair book | source Repair log |
| Sample | owner Workshop lead | owner Shop lead |
| Sample | watch The easy repairs may go first. Watch the oldest bike in the workshop. | watch The easy repairs may go first. Watch the oldest bike in the shop. |
| Sample | source Card at the exit | source Comment card at the exit |
| Sample | owner Member service | owner Member services |
| Sample | title Hours that volunteers give | title Hours volunteers give |
| Sample | leftOut The charging points outside | leftOut The charging stations outside |
| Sample | owner Caretaker | owner Building manager |
| Sample | leftOut Days with a school trip | leftOut Days with a field trip |
| Sample | title Household waste that gets recycled | title Household trash that gets recycled |
| Sample | outOf all kilos of household waste | outOf all kilos of household trash |
| Sample | leftOut Garden waste | leftOut Yard waste |
| Sample | source Weighbridge report | source Truck scale report |
| Sample | watch Tickets may get so cheap that income falls. Watch the income from each show. | watch Tickets may get so cheap that revenue falls. Watch the revenue from each show. |
| Skill | You turn my notes into cards. Each card defines one measure so clearly that two people who work it out get the same number. A card also says where the number stands today, where it should go, who answers for it, and what could get worse if people only chase that number. | You turn my notes into cards. Each card defines one measure so clearly that two people who work it out get the same number. A card also says where the number stands today, where it should go, who is responsible for it, and what could get worse if people only chase that number. |
| Skill | - Never take a number from general knowledge, such as what is usual in a trade, and present it as mine. If you think a usual number would help me, say so after the cards, say that it is not from my notes, and leave it out of the card. | - Never take a number from general knowledge, such as what is typical in an industry, and present it as mine. If you think a typical number would help me, say so after the cards, say that it is not from my notes, and leave it out of the card. |
| Skill | - Say what is counted, not how good it is: "Orders delivered on or before the promised day" and not "Good deliveries". | - Say what is counted, not how good it is: "Orders delivered on or before the promised day", not "Good deliveries". |
| Skill | - The title has 80 characters at most. "What is measured", "Out of", "Divided by", "Left out" and "What could get worse" have 240, "Source" 160, "Baseline from", "Reach it by" and "Owner" 60, and "Unit" 40. | - Keep the title to 80 characters. Keep "What is measured", "Out of", "Divided by", "Left out" and "What could get worse" to 240, "Source" to 160, "Baseline from", "Reach it by" and "Owner" to 60, and "Unit" to 40. |
| Skill | - Write the baseline and the target as numbers only, without commas: 1200 and not 1,200. The unit has its own line. Only a share has a % after it. | - Write the baseline and the target as numbers only, without commas: 1200, not 1,200. The unit has its own line. Only a share has a % after it. |
| Skill | - A share goes from 0% to 100%. Every number has two decimals at most, and lies between -1000000000 and 1000000000. | - A share goes from 0% to 100%. Every number has up to two decimal places, and is between -1000000000 and 1000000000. |
| Skill | - If a number in my notes doesn't fit, don't bend it until it does. That goes for a range, for more than two decimals, and for "20% fewer" when I gave no baseline. Leave out that line and ask. | - If a number in my notes doesn't fit, don't bend it until it does. That goes for a range, for more than two decimal places, and for "20% fewer" when I gave no baseline. Leave out that line and ask. |
| Skill | ## Waiting time on the library phone | ## Wait time on the library phone |
| Skill | 2. List the gaps, with the one that matters most first. For each, ask the one question that would close it. Ask three at most. | 2. List the gaps, with the one that matters most first. For each, ask the one question that would close it. Ask no more than three. |
| Template | Such as "Parcels delivered on the promised day". | Such as "Packages delivered on the promised day". |
| Template | 5. Owner is a role or a team, and not a name. | 5. Owner is a role or a team, not a name. |
| Template | Waiting time on the library phone | Wait time on the library phone |

### prioritization-scorer

| Where | Before | After |
|---|---|---|
| Screen | It has {options.length} options. The most is {OPTION_LIMIT}. | It has {options.length} options. The limit is {OPTION_LIMIT}. |
| Screen | "{label}:" is there more than once. Put a backslash before the colon of one that is part of the text: {quote(line)} | "{label}:" appears more than once. Put a backslash before the colon of one that is part of the text: {quote(line)} |
| Screen | Reach counts what, and over how long? | What does reach count, and over how long? |
| Screen | such as the law asks for all of it | such as the law requires all of it |
| Screen | A ranking has {OPTION_LIMIT} options at most, and this one is full. | This ranking is full. The limit is {OPTION_LIMIT} options. |
| Screen | That would make {total} options. The most is {OPTION_LIMIT}. Nothing was added. | That would make {total} options. The limit is {OPTION_LIMIT}. Nothing was added. |
| Guide | "Because of the score" starts an argument. "Because 4200 members had to log in twice last quarter, and two have asked for dark mode" ends one. Or it starts a better one: the owner may know something about those two members that you don't. Either way, you are now talking about facts and not about the list. | "Because of the score" starts an argument. "Because 4200 members had to log in twice last quarter, and two have asked for dark mode" ends one. Or it starts a better one: the owner may know something about those two members that you don't. Either way, you are now talking about facts, not about the list. |
| Guide | "It is important" is not a reason. It says the score again in other words. A reason says where the number comes from: | "It is important" is not a reason. It repeats the score in other words. A reason says where the number comes from: |
| Guide | - **A score is wrong.** You find out that the reach was for a year and not for a quarter. Change it, and write down why. | - **A score is wrong.** You find out that the reach was for a year, not a quarter. Change it, and write down why. |
| Guide | - **Something is not in the scores.** The law asks for it, or another option has to come first. Say that beside the list. A score can't hold it. | - **Something is not in the scores.** The law requires it, or another option has to come first. Say that beside the list. A score can't hold it. |
| Guide | Options with almost the same score are a tie. The gap between 640 and 655 comes from your guesses, so decide by talking about it. | Options with almost the same score are a tie. The gap between 640 and 655 comes from your guesses, so talk it over and decide. |
| Sample | why The old one is switched off on 30 June | why The old one shuts down on June 30 |
| Sample | why Parents ask for it before each vacation | why Parents ask for it before each school break |
| Sample | why Reception wants to plan its evenings | why The front desk wants to plan its evenings |
| Sample | name Pay city tax online | name Pay hotel tax online |
| Sample | name Second water tap | name Second faucet |
| Sample | why The city digs up the street first | why The city is digging up the street first |
| Sample | name Day tickets | name Single-day tickets |
| Skill | - A title has 80 characters at most, the name of an option 120, "Reach counts" 60, a reason 240 and "Why more than 60%" 240. A ranking has 200 options at most. | - Keep a title to 80 characters, the name of an option to 120, "Reach counts" to 60, a reason to 240 and "Why more than 60%" to 240. A ranking can have up to 200 options. |
| Skill | - The Musts take 60% of the effort at most, so that there is something to give up if the work takes longer. If they take more, ask me which one we could do without. If I say none, put my reason after "Why more than 60%:". | - The Musts take no more than 60% of the effort, so that there is something to give up if the work takes longer. If they take more, ask me which one we could do without. If I say none, put my reason after "Why more than 60%:". |
| Skill | Write Reach and Effort without commas or units, with two decimals at most, such as 1200 or 1.5. | Write Reach and Effort without commas or units, with up to two decimal places, such as 1200 or 1.5. |
| Skill | - The line under the heading is `Method: MoSCoW.`, with `Why more than 60%: The law asks for it.` after it only if the Musts take more and I gave a reason. | - The line under the heading is `Method: MoSCoW.`, with `Why more than 60%: The law requires it.` after it only if the Musts take more and I gave a reason. |
| Skill | 2. List the gaps, with the one that matters most first. For each, ask the one question that would close it, such as "How many members a month would use dark mode?" Ask three at most. | 2. List the gaps, with the one that matters most first. For each, ask the one question that would close it, such as "How many members a month would use dark mode?" Ask no more than three. |

### process-map

| Where | Before | After |
|---|---|---|
| Screen | It has {steps.length} steps. The most is {STEP_LIMIT}. | It has {steps.length} steps. The limit is {STEP_LIMIT}. |
| Screen | The steps have to be numbered 1, 2, 3 and on. Step {steps[odd].number} is where step {odd + 1} should be. | The steps have to be numbered 1, 2, 3 and so on. Step {steps[odd].number} is where step {odd + 1} should be. |
| Screen | {PART_NAMES[part]} is {typed.length} characters. The most is {LIMITS[part]}. | {PART_NAMES[part]} is {typed.length} characters. The limit is {LIMITS[part]}. |
| Screen | That would make {total} steps. The most is {STEP_LIMIT}. Nothing was added. | That would make {total} steps. The limit is {STEP_LIMIT}. Nothing was added. |
| Screen | A map has {STEP_LIMIT} steps at most, and this one is full. Split the process into two maps. | This map is full. The limit is {STEP_LIMIT} steps. Split the process into two maps. |
| Guide | # Half of the process is what happens when it goes wrong | # Half the process is what happens when it goes wrong |
| Guide | Then someone asks: "And if the painting is already lent out?" It turns out that the office calls the school, the school picks another one, and the calendar is checked again. That happens with every third request. It takes more time than all the other steps, and it was not on the map. | Then someone asks: "What if the painting is already on loan?" It turns out that the office calls the school, the school picks another one, and the calendar is checked again. That happens with one in three requests. It takes more time than all the other steps, and it was not on the map. |
| Guide | Then write who does it, as a role or a team and not as a name. Each one gets a lane in the diagram. Write it the same way each time, or one team gets two lanes. | Then write who does it, as a role or a team, not as a name. Each one gets a lane in the diagram. Write it the same way each time, or one team gets two lanes. |
| Guide | For each question, ask the people who do the work what happens after a no. If the answer is "that never happens", ask when it last did. | For each question, ask the people who do the work what happens when the answer is no. If the answer is "that never happens", ask when it last did. |
| Sample | who Shop counter | who Front counter |
| Sample | name Tell them which bakery nearby could help | name Suggest another bakery nearby |
| Sample | who Workshop helper | who Shop helper |
| Sample | name Write the bill | name Write up the bill |
| Sample | noQuestionReason The kitchen has checked the menu, and a late one harms nobody | noQuestionReason The kitchen has checked the menu, and a late one does no harm |
| Sample | who Canteen desk | who Cafeteria desk |
| Sample | name Tell the member that the card is there | name Tell the member that the card is ready |
| Sample | title Booking a swimming lesson | title Booking a swim lesson |
| Sample | who Reception | who Front desk |
| Sample | name Is there a place in a group? | name Is there a spot in a group? |
| Sample | name Take it to the paper bin | name Put it in the recycling bin |
| Skill | You turn my notes into a list of steps: what happens, who does it, and where it goes next. Most notes only tell what happens when all goes well. Half of a process is what happens when it does not, so you ask for that. A map is ready when every path through it gets to an end. | You turn my notes into a list of steps: what happens, who does it, and where it goes next. Most notes only say what happens when everything goes well. Half of a process is what happens when it doesn't, so you ask for that. A map is ready when every path through it gets to an end. |
| Skill | 3. If something is missing, ask me before you write. Ask no more than three questions, all at once. If my notes have only the case where all goes well, one question is always "Where can this go another way, and what happens then?" If I can't answer now, write the map with what you have. | 3. If something is missing, ask me before you write. Ask no more than three questions, all at once. If my notes have only the case where everything goes well, one question is always "Where can this go another way, and what happens then?" If I can't answer now, write the map with what you have. |
| Skill | - Never invent a step, who does it, or what happens after a no. If my notes don't say, leave it out and ask, even if the answer seems obvious. | - Never invent a step, who does it, or what happens when the answer is no. If my notes don't say, leave it out and ask, even if the answer seems obvious. |
| Skill | - Map what happens now, as I described it, and not how it should be. If my notes have both, ask me which one to map. If you see something that could be better, leave it out of the map. | - Map what happens now, as I described it, not how it should be. If my notes have both, ask me which one to map. If you see something that could be better, leave it out of the map. |
| Skill | - A title has 80 characters at most, a step 120, "Who" 60 and "Why nothing can go wrong" 240. A map has 60 steps at most. If there are more, split the process into two maps and tell me where. Each map has its own heading and starts again at step 1, and no step can go to a step in the other map. If one has to, write "(not chosen yet)" there and tell me. | - Keep a title to 80 characters, a step to 120, "Who" to 60 and "Why nothing can go wrong" to 240. A map can have up to 60 steps. If there are more, split the process into two maps and tell me where. Each map has its own heading and starts again at step 1, and no step can go to a step in the other map. If one has to, write "(not chosen yet)" there and tell me. |
| Skill | - Ask it so that the answer is yes or no: "Is the order complete?" and not "What is the state of the order?" | - Ask it so that the answer is yes or no: "Is the order complete?", not "What is the state of the order?" |
| Skill | Put the map in one code block, exactly like this, with nothing else inside it. Two maps go in the same block. Number the steps 1, 2, 3 and on, and keep each step on one line. | Put the map in one code block, exactly like this, with nothing else inside it. Two maps go in the same block. Number the steps 1, 2, 3 and so on, and keep each step on one line. |
| Skill | - A question always says "If yes:", also when it goes to the next step. | - A question always says "If yes:", even when it goes to the next step. |
| Skill | - If I have not said what happens after a no, leave out "If no:". If I have not said who does a step, leave out "Who:". | - If I have not said what happens when the answer is no, leave out "If no:". If I have not said who does a step, leave out "Who:". |
| Template | What happens after a no | What happens if the answer is no |
| Template | Number the steps of each map 1, 2, 3 and on. | Number the steps of each map 1, 2, 3 and so on. |
| Template | What comes next, or after a yes | What comes next, or if the answer is yes |
| Template | 5. Next: "The next step", "The end" or a step number, such as 4. For a question, this is what happens after a yes. Left empty, it is the next step. | 5. Next: "The next step", "The end" or a step number, such as 4. For a question, this is what happens if the answer is yes. Left empty, it is the next step. |
| Template | 4. Write who does it, as a role or a team and not as a name. | 4. Write who does it, as a role or a team, not as a name. |
| Template | 2. Number the steps of each map 1, 2, 3 and on. The rows stay in the order of the file. | 2. Number the steps of each map 1, 2, 3 and so on. The rows stay in the order of the file. |

### readout-builder

| Where | Before | After |
|---|---|---|
| Screen | A readout holds {FACT_LIMIT} facts at most. Split it into two readouts. | This readout is full. The limit is {FACT_LIMIT} facts. Split it into two readouts. |
| Screen | It has {facts.length} facts. The most is {FACT_LIMIT}. | It has {facts.length} facts. The limit is {FACT_LIMIT}. |
| Screen | Nothing here is a problem. What would you not like to be asked about? If there is really nothing, say why. | Nothing here is a problem. What do you hope nobody asks about? If there is really nothing, say why. |
| Screen | such as choose if we open in all five stores or in three | such as decide whether we open in all five stores or in three |
| Screen | such as 20 May | such as May 20 |
| Screen | Finishes the words 'needed by', such as '20 May' or 'the end of the month'. | Finishes the words 'needed by', such as 'May 20' or 'the end of the month'. |
| Screen | such as 14 May 2027 | such as May 14, 2027 |
| Screen | {PART_NAMES[part]} is {length} characters. The most is {limit}. | {PART_NAMES[part]} is {length} characters. The limit is {limit}. |
| Screen | That would make {total} facts. The most is {FACT_LIMIT}. Nothing was added. | That would make {total} facts. The limit is {FACT_LIMIT}. Nothing was added. |
| Guide | You write one update for your sponsor and one for your team. By Thursday they have met in the corridor, and they have heard two different things. Now they wonder which one was true. | You write one update for your sponsor and one for your team. By Thursday they have run into each other in the hallway, and they have heard two different things. Now they wonder which one was true. |
| Guide | A shop tries out online returns in five stores. On Friday the analyst writes to the sponsor: "The pilot is on track." To the team they write: "The scanners in two stores can't read the new labels." | A retailer tries out online returns in five stores. On Friday the analyst writes to the sponsor: "The pilot is on track." To the team they write: "The scanners in two stores can't read the new labels." |
| Guide | In the sponsor's version the meaning comes first and the fact after it. So write "Returns in two stores take a week longer" and not "They take a week longer". | In the sponsor's version the meaning comes first and the fact after it. So write "Returns in two stores take a week longer", not "They take a week longer". |
| Guide | It is tempting to tell the team about a problem and wait with the sponsor until it is fixed. If it is fixed in time, nobody will know. If it is not, the sponsor hears about it late, and from someone else. | It is tempting to tell the team about a problem and wait to tell the sponsor until it is fixed. If it is fixed in time, nobody will know. If it is not, the sponsor hears about it late, and from someone else. |
| Guide | Ask yourself what you would not like to be asked about in the meeting. That is usually the fact that is missing. If there is really nothing, say why. | Ask yourself what you hope nobody asks about in the meeting. That is usually the fact that is missing. If there is really nothing, say why. |
| Guide | "Let me know what you think" gets no answer. "Choose if we open in all five stores or in three, by 20 May" does. Say what you need and by when. | "Let me know what you think" gets no answer. "Decide whether we open in all five stores or in three, by May 20" does. Say what you need and by when. |
| Guide | "Ready" means that nothing is missing. The tool can't see if your facts are true, or if your sponsor will care. Check every number before you send it. | "Ready" means that nothing is missing. The tool can't tell if your facts are true, or if your sponsor will care. Check every number before you send it. |
| Guide | Write roles and not names. People forward readouts, and you don't choose to whom. | Write roles, not names. People forward readouts, and you don't get to choose who sees them. |
| Guide | Excel changes some text when it opens a CSV file, such as "14 May" to a date. The tool protects text like that with an apostrophe in front, and import takes it off again. Leave it there. | Excel changes some text when it opens a CSV file. For example, "May 14" becomes a date. The tool protects text like that with an apostrophe in front, and import takes it off again. Leave the apostrophe there. |
| Sample | asOf 14 May 2027 | asOf May 14, 2027 |
| Sample | needWhat Choose if we open in all five stores or in three | needWhat Decide whether we open in all five stores or in three |
| Sample | needBy 20 May | needBy May 20 |
| Sample | team Order labels before 28 May | team Order labels before May 28 |
| Sample | asOf 30 April 2027 | asOf April 30, 2027 |
| Sample | needWhat Choose if we stop opening late on Fridays | needWhat Decide whether we stop opening late on Fridays |
| Sample | needBy 10 May | needBy May 10 |
| Sample | asOf 21 May 2027 | asOf May 21, 2027 |
| Sample | sponsor The safety check on 1 June can go ahead | sponsor The safety check on June 1 can go ahead |
| Sample | team Wear the new shoes from Monday | team Wear the new safety shoes starting Monday |
| Sample | sponsor The rent stops on 30 June, a month early | sponsor The rent stops on June 30, a month early |
| Sample | text Two forklifts are at the garage until Monday | text Two forklifts are in the repair shop until Monday |
| Sample | text The new gate opens at six and not at seven | text The new gate opens at six, not seven |
| Sample | team Change the start time in the rota | team Change the start time in the schedule |
| Sample | text The canteen is not ready | text The cafeteria is not ready |
| Sample | sponsor We pay for lunch until the canteen opens, at 400 dollars a week | sponsor We pay for lunch until the cafeteria opens, at 400 dollars a week |
| Sample | text The insurance for the new building started on 1 May | text The insurance for the new building started on May 1 |
| Sample | text The power goes off on 6 June between six and eight | text The power goes off on June 6 between six and eight |
| Sample | asOf 19 May 2027 | asOf May 19, 2027 |
| Sample | team Keep to the weights in the recipe | team Stick to the weights in the recipe |
| Sample | text The menu changes back on 1 September | text The menu changes back on September 1 |
| Sample | sponsor The contract for fruit ends on 31 August | sponsor The contract for fruit ends on August 31 |
| Sample | asOf 12 May 2027 | asOf May 12, 2027 |
| Sample | needBy 31 May | needBy May 31 |
| Sample | title Repair days at the bike workshop | title Repair days at the bike shop |
| Sample | asOf 15 May 2027 | asOf May 15, 2027 |
| Sample | needBy 25 May | needBy May 25 |
| Sample | asOf 6 May 2027 | asOf May 6, 2027 |
| Sample | needWhat Choose if we pay for clearer bins | needWhat Decide whether we pay for clearer bins |
| Sample | needBy 1 June | needBy June 1 |
| Sample | text One truck in eight is turned away because of wrong waste | text One truck in eight is turned away because of the wrong trash |
| Sample | sponsor Each wrong load costs 220 dollars extra | sponsor Each rejected load costs 220 dollars extra |
| Sample | text Recycled waste went from 41% to 48% | text Recycling went from 41% to 48% |
| Sample | sponsor We are two points from the goal of the city | sponsor We are two points from the city's goal |
| Sample | asOf 18 May 2027 | asOf May 18, 2027 |
| Sample | text Every third new member stops within three months | text One in three new members quits within three months |
| Sample | text The membership list has 40 people twice | text The membership list has 40 people on it twice |
| Sample | asOf 3 May 2027 | asOf May 3, 2027 |
| Sample | team Keep the heating at 20 degrees | team Leave the thermostat where it is |
| Sample | title Waiting times at the clinic | title Wait times at the clinic |
| Skill | 3. If something is missing, ask me before you write. Ask no more than three questions, all at once. If my notes have no problem in them, one question is always "What is going wrong, or what would you not like to be asked about?" If I can't answer now, write the readout with what you have. | 3. If something is missing, ask me before you write. Ask no more than three questions, all at once. If my notes have no problem in them, one question is always "What is going wrong, or what do you hope nobody asks about?" If I can't answer now, write the readout with what you have. |
| Skill | - "By when" finishes the words "needed by", such as "20 May". | - "By when" finishes the words "needed by", such as "May 20". |
| Skill | - A title has 80 characters at most. A fact, what it means, "Bottom line", "What exactly" and both reasons have 240 each. "By when" and "As of" have 60 each. A readout has 30 facts at most. | - Keep a title to 80 characters. Keep a fact, what it means, "Bottom line", "What exactly" and both reasons to 240 each, and "By when" and "As of" to 60 each. A readout can have up to 30 facts. |
| Skill | - **As of:** 3 March 2027 | - **As of:** March 3, 2027 |
| Skill | - **What exactly:** Choose if we keep Fridays open late until summer | - **What exactly:** Decide whether we keep Fridays open late until summer |
| Skill | - **By when:** 15 March | - **By when:** March 15 |
| Skill | 3. **The heating is serviced on 22 March.** Kind: Worth knowing. Who gets it: Team only. For the team: Tell visitors that evening is closed. | 3. **The heating gets serviced on March 22.** Kind: Worth knowing. Who gets it: Team only. For the team: Tell visitors that evening is closed. |
| Template | Such as 14 May 2027. The first row of a readout is enough. | Such as May 14, 2027. The first row of a readout is enough. |
| Template | Such as 20 May | Such as May 20 |
| Template | 14 May 2027 | May 14, 2027 |
| Template | Choose if we open in all five stores or in three | Decide whether we open in all five stores or in three |
| Template | 20 May | May 20 |

### release-forecaster

| Where | Before | After |
|---|---|---|
| Screen | 85 percent, a date to promise | 85 percent, a date you can promise |
| Screen | 95 percent, nearly sure | 95 percent, almost certain |
| Screen | Drawn {count(RUNS)} times from your own history. Only whole periods count, so a date can be surer than its row says. It only holds if the next periods look like the last ones. | Based on {count(RUNS)} random draws from your own history. Only full periods count, so a date can be more certain than its row says. It only holds if the next periods look like the last ones. |
| Screen | All four dates are the same, because little is left or your periods hardly differ. Real life differs more. | All four dates are the same, because there is little left or your periods are almost the same. Real life varies more. |
| Screen | This is little history. With 10 periods or more the dates are safer to use. | That is not much history. With 10 or more periods, the dates are safer to use. |
| Screen | Type what the team finished each week and how much is left. The tool plays the future 10,000 times, and shows how sure each date is. | Type what the team finished each week and how much is left. The tool plays out the future 10,000 times, and shows how sure each date is. |
| Screen | Work that is added later makes every date later. Count what you already expect. | Work that gets added pushes every date back. Count what you already expect. |
| Screen | A date that somebody asked for. | A date that someone asked for. |
| Screen | optional, such as 5 April | optional, such as April 5 |
| Screen | What was finished in each of the last weeks? {LEAST_HISTORY} of them make a forecast. | What was finished in each of the last few weeks? You need {LEAST_HISTORY} for a forecast. |
| Screen | {count} {count === 1 ? 'period says' : 'periods say'} too little. Add {LEAST_HISTORY - count} more, and there is a forecast. | {count} {count === 1 ? 'period is' : 'periods are'} not enough. Add {LEAST_HISTORY - count} more to get a forecast. |
| Screen | Web shop, first release | Online store, first release |
| Guide | But an average is a date you miss about half the time. It is as if you tell everybody to meet at a place that you reach in time every other day. | But an average is a date you miss about half the time. It is like telling everyone to meet at a time you only make every other day. |
| Guide | The tool plays the future with your own past. It does this: | The tool plays out the future with your own past. It does this: |
| Guide | - **85 percent** is a date to promise. If the coming weeks are like the past ones, you miss it at most one time in seven. | - **85 percent** is a date you can promise. If the coming weeks are like the past ones, you miss it at most one time in seven. |
| Guide | Only whole weeks count, so a date can be surer than its row says. | Only full weeks count, so a date can be more certain than its row says. |
| Guide | Give two of them together. "Half a chance by June 13, and we would promise June 27." People ask what lies between the two. That is the talk you want. | Give two of them together. "It's 50-50 by June 13, and we would promise June 27." People will ask about the gap between the two. That is the conversation you want. |
| Guide | ## A date that somebody asked for | ## A date that someone asked for |
| Guide | Five weeks is the least the tool works with. Ten is better. With so few, you will miss dates more often than the numbers say. | The tool needs at least five weeks. Ten is better. With so few, you will miss dates more often than the numbers say. |
| Guide | The forecast believes that the next weeks look like the last ones. It is wrong when: | The forecast assumes that the next weeks will look like the last ones. It is wrong when: |
| Guide | - somebody leaves or joins the team | - someone leaves or joins the team |
| Guide | - the work that is left is of another kind | - the work that is left is a different kind |
| Guide | - bad weeks come one after the other, because the tool draws each week on its own | - bad weeks come in a row, because the tool draws each week on its own |
| Guide | For the last one, count what you expect to be added. Then look again every week. A forecast is a photo, not a contract. | For the last one, count what you expect to be added. Then look again every week. A forecast is a snapshot, not a contract. |
| Sample | when 1 February | when February 1 |
| Sample | when 8 February | when February 8 |
| Sample | when 15 February | when February 15 |
| Sample | when 22 February | when February 22 |
| Sample | when 1 March | when March 1 |
| Sample | when 8 March | when March 8 |
| Sample | when 15 March | when March 15 |
| Sample | when 22 March | when March 22 |
| Sample | when 29 March | when March 29 |
| Sample | when 5 April | when April 5 |
| Sample | when 12 April | when April 12 |
| Skill | You turn my notes into a forecast: what the team finished in each of the last periods, and how much is left. A forecast is a range and never one date. The tool that I paste it into plays the future 10,000 times from that history, and works out the dates. | You turn my notes into a forecast: what the team finished in each of the last periods, and how much is left. A forecast is a range and never one date. The tool that I paste it into plays out the future 10,000 times from that history, and works out the dates. |
| Skill | 5. If somebody asked for a date, write it down. | 5. If someone asked for a date, write it down. |
| Skill | - Leave the dates and percentages to the tool, and never make them up. Only if you can run code, and really played the future with it, may you give dates yourself. Then say how you did it, and give at least two. | - Leave the dates and percentages to the tool, and never make them up. Only if you can run code, and really played out the future with it, may you give dates yourself. Then say how you did it, and give at least two. |
| Skill | - Say so when there is too little of it. Fewer than 5 periods give no forecast, and with fewer than 10 the dates are not safe yet. | - Say so when there is too little of it. Fewer than 5 periods give no forecast, and with fewer than 10, the dates are not reliable yet. |
| Skill | - Use the periods as they were, also the bad ones. If I want to leave one out, ask why it can't happen again. | - Use the periods as they were, even the bad ones. If I want to leave one out, ask why it can't happen again. |
| Skill | - Numbers have a period and at most two digits after it, such as 7.5. Dates are written as 2027-05-03. | - Numbers can have up to two decimal places, such as 7.5. Dates are written as 2027-05-03. |
| Skill | - "When" has 40 characters at most, and a title 80. A forecast has 100 periods at most. | - Keep "When" to 40 characters and a title to 80. A forecast can have up to 100 periods. |
| Skill | \| 11 January \| 5 \| | \| January 11 \| 5 \| |
| Skill | \| 25 January \| 3 \| | \| January 25 \| 3 \| |
| Skill | \| 8 February \| 6 \| | \| February 8 \| 6 \| |
| Skill | \| 22 February \| 0 \| | \| February 22 \| 0 \| |
| Skill | \| 8 March \| 4 \| | \| March 8 \| 4 \| |
| Skill | \| 22 March \| 7 \| | \| March 22 \| 7 \| |
| Skill | \| 5 April \| 5 \| | \| April 5 \| 5 \| |
| Skill | \| 19 April \| 4 \| | \| April 19 \| 4 \| |
| Skill | 3. Ask what could make the next periods different from the last ones: people who leave, a holiday, another kind of work. | 3. Ask what could make the next periods different from the last ones: people who leave, a holiday, a different kind of work. |
| Template | "forecast" can have 80 characters at most. | "forecast" can be up to 80 characters. |
| Template | "left" can have 20 characters at most. | "left" can be up to 20 characters. |
| Template | "start" can have 20 characters at most. | "start" can be up to 20 characters. |
| Template | "asked for" can have 20 characters at most. | "asked for" can be up to 20 characters. |
| Template | "when" can have 40 characters at most. | "when" can be up to 40 characters. |
| Template | "finished" can have 10 characters at most. | "finished" can be up to 10 characters. |
| Template | 5. Use at least 5 periods. 10 is better. | 5. Use at least 5 periods. 10 or more is better. |
| Template | Web shop | Online store |
| Template | 29 March | March 29 |
| Template | 5 April | April 5 |
| Template | 12 April | April 12 |
| Template | Two more weeks are needed here. With 5 periods, the tool plays the future 10,000 times and gives four dates. | This one needs two more weeks. With 5 periods, the tool plays out the future 10,000 times and gives four dates. |

### requirement-checker

| Where | Before | After |
|---|---|---|
| Screen | Give each a requirement of its own. | Give each one its own requirement. |
| Screen | Nothing was found. Ask someone who has to test it how they would. | Nothing was found. Ask the person who has to test it how they would do that. |
| Screen | Paste your requirements and see the words that two people would read differently. It points and asks. You decide. | Paste your requirements and see the words that two people would read differently. It flags and asks. You decide. |
| Screen | One need in each. Say who does what, and how much. | One need per requirement. Say who does what, and how much. |
| Screen | the shop must... | the store must... |
| Screen | Take out the one that is there twice | Remove the duplicate |
| Screen | {name} holds two needs. If only one of them works, is it done? | {name} has two needs. If only one of them works, is it done? |
| Guide | Everyone in the meeting agrees that the page must be fast. The developer thinks of three seconds. The shop manager thinks of half of one. Nobody notices until the page is built, and then both are right. | Everyone in the meeting agrees that the page must be fast. The developer thinks of three seconds. The store manager thinks of half a second. Nobody notices until the page is built, and then both are right. |
| Guide | A shop writes this down: | A store writes this down: |
| Guide | - The warehouse must hand over an order to the courier within 1 working day. | - The warehouse must hand over an order to the carrier within 1 working day. |
| Guide | - The shop must email the customer when an order is handed over. | - The store must email the customer when an order is handed over. |
| Guide | Nothing about the shop changed. Only the guessing is gone. | Nothing about the store changed. Only the guessing is gone. |
| Guide | "The total must be shown" does not say by what. The till, the website or the person behind the counter? Someone will fill in the answer, and it may not be yours. | "The total must be shown" does not say by what. The register, the website or the person behind the counter? Someone will fill in the answer, and it may not be yours. |
| Guide | Start with the one who acts: "The till must show the total". If you can't say who it is, you have found a question that was going to be asked much later. | Start with the one who acts: "The register must show the total". If you can't say who it is, you have found a question that was going to be asked much later. |
| Guide | "The shop must pack and send the order" is two needs. When the order is packed and not sent, is the requirement met? Half of a requirement can't pass a test. | "The store must pack and send the order" is two needs. When the order is packed and not sent, is the requirement met? Half of a requirement can't pass a test. |
| Guide | "Within the time agreed" and "up to the maximum" point at a number and don't say it. Write the number, or say where it is written down. | "Within the time agreed" and "up to the maximum" point to a number without saying it. Write the number, or say where it is written down. |
| Guide | - "Easy to use" can become "A new colleague can sell a ticket without help on their first day". | - "Easy to use" can become "A new employee can sell a ticket without help on their first day". |
| Guide | - "Regularly" can become "Every Monday before 9:00". | - "Regularly" can become "Every Monday before 9 AM". |
| Guide | Then write down why it can stay. Your reason goes along with the requirement, so nobody has to ask again. The finding still shows, but it no longer counts. | Then write down why it can stay. Your reason stays with the requirement, so nobody has to ask again. The finding still shows, but it no longer counts. |
| Guide | "Ready" means that nothing on the list of words and rules was found, or that you said why it can stay. The tool can't see if the requirement is right, or if anyone wants it. | "Ready" means that nothing on the list of words and rules was found, or that you said why it can stay. The tool can't tell if the requirement is right, or if anyone wants it. |
| Sample | text The shop must show the total within 2 seconds | text The store must show the total within 2 seconds |
| Sample | text The shop must send a receipt by email within 5 minutes | text The store must send a receipt by email within 5 minutes |
| Sample | text The shop must accept up to 2 discount codes for each order | text The store must accept up to 2 discount codes for each order |
| Sample | text The shop must store personal data securely | text The store must store personal data securely |
| Sample | text The shop must keep a basket for 30 days | text The store must keep a cart for 30 days |
| Sample | text The shop must refuse a card that is out of date | text The store must refuse a card that has expired |
| Sample | text The shop must show the delivery day before a customer pays | text The store must show the delivery day before a customer pays |
| Sample | text The app must show some books that a member may like | text The app must show some books that a member might like |
| Sample | text It must close after 10 minutes without use | text It must close after 10 minutes of inactivity |
| Sample | text The website must allow no more than the maximum of permits | text The website must allow no more than the maximum number of permits |
| Sample | text The till must print an order number on each receipt | text The register must print an order number on each receipt |
| Sample | text The till must ask for a phone number when an order is over 50 dollars | text The register must ask for a phone number when an order is over 50 dollars |
| Sample | text The baker must see the orders for the next day at 16:00 | text The baker must see the orders for the next day at 4 PM |
| Sample | text The kitchen must know about an allergy before 9:00 on the same day | text The kitchen must know about an allergy before 9 AM on the same day |
| Sample | text The website must let a parent cancel a lunch until 8:00 | text The website must let a parent cancel a lunch until 8 AM |
| Sample | text The app must show the program without a network | text The app must show the program without an internet connection |
| Skill | You check my requirements and show me which ones nobody could test. A requirement is ready when it says who does what, holds one need, has a number where one is needed, and uses no word that two people would measure differently. You point and ask. I decide. | You check my requirements and show me which ones nobody could test. A requirement is ready when it says who does what, has one need, has a number where one is needed, and uses no word that two people would measure differently. You flag and ask. I decide. |
| Skill | - Never rewrite a requirement unless I ask for it. Put my own words in the table, also when they are vague. If I ask for other words, keep what I meant, and show me the old and the new. | - Never rewrite a requirement unless I ask for it. Put my own words in the table, even when they are vague. If I ask for other words, keep what I meant, and show me the old and the new. |
| Skill | - A title has 80 characters at most, a requirement 500, a reference 40 and a reason 240. A list has 200 requirements at most. | - Keep a title to 80 characters, a requirement to 500, a reference to 40 and a reason to 240. A list can have up to 200 requirements. |
| Skill | - Take out the one that is there twice | - Remove the duplicate |
| Skill | 3. For each requirement with a finding and no reason, ask the one question that would close it, such as "How many seconds is fast?" Start with the ones that matter most, and ask five at most. | 3. For each requirement with a finding and no reason, ask the one question that would close it, such as "How many seconds is fast?" Start with the ones that matter most, and ask no more than five. |
| Template | "list" can have 80 characters at most. | "list" can be up to 80 characters. |
| Template | "requirement" can have 500 characters at most. | "requirement" can be up to 500 characters. |
| Template | "reference" can have 40 characters at most. | "reference" can be up to 40 characters. |
| Template | "why it can stay" can have 240 characters at most. | "why it can stay" can be up to 240 characters. |
| Template | 3. Say who does what: "The shop must send a receipt", not "A receipt must be sent". | 3. Say who does what: "The store must send a receipt", not "A receipt must be sent". |
| Template | The shop must show the total within 2 seconds | The store must show the total within 2 seconds |
| Template | The shop must be easy to use | The store must be easy to use |

### stakeholder-map

| Where | Before | After |
|---|---|---|
| Screen | It has {people.length} people. The most is {PEOPLE_LIMIT}. | It has {people.length} people. The limit is {PEOPLE_LIMIT}. |
| Screen | {PART_NAMES[part]} is {value.length} characters. The most is {LIMITS[part]}. | {PART_NAMES[part]} is {value.length} characters. The limit is {LIMITS[part]}. |
| Screen | That would make {total} people. The most is {PEOPLE_LIMIT}. Nothing was added. | That would make {total} people. The limit is {PEOPLE_LIMIT}. Nothing was added. |
| Screen | A map has {PEOPLE_LIMIT} people at most, and this one is full. | This map is full. The limit is {PEOPLE_LIMIT} people. |
| Guide | A swimming pool wants to open an hour earlier. The manager is sure that the lifeguards will be against it, so the plan has a bonus for early shifts. Then someone asks the lifeguards. They like early shifts. What they can't do is open alone, because the rules ask for two people at the pool. | A public pool wants to open an hour earlier. The manager is sure that the lifeguards will be against it, so the plan has a bonus for early shifts. Then someone asks the lifeguards. They like early shifts. What they can't do is open alone, because the rules require two people at the pool. |
| Guide | List everyone who can stop the work, and everyone who has to live with it. Write a role or a group, such as "Lifeguards" or "Swimming clubs". Split a group when its people want different things: early swimmers and school classes are not one group. | List everyone who can stop the work, and everyone who has to live with it. Write a role or a group, such as "Lifeguards" or "Swim clubs". Split a group when its people want different things: early swimmers and school classes are not one group. |
| Guide | - **"Copy as Markdown", "Download CSV" and "Download backup"** hold everything, also what you believe. | - **"Copy as Markdown", "Download CSV" and "Download backup"** hold everything, including what you believe. |
| Sample | name Head of reception | name Front desk manager |
| Sample | name Referring practices | name Referring clinics |
| Sample | belief They expect fewer wrong parcels within a month | belief They expect fewer wrong packages within a month |
| Sample | test Ask how they know that a parcel is missing | test Ask how they know that a package is missing |
| Sample | test Look at the timetable for the four main routes | test Look at the bus schedule for the four main routes |
| Sample | title Digital job cards in the workshop | title Digital work orders in the shop |
| Sample | name Workshop owner | name Shop owner |
| Sample | test Ask how often a card was lost last month | test Ask how often a work order was lost last month |
| Sample | title New menu system for the canteen | title New menu system for the cafeteria |
| Sample | name School head | name Principal |
| Sample | name Pupils who eat in the canteen | name Students who eat in the cafeteria |
| Sample | belief They choose at the counter and not from the menu | belief They choose at the counter, not from the menu |
| Sample | title Online permits for street parties | title Online permits for block parties |
| Sample | name Fire service | name Fire department |
| Skill | - A belief is mine, from what I wrote or said. Write one for each person: the one that would hurt most if it were wrong. Everyone with high influence needs one. For the others it is welcome, not needed. | - A belief is mine, from what I wrote or said. Write one for each person: the one that would hurt most if it were wrong. Everyone with high influence needs one. For the others it is optional. |
| Skill | - Write about people in a way I could show them. Use roles instead of names, such as "Head of reception". Write what they do and need at work, and nothing about their character, health or private life. If my notes have something like that, leave it out and tell me that you did, without repeating it. | - Write about people in a way I could show them. Use roles instead of names, such as "Front desk manager". Write what they do and need at work, and nothing about their character, health or private life. If my notes have something like that, leave it out and tell me that you did, without repeating it. |
| Skill | - A title has 80 characters at most, a person 120, and a belief, a test, what was found and "Why nobody to keep informed" 240 each. A map has 200 people at most. | - Keep a title to 80 characters, a person to 120, and a belief, a test, what was found and "Why nobody to keep informed" to 240 each. A map can have up to 200 people. |
| Skill | - **Members who pay fines in cash.** Influence: Low. Interest: High. Belief: Most of them have no bank card. Test: Count cash payments for two weeks and ask why. | - **Members who pay fines in cash.** Influence: Low. Interest: High. Belief: Most of them have no debit card. Test: Count cash payments for two weeks and ask why. |
| Template | Such as "Head of reception". Write nothing you would not say to them. | Such as "Front desk manager". Write nothing you would not say to them. |
| Template | The example has a gap. Nobody has said how to test what the fire service needs. The tool finds gaps like this one for you. | The example has a gap. Nobody has said how to test what the fire department needs. The tool finds gaps like this one for you. |
| Template | Online permits for street parties | Online permits for block parties |
| Template | Fire service | Fire department |

### status-map

| Where | Before | After |
|---|---|---|
| Screen | What it is a map of | What you are mapping |
| Screen | Every move that is not here must be refused. | Every move that isn't listed here must be refused. |
| Screen | From, to, who may do it and when. A status by its name or its number. | From, to, who can do it and when. A status by its name or its number. |
| Screen | Who may do it | Who can do it |
| Screen | In which status is it finished? | Which status means it is finished? |
| Screen | Moves {first + 1} and {number} are the same. Is one of them meant to be another? | Moves {first + 1} and {number} are the same. Is one of them meant to be something else? |
| Screen | From a start you never reach {name}. How does it get there? | You can never reach {name} from a start. How does it get there? |
| Screen | From {name} you never reach an end. What is the way out? | You can never reach an end from {name}. What is the way out? |
| Screen | Who may move it from {nameOf(map, from)} to {nameOf(map, to)}? | Who can move it from {nameOf(map, from)} to {nameOf(map, to)}? |
| Screen | May go to | Can go to |
| Guide | - **Moves:** how it gets from one to the next, and who may do that. | - **Moves:** how it gets from one to the next, and who can do that. |
| Guide | If you find yourself writing verbs, you are making a process map. That is a good thing to have, but another one. | If you find yourself writing verbs, you are making a process map. That is worth having too, but it is something else. |
| Guide | Three questions help to find the statuses: | Three questions help you find the statuses: |
| Guide | - **A dead end:** a status that is not an end, and has no way out. "On hold" is a well-known one. Everybody knows how a request gets there, and nobody knows how it gets back. | - **A dead end:** a status that is not an end, and has no way out. "On hold" is a common one. Everyone knows how a request gets there, and nobody knows how it gets back. |
| Guide | ## Who may do it | ## Who can do it |
| Guide | "It gets approved" is half a rule. Who may approve it? If the answer is "the system", write what the system looks at, under "When". | "It gets approved" is half a rule. Who can approve it? If the answer is "the system", write what the system checks, under "When". |
| Guide | Two people can make the same move under other conditions. Then write it twice, once for each. When one person can do it for two reasons, write it once, with both under "When". | Two people can make the same move under different conditions. Then write it twice, once for each. When one person can do it for two reasons, write it once, with both under "When". |
| Sample | name Basket | name Cart |
| Sample | name On its way | name Shipped |
| Sample | when The basket has something in it | when The cart has something in it |
| Sample | when The full amount came in | when The full amount was paid |
| Sample | when The money is paid back | when The money is refunded |
| Sample | when Somebody signed for it | when Someone signed for it |
| Sample | name Asked | name Requested |
| Sample | name Refused | name Denied |
| Sample | name Handed in | name Submitted |
| Sample | when An answer came in | when The customer replied |
| Sample | when All drawings are there | when All the drawings are in |
| Sample | name Met | name Interviewed |
| Sample | name Stopped | name Left |
| Sample | title Parcel locker | title Package locker |
| Skill | You turn my notes into a list of the statuses that one thing can have, and the moves allowed between them. A map is ready when everything that starts can reach an end, and somebody may make every move. A move that is not on the map must be refused. | You turn my notes into a list of the statuses that one thing can have, and the moves allowed between them. A map is ready when everything that starts can reach an end, and someone can make every move. A move that is not on the map must be refused. |
| Skill | 4. List the moves. Say for each who may make it, and when, if my notes give a condition. | 4. List the moves. Say for each who can make it, and when, if my notes give a condition. |
| Skill | - Ask me who may make each move that my notes leave open. Leave that cell empty until I answer. | - Ask me who can make each move that my notes leave open. Leave that cell empty until I answer. |
| Skill | - A status is a state something is in, such as "Sent". A step that people do, such as "Send the letter", is not a status. Ask what the state is called after it. | - A status is a state something is in, such as "Sent". A step that people do, such as "Send the letter", is not a status. Ask what the state after it is called. |
| Skill | - Nothing leaves an end. If something can be opened again, its status is in between. | - Nothing leaves an end. If something can be reopened, its status is in between. |
| Skill | - The same move by the same person is there once. If my notes give two conditions, put both under "When". | - List the same move by the same person only once. If my notes give two conditions, put both under "When". |
| Skill | - A status has 40 characters at most, "who" 60, "when" 120 and a title 80. A map has 30 statuses and 100 moves at most. | - Keep a status to 40 characters, "who" to 60, "when" to 120 and a title to 80. A map can have up to 30 statuses and 100 moves. |
| Skill | 3. Ask one question for each dead end, each status that nothing leads to and each move without somebody who may make it. | 3. Ask one question for each dead end, each status that nothing leads to and each move that doesn't say who can make it. |
| Template | "map" can have 80 characters at most. | "map" can be up to 80 characters. |
| Template | "status" can have 40 characters at most. | "status" can be up to 40 characters. |
| Template | "who" can have 60 characters at most. | "who" can be up to 60 characters. |
| Template | "when" can have 120 characters at most. | "when" can be up to 120 characters. |
| Template | 4. Write who may make each move. "when" is optional. | 4. Write who can make each move. "when" is optional. |

### story-splitter

| Where | Before | After |
|---|---|---|
| Screen | Write the big story, then cut it into slices that each do something for somebody. The tool turns away slices that are only a layer, such as "build the database". | Write the big story, then cut it into slices that each do something for someone. The tool turns away slices that are only a layer, such as "build the database". |
| Screen | a big story to be split | a big story to split |
| Screen | What is the smallest part that already helps somebody? Put the one to build first on top. | What is the smallest part that would already help someone? Put the one to build first at the top. |
| Screen | The slice, how you cut it (path, rule, data, role or step), what it gives, and who it is for when that is somebody else. Only the first one is needed. | The slice, how you cut it (path, rule, data, role or step), what it gives, and who it is for if that is someone else. Only the first one is needed. |
| Screen | only when it is somebody else | only if it is someone else |
| Screen | Slice {number} has no text. What can somebody do with it? | Slice {number} has no text. What can someone do with it? |
| Screen | Slice {number}, "{text.trim()}", is a layer. Nobody can do anything with it yet. What could somebody do first? | Slice {number}, "{text.trim()}", is a layer. Nobody can do anything with it yet. What could someone do first? |
| Screen | What does somebody get from slice {number}, when it is the only one that is there? | What does someone get from slice {number} if it is the only one you build? |
| Screen | What is the smallest part that already helps somebody? | What is the smallest part that would already help someone? |
| Screen | For whom is it worth the most? | Who is it worth the most to? |
| Screen | Which step helps already, when the others stay as they are? | Which step already helps if the others stay as they are? |
| Screen | Build them in this order. After each one, somebody can do something new. | Build them in this order. After each one, someone can do something new. |
| Guide | Think of a cake. It has layers: sponge, cream, icing. Nobody wants to eat only the sponge. You cut a slice, and it has a bit of everything. | Think of a layer cake. It has cake, filling and frosting. Nobody wants to eat only the filling. You cut a slice, and it has a bit of everything. |
| Guide | A slice of a story goes through everything, from the screen to the data. It may be very thin. But on the day it is there, somebody can do something they couldn't do before. | A slice of a story goes through everything, from the screen to the data. It may be very thin. But the day it is ready, someone can do something they couldn't do before. |
| Guide | The test is one question: "What does somebody get when this is the only one that is there?" If the answer is "nothing yet", it is a layer. | The test is one question: "What does someone get if this is the only one you build?" If the answer is "nothing yet", it is a layer. |
| Guide | - **By path.** What is the simplest way through, when nothing goes wrong? Order one cake, and pay in the shop. | - **By path.** What is the simplest way through, when nothing goes wrong? Order one cake, and pay at the bakery. |
| Guide | - **By data.** Which kind of thing comes first? Only the birthday cakes. The wedding cakes still go by phone. | - **By data.** Which kind of thing comes first? Only the birthday cakes. People still order wedding cakes by phone. |
| Guide | - **By role.** For whom is it worth the most? Customers first. The baker reads the orders in an email. Later the baker gets a slice too: say so under "For". | - **By role.** Who is it worth the most to? Customers first. The baker reads the orders in an email. Later the baker gets a slice too: say so under "For". |
| Guide | - **By step.** Which step helps already, when the others stay as they are? See the cakes and prices online, and still call to order. | - **By step.** Which step already helps if the others stay as they are? See the cakes and prices online, and still call to order. |
| Guide | Put the slice on top that helps somebody soonest. Often it is the simplest path. | Put the slice that helps someone soonest at the top. Often it is the simplest path. |
| Guide | It will feel too small. "Is that all?" somebody will say. Yes, and it works next week. You will learn more from five real orders than from two months of plans. | It will feel too small. "Is that all?" someone will say. Yes, and it works next week. You will learn more from five real orders than from two months of plans. |
| Guide | It turns away a slice such as "build the database" or "the API". It finds them with a list of words, so it can miss one. It can't see if a slice is really useful. That is what "What it gives" is for: write it down, and read it out loud. | It turns away a slice such as "build the database" or "the API". It finds them with a list of words, so it can miss one. It can't tell if a slice is really useful. That is what "What it gives" is for: write it down, and read it out loud. |
| Sample | why I don't have to call the shop | why I don't have to call the bakery |
| Sample | text order one birthday cake and pay in the shop | text order one birthday cake and pay at the bakery |
| Sample | gives I know that it is ready when I come | gives I know it is ready when I get there |
| Sample | text report a leaking tap and get called back | text report a leaky faucet and get a call back |
| Sample | text choose a day from the free ones | text choose one of the open days |
| Sample | text claim up to 50 dollars without a check | text claim up to 50 dollars without a review |
| Sample | gives I have small amounts back the same week | gives I get small amounts back the same week |
| Sample | why I don't come for nothing | why I don't show up for nothing |
| Sample | why I can start when I like | why I can start whenever I like |
| Sample | text send back a part of an order | text send back part of an order |
| Sample | text get the money back before it arrives | text get a refund before it arrives |
| Sample | gives I can plan the people in the warehouse | gives I can schedule the warehouse staff |
| Skill | description: Cuts a user story that is too big into smaller ones that each do something for somebody, and never into layers such as "build the database". Use for splitting stories, epics or features. | description: Cuts a user story that is too big into smaller ones that each do something for someone, and never into layers such as "build the database". Use for splitting stories, epics or features. |
| Skill | You help me cut a big story into slices. A slice goes through everything from the screen to the data, however thin it is, and somebody can do something with it on the day it is there. "Build the database" is a layer. It gives nobody anything on its own. | You help me cut a big story into slices. A slice goes through everything from the screen to the data, however thin it is, and someone can do something with it the day it is ready. "Build the database" is a layer. It gives nobody anything on its own. |
| Skill | \| Role \| For whom is it worth the most? \| | \| Role \| Who is it worth the most to? \| |
| Skill | \| Step \| Which step helps already, when the others stay as they are? \| | \| Step \| Which step already helps if the others stay as they are? \| |
| Skill | 5. Ask me which slice comes first. Suggest the one that helps somebody soonest, and put it on top. | 5. Ask me which slice comes first. Suggest the one that helps someone soonest, and put it at the top. |
| Skill | - Say what each slice gives when it is the only one that is there. If you can't, it is not a slice. | - Say what each slice gives if it is the only one I build. If you can't, it is not a slice. |
| Skill | - Write a slice as what somebody can do: "pay by card", not "payment module". | - Write a slice as what someone can do: "pay by card", not "payment module". |
| Skill | - Give at least two slices, and 30 at most. If you have more than about eight, the big story is several stories. Say so. | - Give 2 to 30 slices. If you have more than about eight, the big story is several stories. Say so. |
| Skill | - "Who" has 80 characters at most. "For" has the same. "What", "Why", a slice and what it gives have 200 each. | - Keep "Who" and "For" to 80 characters. Keep "What", "Why", a slice and what it gives to 200 each. |
| Skill | \| report a leaking tap and get called back \| Path \| I can report it at night \| \| | \| report a leaky faucet and get a call back \| Path \| I can report it at night \| \| |
| Skill | \| choose a day from the free ones \| Step \| I can plan to be home \| \| | \| choose one of the open days \| Step \| I can plan to be home \| \| |
| Skill | \| see all open repairs in my building \| Role \| I know which ones to visit first \| caretaker \| | \| see all open repairs in my building \| Role \| I know which ones to visit first \| building manager \| |
| Skill | - "For" is who the slice is for, only when that is somebody else than "Who". Leave it empty otherwise. | - "For" is who the slice is for, only if that is someone other than "Who". Leave it empty otherwise. |
| Template | "title" can have 80 characters at most. | "title" can be up to 80 characters. |
| Template | "who" can have 80 characters at most. | "who" can be up to 80 characters. |
| Template | "what" can have 200 characters at most. | "what" can be up to 200 characters. |
| Template | "slice" can have 200 characters at most. | "slice" can be up to 200 characters. |
| Template | "what it gives" can have 200 characters at most. | "what it gives" can be up to 200 characters. |
| Template | "for" can have 80 characters at most. | "for" can be up to 80 characters. |
| Template | 3. Write one row for each slice. A slice is something that somebody can do. | 3. Write one row for each slice. A slice is something that someone can do. |
| Template | 5. Say what somebody gets when this is the only slice that is there. If that is nothing, cut it another way. | 5. Say what someone gets if this is the only slice you build. If that is nothing, cut it another way. |
| Template | 6. Fill in "for" only when a slice is for somebody else. | 6. Fill in "for" only when a slice is for someone else. |
| Template | 7. Put the one to build first on top. | 7. Put the one to build first at the top. |
| Template | order one cake and pay in the shop | order one cake and pay at the bakery |

### test-case-generator

| Where | Before | After |
|---|---|---|
| Screen | what is true before? | what has to be true first? |
| Screen | The lowest is more than the highest. | The lowest is higher than the highest. |
| Sample | title Parcels up to 20 kg can | title Packages up to 20 kg can |
| Sample | rule Parcels up to 20 kg can be sent by standard delivery | rule Packages up to 20 kg can be sent by standard delivery |
| Sample | setup a parcel with a full address | setup a package with a full address |
| Sample | expected the door stays shut and reception is told | expected the door stays shut and the front desk is told |
| Sample | setup a code that ran out yesterday | setup a code that expired yesterday |
| Sample | expected the total stays the same and a message says the code has ended | expected the total stays the same and a message says the code has expired |

### traceability-matrix

| Where | Before | After |
|---|---|---|
| Screen | "{own}:" is there more than once. Put a backslash before the colon of one that is part of the text: {quote(point)} | "{own}:" appears more than once. Put a backslash before the colon of one that is part of the text: {quote(point)} |
| Screen | {name} is {row[part].length} characters. The most is {LIMITS[part]}. | {name} is {row[part].length} characters. The limit is {LIMITS[part]}. |
| Guide | Some requirements have no story, such as "Pages load in two seconds". Link the test straight to the requirement. | Some requirements have no story, such as "Pages load in two seconds". Link the test directly to the requirement. |
| Guide | A requirement can wait. Write why under "Left out because", such as "Moved to release 2, agreed on 4 May". It stays in the matrix, so nobody has to ask about it twice. | A requirement can wait. Write why under "Left out because", such as "Moved to release 2, agreed on May 4". It stays in the matrix, so nobody has to ask about it twice. |
| Guide | Excel changes some text when it opens a CSV file, such as "007" to 7. The tool protects references like 1.10 and DEC-1 with an apostrophe in front, and import takes it off again. Leave it there. | Excel changes some text when it opens a CSV file. For example, "007" becomes 7. The tool protects references like 1.10 and DEC-1 with an apostrophe in front, and import takes it off again. Leave the apostrophe there. |
| Sample | title Shop returns | title Store returns |
| Sample | text Customers can see where a parcel is | text Customers can see where a package is |
| Sample | text See my parcel on a map | text See my package on a map |
| Skill | - **Tests:** what will be checked, each for a story, or straight for a requirement, such as one about speed or security. | - **Tests:** what will be checked, each for a story, or directly for a requirement, such as one about speed or security. |
| Template | Something that will be checked, for a story or straight for a requirement. | Something that will be checked, for a story or directly for a requirement. |

### user-story-writer

| Where | Before | After |
|---|---|---|
| Sample | why my parcel does not go to my old home | why my package does not go to my old home |
| Sample | given an appointment tomorrow at 09:00 | given an appointment tomorrow at 9:00 AM |
