# Spec: Lookup builder

Tool id: `lookup-builder`
Status: approved 2026-12-29

## Purpose

Makes the formula that finds a value in one table and brings back something from another. The tool's point of view: before you trust the result, you see which values have no match and which are there twice, because a lookup says nothing about either.

## What the visitor can do

1. Create, rename, duplicate and delete lookups.
2. Paste two small tables, and choose the column to match and what to bring back.
3. See the result for each row, worked out in the page.
4. See which values have no match, which are there twice, and which look the same but aren't.
5. Copy the formula as XLOOKUP, INDEX with MATCH, or VLOOKUP when it can work, with the version of Excel that each one needs.
6. Keep a finding, with a reason.
7. See at a glance which lookups are ready and what each unready one is missing.
8. Export one lookup or all of them.
9. Import lookups from a CSV file or pasted text.
10. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:lookup-builder:v1`.

```
{
  "lookups": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "program": "excel or sheets",
      "mode": "exact or steps",
      "none": "string, up to 80 characters",
      "firstCell": "string, up to 10 characters",
      "sheet": "string, up to 31 characters",
      "secondCell": "string, up to 10 characters",
      "find": "string, up to 80 characters",
      "match": "string, up to 80 characters",
      "findKind": "empty, number or text",
      "matchKind": "empty, number or text",
      "rows": "string, up to 10 characters",
      "secondRows": "string, up to 10 characters",
      "noMatch": "string, up to 10 characters",
      "twice": "string, up to 10 characters",
      "other": "string, up to 120 characters",
      "keep": "string, up to 200 characters",
      "columns": [
        {
          "id": "string, unique within the lookup",
          "table": "first or second",
          "name": "string, up to 80 characters",
          "bring": "no or yes"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

A lookup holds up to 40 columns, 20 for each table. "rows", "noMatch", "twice" and "other" are what was found the last time that the tables were pasted: numbers, and the short codes of the findings.

**The rows of the tables are never saved.** Saved are the names of the columns, the choices and those numbers. After a refresh, the formula is still there. To see the results again, paste the tables again.

## Rules

### R1. Status of a lookup

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
| --- | --- | --- |
| 1 | The first table has no columns | "Paste the first table" |
| 2 | The second table has no columns | "Paste the second table" |
| 3 | The column to match isn't chosen for both tables | "Choose what to match" |
| 4 | Nothing is chosen to bring back | "Choose what to bring back" |
| 5 | A column to match has only values that look like numbers, and its kind isn't said (R9) | "Say if it is a number" |
| 6 | The kinds differ, there are steps out of order, or a value has something it can't match (R11), and there is no reason | "Fix the values first" |
| 7 | Values have no match, or are there twice (R11), and there is no reason | "Look at what was found" |
| 8 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

### R2. Title

New lookups are added at the top of the list, titled "Untitled lookup". A title can't be empty: clearing it gives "Untitled lookup" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one callout, in the bottom bar, naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the status is "Ready" the callout is not shown.

| Status | Message | Button |
| --- | --- | --- |
| Paste the first table | Copy the rows from your sheet, with the headings, and paste them here. This is the table that gets the formula. | Go to the first table |
| Paste the second table | Paste the table to look in, with its headings. | Go to the second table |
| Choose what to match | Which column is in both tables, such as an ID? | Go to "Match" |
| Choose what to bring back | What do you want from the second table? | Go to "Bring back" |
| Say if it is a number | Is "ID" in the first table a number or text? 123 and "123" don't match. Put =ISNUMBER(A2) in a cell to see. | Go to that question |
| Fix the values first | "ID" is a number in one table and text in the other, so nothing matches. | Go to "What was found" |
| Look at what was found | 3 values have no match, and 2 are in the second table twice. Is that fine? If so, say why. | Go to "What was found" |

### R4. Counts

The bottom bar shows, for the open lookup: the number of rows ("40 rows"), how many have no match ("3 without a match") and how many match more than one row ("2 there twice"). Before the tables are pasted, it shows "0 rows". A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The two tables

"The table that gets the formula" and "The table to look in" each have a box to paste in.

- Paste rows copied from Excel or Google Sheets, with tabs between the cells, or a CSV. The shared reader of pasted tables is used. The first row has the headings. An empty heading becomes "Column C".
- Two columns with the same heading get a number behind the second one: "Name (2)".
- Up to 1,000 rows in the first and 5,000 in the second, 20 columns each, and 1 MB together. When more is pasted, nothing is read, and a line says the limit.
- Under each: "Your rows are never saved. They are gone when you close or refresh the page."
- Pasting a table again replaces it. Choices stay for columns with the same names.
- "Where is it?": "First cell under the headings", A2 for a new lookup, for each table. For the second also "Name of its sheet", which can be empty when it is the same sheet. An address that isn't a cell is refused with a message.

### R8. What to match and bring back

- "Match" has a column of each table. When a heading is in both, it is suggested, and never chosen by itself.
- "Bring back" has a box for each column of the second table, up to 5.
- "How" has "Only an exact match" and "Steps, such as tax bands". A new lookup has the first. With steps, a value gets the row with the largest number that isn't above it, and the page says so with an example from the table.
- "When nothing is found, show" is a text of up to 80 characters. When it is empty, the formula gives #N/A, and a line says: "#N/A shows that something is missing. An empty cell hides it."

### R9. Numbers and text

Pasted cells don't say if 123 is a number or a text, so the tool asks when it matters.

- When every value of a column to match looks like a number without zeros in front, "Is it a number or text in your sheet?" shows for that column, with "Number" and "Text", and how to see it: "=ISNUMBER(A2) says TRUE for a number."
- When every value looks like a number and one has a zero in front, such as 00123, it asks too, because a sheet can show zeros in front of a real number. 0.5 has no zero in front in this sense.
- When a value has a letter in it, the column is text, and nothing is asked. A column with both kinds is a finding.
- Numbers are compared by their value: 1,000 and 1000 match, and so do 5% and 0.05. A line says: "A sheet can show 12.35 for 12.3456. Then it matches here, and not in your sheet."
- **Dates.** When every value is a date, it asks: "Are these real dates in your sheet?" Real dates are compared as days, also when they are written in two ways. When day and month aren't clear, it asks which comes first. Dates that are text are compared as they are written.

### R10. How the result is worked out

The page works out what the formula would give, in the way Excel does.

- Capital letters don't matter: "ab1" matches "AB1". Spaces do: "AB1" and "AB1 " are different.
- A number never matches a text.
- When a value is there twice, the first one from the top counts.
- XLOOKUP looks for a text as it is. In VLOOKUP and MATCH, `*`, `?` and `~` in the value to find have a meaning (R11). The result on the page is that of XLOOKUP. When another formula would give something else for a row, a line under that formula says so and names the rows.
- An empty cell that is brought back shows as 0 in Excel, and as an empty cell in Google Sheets. The page shows "empty", with a line that says so.
- An empty value to find is listed as "Nothing to look for", and is not looked up. A line says that a sheet can still give something there: in Excel, XLOOKUP finds an empty cell, and MATCH and VLOOKUP find a 0.
- "The result" is a table with the value, what comes back, and "No match", "There 2 times, the first one counts" or nothing. The rows with something to look at come first. It shows 50 rows, with "Show all 340 rows".
- "Copy the results" copies them as cells, in the order of the first table.

### R11. What was found

| Finding | When | Words |
| --- | --- | --- |
| No match | For an exact match: a value of the first table isn't in the second | "3 values have no match: P-17, P-20 and P-31." |
| There twice | A value that is looked for is in the second table more than once, for an exact match | "P-04 is there 2 times, and the rows differ. Only the first one is found." When the rows give the same: "It makes no difference here, because they say the same." |
| A space | A value has no match, but it has one without the spaces in front or behind, or with a common space in place of a hidden one | "P-09 has a space at the end in the second table. Without it, it matches." |
| Number and text | The kinds of R9 differ, or one column has both | "ID is a number in the first table and text in the second, so nothing matches. Make them the same." When one column has both: "12 of the 40 values in ID are text. Those don't match a number." |
| Out of order | The mode is steps, and the numbers of the second table don't go up, or are there twice, or aren't numbers. When a step is there twice, XLOOKUP takes the first one, and VLOOKUP and MATCH the last one | "The steps have to go up. 5,000 comes after 10,000." |
| Below the first step | The mode is steps, and a value is smaller than the first step | "2 values are below the first step, so they give #N/A." Or, with a text for "nothing found": "so they show that text." |
| A sign with a meaning | For an exact match in Excel: a value to find has `*`, `?` or `~` | "A* finds the first value that starts with A in VLOOKUP and MATCH. XLOOKUP looks for the sign itself. In the other two, ~ in front of a sign means the sign itself, so use XLOOKUP or write ~*." |
| To the left | What to bring back is to the left of the column to match | "VLOOKUP can't look to the left, so it isn't offered." |
| Too long | A value to find has more than 255 characters | "In Excel, VLOOKUP and MATCH give #VALUE! for it, and IFNA doesn't hide that. XLOOKUP can do it." |

- Up to 5 values are named, and "and 12 more".
- "Keep it because" under the list takes a reason in the visitor's own words, and closes all findings.
- "To the left" is a line of information, and needs no reason.
- When nothing is found, for an exact match: "Every value has exactly one match, in the 40 rows you pasted." For steps: "Every value has a step, in the 40 rows you pasted." It shows only when that is true.

### R12. The formulas

For each column to bring back, a formula for the first row, to copy down. With the choices as an example:

| Formula | Exact match | Steps | Works in | Offered when |
| --- | --- | --- | --- | --- |
| XLOOKUP | `=XLOOKUP(A2,Prices!$A$2:$A$90,Prices!$C$2:$C$90,"not found")` | `=XLOOKUP(A2,Prices!$A$2:$A$90,Prices!$C$2:$C$90,"not found",-1)` | Excel 2021 or newer, Microsoft 365, Google Sheets | Always |
| INDEX with MATCH | `=IFNA(INDEX(Prices!$C$2:$C$90,MATCH(A2,Prices!$A$2:$A$90,0)),"not found")` | The same with 1 in place of 0 | Every version. IFNA needs Excel 2013 | Always |
| VLOOKUP | `=IFNA(VLOOKUP(A2,Prices!$A$2:$C$90,3,FALSE),"not found")` | The same with TRUE in place of FALSE | Every version. IFNA needs Excel 2013 | What to bring back is to the right of the column to match |

- Without a text for "nothing found", IFNA is left out, and so is the fourth part of XLOOKUP. With steps, the fourth part stays there, empty: `XLOOKUP(A2,...,...,,-1)`. Without that comma, -1 would become the text for "nothing found".
- A double quote in that text is written twice.
- The value to find is the cell of the column to match in the first row, not always A2. The range of VLOOKUP starts at the column to match in the second table, and the column number is counted from there.
- The exact match is always asked for. TRUE and 1 are only there for steps.
- The range goes to the last pasted row, with empty rows in between counted. "Last row of the list" can be changed, with a line: "Did you copy all of it? Rows that a filter hides aren't copied. Will the list grow? Then choose a higher number."
- The name of a sheet is always in single quotes, unless it has only letters and isn't a cell, `RC`, `TRUE` or `FALSE`. So 2027 and Q1 have quotes. A single quote in it is written twice.
- Under XLOOKUP: "In Excel 2019 or older this shows #NAME?. Do others open your file? Then INDEX with MATCH is safer."
- "My sheet uses ;" shows the formulas with ";" between the parts. It is remembered for the lookup. Next to it: "An Excel in another language also has other names for its functions. This tool only knows the English ones."
- With each formula stands what it does in one line, from the formula explainer's words when they are there.

### R13. Tested against a real program

The tests write a workbook with the pasted rows and each formula, let LibreOffice calculate it on GitHub, and compare every cell with the page. For exact matches, steps, no match, a value that is there twice, text and numbers, spaces and capital letters. Where Excel is documented to differ from LibreOffice, the test says so and follows Excel.

### R14. Sample lookups

- A "See it with sample lookups" button on the empty state opens `/tools/lookup-builder/sample`: the same tool with 12 invented lookups, some ready and some with something missing. Every status is there.
- A line at the top of that page says "These are sample lookups. Change anything you like. Your own lookups are kept separately.", with a "Go to your own lookups" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's lookups.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample lookups" puts them all back.
- The samples come with their rows, so the results show. Rows that a visitor pastes in a sample are not saved either.

## Import

### R15. Import

- An "Import lookups" button sits in the menu above the items and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a lookup already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each lookup found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 lookups" (the real number).
- CSV: column names may be in any order and any letter case. Required column: bring back. Ignored, because the tool works them out: rows, no match, there twice, missing.
- Rows with the same "lookup number" belong together. Without that column, neighboring rows with the same title become one lookup.
- Each row is a column to bring back. "first cell", "sheet", "second cell", "match in first", "match in second" and the other choices can't differ from row to row.
- An import brings the choices and never any rows. The names of the columns that it needs are made from what the file says.
- "how" is exact or steps, and empty is exact. "number or text" is number, text or empty.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new lookup. Code block marks around the text are ignored. Text that is not part of a lookup is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That lookup is listed as not imported, with the part that is too long. So is one with more rows than fit.
- Imported lookups get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported lookup is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R16. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to make a lookup formula the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
| --- | --- | --- |
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a lookup between two tables." | Downloads `build-lookup.zip` |

- Both come from one file, `src/tools/lookup-builder/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `build-lookup/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
| --- | --- | --- |
| Copy as Markdown | Open lookup | The layout below |
| Download CSV | All lookups | `lookups.csv`. One row for each column to bring back, and one for a lookup without any. Columns: name, for, how, first cell, match in first, number or text in first, sheet, second cell, match in second, number or text in second, bring back, when nothing is found, keep it because, rows, no match, there twice, missing, lookup number. "name" is the title. No values from the tables |
| Download backup | All lookups | The saved JSON, as a file |
| Restore backup | All lookups | Reads a backup file. Asks before replacing existing work |

```
## Price for each order

- **For:** Excel
- **How:** Exact
- **First cell:** A2
- **Match in the first table:** Product ID (text)
- **Sheet of the second table:** Prices
- **First cell of the second table:** A2
- **Match in the second table:** ID (text)
- **When nothing is found:** not found
- **Keep it because:** The 3 without a match are gift cards

| Bring back | Column |
| --- | --- |
| Price | C |
| Supplier | D |
```

An unfinished lookup exports too. The formulas are added under the table, and import leaves them out, because it makes them again. "Column" is the letter of that column in the sheet.

## Screens

Two parts as in `DESIGN.md`: a sidebar with the tool list and "Your lookups" with a New lookup button, and the editor.

- **Empty state:** "Find it in the other table", then "Paste two tables, and say which column is in both and what to bring back. You get the formula, and you see which values have no match or are there twice, before you trust the result. Your rows are never saved.", with "Start your first lookup", "See it with sample lookups", "Import lookups" and "Restore backup".
- **Editor:** title, with "Export" and a menu with "Duplicate lookup" and "Delete lookup" beside it, then "The two tables", "What to match", "What was found", "The result", "The formula", then the agent instructions. The callout and the counts are in the bottom bar.
- **Formulas** show in `--font-mono`, where `l`, `1`, `O` and `0` are different, and each has a "Copy" button. A long one breaks over several lines, or scrolls inside its own box.
- **Under 700px:** the list is the first screen. Opening a lookup shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the lookup open, and a new visit starts at the list.
- **Words that find it:** "VLOOKUP", "XLOOKUP", "INDEX MATCH", "find a value in another sheet", "match two lists", "lookup formula".

## Acceptance criteria

### Lookups (step 72.4)

- **AC-1 (allows)** Given no lookups, when I choose "Start your first lookup", then a new lookup called "Untitled lookup" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a lookup, when I choose "New lookup", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a lookup, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a lookup, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled lookup" again.

### The two tables (step 72.1)

- **AC-6 (allows)** Given rows copied from a sheet, when I paste them, then the columns are read with their headings, also when a cell has a line break in it.
- **AC-7 (refuses)** Given 1,001 rows for the first table or 5,001 for the second, then nothing is read and a line says the limit.
- **AC-8 (allows)** Given pasted tables, when I refresh, then the formula and the counts are still there, the rows aren't, nothing that is saved holds a value from them, and the page says so.
- **AC-9 (allows)** Given a heading that is in both tables, then it is suggested, and not chosen until I press it.

### The result (step 72.2)

- **AC-10 (allows)** Given each row, then I see what comes back, and the rows with something to look at are first.
- **AC-11 (refuses)** Given a value without a match, then it is named, and the result says "No match".
- **AC-12 (refuses)** Given a value that is in the second table twice with different rows, then it is named, and the first one is shown.
- **AC-13 (refuses)** Given a space at the end, or a hidden space, then the tool says that it would match without it.
- **AC-14 (refuses)** Given a column that is a number in one table and text in the other, then the status is "Fix the values first" and nothing matches. Given one column with both, then only the ones that differ don't match.
- **AC-15 (allows)** Given columns that look like numbers, then the tool asks once for each, and says how to see it.
- **AC-16 (allows)** Given steps that go up, then each value gets the largest step that isn't above it, also exactly on a step, and every formula gives that too without a text for "nothing found".
- **AC-17 (refuses)** Given steps that don't go up, then the tool names the first one that is out of order.
- **AC-18 (edge)** Given "ab1" and "AB1", then they match. Given 2027-03-04 and 4 March 2027, both real dates, then they match. Given an empty cell that is brought back, then the page says what Excel shows.
- **AC-19 (edge)** Given 1,000 and 5,000 rows, then the result shows within a second.

### The formula (step 72.3)

- **AC-20 (allows)** Given my choices, then I get XLOOKUP, INDEX with MATCH and VLOOKUP, each with the version it needs.
- **AC-21 (refuses)** Given a column to bring back that is to the left, then VLOOKUP isn't offered and a line says why.
- **AC-22 (refuses)** Given an exact match, then no formula leaves out the part that asks for it.
- **AC-23 (allows)** Given a sheet called It's 2027, then its name is in quotes, with the quote in it twice.
- **AC-24 (allows)** Given "My sheet uses ;", then every formula has ";" between its parts.
- **AC-25 (allows)** Given the formulas and rows of the tests, when LibreOffice calculates them, then every cell is what the page says.
- **AC-26 (allows)** Given a finding, when I write a reason, then the status can become "Ready" and the finding still shows.

### Status (step 72.4)

- **AC-27 (refuses)** Given each condition in R1, then the status and the callout say what the tables in R1 and R3 say, and the button goes there.
- **AC-28 (allows)** Given everything that is needed, then the status is "Ready" and no callout shows.

### Saving (step 72.4)

- **AC-29 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same lookup is open.
- **AC-30 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-31 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-32 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports (step 72.5)

- **AC-33 (allows)** Given a lookup, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-34 (allows)** Given lookups with and without rows, when I download CSV, then it has the columns in the listed order, and one row for a lookup without any.
- **AC-35 (edge)** Given text containing a comma, a double quote and a formula that starts with "=", when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-36 (refuses)** Given existing lookups, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-37 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import (step 72.5)

- **AC-38 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two lookups with the same title.
- **AC-39 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that lookup, and adding it gives the same work.
- **AC-40 (refuses)** Given I have two lookups, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-41 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-42 (refuses)** Given a CSV with no "bring back" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-43 (edge)** Given a file with one good lookup and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-44 (edge)** Given a CSV saved by Excel with semicolons, Windows accents and columns in a different order, then it imports correctly.
- **AC-45 (refuses)** Given a CSV with text after the last column, then that lookup is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-46 (refuses)** Given pasted text with a note after the lookup, when I preview it, then the note is named and is not in any field.
- **AC-47 (refuses)** Given I have just imported three lookups and changed one, then Undo is no longer offered.

### Agent instructions and skill (step 72.5)

- **AC-48 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-49 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-50 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one lookup with nothing missing, with no errors.
- **AC-51 (refuses)** Given `SKILL.md`, then it says to ask which column is in both tables, to check for values without a match and values that are there twice before giving the formula, always to ask for an exact match unless there are steps, and never to hide #N/A without saying so.
- **AC-52 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-53 (allows)** Given the row is open, when I choose "Download skill", then I get `build-lookup.zip`, which holds only `build-lookup/SKILL.md`, with a name and a description that agents accept.

### Use (step 72.4)

- **AC-54 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-55 (allows)** Given only a keyboard, then I can make a lookup, copy it, delete it and bring it back.
- **AC-56 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a lookup, then the page does not scroll sideways.
- **AC-57 (refuses)** Given the live site, while this tool is "Coming soon", then its pages, its name and the "Spreadsheets" heading are not in any file of it.

### Sample lookups (step 72.5)

- **AC-58 (allows)** Given no lookups, when I choose "See it with sample lookups", then the tool opens with 12 sample lookups, and every status is there.
- **AC-59 (refuses)** Given I have lookups of my own, when I change or delete a sample, then my own lookups are unchanged, and "Go to your own lookups" shows them.

## Out of scope

- Sending lookups to another tool, or importing another tool's files
- Any AI on the site
- Opening a file. Paste the rows
- Matching on two columns at once
- Matching words that are only alike. The category cleaner groups spellings
- Joining tables in SQL. That is the join checker

## Decisions

Approved by the product owner on 29 December 2026.

| Question | Choice |
| --- | --- |
| Are pasted rows saved? | No. The notes say to follow the join checker, and that tool saves names and choices, and has no rows. So the names, the choices and the counts are saved here, and the rows aren't |
| How does the tool know if 123 is a number or text? | It asks. A pasted cell can't tell |
| How many rows? | 1,000 and 5,000. It says "small tables" in the notes, and this stays quick on a phone |
| What shows when nothing is found? | #N/A, unless the visitor fills in a text. An empty cell would hide what is missing |
| Saved rows | Decided by the product owner: names, choices and counts, and no rows |
