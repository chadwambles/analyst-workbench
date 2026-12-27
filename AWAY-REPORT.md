# Away report: milestones 37 to 59

Started 25 December 2026. Finished 26 December 2026: `npm run milestone` passed for all 23. Nothing here is on the live site, and nothing is merged. `milestone-59` has everything.

The work also found two rare bugs in saving that the live site has now. They are fixed in `milestone-49` and up, and described there under "Shared code".

## The five decisions that matter most

1. **Does the CSV masker open, stay hidden, or go?** It is built and its tests pass, but the breaker found hidden values that were still in a masked copy, twice. By your rule it stays "Coming soon". What it found is fixed. Some things can still get through, such as nicknames and numbers of fewer than 5 digits. The list is under milestone 51.
2. **Do you approve the new reference pictures?** Each milestone has a commit called "Add the new pictures of milestone N". All 60 desktop pictures of the older tools changed too, because "Data" is now two headings.
3. **Do you approve the specs?** All 23 say "Draft, not approved". Their choices are under "Decisions to confirm", here and in each spec.
4. **Is a reason enough to call something "Ready"?** You asked for no dead ends, so any text under "Keep it because" closes a finding. The tools never judge the reason. It does show in the copies and exports.
5. **Is SQL that was only tried on PostgreSQL good enough?** This is about the category cleaner, the test data maker and the window function builder. They also write SQL for SQL Server and MySQL. I had neither here, so please try one script in each before they go live.

## Milestones

### 37. Data request form: passed

**Preview:** https://analyst-workbench-git-milestone-37-chadwambles.vercel.app/tools/data-request/sample

**Tests:** `npm run milestone` passed for commit `de90b65` ([run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51851396257)). Logic tests: 8,969 passed, 0 failed, 2 skipped. Browser tests: 23,023 passed, 0 failed, 1,205 skipped. Pictures: 130 passed, 0 failed, 0 skipped. Criteria without a test: none.

**Mutation score:** 95.7 percent. The floor is 93.

**Bugs found and fixed**

- A real decision such as "Which nice to have features to drop" could not be kept. The finished request left it out.
- The same question about two different parts of the data was called a duplicate.
- "What was found" said that nothing was found while a duplicate was open.
- "In which region do we sell least" counted as a request for data, because it doesn't start with the question word.

**Decisions to confirm**

- A request can hold several questions, up to 50.
- There has to be a decision, or a reason why there is none. Some numbers are required by law.
- Only words such as "ASAP" are refused as a date. The tool doesn't check whether a date is real.
- The tool never says who should pull the data.
- The heading "Data" is now "Data files" and "SQL", as you asked. That makes seven headings.
- All 60 desktop pictures of the older tools changed because of those headings. They wait for your approval, with four pictures of the new tool.

**Unfinished**

- One line in `CLAUDE.md` is out of date: it says that the starter files of `/add-tool` "are still of the older kind, with an `import.js`". They no longer are. I didn't change it, because that file is yours.
- One browser test has another setup: the test that keeps an opened group in view uses a taller window now. Seven headings no longer fit in the old one. What it checks is the same.

### 38. Dashboard planner: passed

**Preview:** https://analyst-workbench-git-milestone-38-chadwambles.vercel.app/tools/dashboard-planner/sample

**Tests:** `npm run milestone` passed for commit `7bbb4a4` ([run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51859594730)). Logic tests: 9,250 passed, 0 failed, 2 skipped. Browser tests: 23,638 passed, 0 failed, 1,238 skipped. Pictures: 134 passed, 0 failed, 0 skipped. Criteria without a test: none.

**Mutation score:** 94.2 percent. The floor is 91.

**Bugs found and fixed**

- The numbers of the charts in the plan belonged to nothing. The list of sources now names the question of each chart.
- A chart limit over 99 was silently cut.
- Actions such as "and emails the supplier" were flagged as "nobody does anything with it".
- One of the samples could not be imported back.
- Two tests of the Guides page still expected an older title of this tool's guide. That was a mistake in the tests, and it made the first full run fail.

**Decisions to confirm**

- The limit is 8 charts, and you can change it with a reason. It is a rule of thumb, and the page says so.
- A chart that nobody acts on is flagged. "Keep it because" closes it.
- The tool says which charts to make and why. It sends people to the chart chooser, in words, for the type of chart.

**Unfinished**

- Pressing "Duplicate" twice quickly can press "Add a chart" instead. All tools on the shared engine have this.

### 39. Bug report writer: passed

**Preview:** https://analyst-workbench-git-milestone-39-chadwambles.vercel.app/tools/bug-report/sample

**Tests:** `npm run milestone` passed for commit `74180ee` ([run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51864083142)). Logic tests: 9,575 passed, 0 failed, 2 skipped. Browser tests: 24,280 passed, 0 failed, 1,271 skipped. Pictures: 138 passed, 0 failed, 0 skipped. Criteria without a test: none.

**Mutation score:** 95.2 percent. The floor is 90.

**Bugs found and fixed**

- Card numbers with a date behind them weren't noticed. Neither were forms such as "password blue42" and "Pass:".
- "react@18.2.0", "logo@2x.png" and "The password is cut off" were called private details by mistake.
- A private detail came back in the tool's own message about it. It no longer does.
- With two private details in one text, only the first was named.
- Words in quotes, such as the text of an error, were called unclear.

