# While you were away: the Spreadsheets group

All eight tools are built, each on its own branch, one on top of the other. They are "Coming soon", none of the branches is merged, and the live site shows nothing of the group. Milestones 68 and 69 (the white page) are merged and live.

This is the final version, of December 31, 2026.

| | Tool | Full run | Logic tests passed | Browser tests passed | Failed |
|---|---|---|---|---|---|
| 70 | Formula explainer | passed | 22,813 | 42,683 | 0 |
| 71 | Formula error helper | see below | 24,133 | 43,497 | 0 |
| 72 | Lookup builder | passed | 24,845 | 43,840 | 0 |
| 73 | Conditional formula builder | passed | 26,111 | 44,507 | 0 |
| 74 | Date and number fixer | passed | 26,815 | 45,108 | 0 |
| 75 | Pivot planner | passed | 27,314 | 45,757 | 0 |
| 76 | Workbook checker | passed | 27,987 | 46,397 | 0 |
| 77 | Formula converter | passed | 30,450 | 46,917 | 0 |

The browser tests run in the engines of Chrome, Firefox and Safari. In each full run about 2,200 are skipped, because they don't apply at that width or in that browser. No acceptance criterion is without a test. The full run of 71 says "not passed" only because one of GitHub's machines failed to install its packages. That part passed when it ran again, and is counted here. The full run of 77 was on commit 4f54b3fe. After it, only this report changed.

**About the numbers.** Your notes had milestones 69 to 76. The white page fix took 69, so the tools are 70 to 77.

## Preview

Everything is in the last one. Sign in with your own Vercel account. Each link opens the tool with samples in it.

