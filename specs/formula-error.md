# Spec: Formula error helper

Tool id: `formula-error`
Status: approved 2026-12-29, updated 2026-12-31

## Purpose

Helps to find why a formula gives an error. You choose the error you see and paste the formula, and get what to check first, for this formula. The tool's point of view: find the cause before you hide the error. It never suggests IFERROR as the fix, and it says that it can't see your cells.

## What the visitor can do

1. Create, rename, duplicate and delete errors.
2. Choose the error, and paste the formula.
3. Get the likely causes for this formula, the most likely first, each with one thing to check.
4. Tick off what you checked, and see what is left.
5. Write down the cause and what fixed it, for the next time.
6. See at a glance which errors are ready and what each unready one is missing.
7. Export one error or all of them.
8. Import errors from a CSV file or pasted text.
9. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:formula-error:v1`.

```
{
  "errors": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "program": "excel or sheets",
      "error": "empty, na, ref, value, name, div0, num, null, spill, calc, hashes, circular, text or error",
      "cell": "string, up to 20 characters",
      "formula": "string, up to 8192 characters",
      "cause": "string, up to 300 characters",
      "fix": "string, up to 300 characters",
      "checks": [
        {
          "id": "string, unique within the error",
          "cause": "string, up to 40 characters",
          "result": "no or yes",
          "note": "string, up to 200 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

"cell" is "In cell" (R9): the cell that the formula is in. An error holds up to 20 checks. "cause" in a check is the short code of a row in R9. "result" is whether that was it. The list of causes is worked out each time.

## Rules

### R1. Status of an error

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
| --- | --- | --- |
| 1 | No error is chosen | "Choose the error" |
| 2 | The error needs a formula (R8), and there is none | "Paste the formula" |
| 3 | No cause has "This is it", "The cause" is empty, and a likely cause isn't checked | "Check the next cause" |
| 4 | Every likely cause was checked, none was it, or there is no likely cause, and "The cause" is empty | "Look further" |
| 5 | "The cause" is empty | "Write down the cause" |
| 6 | "What fixed it" is empty | "Write down what fixed it" |
| 7 | Otherwise | "Solved" |

Text that is only spaces counts as empty.

A formula that can't be read doesn't stop anything. The causes for the error show, and a line says at which character it stops.

### R2. Title

New errors are added at the top of the list, titled "Untitled error". A title can't be empty: clearing it gives "Untitled error" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one callout, in the bottom bar, naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the status is "Solved" the callout is not shown.

| Status | Message | Button |
| --- | --- | --- |
| Choose the error | Which error do you see in the cell? | Go to "What you see" |
| Paste the formula | Paste the formula of that cell. Then the causes fit this formula. | Go to "Formula" |
| Check the next cause | Check first: is the value of A2 really in the first column of Prices!$A$2:$C$90? | Go to that check |
| Look further | None of these was it. Calculate a part of the formula at a time, from the inside out, and write down what you find. | Go to "The cause" |
|  | The tool knows no cause that fits this formula. Calculate a part of the formula at a time, from the inside out, and write down what you find. | Go to "The cause" |
| Write down the cause | You found it. Write it down in your own words, for the next person. | Go to "The cause" |
| Write down what fixed it | What did you change? | Go to "What fixed it" |

### R4. Counts

The bottom bar shows, for the open error: how many likely causes there are ("5 causes"), and how many are checked ("2 checked"). One is written as "1 cause". A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. What you see

"What you see" is a list with a line for each:

| Shown | In words | Program |
| --- | --- | --- |
| #N/A | A value wasn't found | Both |
| #REF! | A cell or range isn't there any more | Both |
| #VALUE! | A part is of the wrong kind, such as a text where a number should be | Both |
| #NAME? | A name or function isn't known | Both |
| #DIV/0! | A number is divided by zero | Both |
| #NUM! | A number isn't possible | Both |
| #NULL! | Two ranges don't cross | Both |
| #SPILL! | There is no room for the answers | Excel |
| #CALC! | Excel can't work this out, often because the answer is an empty list | Excel |
| #ERROR! | The formula can't be read | Google Sheets |
| ##### | The column is too narrow, or a date is negative | Both |
| A message about a circular reference, or a 0 where you expect a number | The formula uses its own cell | Both |
| The formula itself, as text | The cell shows =SUM(A1:A9) and no answer | Both |

- "For" has Excel and Google Sheets. Choosing the other one keeps the error, also when that program doesn't show it. A line then says: "Google Sheets doesn't show #SPILL!. It shows #REF! when there is no room.", "Google Sheets doesn't show #CALC!. A FILTER that finds nothing shows #N/A there." or "Excel doesn't show #ERROR!. It shows a message when you press Enter, and keeps the formula open." The causes are then those of the program that does show it, under "So these are for Excel." or "So these are for Google Sheets."
- Under the part, always: "The tool can't see your cells. It only knows the formula, so it tells you where to look."

### R8. The formula

"Formula" is read by the same reader as in the formula explainer, in `src/lib/formula/`. All errors need it but #####, for which it is optional. It is never calculated.

- When it can't be read, it says where it stops, and "The causes may not all fit." For #NAME?, #ERROR! and a formula that shows as text, that is the first likely cause in place of a line: "Something isn't closed, or a sign is missing". A curly quote under #NAME? says so by itself, and stays first.
- The parts that a cause is about are named in its line, and pressing the cause marks them in the formula.

### R9. The likely causes

The causes for each error, the most likely first. A cause shows only when the formula has what is in the column "Only when". When a cause fits more than one part, it is there once and names them all, up to three. A cause that the formula itself rules out doesn't show. A question where "no" is the cause ends with "If not, this is it."

| Error | Cause | Only when | What to check | If so |
| --- | --- | --- | --- | --- |
| #N/A | The value isn't in the list | A lookup, but not LOOKUP, which takes a near match | Search the column you look in for the value, with Ctrl+F. Turn on "Match entire cell contents", or 12 is found in 1234 too | Add it to the list, or correct the value. A MATCH with several conditions asks if there is one row where every condition is true. It has no line about numbers and text or a space |
| #N/A | One is a number and the other is text | A lookup | Put =ISNUMBER(A2) next to the value, and the same for that value in the list. Are both the same? | Make them the same kind. The date and number fixer can help with a column |
| #N/A | There is a space too many | A lookup, unless it looks for TODAY, NOW or DATE | Compare =LEN(A2) with the number of letters you see, here and in the list | Take the spaces out with TRIM. A hidden space from a website needs SUBSTITUTE with CHAR(160) too |
| #N/A | The list moved when the formula was copied | A lookup with a range without `$`, that isn't a whole column | Look at the range in the last row where the formula is. Does it still start at the first row of the list? | Put $ in the range |
| #N/A | The value isn't in the first column or row of the range | VLOOKUP or HLOOKUP | Is the column you search the first one of the range? For HLOOKUP it is the first row | Start the range at that column, or use XLOOKUP or INDEX with MATCH |
| #N/A | It looks for a near match | VLOOKUP, HLOOKUP or MATCH without the last part, or with TRUE, 1 or -1. LOOKUP always. When the last part is left out, this is the third cause | Is the value smaller than all of the list, or is the list out of order? It has to go up, and down for MATCH with -1 | Ask for an exact match. LOOKUP can't, so use INDEX with MATCH |
| #N/A | No rule fits | IFS without TRUE as a condition, or SWITCH without a last value | Which answer should this row get? Is there a rule for it? | Add a last rule: TRUE and its answer in IFS, or one more value at the end of SWITCH |
| #N/A | The value has a sign with a meaning | VLOOKUP or MATCH with an exact match, and HLOOKUP for Excel | Does the value have ~, ? or * in it? | Put ~ in front of that sign |
| #N/A | The ranges don't have the same size | A calculation with two ranges that don't fit, or FILTER or XLOOKUP in Google Sheets | Count the rows of each range. The tool names those that differ | Give them the same first and last row |
| #N/A | FILTER found nothing | FILTER, for Google Sheets | Is there a row that fits all conditions? | Change the condition |
| #N/A | QUERY found nothing | QUERY, for Google Sheets | Is there a row that fits the "where" of the question? | Change the question |
| #N/A | The LAMBDA isn't used | LAMBDA without its values behind it, for Google Sheets | Does the LAMBDA have its values behind it, as in =LAMBDA(x,x+1)(5)? | Put the values behind it |
| #N/A | No number is there twice | MODE, MODE.SNGL or MODE.MULT | Is there a number that is in the range more than once? Numbers that are text don't count. For MODE.MULT in Excel: was it entered over several cells with Ctrl+Shift+Enter, and do only some of them show it? Then there are more cells than answers | Correct the range, or use another function. For MODE.MULT, leave the extra cells empty |
| #REF! | A cell, row, column or sheet was deleted | The formula has #REF! in it | Which cell was there? An older copy of the file shows it | Type the right cell in place of #REF! |
| #REF! | The number of the column or row is larger than the range | VLOOKUP, HLOOKUP or INDEX with a typed number that is too large, or a range that the tool can't count. | Count the columns of the range, or the rows for HLOOKUP and the first number of INDEX. The tool counts them when it can: "The range has 2 columns, and the formula asks for column 3." | Make the range larger, or the number smaller |
| #REF! | It was copied past the edge of the sheet | The formula has #REF! in it | Was the formula copied up or to the left? | Copy it from a cell further away, or put $ in it |
| #REF! | INDIRECT makes an address that isn't there | INDIRECT | Calculate the text inside INDIRECT on its own. Is it a real cell or sheet? In Excel, the other file has to be open | Correct the text, or open the file |
| #REF! | OFFSET goes past the edge of the sheet | OFFSET | Count from the start cell. Is there still a cell? | Make the number smaller, or start at a cell further away from the edge |
| #REF! | The formula uses its own cell | For Google Sheets, with a cell, a table, a name or INDIRECT | Point at the cell. Does the message say "Circular dependency detected"? | Take the cell out of the range |
| #REF! | The other file isn't allowed yet | IMPORTRANGE | Point at the cell. Is there a button "Allow access"? Or does it say that you have no permission for that file? | Press the button, or ask the owner of the file to share it with you |
| #REF! | There is no room for the answers | For Google Sheets, unless the formula gives one answer | Point at the cell. Does the message say that the result was not expanded? | Empty the cells next to it |
| #VALUE! | A text is used as a number | `+`, `-`, `*`, `/` or `^` with a cell | Put =A2+0 next to each cell. Which one shows #VALUE! too? A text such as "5" doesn't, because it is read as a number | Make it a number. SUM would skip it, so the total would be too low without an error |
| #VALUE! | The function takes one cell, and gets a range | EDATE, EOMONTH, WEEKNUM, NETWORKDAYS or WORKDAY with a range, for Excel | Is A2:A9 meant to be one cell? | Write one cell and copy the formula down. In Excel 2021 or newer, +A2:A9 works too |
| #VALUE! | It is a real date already | DATEVALUE of a cell, for Excel | Does =ISNUMBER(A2) give TRUE? DATEVALUE only takes a text | Leave DATEVALUE out, and use the cell itself |
| #VALUE! | A date is text | A date function, or a calculation with a cell | Put =A2+0 next to it. Does it show #VALUE!? Then the date is written in a way that this sheet can't read | Make it a real date. The date and number fixer can help with a column |
| #VALUE! | The text to find isn't there | FIND or SEARCH | Is the text in the cell, with the same capital letters for FIND? | Use SEARCH, or check first with ISNUMBER |
| #VALUE! | The ranges don't have the same size | SUMIFS, COUNTIFS, AVERAGEIFS, SUMPRODUCT, and for Excel also FILTER or XLOOKUP. In Google Sheets those two give #N/A | Count the rows of each range. The tool names those that differ | Give them the same first and last row |
| #VALUE! | A cell only looks empty | A calculation with a cell | Does =LEN(A2) give more than 0? Then there is a space in it. Or is there a formula in it that gives ""? That is a text too | Empty the cell with Delete, or let the formula give 0 |
| #VALUE! | The number of the column is below 1, or the value is too long | VLOOKUP, HLOOKUP or MATCH | Is the column number 0 or negative? Does =LEN(A2) give more than 255? | Correct the number, or look for a shorter part |
| #VALUE! | The text to look for is too long | COUNTIF, COUNTIFS, SUMIF or SUMIFS with a cell as the condition, for Excel | Does =LEN(D2) give more than 255? | Look for a shorter part, with * behind it |
| #VALUE! | The other file is closed | SUMIF, SUMIFS, COUNTIF or COUNTIFS with another file, for Excel | Does it work when that file is open? | Open it, or use SUMPRODUCT |
| #VALUE! | It needs to be entered as an array | A range in a calculation, for Excel. Not inside SUMPRODUCT | Do you have Excel 2019 or older? Does it work when you press Ctrl+Shift+Enter? | Enter it that way |
| #NAME? | A function is misspelled, or isn't in this program | A function that the tool doesn't know | Is MYTAX the right name? "Did you mean" shows when a known name is close | Correct the name |
| #NAME? | The function is only in newer versions | A function from after Excel 2016, or one that the chosen program doesn't have | Which version do you have? In Excel: File, then Account | Use another function. INDEX with MATCH does what XLOOKUP does |
| #NAME? | A text has no quotes | A name that isn't a cell or a function | Is Paid a text? Or a name that someone made for a range? | Write "Paid" |
| #NAME? | A named range was deleted or is misspelled | A name that isn't a cell or a function | Look in the list of names: Formulas, then Name Manager. In Google Sheets: Data, then Named ranges | Correct the name, or make it again |
| #NAME? | The name of a sheet has no quotes | A name with ! behind it, or next to one | Does the sheet have a space or a number in its name? | Write 'My sheet'!A1 |
| #NAME? | An add-in is off | A function that the tool doesn't know, for Excel | Did this function come with an add-in or a macro? | Turn it on in File, Options, Add-ins |
| #NAME? | The colon is missing in a range | A name such as A1A9 | Should it be A1:A9? | Add the colon |
| #NAME? | The quotes are curly | A curly quote in the formula | Was it copied from a document or a website? | Type the quotes again |
| #DIV/0! | The number you divide by is 0 or empty | `/`, MOD, QUOTIENT. Not with a typed number other than 0, and not when an IF around it tests for 0 | Look at B2. Is it 0 or empty? | Fill it in. If it may be empty, say what should show then: =IF(B2=0,"",A2/B2). That "" is a text, so a calculation with + that uses this cell gives #VALUE!. For a typed 0: "That always gives this error.", and "Put the right number or cell there." |
| #DIV/0! | There is nothing to average | AVERAGE, AVERAGEIF or AVERAGEIFS | Does the range have a number? Does a row fit the condition? Numbers that are text don't count | Correct the range, the condition or the numbers |
| #NUM! | The first date is after the last one | DATEDIF | Which date is later? | Put the earlier date first |
| #NUM! | The root or the power isn't possible | SQRT, POWER, LN, LOG, LOG10 or `^`. Not with a typed whole power other than 0, and not with a typed odd root, such as 1/3: that gives -2 for -8. For Google Sheets only 1/3 was tried | Is the number below zero? For LN and LOG, 0 isn't possible either, and neither is 0 to the power 0 | Check why it is negative |
| #NUM! | It asks for more than there is | LARGE or SMALL | How many numbers are in the range? | Ask for a place that exists |
| #NUM! | The part of a percentile isn't between 0 and 1 | PERCENTILE, PERCENTILE.INC or PERCENTILE.EXC, unless the typed part is fine | Is the part between 0 and 1? For PERCENTILE.EXC it has to be larger than 0 and smaller than 1 | For 90 percent, write 0.9 or 90% |
| #NUM! | There are too few numbers for that percentile | PERCENTILE.EXC with a part between 0 and 1 | How many numbers are in the range? For a typed part the tool says how many it needs: 19 for 0.05 or 0.95 | Take more numbers, or use PERCENTILE.INC |
| #NUM! | It can't find an answer | IRR, XIRR or RATE | Is there at least one amount in and one out? For XIRR, are there as many dates as amounts, and is none before the first one? | Correct the amounts, or give it a first guess |
| #NUM! | The number is too large, or the date isn't possible | Always | Calculate the inner parts one at a time. Which one is very large, or has a year below 0 or over 9999? | Correct that part. A year such as 1850 gives no error in Excel: it becomes 3750 |
| #NULL! | There is a space in place of a comma or a colon | A space between two ranges | Look at the space between A1:A9 and C1:C9. Was a comma meant? | Type the comma, or the colon |
| #SPILL! | Something is in the way | Always | Select the cell. The dashed line shows where the answers go. Is a cell in it filled? | Empty those cells |
| #SPILL! | The cell is in a table | Always | Is the formula inside an Excel table? | Move it out of the table, or turn the table into a range |
| #SPILL! | There are merged cells | Always | Is there a merged cell inside the dashed line? | Unmerge it |
| #SPILL! | It doesn't fit on the sheet, or its size keeps changing | A function that gives a list | Is the formula near the last row or column? Does it have RANDARRAY or RANDBETWEEN inside SEQUENCE? | Move it up or to the left, or fix the size |
| #SPILL! | It uses a whole column | A range such as A:A where one cell is asked | Did you mean only the cell on the same row? | Write A2, or @A:A |
| #CALC! | FILTER found nothing | FILTER without its third part | Is there a row that fits the condition? | Change the condition, or say what should show in the third part |
| #CALC! | A list inside a list, or a LAMBDA that isn't used | LAMBDA without its values behind it, or a function that gives a list inside BYROW, BYCOL, MAP or MAKEARRAY | Does each part give one value? Does the LAMBDA have its values behind it, as in =LAMBDA(x,x+1)(5)? | Put the values behind the LAMBDA, or work it out in two cells |
| #ERROR! | Something isn't closed, or a sign is missing | Always | The tool names the place when it finds it. Otherwise: "The tool can read the formula as it is here. Is the one in the cell exactly the same?" | Correct it there |
| #ERROR! | The sign between the parts is the wrong one | Always | Does another formula in this file use ; or ,? | Use the same one. In Google Sheets it follows the country in File, then Settings |
| #ERROR! | There is a space in place of a comma or a colon | A space between two ranges | Look at the space between A1:A9 and C1:C9. Was a comma meant? | Type the comma, or the colon |
| ##### | The column is too narrow | Always | Make the column wider: double-click the line on the right of its letter. Do the numbers show now? | Nothing else is needed |
| ##### | A date or time is negative | Always | Set the cell to Number. Is it below zero? | Put the earlier date first |
| Circular | The formula uses its own cell | Always | In which cell is the formula? Is that cell in one of its ranges? The tool checks it when you fill in "In cell" | Take the cell out of the range |
| Circular | Two formulas use each other | Always | In Excel: Formulas, then Error Checking, then Circular References names a cell. In Google Sheets, point at the cell and look at each cell of the formula | Decide which of the two is worked out first |
| As text | The cell is set to Text | Always | Does the box with the kind of cell say Text? In Google Sheets: does Format, then Number say Plain text? | In Excel, set it to General. Then press F2 and Enter. In Google Sheets, set it to Automatic and type the formula again |
| As text | There is a sign in front of = | Always | Is there a space or an apostrophe before the =? The formula bar shows it, and the cell doesn't | Take it away |
| As text | The sheet shows formulas | Always | Do all cells show their formulas? | Press Ctrl+` once, or choose Show Formulas in the menu Formulas. In Google Sheets it is View, Show, Formulas |

- **It comes from a cell it uses.** That is a cause for every error that can pass on: #N/A, #REF!, #VALUE!, #NAME?, #DIV/0!, #NUM!, #NULL! and #CALC!. It comes second, after the first cause of that error, and only when the formula has a cell whose error passes on. That isn't one in COUNT, ROW or ISERROR, or in the range of a condition. It checks: "Does one of these cells show the same error?", and names the cells.
- `A2:A` and `A:A` go on to the last row of the sheet, and `B2:2` to the last column. A number of rows is never named for it: "A2:A goes on to the last row of the sheet".
- For #SPILL! the whole column comes first when the formula has one. A formula that gives one answer has no causes there, also not those that are "Always".
- For a formula that shows as text, the sign in front of = comes first when the pasted formula has it.
- For #NAME? the order is: curly quotes, the colon, a misspelled function, newer versions, a text without quotes, a named range, the name of a sheet, an add-in.
- A cause names the menu of the chosen program only. When it is only for one program, it doesn't show for the other.
- "In cell" is an optional field for the circular reference, such as D10. It also shows when it is filled in. Then the tool looks whether that cell is in a range of the formula: "D20 is in D2:D20, so the formula adds up its own answer." or "D10 isn't in a range of this formula. Look at the next cause." For a range on another sheet it asks: "Is the formula on that sheet? Then it uses its own answer."
- Each line in the table has at least one formula in the tests for which it must show, and one for which it must not, unless it is "Always".

### R10. Checking

Each cause has two buttons, "This is it" and "Not this", and after an answer a field "What you saw", up to 200 characters. "Undo this answer" takes the answer away. It also empties "The cause" when that still has the tool's own words.

- The next cause without an answer has more weight. An answered one is in gray.
- "This is it" fills "The cause" with the words of the cause, when that field is empty. The visitor can change it.
- Another cause can still be checked after it. Two causes at the same time are possible.
- When the error or the formula changes, answers stay with the causes that still apply. The others are kept, and don't show. The same cause under two errors needs one answer.
- With 20 answers, a new one takes the place of one that fits nothing in this formula, with a message and Undo: "There is room for 20 answers. "The quotes are curly" is taken away."

### R11. The cause and what fixed it

"The cause" and "What fixed it" are two fields of up to 300 characters.

- Once "The cause" is filled in, and the error is #N/A or #DIV/0!, a line shows: "If this error is expected, for example because some products aren't in the price list yet, IFNA can show something else. It hides only #N/A. IFERROR hides every error, also the next one that nobody expects." For #DIV/0! with a division it says: "If an empty cell is normal here, check for it: =IF(B2=0,"",A2/B2)." For an average it says: "If no row is normal here, count first: =IF(COUNT(B2:B9)=0,"",AVERAGE(B2:B9))." It uses the cells of the formula itself. Behind both: "IFERROR hides every error, also the next one that nobody expects."
- Before that, the words IFERROR and IFNA are nowhere on the page, unless they are in the formula itself. The folded agent instructions don't count.
- When the formula already has IFERROR, the first line above the causes is: "IFERROR in this formula can hide the real error. Take it away while you look."

### R12. Sample errors

- A "See it with sample errors" button on the empty state opens `/tools/formula-error/sample`: the same tool with 14 invented errors, some ready and some with something missing. Every status is there.
- A line at the top of that page says "These are sample errors. Change anything you like. Your own errors are kept separately.", with a "Go to your own errors" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's errors.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample errors" puts them all back.

## Import

### R13. Import

- An "Import errors" button sits in the menu above the items and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces an error already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each error found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 errors" (the real number).
- CSV: column names may be in any order and any letter case. Required column: error. Ignored, because the tool works it out: missing.
- Rows with the same "error number" belong together. Without that column, neighboring rows with the same title become one error.
- Each row is a check. An error without checks has one row.
- "error" is as it shows in the cell, such as #N/A, or "circular reference", "shows as text" or "#####". "for" is Excel or Google Sheets, and empty is Excel. "in cell" is a cell such as D10, or empty. They can't differ from row to row.
- "checked" is one of the causes in R9, in the same words. "was it" is yes or no. An error with the same cause twice is not imported, with the message: "The quotes are curly" is there twice. Keep one of them.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new error. Code block marks around the text are ignored. Text that is not part of an error is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That error is listed as not imported, with the part that is too long. So is one with more rows than fit.
- Imported errors get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported error is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R14. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to find the cause of a formula error the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
| --- | --- | --- |
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for help with an error in a formula." | Downloads `find-formula-error.zip` |

- Both come from one file, `src/tools/formula-error/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `find-formula-error/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
| --- | --- | --- |
| Copy as Markdown | Open error | The layout below |
| Download CSV | All errors | `formula-errors.csv`. One row for each check, and one for an error without any. Columns: name, for, error, in cell, formula, checked, was it, what you saw, the cause, what fixed it, missing, error number. "name" is the title |
| Download backup | All errors | The saved JSON, as a file |
| Restore backup | All errors | Reads a backup file. Asks before replacing existing work |

```
## Price is missing for new products

- **For:** Excel
- **Error:** #N/A
- **The cause:** New products have an ID that is text, and the price list has numbers
- **What fixed it:** Made the IDs in the export numbers

```
=VLOOKUP(A2,Prices!$A$2:$C$90,3,FALSE)
```

| Checked | Was it | What you saw |
| --- | --- | --- |
| The value isn't in the list | No | Ctrl+F finds it |
| One is a number and the other is text | Yes | ISNUMBER says FALSE in A2 |
```

An unfinished error exports too. One without checks says "Nothing checked yet." With "In cell" filled in there is a line `- **In cell:** D20` under the error. A line without anything behind it is left out.

## Screens

Two parts as in `DESIGN.md`: a sidebar with the tool list and "Your errors" with a New error button, and the editor.

- **Empty state:** "What does #N/A want from me?", then "Choose the error you see and paste the formula. You get the likely causes for that formula, with one thing to check for each. Then write down what it was. The tool can't see your cells, and it never hides an error for you.", with "Start your first error", "See it with sample errors", "Import errors" and "Restore backup".
- **Editor:** title, with "Export" and a menu with "Duplicate error" and "Delete error" beside it, then "What you see" with the error, "For" and "In cell", "The formula", "Likely causes", "What it was" with "The cause" and "What fixed it", then the agent instructions. The callout and the counts are in the bottom bar.
- **Formulas** show in `--font-code`, where `l`, `1`, `O` and `0` are different, and each has a "Copy" button. A long one breaks over several lines, or scrolls inside its own box.
- **Under 700px:** the list is the first screen. Opening an error shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the error open, and a new visit starts at the list.
- **Words that find it:** "VLOOKUP not working", "how to fix #N/A", "#REF!", "#VALUE!", "#NAME?", "#DIV/0!", "#SPILL!", "formula error", "circular reference", "formula shows as text".

## Acceptance criteria

### Errors (step 71.3)

- **AC-1 (allows)** Given no errors, when I choose "Start your first error", then a new error called "Untitled error" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given an error, when I choose "New error", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given an error, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given an error, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled error" again.

### What you see (step 71.1)

- **AC-6 (allows)** Given each line of R7, when I choose it, then I see its words, and the causes for it from R9.
- **AC-7 (allows)** Given #SPILL! and Google Sheets, then a line says what Google Sheets shows, and nothing is lost.
- **AC-8 (allows)** Given any error, then the page says that the tool can't see my cells.

### Likely causes (step 71.1)

- **AC-9 (allows)** Given #N/A and a VLOOKUP, then the first cause is that the value isn't in the list, and it names the cell and the range of my formula.
- **AC-10 (refuses)** Given #N/A and a formula without a lookup, then nothing is said about a lookup.
- **AC-11 (allows)** Given #REF! and VLOOKUP with column 3 in a range of 2 columns, then the tool says both numbers.
- **AC-12 (allows)** Given #VALUE! and SUMIFS with ranges of 9 and 10 rows, then the tool names both.
- **AC-13 (allows)** Given #NAME? and a function that isn't in Excel 2016, or one that is misspelled, or curly quotes, then that comes first.
- **AC-14 (allows)** Given a circular reference and "In cell", then the tool says whether the cell is in a range of the formula.
- **AC-15 (allows)** Given a formula that can't be read, then the causes still show, and a line says where it stops.
- **AC-16 (allows)** Given every row of R9 with something in "Only when", then a formula in the tests shows it and another doesn't.

### Checking and solving (step 71.2)

- **AC-17 (allows)** Given a cause, when I choose "Not this", then it is gray, the count goes up and the callout names the next one.
- **AC-18 (allows)** Given a cause, when I choose "This is it", then "The cause" has its words, and I can change them.
- **AC-19 (allows)** Given all causes are "Not this", then the status is "Look further" and the tool says how.
- **AC-20 (refuses)** Given no cause yet, then IFERROR and IFNA are nowhere on the page, apart from the folded agent instructions, unless my formula has them.
- **AC-21 (allows)** Given #N/A with a cause, then a line says what IFNA and IFERROR hide.
- **AC-22 (allows)** Given a formula with IFERROR, then the page says to take it away while I look.
- **AC-23 (edge)** Given answers, when I change the formula, then answers for causes that still apply stay.

### Status (step 71.3)

- **AC-24 (refuses)** Given each condition in R1, then the status and the callout say what the tables in R1 and R3 say, and the button goes there.
- **AC-25 (allows)** Given everything that is needed, then the status is "Solved" and no callout shows.

### Saving (step 71.3)

- **AC-26 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same error is open.
- **AC-27 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-28 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-29 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports (step 71.4)

- **AC-30 (allows)** Given an error, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-31 (allows)** Given errors with and without rows, when I download CSV, then it has the columns in the listed order, and one row for an error without any.
- **AC-32 (edge)** Given text containing a comma, a double quote and a formula that starts with "=", when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-33 (refuses)** Given existing errors, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-34 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import (step 71.4)

- **AC-35 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two errors with the same title.
- **AC-36 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that error, and adding it gives the same work.
- **AC-37 (refuses)** Given I have two errors, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-38 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-39 (refuses)** Given a CSV with no "error" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-40 (edge)** Given a file with one good error and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-41 (edge)** Given a CSV saved by Excel with semicolons, Windows accents and columns in a different order, then it imports correctly.
- **AC-42 (refuses)** Given a CSV with text after the last column, then that error is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-43 (refuses)** Given pasted text with a note after the error, when I preview it, then the note is named and is not in any field.
- **AC-44 (refuses)** Given I have just imported three errors and changed one, then Undo is no longer offered.

### Agent instructions and skill (step 71.4)

- **AC-45 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-46 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-47 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one error with nothing missing, with no errors.
- **AC-48 (refuses)** Given `SKILL.md`, then it says to ask for the error and the formula, to give the likely causes for that formula with one check for each, to say that it can't see the cells, never to suggest IFERROR as the fix, and to ask for the cause before anything else.
- **AC-49 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-50 (allows)** Given the row is open, when I choose "Download skill", then I get `find-formula-error.zip`, which holds only `find-formula-error/SKILL.md`, with a name and a description that agents accept.

### Use (step 71.3)

- **AC-51 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-52 (allows)** Given only a keyboard, then I can make an error, copy it, delete it and bring it back.
- **AC-53 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open an error, then the page does not scroll sideways.
- **AC-54 (allows)** Given a cause that is about a whole column of texts, then two causes name the date and number fixer, also on the live site: "The date and number fixer can help with a column."

### Sample errors (step 71.4)

- **AC-55 (allows)** Given no errors, when I choose "See it with sample errors", then the tool opens with 14 sample errors, and every status is there.
- **AC-56 (refuses)** Given I have errors of my own, when I change or delete a sample, then my own errors are unchanged, and "Go to your own errors" shows them.

### What was missing (step 79.2)

- **AC-58 (edge)** Given Google Sheets and an XLOOKUP whose ranges differ in size, then #N/A has that as a cause, and #VALUE! doesn't.
- **AC-59 (edge)** Given PERCENTILE.EXC with 0.05 and a range of 8 cells, then the first cause of #NUM! says that it needs 19 numbers.

### On the live site (step 79.3)

- **AC-57 (allows)** Given the live site, when I open this tool, then its page, samples, guide, template and agent instructions are there, and "What do you need to do?" finds it.

## Known limits

- #SPILL! with a formula that gives one answer, such as `=SUM(A1:A9)`, shows no causes.
- With 5,000 errors, each letter you type takes about a second.

## Out of scope

- Sending errors to another tool, or importing another tool's files
- Any AI on the site
- Seeing or changing the cells
- Repairing the formula by itself
- Errors of macros, of a data connection or of a file that doesn't open
- #GETTING_DATA, #BUSY!, #CONNECT!, #BLOCKED!, #FIELD!, #UNKNOWN! and #PYTHON!

## Decisions

Approved by the product owner on 29 December 2026.

| Question | Choice |
| --- | --- |
| What is one item? | "An error": one formula that goes wrong, with what was checked |
| What is the word when it is done? | "Solved": the cause is written down, and so is what fixed it |
| Is #ERROR! in the list? | Yes. The notes don't have it, but Google Sheets shows it often |
| Are there causes without a formula? | Only for #####. The others need the formula, because without it the list would be the same for everybody |
| Approved on 31 December 2026 | "In cell" is saved and in the files, four more causes, causes that the formula rules out don't show, a full list of answers makes room, and facts that were tried in Excel |