**Decisions to confirm**

- One reason settles everything that was found in the fields of a report. The warning above "Copy report" stays, also with a reason.

**Unfinished**

- Nothing. One of the 16 parts of the run at GitHub ran out of time, because installing the browsers took 27 minutes there. I ran that part again, and it passed.

### 40. Finding writer: passed

**Preview:** https://analyst-workbench-git-milestone-40-chadwambles.vercel.app/tools/finding-writer/sample

**Tests:** `npm run milestone` passed for commit `1499dea` ([run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51872118622)). Logic tests: 9,873 passed, 0 failed, 2 skipped. Browser tests: 24,895 passed, 0 failed, 1,304 skipped. Pictures: 142 passed, 0 failed, 0 skipped. Criteria without a test: none.

**Mutation score:** 97.1 percent. The floor is 94.

**Bugs found and fixed**

- "The new page increased sales by 5 percent" passed as a finding without a cause.
- A curly apostrophe in a label stopped an import. This was in all tools with the shared engine.
- "40 percent never come back" was called too sure.
- Words that people said in an interview were called a claim about a cause.
- "tbd" and "?" counted as a limit of the data.

**Decisions to confirm**

- "Caused" is allowed when the finding says it came from a controlled test.

**Unfinished**

- A second quick press on "Undo" presses what is under it. This is in all tools with the shared engine.
- The bottom bar only counts the facts.

### 41. Use case writer: passed

**Preview:** https://analyst-workbench-git-milestone-41-chadwambles.vercel.app/tools/use-case-writer/sample

**Tests:** `npm run milestone` passed for commit `3bac656` ([run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51877348042)). Logic tests: 10,061 passed, 0 failed, 2 skipped. Browser tests: 25,492 passed, 0 failed, 1,337 skipped. Pictures: 146 passed, 0 failed, 0 skipped. Criteria without a test: none.

**Mutation score:** 94.7 percent. The floor is 92.

**Bugs found and fixed**

- A CSV that was sorted in Excel changed the order of the steps, and where the other paths point, without a word.
- "step 2" wasn't read as step 2 in an import.
- A path without any text counted as covering a step.
- "Sends a link to reset the password" was called a detail of a screen.
- Steps couldn't be moved. They now have a "Place".

**Decisions to confirm**

- No diagram, as your notes say. The process map has that.

**Unfinished**

- Choosing "It ends there" after a step was chosen keeps that step in the CSV.

### 42. Gap analysis: passed

**Preview:** https://analyst-workbench-git-milestone-42-chadwambles.vercel.app/tools/gap-analysis/sample

**Tests:** `npm run milestone` passed for commit `ef07275` ([run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51881164484)). Logic tests: 10,354 passed, 0 failed, 2 skipped. Browser tests: 26,089 passed, 0 failed, 1,370 skipped. Pictures: 150 passed, 0 failed, 0 skipped. Criteria without a test: none.

**Mutation score:** 93.9 percent. The floor is 91.

**Bugs found and fixed**

- "Answers take > 5 days" and "Answers take < 5 days" counted as the same.
- Real problems were flagged as solutions, such as "No record in CRM" and "Customers need a second visit to finish".
- Real solutions were missed when they stood in quotes or used "do not have a".

**Decisions to confirm**

- One reason does two things: it says why you leave a gap, and it keeps something that was flagged. So "Buy a booking app" with "Leave it" and "No money this year" is Ready.
- "There is no gap" is one of the choices, so that a part that works well stays in the list.
- The tool names a solution by its words. It asks what goes wrong without it, and never writes a gap for you.

**Unfinished**

- "Add several at once" adds a line with headings as a row when the headings are in another order than on the page. All tools on the shared engine do this. Undo takes it out again.

### 43. UAT planner: passed

**Preview:** https://analyst-workbench-git-milestone-43-chadwambles.vercel.app/tools/uat-planner/sample

**Tests:** `npm run milestone` passed for commit `dfe2b4e` ([run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51885756185)). Logic tests: 10,564 passed, 0 failed, 2 skipped. Browser tests: 26,713 passed, 0 failed, 1,403 skipped. Pictures: 154 passed, 0 failed, 0 skipped. Criteria without a test: none.

**Mutation score:** 95 percent. The floor is 92.

**Bugs found and fixed**

- The page said that a real user tests every area while one area had no tester yet.
- 1.25 hours a day was refused, with a message that it already met.
- A developer who tests beside a real user was flagged, although the area has its real user.
- The time was rounded, so that 8 hours and 1 minute looked like 8.1 hours. It now shows hours and minutes.

**Decisions to confirm**

- An area is fine when at least one person who will use it at work tests it. Others can test it too.
- Each test counts once. The tool doesn't add time for testing again after a fix, and says so on the page.
- Two people with the same role need a name of their own, such as "Cashier 1" and "Cashier 2".
- One reason under "Why it still fits" closes the time for all testers.
- The template is called "UAT plan template", because the experiment planner already has a "Test plan template".

**Unfinished**

- Nothing.

**Tests that changed**