- [Formula explainer](https://analyst-workbench-git-milestone-77-chadwambles.vercel.app/tools/formula-explainer/sample)
- [Formula error helper](https://analyst-workbench-git-milestone-77-chadwambles.vercel.app/tools/formula-error/sample)
- [Lookup builder](https://analyst-workbench-git-milestone-77-chadwambles.vercel.app/tools/lookup-builder/sample)
- [Conditional formula builder](https://analyst-workbench-git-milestone-77-chadwambles.vercel.app/tools/conditional-formula/sample)
- [Date and number fixer](https://analyst-workbench-git-milestone-77-chadwambles.vercel.app/tools/column-fixer/sample)
- [Pivot planner](https://analyst-workbench-git-milestone-77-chadwambles.vercel.app/tools/pivot-planner/sample)
- [Workbook checker](https://analyst-workbench-git-milestone-77-chadwambles.vercel.app/tools/workbook-checker/sample)
- [Formula converter](https://analyst-workbench-git-milestone-77-chadwambles.vercel.app/tools/formula-converter/sample)

## Do these first

1. **Excel, 5 minutes.** Open `docs/check-in-excel.xlsx`, choose "Enable Editing", and look at the number in B3, "How many differ". 0 is good. Another number? Send the rows with NO in the column "Same?". It has 59 formulas that the tools made, next to answers decided by hand. In the Excel on your computer it was 0.
2. **Google Sheets, 5 minutes.** Do the same with that file: File, Import, Upload.
3. **Google Sheets, open points, 5 minutes.** Upload `docs/check-in-google-sheets.csv` the same way, then choose File, Download, Comma Separated Values, and send me that file. It has 91 formulas where Google's own pages don't say what happens.
4. **Power BI, 15 minutes.** Follow `docs/check-in-power-bi.md`: ten DAX formulas with their answers, and three questions. No DAX of the converter ever ran.
5. **Use each tool once with something real of your own.** The converter, the workbook checker and the pivot planner most, because a mistake costs most there.

You approved the 32 new pictures, four for each tool, on December 30.

## How often they were right

"First try" is on questions that the code had never seen, written by formula-checker without seeing the code. What was wrong is repaired and has a test. The next new question can still go wrong.

| Tool | First try | Real programs that agree now |
|---|---|---|
| Formula explainer | Read 59 of 60, explained 49 of 60 | Excel, LibreOffice |
| Formula error helper | First cause right for 24 of 40 | Excel, LibreOffice |
| Lookup builder | 37 of 40 | Excel, LibreOffice |
| Conditional formula builder | 60 of 60, and 83 of 98 in the last check | Excel for all 120, LibreOffice |
| Date and number fixer | 331 of 359, one wrong value | Excel, LibreOffice |
| Pivot planner | Totals 68 of 72, steps 40 of 54, what a column is 31 of 44 | Pivot tables in Excel |
| Workbook checker | 70 of 81 | Files that Excel saved |
| Formula converter | 74 of 75, no wrong answer. The last check then found nine kinds of formulas with a wrong answer and no warning, the review four more, and reading every answer eight more points, of which one is left as a known gap. The review of its last tests found three more, repaired too | Excel, PostgreSQL, SQL Server. MySQL on GitHub |

## Your decisions

My advice is first in each.

1. **Extra things that are saved.** Several tools keep more than their spec lists, such as "uses ;", "in cell", the order of dates, or the size of a sheet. None is a value of a cell, except where you turned that on. I'd approve them all. The list is under "Not in the specs".
2. **New sentences.** Some facts in the specs turned out wrong in real Excel, and some warnings were missing. I'd approve the new ones and bring the specs up to date in the first milestone after this.
3. **When do they open?** I'd open the first four once your checks above are fine, and the converter last, after Power BI.
4. **A note for a manager.** In four tools the first-time user wanted to send somebody "what was found", and the export only has the settings. I'd add one button, "Copy what was found", to the lookup builder, the date and number fixer, the pivot planner and the workbook checker. A copy would then hold values.
5. **SUMIFS with a list to Google Sheets** is refused now, because nobody could confirm what it gives. File 3 above answers it.
6. **CHAR(160) in the date and number fixer.** In Excel for Mac and in LibreOffice it can be another sign, and such a cell says "check". UNICHAR(160) always works, but makes some formulas too long. I'd leave it.
7. **A year in front with two digits** (27-03-14) is read with the year last, as your spec says, with a warning. I'd ask instead.
8. **A column with only 1.234** is read with decimals, with a warning. I'd ask there too.
9. **1.5 as the value of a cell in the converter, when the formula has a decimal comma.** It is still read as one and a half, as in an answer you approved. The same `">1.5"` inside the formula is now refused, because a sheet with a decimal comma can read a day in it. I'd keep it, because there you type it on the page yourself.

## What went wrong, or isn't done

- **Mutation scores of 70 and 71.** A test that runs out of time counts as noticed. This computer was so busy during their full runs that many did. With time to spare, the formula reader had 87.5 in place of 90.9 percent, the explainer 79.8 in place of 81.4, and the shared engine 92.6 in place of 93: just under their floors. I kept the floors and added about 250 tests in milestone 72. Now they have 92.8, 82.1 and 94.1. Those tests found no mistake in a tool. 70 and 71 themselves don't have them.
- **Memory.** On December 30 this computer ran low on memory while the mutation tests ran, and everything in the background was stopped, twice. No finished result was lost. Since then the number of workers follows the memory that is free: 4 to 10 in place of 21.
- **One logic test of an older tool, the query checker, ran out of time once on GitHub** (milestone 73, run 52818560765: 6.3 seconds, limit 5). It sends random queries out as Markdown and reads them back. It had no wrong answer. I timed about 33,000 random queries on this computer while it was busy: 4 ms on average, but the slowest took about 1.4 seconds. An unlucky draw on a slow machine can pass the limit. I did not raise the limit. The query checker is outside these milestones, so I left it as it is: making it faster on odd queries is something for a later milestone. That job passed when it ran again.
- **One browser test failed on GitHub in 77** (run 52818588654, part 9 of 36: the column fixer with only a keyboard, on a phone). The test typed within 45 ms of opening a new column, sooner than anyone can, and the page took the focus away as it opened. The tool was not at fault. Four keyboard tests and the shared one now wait until the page has the focus. The fix is in 77 only: the same tests passed as they were in 72 to 76.
- **A real fault in the formula converter, found by a random test on GitHub and repaired in 77.** A very long calculation, thousands of parts joined by signs, broke the page between Excel and Google Sheets with "Maximum call stack size exceeded". SQL and DAX were fine. One function called itself for each part. It no longer does. Eight new tests cover it. A reviewer read the repair and found no mistake in it. 29,310 other conversions gave exactly the same answers before and after, and the explainer and the error helper take the same long formulas without a problem.
- **The converter had too few tests in its first full run** (December 31, commit da4daf70): a mutation score of 89.3 percent, with a minimum of 91. All tests passed. I kept the minimum and added more than 400 tests.
- **Three more wrong answers in the formula converter, found by the review of those tests and repaired.** They only happen in a formula with a decimal comma (";" between the parts) that goes to SQL or DAX, and none gave a warning. `=COUNTIF(A:A;"1.5"&"b")` looked for `1,5b`. `=COUNTIF(B:B;">1.5")` became `> 1.5`, though such a sheet can read a day there. `1.000` as the value of a cell was read as 1, though it is a thousand there. The first one is right now, and the other two are refused with a question. On a computer with ";" and a decimal point, such as one with Swiss settings, `">1.5"` was right before and is refused now.

## Not in the specs: to approve

The specs are approved, so I didn't change them. Where the code differs from them, it is here. Say yes to all, or name the ones you don't want.

### More is saved than the spec lists

None of these holds a value of a cell. All of them survive a refresh, and most are in the CSV and Markdown too, because the work would come back incomplete without them.

| Tool | Extra parts |
|---|---|
| Formula error helper | "in cell", at most 20 characters |
| Lookup builder | "uses ;", the kind "date", which comes first in a date, the last row you changed, the letter of each column, the program, and where each table was pasted |
| Conditional formula builder | "copied", "same cell" and "uses ;" |
| Date and number fixer | "numbers such as 45000", the ways of writing with how often each occurs, "uses ;", and which paste an answer belongs to |
| Pivot planner | "largest first", "comes first", the size of the result, whether a column has empty cells, what its dates prove, and which findings are gone |
| Workbook checker | the size, names of the sheets and their last row and column, whether all was read, whether values are kept, and a short mark that shows if a long formula changed. The mark is never in a file |

### Facts in the specs that turned out wrong

Each was tried in the Excel on your computer, or is on a page of Microsoft or Google.

- **Error helper:** `SORT(UNIQUE())` gives no error. LOOKUP doesn't give #N/A only because a value isn't in the list. Four causes were missing: OFFSET past the edge, a function that takes one cell, a real date in DATEVALUE, and a condition of more than 255 characters.
- **Lookup builder:** a column with 101 beside A3 can't just be called text, so the page asks. `*` and `?` also have a meaning in Google Sheets.
- **Conditional formula builder:** a `~` only needs another `~` in front when there is a `*` or `?` too. "Is not 4 March" can't be one condition in a total when the dates have times.
- **Workbook checker:** five findings are narrower than the spec, because following the advice would have made numbers wrong. For example, a total isn't said to leave out a number when another formula uses both apart, as in profit = sales - costs.
- **Pivot planner:** headings are asked about before they are saved, and two orders of dates in one column are a finding of their own.
- **Explainer:** a range that gets shorter when copied, such as A2:$A$50, is a trap too.

### New lines under "What differs" in the converter

"A range that moves", "TRUE and FALSE", "Codes that look like numbers", "The heading", "A date without rows", "The root of less than 0", "AND and OR of empty cells", "A lookup that finds an empty cell", and "A hidden sign". Some lines from the spec have more words, or other ones: an IF "goes on, often to its last answer" in place of "takes its last answer", COALESCE is only named when it is in the result, "Signs with a meaning" says "In a sheet", and rounding has its own words for DAX.

### What the converter refuses, though an answer may exist

- SWITCH with "" or FALSE on a cell that can be empty
- CONCATENATE of a range, to Google Sheets: Excel gives a text for each cell there, and Google Sheets one text
- IFERROR without a second part, to Excel, where it is neither the answer nor in a sum or a text
- ranges put together in `{ }`, to Excel
- `SUM(B2:B9*C2:C9)` to SQL and DAX, with a hint to use SUMPRODUCT
- a condition such as "100" on a column of codes
- `">1.5"`, or 1.000 as the value of a cell, in a formula with a decimal comma
- SUMIFS, AVERAGEIFS, MINIFS and MAXIFS with a list of conditions, to Google Sheets
- a lookup and a total in one formula, and more than 40 cells
- an empty date, also as the answer

## Choices I made

**All tools.** "Restore backup", import, the bar and the exports are the shared ones. Formulas in Markdown stand as code, so that what you copy from it works. The live site has no file, link or word of the group. The browser no longer keeps typed rows in its own session files. That also changes the import box of the live tools once this is merged.

**Formula explainer.** Each sign is its own step. "-1" is a number and no step. A LAMBDA that is used at once gets two steps. A part of more than 200 characters is kept as its start and end. The 61st reason is refused with a message.

**Formula error helper.** A cause that the formula itself rules out doesn't show. The same cause under two errors needs one answer. With 20 answers, a new one takes the place of one that no longer fits, with a message and Undo. #SPILL! for a formula with one answer shows no causes.

**Lookup builder.** No row is saved or exported, only names and counts. After a new paste or another choice, the page asks to check the rows again before it says "Ready". An imported lookup is "Ready", with "Not checked yet." beside it.

**Conditional formula builder.** A calculation as an answer is refused when it is sure to come out as words. A total with "is not" on two dates adds a row that has both back once. Which texts count as a number or a date follows an English Excel.

**Date and number fixer.** Nothing is guessed: what isn't proved is asked or left. Dates that don't exist prove nothing. Whole numbers of more than 15 digits stay as they are. A column with many ways of writing gets two or three formulas, because LET needs Excel 2021.

**Pivot planner.** A column has one place, as in a pivot table. "North" and "North " are apart, as in Excel. Highest and lowest of dates give no number. Rows copied from a sheet with commas in the amounts are now split at the tabs. The live CSV tools get that too.

**Workbook checker.** At most 300 findings, one for a whole column of the same. Folders and addresses in links are cut. An answer goes along to a newer version only when the finding is in the same place or moved with the sheet.

**Formula converter.** SQL Server gets `CAST ... AS float` in a division. Totals with the same conditions share one WHERE. A typed or `$` value to look up is refused. "Tried" goes back to No after each change, and "I have looked at these" has to be answered again for a program with other differences.

**Files for you.** `docs/check-in-google-sheets.csv` and `docs/check-in-power-bi.md` weren't in your list. I made them so that the open points take you minutes.

## What nobody could confirm

- **Google Sheets:** the 91 rows in `docs/check-in-google-sheets.csv`. By hand: the names of the menus for a pivot table, whether a filter there sees "Paid" and "paid" as two, and what an empty cell is called in it.
- **Power BI:** all DAX. Ten formulas and three questions are in `docs/check-in-power-bi.md`.
- **Excel:** Ctrl+G to a cell on a hidden sheet, showing a very hidden sheet in the macro editor, taking a password off a workbook, and whether an apostrophe shows when a CSV is opened. **Excel for Mac:** CHAR(160).
- **MySQL on your computer:** it asks for a password, so I left it alone. MySQL runs on GitHub.
- **Counting a column that is already under Rows** in a pivot table of Excel.

## By hand

- The group on a real phone and in real Safari, above all opening a file in the workbook checker.
- Copy the clean values of the date and number fixer, and paste them into Excel and Google Sheets.
- Follow the steps of the pivot planner once, in each program.
- Open one of your own workbooks in the checker, answer a few findings, change the file and open it as "a newer version".
- Each skill in a real agent.

## Left as it is

**Slow:** 5,000 saved formulas take 2 to 5 seconds for "New", and an error helper with 5,000 errors one second for each letter. 5,000 rows of 300 columns take two seconds in the pivot planner.

**Known gaps**
- The explainer warns about dividing by zero in a few safe formulas, such as `A2/MAX(B2,1)`. It doesn't see the same condition twice in nested IFs.
- The lookup builder takes a first row of only names as headings without asking. After export and import, an open finding is gone, because no row is in a file.
- The conditional formula builder says "never reached" about an empty cell also when a cell has `=""`.
- The pivot planner adds up $5 and €5 to 10, and a row "Total" in your data counts twice.
- The workbook checker doesn't say whether a formula uses a hidden sheet. A number typed over the first formula of a column is missed, as the spec says.
- In the converter, a whole number times 1,000,000,000 can stop a database, without a line about it. `0^0` is an error in Excel and 1 in a database. XLOOKUP of an empty cell finds the first empty cell in Excel. COUNTUNIQUE of a column that is empty gives #CALC! in Excel.

**In every tool, also the live ones**
- A CSV with ";" in a formula can run that formula when a program splits the file at ";".
- A restored backup keeps parts that the tool doesn't know.
- A double click on "New" can make two.
- "Download CSV" doesn't say that it holds all items.
- The words "agentic instructions" weren't clear to first-time users.

**Milestone 69, the white page.** Switching the offline copy off for everyone still pushes the older version aside, so a page that is loading in that moment can stay white until it is refreshed. The back button of the browser and real Safari weren't tested.

## Tests whose expectation changed

Each was changed because the fact, the words or the screen had changed for a reason, never to get past a failure.

- **White page:** three tests wait until the new version is ready, in place of forcing it. The check of a 4-second pause is gone, because there is no pause any more. "Only the last three versions" is checked after all pages are closed.
- **Shared:** the tests unfold a section before they use what is in it. A wrong heading is now "sort" in place of "kind". The import box has to have autocomplete off.
- **Explainer and error helper:** the words for PERCENTILE.EXC, "If not, this is it.", and `SORT(UNIQUE())`.
- **Lookup builder:** a mixed column asks, rows that were never checked aren't "Ready", and P-01 above P-2 is no heading.
- **Date and number fixer:** one of three long numbers counts for the formula in place of two. AC-6, AC-23 and AC-55 follow new buttons and sentences.
- **Pivot planner:** at least 8 of the 12 samples have a table in place of 9, because four wait for something. A filter on 12 has the line about codes when the file has 0012. AC-47 and AC-50 have a version of their own.
- **Workbook checker:** "Answer both", the names of link files in the window before an export, and AC-45 and AC-48. The limit of 5 seconds for 100,000 formulas is off during mutation tests only.
- **Converter:** the words of some differences, and SQRT in MySQL. Two tests unfold "What each cell is" first, because it starts folded on a tablet too.
- **LibreOffice, on GitHub only:** cases that it reads in another way than Excel are left out there. They run and pass in real Excel.
