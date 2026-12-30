# Spec: Workbook checker

Tool id: `workbook-checker`
Status: approved 2026-12-29

## Purpose

Opens an Excel file in the browser and lists what could be wrong in it, with the sheet and the cell. The tool's point of view: a workbook that someone else made has things you can't see. It never changes the file, runs nothing in it, and "nothing found" never means that the numbers are right.

## What the visitor can do

1. Create, rename, duplicate and delete workbooks.
2. Open an Excel file, without it leaving the browser.
3. See each finding with its sheet and cell, why it matters and what to do.
4. Say for a finding that it is fine, with a reason, or that it has to be fixed.
5. Copy a list for the owner of the file.
6. Open a newer version of the file, and see what is gone and what is new.
7. See at a glance which workbooks are ready and what each unready one is missing.
8. Export one workbook or all of them.
9. Import workbooks from a CSV file or pasted text.
10. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:workbook-checker:v1`.

```
{
  "workbooks": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "file": "string, up to 100 characters",
      "size": "string, up to 10 characters",
      "checked": "empty or ISO date",
      "sheetCount": "string, up to 10 characters",
      "formulaCount": "string, up to 10 characters",
      "macros": "empty, no or yes",
      "partly": "no or yes",
      "values": "no or yes",
      "findings": [
        {
          "id": "string, unique within the workbook",
          "kind": "string, up to 20 characters",
          "sheet": "string, up to 31 characters",
          "place": "string, up to 60 characters",
          "count": "string, up to 10 characters",
          "detail": "string, up to 200 characters",
          "value": "string, up to 80 characters",
          "answer": "empty, fine or fix",
          "why": "string, up to 200 characters",
          "gone": "no or yes"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

A workbook holds up to 300 findings. "detail" has a formula, cut at 200 characters, or the name of a sheet or file. "value" is empty, unless the visitor chooses "Keep the values of cells too" (R13).

**The file is never saved.** Saved are its name, the counts, the findings and the reasons.

## Rules

### R1. Status of a workbook

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
| --- | --- | --- |
| 1 | No file was opened and there are no findings | "Open a workbook" |
| 2 | A finding has no answer | "Look at what was found" |
| 3 | A finding is "Fine" and has no reason | "Say why it's fine" |
| 4 | A finding has "Has to be fixed" and isn't gone | "Ask for a fix" |
| 5 | Otherwise | "Checked" |

Text that is only spaces counts as empty.

### R2. Title

New workbooks are added at the top of the list, titled "Untitled workbook". A title can't be empty: clearing it gives "Untitled workbook" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one callout, in the bottom bar, naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the status is "Checked" the callout is not shown.

| Status | Message | Button |
| --- | --- | --- |
| Open a workbook | Open an .xlsx or .xlsm file. It is read on this device, and nothing in it is run. | Open an Excel file |
| Look at what was found | Prices, D14: a number was typed over a formula. | Go to that finding |
| Say why it's fine | Why is the hidden sheet "Old" fine? | Go to that finding |
| Ask for a fix | 3 things have to be fixed. Copy the list for the owner, and open the new version when it is there. | Copy the list |

### R4. Counts

The bottom bar shows, for the open workbook: the number of findings ("12 found"), how many have no answer ("4 to look at"), and how many have to be fixed ("3 to fix"). A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. Opening a file

"The file" has "Open an Excel file", and a file can be dropped on it. It takes `.xlsx` and `.xlsm`. What the file really is counts, not its name.

| Problem | Message |
| --- | --- |
| Over 10 MB | "This file is over 10 MB. Nothing was read." |
| More than 50 MB when it is unpacked | "This file unpacks to more than 50 MB. Nothing was read." |
| An old .xls file | "This is an old Excel file. Open it in Excel, choose Save As, Excel Workbook (.xlsx), and open that one." |
| An .xlsb file | "This is a binary Excel file. Choose Save As, Excel Workbook (.xlsx) in Excel, and open that one." |
| A file with a password | "This file has a password. Save a copy without it: File, Info, Protect Workbook, Encrypt with Password, and empty the field." When the file is locked by the rules of an organization in place of a password: "This file is protected by your organization, so it can't be read here." |
| An .ods or a CSV file | "This is not an Excel file." For a CSV: "The CSV inspector reads that." |
| Damaged, or a part is missing | "This file can't be read. Open it in Excel and save it again." |
| Over 500,000 filled cells, or 200 sheets | The first part is read, and "Only partly read" stays on the page: "The first 500,000 cells were read. The sheets after Costs weren't." |

- An `.xls` and a file with a password both start with the same bytes. The tool looks in the file to tell them apart, and otherwise names both.
- "Reading your workbook..." shows while it reads, with "Stop". The page can still be used.

### R8. How it is read

An `.xlsx` is a zip with XML in it. The browser unpacks it with its own `DecompressionStream` and reads it with `DOMParser`. No package is needed. It works in Chrome, Firefox and Safari, and a browser that is too old for it gets: "Your browser can't unpack this file. A newer version can."

- The list at the end of the zip says how large each part is. That is checked first. While unpacking, the parts are counted too, and it stops at 50 MB, because the list can say anything. The packed data goes in small pieces, so that no browser unpacks more than that at once.
- Only the parts that are needed are unpacked: the workbook, its links, the sheets, the shared texts, the styles, the tables and the names. Pictures, macros and other parts are never unpacked. Only whether they are there is read.
- XML with a `DOCTYPE` is refused.
- Both forms of the format are read, also "Strict Open XML", which uses other names inside.
- Prefixes such as `_xlfn.`, `_xlws.` and `_xlpm.` are taken off before a formula is shown. A link in a formula is a number there, such as `[1]Sheet1!A1`, and the name of the file is put back.
- A cell without an address comes after the one before it. A formula without a saved answer is read, and a line says that there is no answer in the file.
- **Shared formulas.** Excel saves the formula of a copied column once, in its first cell, and puts a mark on the others. The tool works out the formula of each of them by moving the cells that have no `$`, or most formulas would be missed. A formula that isn't shared is read as it is. **An array formula, one that spills and a what-if table** are only in their first cell, with the range that they fill. The other cells in that range are answers of it, and are never seen as typed numbers.
- #SPILL! and #CALC! are saved as #VALUE! with a mark that leads to the real error. The tool follows the mark. A picture in a cell is saved as #VALUE! too, and isn't an error.
- The answers in the cells are the ones that Excel saved. Nothing is calculated.
- The tests have files that Excel itself saved, next to files that the tests make.

### R9. Nothing in the file is run

- No macro, no formula and no link is ever run or followed. Nothing is asked from an address in the file.
- Names of sheets, formulas and texts are shown as text, and never as a link or as a part of the page. Signs that turn the direction of text around are shown as a mark.
- The names of parts in the zip are only compared with the names that the tool needs. A name with `..` in it goes nowhere.

### R10. What it looks for

In this order in the list. "Next to it" is in the same column, or in the same row when the formulas run sideways.

| # | Finding | When | Why it matters |
| --- | --- | --- | --- |
| 1 | A number typed over a formula | A number, between cells with a formula: at least 3 formulas that are the same when they move along, and one on both sides, or it is the last one | It no longer changes with the rest. |
| 2 | A formula that differs from its neighbors | At least 2 formulas on both sides are the same when they move along, and this one isn't | Often a copy that went wrong. Or an exception that nobody wrote down. |
| 3 | A total that leaves out rows | SUM, AVERAGE, COUNT, MIN, MAX or SUBTOTAL over a range in the same column, and a filled number directly above or below the range that isn't in it, up to the total itself. Not when that number is a year or a heading, or is a total itself, as under a subtotal. For a row the same, to the left and right | The last row that was added isn't counted. |
| 4 | An error | The saved answer is #N/A, #REF!, #VALUE!, #NAME?, #DIV/0!, #NUM!, #NULL!, #SPILL! or #CALC!, or the formula has #REF! in it | What uses this cell shows an error too, unless something like IFERROR hides it. |
| 5 | Numbers stored as text | A text that is only a number, in a column with numbers, or at least 3 of them. Not with zeros in front, not over 15 digits, not in a heading | SUM skips them, and a lookup doesn't find them. |
| 6 | A fixed number in a formula | A number with \*, /, + or - in a formula with a cell. Not 0, 1, 2, 7, 10, 12, 24, 30, 52, 60, 100, 360, 365, 1000 or 1440. A percentage is always one: 10% and 7% too | Nobody sees where 1.07 comes from, and it has to be changed in every formula. |
| 7 | A link to another file | A formula, a name or a list of links points to another workbook | The number is old when that file changes or moves. The name of the file is shown, without its folder. |
| 8 | A hidden sheet | The sheet is hidden, or very hidden, which the menu of Excel doesn't show | A number can come from a place that you don't see. Very hidden ones show only in the editor for macros. |
| 9 | Hidden rows or columns | They are hidden, and have something in them. When the sheet has a filter that is on, the rows in its range are named apart, as "probably hidden by the filter", because the file doesn't say why a row is hidden | SUM counts them too, and SUBTOTAL with 9 counts the ones that were hidden by hand. |
| 10 | It recalculates all the time | TODAY, NOW, RAND, RANDBETWEEN, RANDARRAY, OFFSET, INDIRECT, CELL or INFO | The answer can be another one tomorrow. Many of them make the file slow. |
| 11 | It has macros | The file has a part with macros, or a sheet with macros of Excel 4.0 | The tool doesn't read them. Open the file only when you know who made it. |
| 12 | It doesn't calculate by itself | The file is set to calculate by hand | The numbers can be old. Press F9 in Excel to calculate them. |

- Cells next to each other with the same finding are one finding: "D14 to D20, 7 cells". The same formula in a whole column with 1.07 in it is one finding.
- Up to 300 are kept, at most 60 of one kind. When there are more, a line says how many: "And 214 more numbers stored as text."
- Each has "What to do" in one line, and a way to get there: "In Excel, press Ctrl+G and type Prices!D14." The name of a sheet with a space, a digit or a sign is in single quotes there. For a hidden sheet it first says how to show it.
- Each kind has at least three files or sheets in the tests that it must flag, and three that it must leave alone.

### R11. Answers

Each finding has "It's fine" and "Has to be fixed". "It's fine" asks for a reason, up to 200 characters. "It's fine for all 6 like this" answers the others of that kind on that sheet with the same reason.

- When nothing is found: "The tool found none of its 12 things. That doesn't mean that the numbers are right."
- Under the list: "These are written rules, not AI. They can't know what the numbers should be."

### R12. A newer version

"Open a newer version" reads another file for the same workbook.

- Findings that are there in both keep their answer and reason. They are the same when the kind and the sheet are the same, and so is the formula when it is written from the place of its own cell. So `=A14*1.07` in B14 is still the same one after it moved to B15 as `=A15*1.07`. For the others, what they are about has to be the same, or the cell.
- When it isn't clear, a finding is "New", and the old one is "Not found again", which doesn't count as fixed until the visitor says so.
- Ones that aren't there any more get "Gone", and count as fixed. New ones are at the top, with "New".
- When no sheet has the same name, it asks first: "This looks like another workbook. Open it as a new one?"

### R13. What is kept

Next to the file it says: "The file isn't saved. Kept are the names of the file and sheets, the cells, and the formulas in the findings. A formula can have a name or a price in it."

- "Keep the values of cells too" is off. When it is on, the value of a cell in a finding is kept and is in the exports. Turning it off takes the values away again.
- Before the first export of a workbook, the window says what is in it, with the names of the sheets.
- A folder in the address of a link, such as C:\Users\Dana, is never kept, because it has a name in it.
- `privacy-checker` runs on this tool.

### R14. The list for the owner

"Copy the list for the owner" gives the findings with "Has to be fixed" as text, by sheet:

```
Hello, I looked at Budget 2027.xlsx and found 2 things to fix:

Prices
- D14: a number was typed over a formula. Going by the cells around it, it should be =B14*C14.
- D31: the total leaves out row 30.
```

When nothing has to be fixed, the button is off, with a line that says why.

### R15. Sample workbooks

- A "See it with sample workbooks" button on the empty state opens `/tools/workbook-checker/sample`: the same tool with 10 invented workbooks, some ready and some with something missing. Every status is there.
- A line at the top of that page says "These are sample workbooks. Change anything you like. Your own workbooks are kept separately.", with a "Go to your own workbooks" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's workbooks.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample workbooks" puts them all back.
- The samples have invented findings and no file.

## Import

### R16. Import

- An "Import workbooks" button sits in the menu above the items and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a workbook already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each workbook found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 workbooks" (the real number).
- CSV: column names may be in any order and any letter case. Required column: finding. Ignored, because the tool works them out: missing.
- Rows with the same "workbook number" belong together. Without that column, neighboring rows with the same title become one workbook.
- Each row is a finding. "file", "checked", "sheets", "formulas" and "macros" can't differ from row to row.
- "finding" is one of the 12 in R10, in the same words. "answer" is fine, fix or empty.
- A workbook comes in without its file. "Open a newer version" works on it.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new workbook. Code block marks around the text are ignored. Text that is not part of a workbook is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That workbook is listed as not imported, with the part that is too long. So is one with more rows than fit.
- Imported workbooks get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported workbook is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R17. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to check a workbook that someone else made the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
| --- | --- | --- |
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a check of an Excel file." | Downloads `check-workbook.zip` |

- Both come from one file, `src/tools/workbook-checker/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `check-workbook/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
| --- | --- | --- |
| Copy as Markdown | Open workbook | The layout below |
| Copy the list for the owner | Open workbook | Text, as in the rules |
| Download CSV | All workbooks | `workbooks.csv`. One row for each finding, and one for a workbook without any. Columns: name, file, checked, sheets, formulas, macros, finding, sheet, cell, cells, detail, value, answer, why it's fine, gone, missing, workbook number. "name" is the title. "value" is empty unless "Keep the values of cells too" is on |
| Download backup | All workbooks | The saved JSON, as a file |
| Restore backup | All workbooks | Reads a backup file. Asks before replacing existing work |

```
## Budget 2027

- **File:** Budget 2027.xlsx
- **Checked:** 2027-03-04
- **Sheets:** 4
- **Formulas:** 1240
- **Macros:** No

| Finding | Sheet | Cell | Cells | Detail | Answer | Why it's fine |
| --- | --- | --- | --- | --- | --- | --- |
| A number typed over a formula | Prices | D14 | 1 | =B14*C14 | Has to be fixed | |
| A hidden sheet | Old | | | Very hidden | Fine | Last year's prices, kept on purpose |
```

An unfinished workbook exports too. One without findings says "Nothing found by these rules."

## Screens

Two parts as in `DESIGN.md`: a sidebar with the tool list and "Your workbooks" with a New workbook button, and the editor.

- **Empty state:** "What is hiding in this workbook?", then "Open an Excel file. The tool looks for a number typed over a formula, a total that misses a row, hidden sheets, links to other files and eight more things. The file stays on this device, is never changed, and nothing in it is run.", with "Start your first workbook", "See it with sample workbooks", "Import workbooks" and "Restore backup".
- **Editor:** title, with "Export" and a menu with "Duplicate workbook" and "Delete workbook" beside it, then "The file", "What was found" with a filter for each kind and sheet, "What is kept", then the agent instructions. The callout and the counts are in the bottom bar.
- **Formulas** show in `--font-mono`, where `l`, `1`, `O` and `0` are different, and each has a "Copy" button. A long one breaks over several lines, or scrolls inside its own box.
- **Under 700px:** the list is the first screen. Opening a workbook shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the workbook open, and a new visit starts at the list.
- **Words that find it:** "check an excel file", "find errors in excel", "hidden sheets", "external links in excel", "numbers stored as text", "audit a spreadsheet", "hard-coded numbers".

## Acceptance criteria

### Workbooks (step 76.4)

- **AC-1 (allows)** Given no workbooks, when I choose "Start your first workbook", then a new workbook called "Untitled workbook" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a workbook, when I choose "New workbook", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a workbook, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a workbook, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled workbook" again.

### Opening a file (step 76.1)

- **AC-6 (allows)** Given an .xlsx or .xlsm that Excel itself saved, then its sheets, formulas and findings are read in Chrome, Firefox and Safari.
- **AC-7 (refuses)** Given each problem of R7, then its message shows, and nothing else changes.
- **AC-8 (refuses)** Given a small file that unpacks to more than 50 MB, also when its list says that it doesn't, then it stops before that, in every browser.
- **AC-9 (allows)** Given 100,000 formulas, then it is read within 5 seconds, and the page can be used meanwhile.
- **AC-10 (allows)** Given "Stop" while it reads, then nothing is added.
- **AC-11 (edge)** Given a file with more than 500,000 cells, then the page keeps saying what wasn't read.

### What was found (step 76.2)

- **AC-12 (refuses)** Given each of the 12 findings, then it is found with its sheet and cell, and three cases like it are left alone, with an array formula, a spill and a subtotal among them.
- **AC-13 (refuses)** Given a column that was copied down in Excel, with one number typed over it, then that cell is named, also when only the first cell has the formula in the file.
- **AC-14 (refuses)** Given a very hidden sheet, then it is named, with how it can be shown. Given a cell with #SPILL! or #CALC! that Excel saved, then it is named as that error.
- **AC-15 (refuses)** Given =SUM(D2:D29) in D31 and a number in D30, then the tool says that row 30 is left out.
- **AC-16 (allows)** Given 00123 as text, then it isn't called a number stored as text.
- **AC-17 (allows)** Given =A2*12 or =A2/100, then nothing is said. Given =A2*1.07, then it is.
- **AC-18 (allows)** Given 7 cells next to each other with the same finding, then it is one finding with 7 cells.
- **AC-19 (allows)** Given a file without findings, then the page says that this doesn't mean that the numbers are right.

### Nothing is run or sent (step 76.1)

- **AC-20 (refuses)** Given a file with a link to a website, a picture from an address and a macro, when I open it, then no request goes out.
- **AC-21 (refuses)** Given a sheet or a text called `<img src=x onerror=...>`, then it shows as that text.
- **AC-22 (refuses)** Given a part with a DOCTYPE, or a name with `..` in it, then nothing is read from it.

### Answers and what is kept (step 76.3)

- **AC-23 (allows)** Given a finding, when I choose "It's fine", then it asks for a reason, and I can give the same one to all like it.
- **AC-24 (allows)** Given findings that have to be fixed, then I can copy a list for the owner, by sheet.
- **AC-25 (allows)** Given a newer version in which a row was added above a finding, then its answer stays. What isn't there any more is "Gone", and new ones are marked.
- **AC-26 (refuses)** Given an opened file, then no value of a cell is saved or exported, until I choose to keep them. When I turn that off, they are gone again.
- **AC-27 (refuses)** Given a link to C:\Users\Dana\Prices.xlsx, then only Prices.xlsx is shown, saved and exported.

### Status (step 76.4)

- **AC-28 (refuses)** Given each condition in R1, then the status and the callout say what the tables in R1 and R3 say, and the button goes there.
- **AC-29 (allows)** Given everything that is needed, then the status is "Checked" and no callout shows.

### Saving (step 76.4)

- **AC-30 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same workbook is open.
- **AC-31 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-32 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-33 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports (step 76.5)

- **AC-34 (allows)** Given a workbook, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-35 (allows)** Given workbooks with and without rows, when I download CSV, then it has the columns in the listed order, and one row for a workbook without any.
- **AC-36 (edge)** Given text containing a comma, a double quote and a formula that starts with "=", when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-37 (refuses)** Given existing workbooks, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-38 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import (step 76.5)

- **AC-39 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two workbooks with the same title.
- **AC-40 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that workbook, and adding it gives the same work.
- **AC-41 (refuses)** Given I have two workbooks, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-42 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-43 (refuses)** Given a CSV with no "finding" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-44 (edge)** Given a file with one good workbook and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-45 (edge)** Given a CSV saved by Excel with semicolons, Windows accents and columns in a different order, then it imports correctly.
- **AC-46 (refuses)** Given a CSV with text after the last column, then that workbook is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-47 (refuses)** Given pasted text with a note after the workbook, when I preview it, then the note is named and is not in any field.
- **AC-48 (refuses)** Given I have just imported three workbooks and changed one, then Undo is no longer offered.

### Agent instructions and skill (step 76.5)

- **AC-49 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-50 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-51 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one workbook with nothing missing, with no errors.
- **AC-52 (refuses)** Given `SKILL.md`, then it says to look for the same 12 things, to give the sheet and the cell each time, never to change the file or run its macros, to leave values of cells out unless asked, and never to say that a workbook is correct.
- **AC-53 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-54 (allows)** Given the row is open, when I choose "Download skill", then I get `check-workbook.zip`, which holds only `check-workbook/SKILL.md`, with a name and a description that agents accept.

### Use (step 76.4)

- **AC-55 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-56 (allows)** Given only a keyboard, then I can make a workbook, copy it, delete it and bring it back.
- **AC-57 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a workbook, then the page does not scroll sideways.
- **AC-58 (refuses)** Given the live site, while this tool is "Coming soon", then its pages, its name and the "Spreadsheets" heading are not in any file of it.

### Sample workbooks (step 76.5)

- **AC-59 (allows)** Given no workbooks, when I choose "See it with sample workbooks", then the tool opens with 10 sample workbooks, and every status is there.
- **AC-60 (refuses)** Given I have workbooks of my own, when I change or delete a sample, then my own workbooks are unchanged, and "Go to your own workbooks" shows them.

## Out of scope

- Sending workbooks to another tool, or importing another tool's files
- Any AI on the site
- Changing or repairing the file
- Calculating the formulas again
- Reading macros, charts, pivot tables, colors and comments
- .xls, .xlsb, .ods and files from Google Sheets that weren't saved as .xlsx
- Questions about the data itself. That is the CSV inspector

## Decisions

Approved by the product owner on 29 December 2026.

| Question | Choice |
| --- | --- |
| What is the word when it is done? | "Checked", because the tool can't say that a workbook is right |
| Are formulas in the findings saved? | Yes, because the owner needs them. The page says so, and values of cells aren't |
| How many findings? | 300, and at most 60 of a kind. Nobody goes through more, and what is left out is counted |
| Which fixed numbers are left alone? | The ones for hours, days, months, percentages and thousands. A 1.07 is flagged |
| Can a newer version be opened? | Yes. It isn't in the notes, but without it the answers would have to be given again |
| A newer version, and formulas in the findings | Decided by the product owner: a newer version can be opened, and the formulas in the findings are saved. The page says so |