- Three tests of the groups of tools use a window height that follows from the number of tools. The first group has more tools now. What they check is the same.

### 44. Vendor scorecard: passed

**Preview:** https://analyst-workbench-git-milestone-44-chadwambles.vercel.app/tools/vendor-scorecard/sample

**Tests:** `npm run milestone` passed for commit `e01bbd1` ([run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51889759646)). Logic tests: 10,730 passed, 0 failed, 2 skipped. Browser tests: 27,337 passed, 0 failed, 1,436 skipped. Pictures: 158 passed, 0 failed, 0 skipped. Criteria without a test: none.

**Mutation score:** 96.5 percent. The floor is 92.

**Bugs found and fixed**

- A must-have without a score counted as met.
- The result could say that one product was ahead, right above its own rule that called it a tie.
- A tie of three products named only two of them.
- Pasted scores could land under the wrong product. The page now says which columns it expects.
- An old answer under "What decides" stayed in the summary after the tie was gone.
- With three or four products, the columns for proof were a few letters wide.

**Decisions to confirm**

- Two to four products, with scores from 0 to 3.
- Part of a must-have isn't enough. A product that misses one stays out of the ranking.
- A missed must-have can't be kept with a reason. If you can live without it, change it to "A lot".
- Totals that are 5 or less apart are a tie. That is a rule of thumb.

**Unfinished**

- Copied cells with the page's own headings, such as "Blue: score", are refused with a message. The page asks to leave that line out.

### 45. Assumption tester: passed

**Preview:** https://analyst-workbench-git-milestone-45-chadwambles.vercel.app/tools/assumption-tester/sample

**Tests:** `npm run milestone` passed for commit `e548a44` ([run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51893970378)). Logic tests: 10,999 passed, 0 failed, 2 skipped. Browser tests: 27,970 passed, 0 failed, 1,469 skipped. Pictures: 162 passed, 0 failed, 0 skipped. Criteria without a test: none.

**Mutation score:** 96.9 percent. The floor is 92.

**Bugs found and fixed**

- An idea was "Ready" after a test that failed. There is now a choice "It turned out wrong", and the tool then asks for a change to the idea.
- A finished test was still flagged as too long or too soft.
- "Ask 20 drivers if they would use it" passed as a good test, because it names who is asked. "Ask customers if they can show their last bill" was flagged, although it is a good one.
- "Nothing" under "Stop if" sent people to the wrong field.

**Decisions to confirm**

- The one to test first is how bad it would be, multiplied by how unsure you are. The page shows the sum.
- Only the first one needs a test. The others can wait.
- A test longer than a week is flagged. A reason closes it.
- "It turned out wrong" isn't in your notes. I added it, because a failed test had nowhere to go.

**Unfinished**

- The check knows a fixed list of soft tests, such as "get feedback". Others pass.

### 46. Capacity planner: passed

**Preview:** https://analyst-workbench-git-milestone-46-chadwambles.vercel.app/tools/capacity-planner/sample

**Tests:** `npm run milestone` passed for commit `4ba7d8c` ([run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51898511276)). Logic tests: 11,188 passed, 0 failed, 2 skipped. Browser tests: 28,603 passed, 0 failed, 1,502 skipped. Pictures: 166 passed, 0 failed, 0 skipped. Criteria without a test: none.

**Mutation score:** 96.1 percent. The floor is 92.

**Bugs found and fixed**

- While one person wasn't filled in, their tasks counted and their days didn't. The tool then said that too much was planned.
- "No, only this person" stayed on a task when someone else took it over. The tool now asks again.
- Someone who is on leave for the whole period blocked the plan. You can now say why they have no time.
- A person without a role showed as nothing at all.
- "Anyone on the team", the tool's own words, were refused in an import.

**Decisions to confirm**

- Work is in days. Meetings and other duties are hours a week.
- You have to keep at least 5 percent free, and give a reason below 10. There is no way around the 5 percent, because your notes say that nobody is planned at 100 percent.
- Everything depends on one person when half of the planned days or more are tasks that only that person can do.
- Each step is rounded to one decimal place, so anyone can check the math by hand.

**Unfinished**

- With less than a day left, the 5 percent can round down to nothing.

### 47. Backlog health check: passed

**Preview:** https://analyst-workbench-git-milestone-47-chadwambles.vercel.app/tools/backlog-health/sample

**Tests:** `npm run milestone` passed for commit `540bf52` ([run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51903298759)). Logic tests: 11,607 passed, 0 failed, 2 skipped. Browser tests: 29,290 passed, 0 failed, 1,535 skipped. Pictures: 170 passed, 0 failed, 0 skipped. Criteria without a test: none.

**Mutation score:** 93.7 percent. The floor is 90.

**Bugs found and fixed**

- The date forms of Jira and Linear, such as 14/Mar/27, weren't read. Every item of such a file asked for a new date.
- "Import from Excel files" and "Export from Excel files" were called duplicates.
- A size such as 13,5 was never too big.
- One quote without an end in a file put many rows in one cell, without a word about it. The tool now names the row.
- While choosing columns, the button of the callout did nothing.
- After choosing the wrong columns there was no way back. Undo now takes the items away.
- A description of only HTML tags, as Azure DevOps writes it, counted as a reason.
- In the menu, a quick second press on a heading did nothing when it landed between two links.

