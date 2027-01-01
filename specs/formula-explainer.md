# Spec: Formula explainer

Tool id: `formula-explainer`
Status: approved 2026-12-29, updated 2026-12-31

## Purpose

Explains a formula from Excel or Google Sheets in plain words, step by step, and points to the traps that give a wrong number without an error. The tool's point of view: the worst formula isn't the one with an error, but the one that gives a number that looks right. It works from written rules, it never calculates the formula, it names every function it doesn't know, and "nothing found" never means that the formula is correct.

## What the visitor can do

1. Create, rename, duplicate and delete formulas.
2. Paste a formula, and say if it is for Excel or Google Sheets.
3. Read what it does, from the inside out, in short numbered steps, and press a step to see its part of the formula.
4. See each trap, why it matters and what to check.
5. Keep a finding, with a reason.
6. See at a glance which formulas are ready and what each unready one is missing.
7. Export one formula or all of them.
8. Import formulas from a CSV file or pasted text.
9. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:formula-explainer:v1`.

```
{
  "formulas": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "program": "excel or sheets",
      "version": "365, 2024, 2021, 2019 or 2016",
      "copied": "empty, no, down, right or both",
      "formula": "string, up to 8192 characters",
      "keeps": [
        {
          "id": "string, unique within the formula",
          "trap": "string, up to 40 characters",
          "part": "string, up to 200 characters",
          "why": "string, up to 200 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

A formula holds up to 60 reasons. In a full list, a new one takes the place of one that fits nothing in this formula. Without such a one it is refused: "No more can be added. The limit is 60 reasons for one formula." "part" of more than 200 characters is kept as its first 120, " ... " and its last 75. A reason belongs to a trap and to the words of the part it is about, so it stays when something else in the formula changes. The steps and the findings are worked out each time, and never saved.

## Rules

### R1. Status of a formula

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
| --- | --- | --- |
| 1 | There are no words in the formula | "Paste a formula" |
| 2 | It can't be read (R8): something isn't closed, a part is missing, or it is over a limit | "Find what isn't closed" |
| 3 | It has a function that the tool doesn't know (R10), and there is no reason | "Look up a function" |
| 4 | "Will you copy it to other cells?" has no answer, and it has a range that moves (R12, 4) | "Say if you copy it" |
| 5 | A trap is found (R12), and there is no reason | "Look at what was found" |
| 6 | Otherwise | "Explained" |

Text that is only spaces counts as empty.

Within a status, the first part of the formula from the left counts, and for one part the first trap of the table in R12.

### R2. Title

New formulas are added at the top of the list, titled "Untitled formula". A title can't be empty: clearing it gives "Untitled formula" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one callout, in the bottom bar, naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the status is "Explained" the callout is not shown.

| Status | Message | Button |
| --- | --- | --- |
| Paste a formula | Paste the formula you want to understand. It's never calculated. | Go to "Formula" |
| Find what isn't closed | The parenthesis at character 12 is never closed, so nothing is explained yet. | Show it |
|  | The quote at character 30 is never closed, so nothing is explained yet. | Show it |
|  | The closing parenthesis at character 18 is one too many, so nothing is explained yet. | Show it |
|  | Something is missing after the comma at character 18. | Show it |
| Look up a function | The tool doesn't know MYTAX, so it can't say what that part does. Look it up, then write it under "Why that's fine". | Go to MYTAX |
| Say if you copy it | Will you copy this formula to other cells? Then A2:B50 moves along with it. | Go to "Will you copy it" |
| Look at what was found | VLOOKUP can return a near match. Fix it, or say why it's fine. | Go to VLOOKUP |

### R4. Counts

The bottom bar shows, for the open formula: the number of steps ("7 steps"), and how many findings have no reason yet ("2 to look at") and how many have one ("1 kept"). One is written as "1 step". A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The formula

"Formula" is a box to paste or type in, with "It stays in this browser, and is never calculated." under it.

- The first "=" can be left out. Line breaks and spaces between the parts are kept, and don't matter. An apostrophe in front, as a cell shows it, is left out.
- "For" has Excel and Google Sheets. A new formula has Excel. For Excel, "Version" has Microsoft 365, Excel 2024, Excel 2021, Excel 2019 and Excel 2016. A new formula has Microsoft 365.
- "Will you copy it to other cells?" has "No", "Down", "To the right" and "Down and to the right". A new formula has "Choose".
- Up to 8,192 characters, which is Excel's own limit. The tool uses it for Google Sheets too. When more is pasted, the box keeps what was there, and a line says: "That's too long. The tool reads up to 8,192 characters, as Excel does."
- One formula at a time. When more than one line starts with "=", a line says: "These are 3 formulas. Paste one at a time, or import them as a list."

### R8. Reading it

The formula is cut into its parts by written rules, in `src/lib/formula/`: functions, cells, ranges, names, numbers, texts, signs and errors. Each part keeps its place. The formula error helper, the workbook checker and the formula converter use the same reader.

- **Two ways to write a list.** `=IF(A1>1,"a","b")` and `=IF(A1>1;"a";"b")`. With ";" between the parts, a comma in a number is a decimal comma: `1,5` is one and a half. A ";" between braces says nothing about this, because it starts a new row of a list there. The tool works out which one it is from the formula. When both could be right, as in `=SUM(1,5)`, it reads the comma as the sign between two parts, and says so in a line under the formula: "Read as two numbers, 1 and 5."
- **Cells and ranges:** `A1`, `$A$1`, `A:A`, `2:2`, `A2:A` (Google Sheets), `Sheet2!A1`, `'My sheet'!A1:B9`, `[Book2.xlsx]Sheet1!A1` and `'C:\Files\[Book2.xlsx]Sheet1'!A1`, `Jan:Dec!B2`, and `A1#` for everything that spilled from a cell. The largest cell is `XFD1048576` in Excel. A name with more letters, such as `TAX2027`, is a cell when it is within that, and otherwise a name.
- **Tables:** `Sales[Amount]`, `Sales[@Amount]`, `Sales[[#Totals],[Amount]]`. `[@Amount]` and `Sales[@Amount]` are only in Excel, and with Google Sheets a finding says so (trap 8).
- **The rest:** names, `TRUE` and `FALSE`, the errors of Excel, lists such as `{1,2;3,4}`, and `{1\2;3\4}` with a decimal comma, `%`, `&`, `^`, comparisons, `@` in front of a range, a space between two ranges, which means where they cross, a comma that joins two ranges inside parentheses, as in `SUM((A1:A5,C1:C5))`, and `{=...}` around a whole formula, as an older Excel shows it.
- `LET` and `LAMBDA`: the names they make are names of the formula, not functions that nobody knows.
- The prefixes that a file has, `_xlfn.`, `_xlws.` and `_xlpm.`, are left out. `_xlfn.SINGLE(A1:A9)` is `@A1:A9`, and `_xlfn.ANCHORARRAY(A1)` is `A1#`.
- **The order of signs is that of a spreadsheet:** a minus in front goes before `^`, so `-2^2` is 4. Two `^` in a row go from left to right in Excel, where `2^3^2` is 64, and from right to left in Google Sheets, where it is 512. Then `%`, `^`, `*` and `/`, `+` and `-`, `&`, and comparisons last.
- **Limits:** 8,192 characters, 64 levels of functions inside each other, and 255 parts in one function. These are Excel's, and the tool uses them for both.
- A part that is there but empty, as in `VLOOKUP(A2,B:C,2,)`, isn't the same as a part that is left out. Empty counts as 0 or FALSE, so that one is an exact match.
- A quote, parenthesis, bracket or brace that isn't closed, one too many, or a part that is missing gives one message with its place. Nothing is explained then, because half an explanation is a wrong one. The same goes for a formula that is over a limit.
- A formula of 8,192 characters that is wrong at the end gives its message within a tenth of a second.

### R9. The functions it knows

One file, `src/lib/formula/functions.js`, has for each function: its name, its parts and which can be left out, what it does in plain words, and from which version of Excel it exists and whether Google Sheets has it. A test checks that each has words.

| Group | Functions |
| --- | --- |
| Adding and rounding | SUM, SUMIF, SUMIFS, SUMPRODUCT, SUBTOTAL, AGGREGATE, PRODUCT, ROUND, ROUNDUP, ROUNDDOWN, MROUND, INT, TRUNC, MOD, ABS, CEILING, FLOOR, SQRT, POWER, RAND, RANDBETWEEN |
| Counting and averages | COUNT, COUNTA, COUNTBLANK, COUNTIF, COUNTIFS, AVERAGE, AVERAGEIF, AVERAGEIFS, MIN, MAX, MINIFS, MAXIFS, MEDIAN, LARGE, SMALL, RANK, RANK.EQ, STDEV.S, PERCENTILE.INC, COUNTUNIQUE |
| Choosing | IF, IFS, SWITCH, AND, OR, NOT, XOR, IFERROR, IFNA, LET, LAMBDA, CHOOSE |
| Looking up | VLOOKUP, HLOOKUP, XLOOKUP, LOOKUP, INDEX, MATCH, XMATCH, OFFSET, INDIRECT, ROW, ROWS, COLUMN, COLUMNS, FILTER, SORT, SORTBY, UNIQUE, SEQUENCE, TRANSPOSE |
| Text | LEFT, RIGHT, MID, LEN, TRIM, CLEAN, UPPER, LOWER, PROPER, FIND, SEARCH, SUBSTITUTE, REPLACE, CONCATENATE, CONCAT, TEXTJOIN, TEXT, VALUE, NUMBERVALUE, REPT, EXACT, CHAR, TEXTBEFORE, TEXTAFTER, TEXTSPLIT, SPLIT, REGEXMATCH, REGEXEXTRACT, REGEXREPLACE |
| Dates | TODAY, NOW, DATE, DATEVALUE, TIME, YEAR, MONTH, DAY, HOUR, MINUTE, WEEKDAY, WEEKNUM, ISOWEEKNUM, EDATE, EOMONTH, DATEDIF, DAYS, NETWORKDAYS, WORKDAY |
| Checking a cell | ISBLANK, ISNUMBER, ISTEXT, ISERROR, ISNA, N, NA |
| Google Sheets only | ARRAYFORMULA, QUERY, IMPORTRANGE |

When a function came, for those that aren't in every version. "No" is a program that doesn't have it.

| Function | Excel | Google Sheets |
| --- | --- | --- |
| AGGREGATE | 2010 | No |
| RANK.EQ, STDEV.S, PERCENTILE.INC | 2010 | Yes |
| XOR, IFNA, ISOWEEKNUM, DAYS | 2013 | Yes |
| NUMBERVALUE | 2013 | No |
| IFS, SWITCH, MINIFS, MAXIFS, TEXTJOIN | 2019 | Yes |
| CONCAT | 2019 | Yes, but it takes exactly two values |
| XLOOKUP, XMATCH, FILTER, SORT, SORTBY, UNIQUE, SEQUENCE, LET | 2021 | Yes, but it has no SORTBY. FILTER and SORT have other parts there |
| LAMBDA | 2024 | Yes |
| TEXTBEFORE, TEXTAFTER, TEXTSPLIT | 2024 | No |
| REGEXEXTRACT, REGEXREPLACE | Microsoft 365 only | Yes, with other parts |
| REGEXMATCH, SPLIT, COUNTUNIQUE, ARRAYFORMULA, QUERY, IMPORTRANGE | No | Yes |

**The same name with other parts.** The list has the parts for each program apart. The third part of FILTER is what shows when nothing is found in Excel, and one more condition in Google Sheets. SORT has a number for the order in Excel, and TRUE or FALSE in Google Sheets. IFERROR, CEILING, CONCAT, REGEXEXTRACT and REGEXREPLACE differ too. A formula is explained with the parts of the chosen program.

### R10. A function it doesn't know

- It is named in its step: "MYTAX(A1): the tool doesn't know this function, so it can't say what this part does." The steps inside it are explained. A step that uses its answer says "the answer of MYTAX".
- It is a finding of its own, with "Look it up in the help of your program. It can also be a function that someone made for this file." A reason under "Why that's fine" closes it.
- When a known name is one letter away, it adds: "Did you mean VLOOKUP?" It never explains the formula as if that were true.

### R11. The explanation

"What it does" starts with one sentence for the whole formula, from its outermost part, such as "Looks for the value of A2 in the first column of B2:C9, and gives what is in column 2 of the first row where it finds it, and gives "not found" when there is an error." It names cells, and never says what is in them, because it can't know. Under it are numbered steps, from the inside out: what is worked out first comes first.

- Each function and each sign of a calculation or comparison is a step. A cell, a number or a text on its own isn't one, and neither is "-1". Only in front of `^` the minus is a step. A LAMBDA that is used at once gets two steps: what it is, and its use. A step that uses an earlier one says "the answer of step 2".
- Steps that are the same words are one step.
- Pressing a step marks its part in the formula. On a phone the formula stays in view above the steps.
- Each function has fixed words in the list of R9, with its own parts filled in. When a part is left out that has a default, the step says what the default does: "Because the last part is left out, it takes the nearest smaller value when there is no exact match."
- A step says what comes back when it matters: "gives #N/A when nothing is found". IF without its last part gives FALSE, and IFS gives #N/A when no rule fits.
- A lookup says two things more: "the first row where it finds it", and "a number and a text never match, also when they look the same".
- SUBTOTAL says whether hidden rows count, SUMIF what happens with ranges of another size, and DATEDIF with "MD" that Microsoft warns that it can be wrong.
- A calculation with a range, such as `A1:A10*2`, says how many answers come back: "In Excel 2021 or newer it fills 10 cells. In Excel 2019 and 2016 it gives one, unless it is entered with Ctrl+Shift+Enter. In Google Sheets it needs ARRAYFORMULA." With Google Sheets chosen: "In Google Sheets it needs ARRAYFORMULA to give all 10 answers."
- **ARRAYFORMULA** says that there is one answer, as for SUM, or one for each row. Around SUMIFS, FILTER, INDEX and others that decide that by themselves, it says: "When that gives more than one answer, it fills a cell for each."
- **Google Sheets takes one answer where Excel takes all.** In `=SUM(FILTER(A2:A9,B2:B9>0)*2)` the step says that the calculation needs ARRAYFORMULA around it, and that only the first answer counts without it. The same goes for the answers of SORT, UNIQUE, SEQUENCE and TRANSPOSE. IFERROR and IFNA pass all answers on, and so does IF, but for its condition. SUMIFS with a list between braces only takes the first value there, also with ARRAYFORMULA, and the step says so. For AVERAGEIFS, MINIFS and MAXIFS with a list it says that this can happen.
- In Google Sheets a typed order of -1 in SORT goes up, and a typed text as the condition of IF gives an error, also one such as "5".
- Texts and ranges longer than 60 characters are cut in a step, with "..." behind them. The formula always shows all of it.
- More than 60 steps: the first 60 show, with "Show the other 14 steps".
- Never "correct", "right" or "safe".

### R12. The traps

Each has a short name, a line on why it matters and a line on what to check.

| # | Short name | Flagged when | Why it matters | What to check |
| --- | --- | --- | --- | --- |
| 1 | It can return a near match | VLOOKUP or HLOOKUP without its fourth part, or with TRUE or 1. MATCH without its third part, or with 1 or -1. XLOOKUP and XMATCH with match mode 1 or -1, or search mode 2 or -2. LOOKUP always | When there is no exact match, it gives the value of another row, without an error: the nearest smaller value, or with MATCH and -1 the nearest larger one. It only gives #N/A when there is none. When the list isn't in order, it can also miss a value that is there. XLOOKUP needs that order only for search mode 2 and -2. | Put FALSE at the end of VLOOKUP, or 0 at the end of MATCH, unless you look up a step, such as a tax band. Then the list has to go up, or down for MATCH with -1. |
| 2 | The column number is typed in | The third part of VLOOKUP is a number. For HLOOKUP it is a row number, and the words say row | When someone adds a column in between, the number stays, and another column comes back. | Use INDEX with MATCH, or XLOOKUP when your readers have Excel 2021 or newer. Or check it each time a column is added. |
| 3 | It hides every error | IFERROR is around a function, or around more than one calculation. Not around one division | It also hides a misspelled name, a deleted column and a number that is text. | Take it off and look at what is behind it. For a lookup without a match, IFNA hides only #N/A. |
| 4 | The range moves when you copy it | It is copied down, and a range of more than one cell in a lookup, a SUMIF, a COUNTIF, a RANK or another function that needs the whole list has rows without `$`. Or it is copied to the right, and the columns have no `$`, or it is a column of a table. Not when only its first cell has a `$`, such as `$A$2:A2`, because that is made to grow. `A2:$A$50` is flagged, because it loses a row each time | One row down, the list starts one row lower too, so its first row is missing. One column to the right, it looks in the next column. | Write $A$2:$B$50. When you only copy down, whole columns or a table work too. |
| 5 | This part is never reached | In IFS, or in an IF that is in the "otherwise" part of another IF: a condition compares the same cell with a number, and an earlier condition already takes all of those values. Or a condition after TRUE. In an IF that is in the "then" part: the two conditions can't both be true | An earlier condition already takes every value that fits here, and the first one that fits wins. So this answer never shows. | Put the strictest condition first. |
| 6 | A number is written as text | A number in quotes is an answer of IF, IFS, SWITCH, IFERROR, IFNA or XLOOKUP, or is compared with `=`, `<` or `>` | SUM skips a text in a cell, "5" isn't equal to 5, and a text counts as larger than every number. | Take the quotes away, unless it is a code. "007" with a zero in front, or with more than 15 digits, isn't flagged. |
| 7 | It recalculates all the time | TODAY, NOW, RAND, RANDBETWEEN. In Excel also OFFSET and INDIRECT | The answer can change without anyone changing the sheet. Many of them make a file slow. | Is the answer meant to change? If not, type the date, or keep the value. |
| 8 | It isn't in your program | The function, or one of its parts, isn't in the chosen program or version (R9). CONCAT with three values in Google Sheets is one | It gives #NAME? there. A file that was made in a newer version shows its last answer until it is calculated again. | Choose another function, or say which version your readers have. |
| 9 | It can divide by zero | What is behind `/` is a cell, a range or a function, and there is no IFERROR around it and no IF that tests that same cell. MOD too | An empty cell counts as 0, so this gives #DIV/0!. | Say what should show: =IF(B2=0,"",A2/B2). |
| 10 | An empty cell counts as zero | A cell is compared with 0 by `=`, `<`, `<=` or `>=`, and there is no check for an empty cell around it | A row that nobody filled in gives the same answer as a real 0. | Add a check: IF(A2="","",...). |
| 11 | The text has signs with a meaning | The text to find has `*`, `?` or `~`, in VLOOKUP or HLOOKUP with FALSE, MATCH with 0, XLOOKUP or XMATCH with 2, COUNTIF, SUMIF, AVERAGEIF and their forms with S, MINIFS, MAXIFS, and SEARCH in Excel | `*` stands for any text and `?` for any one sign, so more can match than you see. | Put ~ in front of it to look for the sign itself. |

The advice fits the chosen program. For Google Sheets, trap 2 names XLOOKUP without a version of Excel. When only the other program has a function, trap 8 asks: "Is this formula from Google Sheets? Then choose that under "For"."

- The same trap on the same words counts once.
- Each trap has at least three formulas in the tests that it must flag, and three that it must leave alone.

### R13. What was found

"What was found" lists the findings in the order of the formula: the part, its short name, why it matters and what to check. Under each is "Why that's fine", up to 200 characters. A kept finding stays in the list, in gray.

- When nothing is found: "The tool found none of its 11 traps. That doesn't mean the formula is correct." While "Will you copy it to other cells?" still has to be answered: "Nothing was found so far. Answer "Will you copy it to other cells?" too, because a range can move then."
- Always under it: "These are written rules, not AI. They look for 11 traps and nothing else. They can't see your cells, they can miss something, and they can be wrong."

### R14. The accuracy test

`formula-checker` writes 120 questions before any code exists, and never sees the code: a formula, the program, and what an explanation has to say and may not say. Half stay closed until the last step. A fingerprint of the closed half is in the project from the first day.

- An explanation that says something untrue, or that leaves a function out without naming it, is a wrong answer.
- Zero wrong answers in both halves. A wrong answer in the closed half without a warning blocks the milestone.
- At least 90 of the 120 get a full explanation. The others name what they don't know.

### R15. Sample formulas

- A "See it with sample formulas" button on the empty state opens `/tools/formula-explainer/sample`: the same tool with 14 invented formulas, some ready and some with something missing. Every status is there.
- A line at the top of that page says "These are sample formulas. Change anything you like. Your own formulas are kept separately.", with a "Go to your own formulas" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's formulas.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample formulas" puts them all back.

## Import

### R16. Import

- An "Import formulas" button sits in the menu above the items and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a formula already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each formula found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 formulas" (the real number).
- CSV: column names may be in any order and any letter case. Required column: formula. Ignored, because the tool works them out: found, missing.
- Rows with the same "formula number" belong together. Without that column, neighboring rows with the same title become one formula.
- Each row is a reason. A formula without reasons has one row.
- "for" is Excel or Google Sheets, and empty is Excel. "version" is Microsoft 365, 2024, 2021, 2019 or 2016, and empty is Microsoft 365. "copy it" is no, down, to the right, both or empty. They can't differ from row to row.
- A reason needs the short name of a trap and its part. For a function that the tool doesn't know, the name is "The tool doesn't know it". "The row number is typed in" is read as trap 2. One that fits no finding is kept, and doesn't show until it does.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new formula. Code block marks around the text are ignored. Text that is not part of a formula is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That formula is listed as not imported, with the part that is too long. So is one with more rows than fit.
- Imported formulas get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported formula is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R17. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to explain a formula the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
| --- | --- | --- |
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for the meaning of a formula." | Downloads `explain-formula.zip` |

- Both come from one file, `src/tools/formula-explainer/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `explain-formula/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
| --- | --- | --- |
| Copy as Markdown | Open formula | The layout below. When traps have no reason yet, the confirmation says how many: "3 traps aren't in it, because they have no reason yet." |
| Download CSV | All formulas | `formulas.csv`. One row for each reason, and one for a formula without any. Columns: name, for, version, copy it, formula, trap, part, why that's fine, found, missing, formula number. "name" is the title |
| Download backup | All formulas | The saved JSON, as a file |
| Restore backup | All formulas | Reads a backup file. Asks before replacing existing work |

```
## Price of a product

- **For:** Excel
- **Version:** Microsoft 365
- **Copied to other cells:** Down

```
=IFERROR(VLOOKUP(A2,Prices!$A$2:$C$90,3,FALSE),"not found")
```

1. VLOOKUP(A2,Prices!$A$2:$C$90,3,FALSE): looks for the value of A2 in the first column of Prices!$A$2:$C$90, and gives what is in column 3 of the first row where it finds it. Only an exact match counts. It gives #N/A when nothing is found. A number and a text never match, also when they look the same.
2. IFERROR(step 1, "not found"): gives "not found" when the answer of step 1 is an error, whatever the error is. Otherwise it gives the answer of step 1.

| Trap | Part | Why that's fine |
| --- | --- | --- |
| It hides every error | IFERROR(VLOOKUP(A2,Prices!$A$2:$C$90,3,FALSE),"not found") | Agreed with the team, and checked without it first |
| The column number is typed in | VLOOKUP(A2,Prices!$A$2:$C$90,3,FALSE) | The price list is locked |
```

An unfinished formula exports too. A line without anything behind it is left out. The steps are for the reader: import leaves them out and works them out again. So an agent can leave them out as well.

## Screens

Two parts as in `DESIGN.md`: a sidebar with the tool list and "Your formulas" with a New formula button, and the editor.

- **Empty state:** "What does this formula do?", then "Paste a formula from Excel or Google Sheets. The tool explains it step by step in plain words, and points to traps such as a lookup that takes a near match. It never calculates the formula, it can't see your cells, and it isn't AI.", with "Start your first formula", "See it with sample formulas", "Import formulas" and "Restore backup".
- **Editor:** title, with "Export" and a menu with "Duplicate formula" and "Delete formula" beside it, then "The formula" with "Formula", "For", "Version" and "Will you copy it to other cells?", "What it does", "What was found", then the agent instructions. The callout and the counts are in the bottom bar.
- **Formulas** show in `--font-code`, where `l`, `1`, `O` and `0` are different, and each has a "Copy" button. A long one breaks over several lines, or scrolls inside its own box.
- **Under 700px:** the list is the first screen. Opening a formula shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the formula open, and a new visit starts at the list.
- **Words that find it:** "what does this formula do", "explain formula", "excel formula", "google sheets formula", "understand a formula".

## Acceptance criteria

### Formulas (step 70.6)

- **AC-1 (allows)** Given no formulas, when I choose "Start your first formula", then a new formula called "Untitled formula" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a formula, when I choose "New formula", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a formula, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a formula, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled formula" again.

### The formula (step 70.4)

- **AC-6 (allows)** Given a formula, when I paste it with or without "=", with line breaks or with an apostrophe in front, then it is read the same.
- **AC-7 (allows)** Given `=IF(A1>1,"a","b")` and `=IF(A1>1;"a";"b")`, then both have the same steps. Given `=ROUND(1,5;0)`, then the number is one and a half.
- **AC-8 (allows)** Given cells, ranges and names in each form of R8, then each is read, with its place.
- **AC-9 (allows)** Given `LET` or `LAMBDA`, then the names it makes are explained, and none is called unknown.
- **AC-10 (refuses)** Given a quote, parenthesis, bracket or brace that isn't closed, or a part that is missing, then the callout names its place and there are no steps at all.
- **AC-11 (edge)** Given 8,192 characters or 64 levels, then it is read. Given one more, then a message says the limit, and that it is Excel's.
- **AC-12 (edge)** Given 8,192 characters with an error at the end, then the message shows within a tenth of a second and the page never stops.
- **AC-13 (refuses)** Given three lines that start with "=", then a line says to paste one at a time.
- **AC-14 (edge)** Given `=-2^2`, then the steps say that the minus goes first.

### The explanation (step 70.5)

- **AC-15 (allows)** Given a formula with functions inside each other, then the steps go from the inside out, and each says which earlier step it uses.
- **AC-16 (allows)** Given a step, when I press it, by mouse, touch or keyboard, then its part of the formula is marked.
- **AC-17 (allows)** Given each function in R9, then it has words of its own, with its parts filled in and its defaults said.
- **AC-18 (refuses)** Given a function that isn't in the list, then it is named, nothing is said about what it does, and the status is "Look up a function".
- **AC-19 (refuses)** Given a name that is one letter away from a known one, then the tool asks "Did you mean", and doesn't explain it.
- **AC-20 (edge)** Given a formula with 74 steps, then 60 show, and one button shows the rest.

### The traps (step 70.5)

- **AC-21 (refuses)** Given VLOOKUP without its last part, MATCH without its third, or XLOOKUP with -1, then a near match is flagged. Given FALSE, 0 or an empty last part, or XLOOKUP without a match mode, then it isn't.
- **AC-22 (refuses)** Given each of the 11 traps, then at least three formulas are flagged and three are left alone.
- **AC-23 (refuses)** Given `=IF(A1>50,"middle",IF(A1>90,"top","low"))`, then the second condition is named as never reached. Given `=IF(A1>50,IF(A1>90,"top","middle"),"low")`, then nothing is said.
- **AC-24 (refuses)** Given XLOOKUP with Excel 2019, or TEXTSPLIT with Google Sheets, then the tool says that it isn't there.
- **AC-25 (allows)** Given a range without `$`, then it is flagged only when I copy the formula in the direction in which it moves. Given `$A$2:A2`, then it isn't.
- **AC-26 (allows)** Given a finding, when I write a reason, then it still shows with less weight, the bottom bar counts it as kept, and it stays when I change another part of the formula.
- **AC-27 (allows)** Given nothing is found, then the page says that this doesn't mean the formula is correct.
- **AC-28 (refuses)** Given any formula, then the words "correct", "right" and "safe" are never said of it.

### Accuracy (step 70.8)

- **AC-29 (refuses)** Given the 120 questions of R14, then none gets a wrong answer, and at least 90 get a full explanation.

### Status (step 70.6)

- **AC-30 (refuses)** Given each condition in R1, then the status and the callout say what the tables in R1 and R3 say, and the button goes there.
- **AC-31 (allows)** Given everything that is needed, then the status is "Explained" and no callout shows.

### Saving (step 70.6)

- **AC-32 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same formula is open.
- **AC-33 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-34 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-35 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports (step 70.7)

- **AC-36 (allows)** Given a formula, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-37 (allows)** Given formulas with and without rows, when I download CSV, then it has the columns in the listed order, and one row for a formula without any.
- **AC-38 (edge)** Given text containing a comma, a double quote and a formula that starts with "=", when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-39 (refuses)** Given existing formulas, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-40 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import (step 70.7)

- **AC-41 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two formulas with the same title.
- **AC-42 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that formula, and adding it gives the same work.
- **AC-43 (refuses)** Given I have two formulas, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-44 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-45 (refuses)** Given a CSV with no "formula" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-46 (edge)** Given a file with one good formula and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-47 (edge)** Given a CSV saved by Excel with semicolons, Windows accents and columns in a different order, then it imports correctly.
- **AC-48 (refuses)** Given a CSV with text after the last column, then that formula is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-49 (refuses)** Given pasted text with a note after the formula, when I preview it, then the note is named and is not in any field.
- **AC-50 (refuses)** Given I have just imported three formulas and changed one, then Undo is no longer offered.

### Agent instructions and skill (step 70.7)

- **AC-51 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-52 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-53 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one formula with nothing missing, with no errors.
- **AC-54 (refuses)** Given `SKILL.md`, then it says to explain from the inside out, to look for the same 11 traps, to name a function it isn't sure of and not to guess, and never to call a formula correct because nothing was found.
- **AC-55 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-56 (allows)** Given the row is open, when I choose "Download skill", then I get `explain-formula.zip`, which holds only `explain-formula/SKILL.md`, with a name and a description that agents accept.

### Use (step 70.6)

- **AC-57 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-58 (allows)** Given only a keyboard, then I can make a formula, copy it, delete it and bring it back.
- **AC-59 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a formula, then the page does not scroll sideways.
- **AC-60 (refuses)** Given the live site, while the date and number fixer, the pivot planner, the workbook checker and the formula converter wait, then their pages, names and words are not in any file of it, and the "Spreadsheets" heading counts only the tools that are open.

### Sample formulas (step 70.7)

- **AC-61 (allows)** Given no formulas, when I choose "See it with sample formulas", then the tool opens with 14 sample formulas, and every status is there.
- **AC-62 (refuses)** Given I have formulas of my own, when I change or delete a sample, then my own formulas are unchanged, and "Go to your own formulas" shows them.

### What Google Sheets does differently (step 79.2)

- **AC-64 (edge)** Given `=2^3^2`, then the steps start with `2^3` for Excel, and with `3^2` for Google Sheets.
- **AC-65 (edge)** Given Google Sheets and a SUMIFS with a list between braces, then its step says that only the first value counts, also with ARRAYFORMULA.
- **AC-66 (refuses)** Given a formula of Google Sheets, when I copy it as Markdown, then "Version: Microsoft 365" isn't in it. Another version that was chosen for Excel before stays in it, so nothing is lost when it comes back.

### On the live site (step 79.3)

- **AC-63 (allows)** Given the live site, when I open this tool, then its page, samples, guide, template and agent instructions are there, and "What do you need to do?" finds it.

## Known limits

- It warns about dividing by zero in a few formulas that are safe, such as `A2/MAX(B2,1)`.
- `=IF(B2<>"",A2/B2)` counts as tested, though a typed 0 in B2 still gives #DIV/0!.
- It doesn't see that a nested IF asks for the same text twice, as in `=IF(A2="x","a",IF(A2="x","b","c"))`.
- Two parts of more than 200 characters that only differ in the middle share a reason.
- In `=INDEX({1,2;3,4),2,1)` it names the closing parenthesis as one too many, and not the brace that is never closed.
- With 5,000 formulas, "New formula" takes 2 to 5 seconds.

## Out of scope

- Sending formulas to another tool, or importing another tool's files
- Any AI on the site
- Calculating a formula, or seeing the cells
- Macros, VBA, Apps Script and Office Scripts
- Function names in other languages, such as SVERWEIS. They are unknown functions, and the page says so
- LibreOffice and Numbers
- Making a formula shorter or better

## Decisions

Approved by the product owner on 29 December 2026.

| Question | Choice |
| --- | --- |
| What is the word for a formula with nothing left? | "Explained", and not "Ready". The rules only know 11 traps |
| Why ask if it is copied? | A range without `$` is only wrong when the formula is copied. The formula itself can't tell |
| Is `TODAY` always flagged? | Yes. It is right in many formulas, so it takes one reason, and that reason tells the next reader that it is on purpose |
| Are translated names read? | No. They would need a list for each language. The tool says that it only knows the English names |
| Two more traps than in the notes | Dividing by zero, an empty cell that counts as zero and signs with a meaning are added, because they give a wrong number or an error that people often meet |
| Approved on 31 December 2026 | How a long part is kept, a full list of reasons, each sign as its own step, `A2:$A$50` as a trap, and the sentences as the tool says them |

### Decided while building

`formula-checker` found these places where the rules above can be read in two ways. Each is settled in the simplest way that fits them, and is in the report of the milestone.

| Question | Choice |
| --- | --- |
| A part that is empty after a comma, as in `ROUND(B2,)` | It is read, and counts as 0 or FALSE. "Something is missing" is for a sign without a part behind it, and for a list between braces |
| Two signs are open | A quote comes first, because everything after it is text. Otherwise the last one that was opened. In `(1]` it is the `]` |
| `,` and `;` in one formula | With a `;` between parts, a comma between two digits is a decimal comma. Any other comma can't be read. Outside every function, a comma between two digits is always a decimal comma |
| Too few or too many parts | It can't be read, and the message names the function. When the other program takes that many, it is trap 8 |
| The place of a formula over a limit | The first sign that is over it |
| Trap 3, around one calculation with a function in it | Flagged |
| Trap 4, which functions need the whole list | The lookups, INDEX, FILTER, SORT, SORTBY, UNIQUE, the functions with conditions, RANK, LARGE, SMALL and PERCENTILE. Not SUM, because `=SUM(B2:D2)` that moves along is what people want |
| Trap 5, two conditions that only take everything together | Not flagged. It looks at one earlier condition at a time |
| Trap 6, compared with a text function such as LEFT | Not flagged, because the quotes are needed there. The first part of a case of SWITCH is a comparison too |
| Trap 8, other than functions | `A2:A` with Excel, and `A1#` with Google Sheets or an Excel before 2021 |
| Trap 9, what is behind `/` | Anything but a typed number that isn't 0. An IF that tests the same words, such as `COUNT(B2:B9)=0`, is enough |
| Trap 10, the advice of trap 9 | Not flagged when the IF is there to keep that cell out of a division. A check for an empty cell beside it, in the same AND, is enough |
| Trap 11, a sign with `~` in front | Not flagged. A sign that is joined to a cell, as in `"*"&D2&"*"`, is |
| "Did you mean" | For names of four letters or more. Two letters that changed places count as one. With two known names as close, it asks about both |
| A name from LET that is used as a function | It is a step, "f, the LAMBDA of this formula" |
| Small letters | Function names are read in any letter case, and shown in capitals |
| A trap whose words don't fit this case | It has words of its own: a list that has to be in order for a search in halves, and only what is about the function in the formula (trap 1), no XLOOKUP in the advice for Excel 2016 and 2019 (trap 2), the range itself with its `$` (trap 4), a range that can move one way only (trap 4), two conditions that can't both be true (trap 5), OFFSET and INDIRECT (trap 7), why a function isn't there, such as "It came with Excel 2024" (trap 8), and a division by a calculation (trap 9) |
| A division behind a condition that keeps the 0 out | The step says that it isn't 0 there, and doesn't say that it gives #DIV/0! |
| A calculation with whole ranges inside a function, as in `=SUM(A2:A9*B2:B9)` | The last step says that it needs Ctrl+Shift+Enter in Excel 2019 and 2016, or ARRAYFORMULA in Google Sheets |
| Trap 9, an IF that tests the cell the wrong way, as in `=IF(B2>0,"",A2/B2)` | Flagged, because it divides just when B2 can be 0 |
| Trap 9, inside LOOKUP or AGGREGATE | Not flagged where they skip errors, as in `=LOOKUP(2,1/(A2:A9<>""),A2:A9)` |
| A range such as `$B$2:B2` | The step says that it grows when it is copied down |
| A table that is copied to the right | Flagged, as trap 4 says. Filling moves its column. Copying and pasting doesn't |