**Decisions to confirm**

- Old is 180 days, in progress too long is 14 days, and too big is above 8. The visitor can change all three.
- A backlog holds up to 300 items. A larger file has to be split.
- Finished items are left out, by the words in the column with the state.
- One reason under "Keep it because" settles everything that was found about an item.
- Two titles with the same words are duplicates. When both have four words or more, one can have a few more words.

**Unfinished**

- Archived cards from Trello are not left out, because Trello says that in a column of its own.
- A file whose first line has only one heading takes the second line as the headings. The CSV inspector does the same.

**Shared code**

- Reading a CSV file and the list of vague words moved to `src/lib/`. The tests of the CSV inspector and the requirement checker are unchanged and pass.

### 48. Test result reader: passed

**Preview:** https://analyst-workbench-git-milestone-48-chadwambles.vercel.app/tools/test-result-reader/sample

**Tests:** `npm run milestone` passed for commit `faa4b41` ([run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51908158515)). Logic tests: 11,963 passed, 0 failed, 2 skipped. Browser tests: 29,959 passed, 0 failed, 1,568 skipped. Pictures: 174 passed, 0 failed, 0 skipped. Criteria without a test: none.

**Mutation score:** 93.3 percent. The floor is 91.

**Bugs found and fixed**

- "More people did it with the new version" could be false when the groups differed in size. It is about the share now.
- After a test was stopped at a good moment, the result still said "unlikely to be only luck".
- With very large groups, a range could read "a rise of 0.2 to 0.2 points".
- A rounded range could contradict the line about the difference that matters to the visitor.
- An unfinished test gave a clean result to copy. It now starts with "This isn't finished yet".
- What you can't say looked like a list of true statements. Each is in quotes now.
- A test with many more people than planned wasn't mentioned.

**Decisions to confirm**

- The range is worked out with a published method (Newcombe, 1998, method 10). The tests compare it with published values.
- Only the main number gets a verdict. The others say "Maybe better. Test it again."
- Fewer than 10 people who did it, or who didn't, is flagged. So is a test with under 95 percent of the planned people.
- It works for people who did something or didn't. It doesn't work for averages.

**Unfinished**

- If the visitor empties "Planned for the new version", an exported copy comes back with 50, the usual split.

**Shared code**

- A negative number that a tool worked out is now `-0.1` in the table of "Copy as Markdown". It was `\-0.1`.

### 49. Category cleaner: passed

**Preview:** https://analyst-workbench-git-milestone-49-chadwambles.vercel.app/tools/category-cleaner/sample

**Tests:** `npm run milestone` passed for commit `05a0efc` ([run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51930180060)). Logic tests: 12,225 passed, 0 failed, 2 skipped. Browser tests: 30,826 passed, 0 failed, 1,601 skipped. Pictures: 178 passed, 0 failed, 0 skipped. Criteria without a test: none.

**Mutation score:** 91.8 percent. The floor is 89.

**Bugs found and fixed**

- "2.5 mg" and "25 mg" had "the same letters", and so did "A" and "A-". One press could have grouped them. Such marks count now.
- In Hindi, Thai and Japanese, different words were called the same.
- A second quick press answered the next suggestion, unread.
- Grouping had no Undo. It has one now, and so does adding a column. It takes the names from the file back too.
- "Keep apart" could put a spelling in the very group it was kept apart from, or lead to the same question again.
- Pasting 100,000 lines froze Chrome for more than a minute.
- After adding a column, the page jumped past the suggestions.
- The SQL for SQL Server and MySQL could stop on a mix of rules for comparing text.

**Decisions to confirm**

- Nothing is ever grouped without a press, not even spellings with the same letters.
- A column keeps its 500 most common spellings. The page says so when there are more.
- The SQL makes a lookup table and joins it. It never changes the data.
- "Keep the rest as they are" skips spellings that are still in a suggestion.

**Unfinished**

- The SQL was only run on PostgreSQL. The page says so for SQL Server and MySQL.
- MySQL allows 64 characters for a name. A column with a very long name plus "_groups" can pass that.
- With 500 spellings that are all almost alike, the page takes about 1.4 seconds after a paste.
- When the last spelling gets its group in the table, the part "In no group yet" goes away and the page moves up.

**Shared code**

- Bug found and fixed, in every tool: if you typed in the instant before a page had fully started, it could say that your work was changed in another tab. Nothing was lost, but saving stopped until you answered. The live site still has this bug until these branches are merged.
- A second bug found and fixed, also in every tool: after a change in two tabs at almost the same time, choosing to load the newer work could leave automatic saving off, with no message. Your work was then saved only when you left or hid the page. The live site still has this one too.
- The editor can now take back one change to many rows at once.

**About the full run**

- It took four tries. In the first, one of the 16 parts of the browser tests passed its limit of 45 minutes at GitHub, because every tool adds tests. I split them in 24 parts. The same tests run. In the second, a test that opens every page passed its limit of 30 seconds in Firefox. That test and the one that looks for blocked files now do the same in parts. In the third, the run found a real bug in how every tool saves, described above.
- The test of a failed save in the traceability matrix failed about 1 time in 20 in Safari's engine, also with the old code. The test was too fast for its own setup. It now waits for the first save, and passed 400 times in a row.

### 50. File comparer: passed

**Preview:** https://analyst-workbench-git-milestone-50-chadwambles.vercel.app/tools/file-comparer/sample

**Tests:** `npm run milestone` passed for commit `e1b82d2` ([run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51934936159)). Logic tests: 12,494 passed, 0 failed, 2 skipped. Browser tests: 31,531 passed, 0 failed, 1,634 skipped. Pictures: 182 passed, 0 failed, 0 skipped. Criteria without a test: none.

**Mutation score:** 97.5 percent. The floor is 94.

**Bugs found and fixed**

- Counts from an agent stayed "Ready" after another choice, and the summary then said something untrue.
- A column that was deleted from the list vanished from the result without a word. It comes back as "Leave out" now.
- When two columns changed names, each showed the count of the other.
- After Undo, or after restoring a backup, the changes could be those of another file with the same name and size.
- Import took impossible counts, such as more changed rows than rows.
- Excel would have shown "1.0" as 1 and "007" as 7 in the downloaded changes.
- A file without headings had its first row saved as headings. The page warns about it now, and Undo takes it back.

**Decisions to confirm**

- Rows without a key, or with one that is there twice, are left out and counted. A reason closes it.
- The rows are never saved. After a refresh, the counts are still there and the changes aren't.
- "Paid" and "paid", and "1.0" and "1", are different until you say they aren't.
- The summary never has a value from the files. The downloaded changes do, and the page says so.

**Unfinished**

- After a refresh the callout can't know that the files aren't open. Its message says to open them first.
- Two comparisons at once in the same tab keep both files in memory until the page closes.

**Shared code**

- Working in small steps, the names of columns, a code for "still the same", and what is only kept while the page is open. The CSV masker uses them too.

### 51. CSV masker: passed

**Preview:** https://analyst-workbench-git-milestone-51-chadwambles.vercel.app/tools/csv-masker/sample

**Tests:** `npm run milestone` passed for commit `8597026` ([run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51946610663)). Logic tests: 13,085 passed, 0 failed, 2 skipped. Browser tests: 32,197 passed, 0 failed, 1,652 skipped. Pictures: 182 passed, 0 failed, 0 skipped. Criteria without a test: none.

**Mutation score:** 95.4 percent. The floor is 92.

**It stays "Coming soon"**

The breaker found hidden values that were still in a masked copy, twice. By your rule it isn't open to visitors. The preview link works. On the live site it would show in the lists as "Coming soon", without a link.

**Bugs found and fixed**

- A hidden value came through in another column when it was written another way: a birth date in another order, a name with or without accents, a title, a middle initial or "Street" for "St", or an ID with zeros in front.
- It came through when a cell had two values in it, such as "4823917 - Ann Lee" or two phone numbers.
- A rounded ID could be left whole, and the check didn't look in columns that were made less exact.
- The note to send along could name a removed column whose heading was a hidden value, and came back after a refresh without a check.
- The first row of a file was dropped when only one cell was filled.
- After opening another file, the copy of the first one could still be downloaded.
- "Unassigned" or "TBD" in two columns made a copy impossible.
- An ID with letters or with many zeros in front ("0012345A"), and a number behind a word ("Home 555-010-1234"), came through in another column. A date with a time looked like a phone number.
- When a check ended or a file had been read while you were typing, the page took the cursor out of the field, and what you typed next was lost. This could happen in the file comparer too. A message or a result that comes by itself now leaves you where you type, in every tool.

Nothing private was ever found in what the browser saves, the address, the history, the names of files, or anything sent over the internet. 100,000 rows are checked in 7 seconds at most.

**What can still get through**

- Numbers of fewer than 5 digits, such as employee 4822, and names of two letters.
- A nickname, or a first name by itself.
- A birth date with a month in another language, or with only its month and year.
- Text that is spoiled or written in code, such as "Ann%20Lee" or "JosÃ©".
- Amounts and departments that you remove or round, when another column that you keep has them too.

The page says that the check can miss things, and tells people to read the copy before they share it.

**Decisions to confirm**

- Does it open, stay hidden, or go? My advice: open it only if you are fine with "it can miss some", because no check finds every spelling.
- Every column needs a choice. There is no button that keeps all the others.
- A hidden value that is still in a kept column can't be skipped with a reason. This is the only place in the 23 tools without a way around.
- The rows and the name of the file are never saved.

**Changed tests, and why**

- The home page, the list of tools and the test that every tool is open now allow one tool that says "Coming soon".
- Tests of the note expect the check first, because only the check knows which values may not be in it.

### 52. Test data maker: passed

**Preview:** https://analyst-workbench-git-milestone-52-chadwambles.vercel.app/tools/test-data-maker/sample

**Tests:** `npm run milestone` passed for commit `4d8ec5a` ([run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51951238155)). Logic tests: 13,620 passed, 0 failed, 2 skipped. Browser tests: 32,866 passed, 0 failed, 1,685 skipped. Pictures: 186 passed, 0 failed, 0 skipped. Criteria without a test: none.

**Mutation score:** 97.6 percent. The floor is 86.

**Bugs found and fixed**

- Some made-up last names and cities turned out to be real ones, such as "Copperfield". The pieces can't form one now.
- Phone numbers could get an area code that is toll-free or costs money.
- The SQL failed in some databases: a unique column that was too long, a row that was too wide for MySQL, and names over 63 or 64 characters.
- A date column that starts on February 29 could have the same date twice in a unique column.
- A number of rows such as "1,000" was refused.
- With a column that is never the same twice, the count of awkward rows was sometimes too high, and once the tool asked for something impossible.

**Decisions to confirm**

- The awkward rows (empty, longest, an apostrophe, an accent, a leap day) are part of the number you ask for, not extra. They can be left out with a reason.
- Phone numbers end in 0100 to 0199 after 555, which are reserved for made-up numbers. Email addresses are at example.com.
- The script never deletes an old table.
- The SQL was only tried on PostgreSQL. The page says so for SQL Server and MySQL.

**Unfinished**

- Tables that belong together are made one by one.
- The largest downloads, 10,000 rows with 30 columns, stop the page for 2 to 4 seconds.
- An emptied number of rows comes back as 20 after an export and import.

**Changed tests, and why**

- The longest email address uses a longer address under example.com, because the part before the "@" can't be long enough by itself.
- The limits of two number fields went up, so that numbers with commas fit.
- Finding a tool with "sql" now also gives the test data maker, because it writes SQL.

### 53. Table diagram: passed

**Preview:** https://analyst-workbench-git-milestone-53-chadwambles.vercel.app/tools/table-diagram/sample

**Tests:** `npm run milestone` passed for commit `8834e66` ([run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51966235273)). Logic tests: 13,794 passed, 0 failed, 2 skipped. Browser tests: 33,463 passed, 0 failed, 1,718 skipped. Pictures: 190 passed, 0 failed, 0 skipped. Criteria without a test: none.

**Mutation score:** 94.4 percent. The floor is 90.

**Bugs found and fixed**

- A table that other tables link to, but that isn't in the list, was a black box with unreadable text, also in the picture.
- With exactly 30 tables, a typo in a link removed the whole diagram and said to split it. Now it asks about the missing table first.
- Lines to different tables could run over each other.

**Decisions to confirm**

- Tables are listed by their columns, in one list, because that is how a database gives them.
- An arrow goes to the table that a column links to. The sentences under the diagram say how many. The usual signs, such as a crow's foot, are only clear to people who know them.
- The boxes can't be moved. The tool places them so that no arrow runs over a box.
- At most 30 tables in a diagram.
- A table without a key or a link can be kept with a reason.

**Unfinished**

- One reason at a table's first column answers both "no key" and "no link".
- "shop.customers.id" is read as a table when other names in the list have a period too. The callout then offers to add it, and you can correct the name.
- With hundreds of links the lines stay apart, but nobody can follow them.

**Shared code**

- Placing boxes and the lines between them. The data lineage map uses it too.
- A question about a row can have its own button, and a new row can start with values.
- The test of the table diagram presses "Go to column 31", because the button counts the rows of the list and not the tables.

**About the full run**

- The first one failed on 1 of 33,463 browser tests, in the status map. The site was right. The test pressed "Import maps" in the instant that the font changed, and hit the button next to it. The shared tests now wait for the fonts first.

### 54. Window function builder: passed

**Preview:** https://analyst-workbench-git-milestone-54-chadwambles.vercel.app/tools/window-function-builder/sample

**Tests:** `npm run milestone` passed for commit `cabf3be` ([run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51971713683)). Logic tests: 14,170 passed, 0 failed, 2 skipped. Browser tests: 34,114 passed, 0 failed, 1,751 skipped. Pictures: 194 passed, 0 failed, 0 skipped. Criteria without a test: none.

**Mutation score:** 97.8 percent. The floor is 91.

**Bugs found and fixed**

- Typing in one of two fields that stand side by side could move the cursor out of it when the other one disappeared. This was in the shared code, so every tool gains from it.
- An empty "Rows back" or "Rows in the average" gave SQL that no database takes. It goes back to its usual number when you leave the field.
- Nothing was said when the column for the order was also the one for the groups. Then every row is a tie, and the numbers are chance.

**Decisions to confirm**

- One result for each query, because each has its own order and its own ties.
- The tool asks for a second column in the order, because rows that are alike come back in any order. Leaving it to chance is fine, with a reason.
- The example has made-up rows and is worked out in the browser. Tests run the same rows in a real PostgreSQL and compare. SQL Server and MySQL were not run.
- A moving average counts rows and not days, and a line says so.

**Unfinished**

- The row after, the first or last value, and splitting rows into equal groups aren't there.

**Shared code**

- A row with two fields always keeps its shape, so that a field stays the same one while the other comes and goes.

**Changed tests, and why**

- The limits of the number fields and a few sentences changed after the reader and the review. The tests have the new words.
- Finding a tool with "sql" now also gives this one.
- The test of an empty number reads the message in the editor now. On a phone, going to the list leaves the field, and then the number is already back.

### 55. Query checker: passed

**Preview:** https://analyst-workbench-git-milestone-55-chadwambles.vercel.app/tools/query-checker/sample

**Tests:** `npm run milestone` passed for commit `004ec4c` ([run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51978101414)). Logic tests: 14,771 passed, 0 failed, 2 skipped. Browser tests: 34,756 passed, 0 failed, 1,766 skipped. Pictures: 198 passed, 0 failed, 0 skipped. Criteria without a test: none.

**Mutation score:** 88.2 percent. The floor is 84.

**Bugs found and fixed**

- A DELETE without a WHERE went unnoticed in a script that starts with SET, USE or GO, in a procedure, and behind IF or EXPLAIN ANALYZE.
- A left join that a WHERE turns into an inner join went unnoticed with a table such as "dbo.orders", and in an UPDATE.
- A division that the query already protects, with CASE, IF or IIF, was flagged anyway. So was NULL in a DECLARE.
- A date range before UNION ALL went unnoticed.

**Decisions to confirm**

- When nothing is left, it says "Nothing left to look at" and not "Ready". It only knows 13 traps, and a query can still be wrong.
- The query is saved in the browser, like the work in the other tools, and the page says so. It is never run.
- One reason keeps all findings on a line.
- A date range is always flagged, unless the query itself shows that there is no time in it.
- It asks which database it is, because the same line can be right in one and wrong in another.

**Unfinished**

- MySQL's own way of dividing whole numbers isn't looked at inside an UPDATE.
- Special words of other databases, such as QUALIFY, aren't known.

**Changed tests, and why**

- The shared tests for adding and deleting rows are left out for this tool. Its findings come from the query, so nobody can add a row.
- The query checker is left out of the tests of wide tables, like the KPI cards. There is no table on its page.

**About the full run**

- In the first one, 1 of 34,756 browser tests failed: the largest table diagram (30 tables) took 1.2 seconds, and the limit is 1. That computer at GitHub was almost three times slower than usual at that moment. I ran only that part again, on the same commit, and it passed. The limit is unchanged. On a slow computer the largest diagram can take a little over a second.

### 56. Definition of done: passed

**Preview:** https://analyst-workbench-git-milestone-56-chadwambles.vercel.app/tools/definition-of-done/sample

**Tests:** `npm run milestone` passed for commit `7a61131` ([run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/51986229473)). Logic tests: 14,982 passed, 0 failed, 2 skipped. Browser tests: 35,353 passed, 0 failed, 1,799 skipped. Pictures: 202 passed, 0 failed, 0 skipped. Criteria without a test: none.

**Mutation score:** 93.7 percent. The floor is 89.

**Bugs found and fixed**

- A pasted task list kept its "[ ]" in the text. It comes off now, in every tool with "Add several at once".
- Ordinary checks were flagged: "The keyboard reaches every button" as one story, "No open SEV-1 bugs" as a ticket, and "No issues in SonarQube" as vague.
- "Everyone on the team" and "All developers" counted as one role.
- "TBD" as an answer settled a vague check.

**Decisions to confirm**

- More than 10 checks asks for a reason. That's a rule of thumb, and the page says so.
- Every check has one role that looks at it. "Everyone" doesn't count.
- A check about one story or one ticket belongs in that story.
- Vague words are found with a list of words, not with AI. A reason keeps a check.

**Unfinished**

- The reason for a long list stays on the page after you empty it, until you change something else, so that nothing moves under a press.

**Changed tests, and why**

- "It works" is only vague when it is the whole check. The draft spec contradicted itself about that.
- "No bugs" and "no issues" only count at the end of a check, because "no issues in SonarQube" can be checked.

### 57. Scope line: passed

**Preview:** https://analyst-workbench-git-milestone-57-chadwambles.vercel.app/tools/scope-line/sample

**Tests:** `npm run milestone` passed for commit `c685364` ([run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/52006135566)). Logic tests: 15,173 passed, 0 failed, 2 skipped. Browser tests: 35,977 passed, 0 failed, 1,832 skipped. Pictures: 206 passed, 0 failed, 0 skipped. Criteria without a test: none.

**Mutation score:** 96 percent. The floor is 92.

**Bugs found and fixed**

- "To be decided" or "unknown" counted as someone who decides, and "no-one" as someone who was told. The scope then said "Ready".
- The same word with an accent that is stored in another way was not seen as the same thing.

**Decisions to confirm**

- Four sides: in, out, out for now and undecided. "Out for now" is out, and has no date.
- What is out needs a reason and someone who was told. "Nobody expects it" is a fine answer.
- What is undecided needs someone who decides, and a day.
- A list where nothing is out asks why.
- The same thing on two sides is found by its text only. "Refunds" and "Money back" look different to it, and the page says so.

**Unfinished**

- The reason why nothing is out stays in the exports after something is out. The page to send leaves it out.

**Changed tests, and why**

- A few callouts have new words after the reader.

**About the full run**

- It took three tries. In the first, 2 of 35,977 browser tests failed. Both were faults in the tests, not in the site.
- The masker's test searches everything the browser keeps for "zq", which marks its real values. The site's router gives every visit a random code, and this one began with "zq". Nothing had leaked: the saved plan held only choices and counts. The test now leaves out that code, after checking its shape, and still searches everything else.
- A test read the list of titles 80 milliseconds after a press, before a phone shows it. These tests in the nine oldest tools now wait for the list. What they expect is the same.
- In the second, no test failed, but one of the 24 parts passed its limit of 45 minutes. There are 36 parts now, with the same tests.

### 58. Quality requirements: passed

**Preview:** https://analyst-workbench-git-milestone-58-chadwambles.vercel.app/tools/quality-requirements/sample

**Tests:** `npm run milestone` passed for commit `d681513` ([run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/52019161411)). Logic tests: 15,452 passed, 0 failed, 2 skipped. Browser tests: 36,610 passed, 0 failed, 1,865 skipped. Pictures: 210 passed, 0 failed, 0 skipped. Criteria without a test: none.

**Mutation score:** 98 percent. The floor is 94.

**Bugs found and fixed**

- "Zero-downtime" and "always-on" with a hyphen went unnoticed.
- Good limits were called very hard to reach, such as "no downtime of more than 2 hours a month".
- A topic that is needed, but has nothing written yet, was missing from the page to send. It's now under "Still to write".
- A double click on "Delete" took a topic away and added another one. The list of topics that are left pushed its own button under the mouse. It's under the table now.
- A need that starts with "Should" or "When" got a question mark.

**Decisions to confirm**

- Ten topics, in plain words, based on ISO/IEC 25010. Privacy is added.
- "Not needed" with a reason is a finished answer.
- Every need has a number, or a word that can be tested such as "only", or a reason.
- From 99.99 percent on, it asks if someone really needs it. 99.9 percent is fine.
- The topics are added with one press, and not by themselves.

**Unfinished**

- When you change a topic from "No" to "Yes", the old reason stays. It can then keep a need that would have been flagged. Clearing it would lose your text.

**Changed tests, and why**

- A topic that is needed and has no need used to be left out of the page to send. The tests now look for it under "Still to write".
- The browser tests of the menu use a taller window on phones. The first group has twelve tools now. What they check is the same.

**About the full run**

- In the first one, 1 of 36,610 browser tests failed, in the status map. The site was right. The test pressed something in the instant that the font changed and everything moved a little. Every test now waits for that after it opens a page.

### 59. Data lineage map: passed

**Preview:** https://analyst-workbench-git-milestone-59-chadwambles.vercel.app/tools/data-lineage/sample

**Tests:** `npm run milestone` passed for commit `daa4bab` ([run on GitHub](https://github.com/chadwambles/analyst-workbench/actions/runs/52024676027)). Logic tests: 15,662 passed, 0 failed, 2 skipped. Browser tests: 37,270 passed, 0 failed, 1,898 skipped. Pictures: 214 passed, 0 failed, 0 skipped. Criteria without a test: none.

**Mutation score:** 93.3 percent. The floor is 89.

**Bugs found and fixed**

- The boxes for a missing step and an unknown source were black, with text nobody could read. A test now checks that every color in the diagram exists.
- A report listed above a loop was drawn on the wrong side.
- In a loop, arrows ended where others started.
- A name with a comma in it was split in two when it stood next to another name.
- A reason for an update by hand also hid the one step that every report needs.

**Decisions to confirm**

- One table of steps. Each says what it gets its numbers from, by name.
- "Unknown" is a fine answer. The diagram shows it, and the tool asks until there is a reason.
- An update by hand is always flagged, and a reason such as "two people check it" closes it.
- One step that every report needs is only looked for with two or more reports.
- At most 30 boxes in a diagram, the same as in the table diagram.

**Unfinished**

- The boxes can't be moved.

**Shared code**

- The drawing of the table diagram can now also place boxes from left to right.

**Changed tests, and why**

- The button says "Copy list", like the other tools, and not "Copy the list".
- A name with commas now also works next to other names. The test expected two missing steps.

## Rules of this run

The product owner gave these on 25 December 2026. For this run they replace the rules in `CLAUDE.md` about waiting.

1. Do milestones 37 to 59 in `PLAN.md` in order, after "Before milestone 37".
2. Write each spec from `specs/_template.md` and the notes. Pick the simplest option that fits `PRODUCT.md`, list each choice under "Decisions to confirm", and mark the spec "Draft, not approved".
3. `spec-tester` writes the tests from the spec before any code. Then build, and finish with `breaker` and `reviewer`.
4. A fresh agent reads every word a visitor sees, as a native American English speaker who has never seen the tool. Fix what is stiff, vague or odd.
5. When the tool can be wrong, the visitor can keep it with a reason. No dead ends. The one exception is the safety rules of the CSV masker, which can't be skipped.
6. A tool is done when `npm run milestone` passes. Commit every step and update `STATUS.md`.
7. Never merge or push to `main`. Milestone 37 starts from `milestone-36`, and each one after that from the one before. Push only those branches.
8. No new packages. No changes to saved data formats. Never skip, weaken or delete a test.
9. New reference pictures wait for approval.
10. Stuck after three tries: write it in `STATUS.md`. Go on only if the next milestone doesn't depend on it.
11. If the CSV masker isn't fully passing, or `breaker` finds a real value in any output, leave it as "Coming soon" and go on.
12. For each milestone, report: preview link, tests passed and failed, mutation score, bugs found and fixed, decisions to confirm, and anything unfinished. No before and after lists of wording.
