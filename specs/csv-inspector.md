# Spec: CSV inspector

Tool id: `csv-inspector`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Opens a CSV file and names what is odd in it, as questions for the person who owns the data. The tool's point of view: a file is not ready to use when the tool finds nothing more, but when someone who knows the data has answered. It never repairs anything, because a wrong repair is worse than a question.

It is not a second data profile tool. That one writes SQL for a table in a database. This one looks into a file.

## What the visitor can do

1. Create, rename, duplicate and delete inspections.
2. Open any CSV file, without it leaving the browser.
3. See for each column what kind it is, how many rows are empty, how many values are different, and the lowest and highest.
4. Get a question for everything odd, change it, and add your own.
5. Copy the open questions for the owner of the data, and write down the answers.
6. See at a glance which inspections are ready and what each unready one is missing.
7. Export one inspection or all of them.
8. Import inspections from a CSV file or pasted text.
9. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:csv-inspector:v1`.

```
{
  "inspections": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "file": "string, up to 100 characters",
      "size": "string, up to 10 characters",
      "one": "string, up to 80 characters",
      "questions": [
        {
          "id": "string, unique within the inspection",
          "about": "string, up to 80 characters",
          "found": "string, up to 200 characters",
          "ask": "string, up to 200 characters",
          "answer": "string, up to 200 characters"
        }
      ],
      "columns": [
        {
          "id": "string, unique within the inspection",
          "name": "string, up to 80 characters",
          "kind": "empty, number, date, yesno, code, text, mixed or none",
          "empty": "string, up to 10 characters",
          "different": "string, up to 10 characters",
          "lowest": "string, up to 40 characters",
          "highest": "string, up to 40 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the arrays is display order. An inspection holds up to 200 questions and 100 columns. "size" is the number of rows in the file, without the headings. "none" is the kind of a column in which every row is empty.

**The rows of the file are never saved.** Saved is only what is above: the names of the columns from the first row, the numbers, the lowest and highest value of number and date columns, and the few values that a question names as an example.

## Rules

### R1. Status of an inspection

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | There are no columns, so no file was opened | "Open a file" |
| 2 | "One row is" is empty | "Say what one row is" |
| 3 | A question has no text under "Question" | "Write every question" |
| 4 | A question has no answer | "Ask the owner" |
| 5 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, the first question with the problem counts. "Open a CSV file" in the callout does the same as the button with that name (R7). "Go to question 2" goes to its "Question", or for "Ask the owner" to its "Answer".

### R2. Title

New inspections are added at the top of the list, titled "Untitled inspection". A title can't be empty: clearing it gives "Untitled inspection" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the inspection is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Open a file | Which file do you want to check? It stays on this device. | Open a CSV file |
| Say what one row is | What is one row in this file: an order, one line of an order, or something else? | Go to one row |
| Write every question | Question 2 has no text. What do you want to know? | Go to question 2 |
| Ask the owner | Question 2 has no answer yet. Who knows this data? | Go to question 2 |

### R4. Counts

The bottom bar shows, for the open inspection: the number of columns, of questions, and of questions without an answer, such as "8 columns", "12 questions" and "3 not answered". One is written as "1 column", "1 question" and "1 not answered".

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. Opening a file

An inspection without columns has a part "The file" with the line "Any CSV file up to 10 MB and 100,000 rows. It is read on this device and never sent anywhere." and a button "Open a CSV file".

- While the file is read, "Reading row 12,000" shows, with a button "Stop". The page stays usable. "Stop", opening another inspection and leaving the page all stop the reading, and nothing is kept.
- After it, the inspection gets the name of the file, the number of rows, the columns, and the questions from R9 after those already there. The button is gone. For another file, or a newer one, make a new inspection. So answers are never lost.
- An inspection that is still called "Untitled inspection" gets the name of the file, without ".csv".
- Only the first 200 questions fit. When there are more, a message says "Only the first 200 questions were kept."

| Problem | Message |
|---|---|
| Over 10 MB | "This file is over 10 MB. Nothing was read." |
| It has a character that no text has (code 0), or it starts like a PDF, a web page or JSON | "This is not a CSV file. In a spreadsheet, choose Save as, and then CSV." |
| No rows under the headings, or an empty file | "This file has no rows under its headings." |
| Over 100,000 rows | "This file has more than 100,000 rows. Nothing was kept." |
| Over 100 columns | "This file has more than 100 columns. Nothing was kept." |
| It can't be read | "This file could not be read." |

How the file is read:

- The first row that is not empty has the headings. Rows above them with one filled cell, such as a title, are left out and counted in a question, when most of the first 10 rows have more filled cells.
- A cell between double quotes may hold commas, line breaks and doubled quotes. Spaces before the first quote don't count.
- A first line such as "sep=;" says what the separator is, as in Excel. It is no row of data, but it counts in the row numbers.
- The separator is the tab, semicolon, "|" or comma that gives the most cells. That is the number in the middle of the first 10 rows that are not empty, and then the largest of them. When two are the same, the first in this list counts. With none of them there is one column.
- Rows are numbered as in a spreadsheet, so the first one under the headings is row 2. A row in which every cell is empty is skipped, but it keeps its number.
- The number of columns is the number of cells in the first row, without empty ones at the end that are empty in every other row too.
- Text encodings are the ones Import knows.

### R8. Columns

Once a file was opened, "What is in it" shows the name of the file, "340 rows", and a table with a row for each column: "Column", "Kind", "Empty", "Different", "Lowest" and "Highest". It can't be edited.

Spaces around a value don't count. A value is one of these:

| Value | Looks like |
|---|---|
| Word for empty | "n/a", "na", "null", "none", "nan", "unknown", "-", "?" or "#N/A", in any letter case |
| Number | Digits with an optional minus in front, such as 12, -3.5, 12,5 and 1,234,567.89. A comma with exactly three digits after it, in every group, stands between thousands, but not after a single 0, so 0,125 is less than 1. Otherwise one comma is a decimal comma. In 1.234,56 and 1.234.567 the period stands between thousands. 12.000 is 12, but it is 12000 when another number in the column has a decimal comma and none has a decimal point. "$", "€", "£", "¥" or "%" may stand around it, and (5) is -5 |
| Date | 2027-05-03 or 2027/05/03, or 3/5/2027, 3-5-2027 or 3.5.2027, with or without a time after it. Also 3/5/27 and 3-5-27, and with the month in English: 3 May 2027, 3-May-27 and May 3, 2027. A year of two digits is from 1970 to 2069. It has to exist, so 2027-02-30 is no date |
| Yes or no | yes, no, y, n, true or false, in any letter case. When more than a fifth of the column is text, y and n are text too, as in N, E, S and W |
| Text | Anything else |

| Kind | When, among the values that are not empty and no word for empty |
|---|---|
| None | There are none |
| Code | Every one is made of digits only, and at least one has a 0 in front of other digits, such as 00123 |
| Number, Date, Yes or no | At least 80 percent are |
| Text | At least 80 percent are text |
| Mixed | Otherwise |

- "Empty" is the number of rows without a value. Words for empty are not counted in it.
- "Different" is the number of different values, with words for empty and with capitals counted as different.
- "Lowest" and "Highest" are only for Number and Date. A number shows as it was written, a date as 2027-05-03. They are empty for dates when it is not clear if the day or the month comes first (R9).
- A column without a heading is called "Column 4". A heading over 80 characters is cut and ends in "…".

### R9. What is odd

Each finding becomes a question with "About", "Found" and "Question". First come the ones about the whole file, then those of each column in the order of the file. Within a column they are in the order of this table.

| About | When | Found | Question |
|---|---|---|---|
| The whole file | Rows above the headings (R7) | 1 row above the headings was left out, such as "Sales report". | Does it say something about the data? |
| The whole file | A heading is a date, or half of the headings or more are numbers | The first row looks like data, such as "1001". | What are the columns called? |
| The whole file | A double quote without an end | A double quote in row 4 is never closed, so everything after it is in one cell. | Where should it end? |
| The whole file | Rows with a value past the last column | 3 rows have more cells than there are headings, such as row 7. | Is a value with a comma missing its quotes? |
| The whole file | Rows that are the same as an earlier one in every cell | 4 rows are the same as an earlier one, such as rows 8 and 20. | Are they real, or were they added twice? |
| The column | It has no heading | It has no heading. | What is in it? |
| The column | Another column has the same heading, apart from letter case and spaces around it. Said once, at the first one | Columns 2 and 5 have the same heading. | What is the difference? |
| The column | Kind is None, and no row has a word for empty | Every row is empty. | Is it still used? |
| The column | Some rows are empty, and not all | 12 of 340 rows are empty, such as row 7. | What does empty mean here: unknown, none or forgotten? |
| The column | Rows with a word for empty | 5 of 340 rows say "n/a" or something like it, such as row 9. | Is that the same as empty? |
| The column | Letters that were read in the wrong way, such as "BjÃ¶rn" | 2 values have damaged letters, such as "BjÃ¶rn" in row 2. | Can the file be sent again, saved as UTF-8? |
| The column | Cells with "#REF!" or another mistake of a formula | 2 cells have a formula that went wrong, such as "#REF!" in row 3. | What should be there? |
| The column | Kind is Number, Date or Yes or no, and some values are something else | 3 of 340 values aren't numbers, such as "abc" in row 12. | What should they be? |
| The column | Kind is Mixed | Different kinds of values are mixed: 120 numbers, 40 dates and 30 texts. | Which kind should it be? |
| The column | Kind is Date, some have the day first and some the month | Some dates put the day first and others the month, such as 25/3/2027 in row 5 and 3/25/2027 in row 9. | Which one is right? |
| The column | Kind is Date, and no date shows whether the day or the month comes first | 3/4/2027 in row 5 can be March 4 or April 3. | Does the day or the month come first? |
| The column | Kind is Date, with dates before 1900 or after 2100, or 1900-01-01 or 1970-01-01 | 2 dates look made up, such as 9999-12-31 in row 8. | What do they mean? |
| The column | Kind is Number, with numbers far from the others (below) | 2 of 340 numbers are far from the others, such as 99999 in row 8. | Is that right? |
| The column | Kind is Text, with at most 1,000 different values, and some differ only in letter case or spaces | Some values differ only in capital letters or spaces, such as "Paid" and "paid". | Are they the same? |
| The column | Nearly every value is there once (below) | Nearly every value appears once, but 3 repeat, such as "1001" in rows 2 and 19. | Should each one appear only once? |

- The example is always the first one in the file. One is written as "1 row has more cells", "1 row is the same", "1 of 340 rows is empty", "1 of 340 rows says", "1 of 340 values isn't a number", "1 date looks made up", "1 of 340 numbers is far from the others" and "1 repeats". For a column of dates it is "isn't a date" or "aren't dates", and for Yes or no "isn't yes or no" or "aren't yes or no".
- "rows" counts the rows of the file, "values" those that are not empty and no word for empty, and "numbers" the numbers. Kinds that are not there are left out of "Different kinds of values are mixed", and one is written as "1 number", "1 date", "1 yes or no" and "1 text". More than one is "2 yes or no".
- Numbers from 1,000 are written with a comma, such as 1,340. An example over 40 characters is cut and ends in "…". A line break in it is a space.
- **Day or month first:** a date such as 25/3/2027 shows that the day is first, and 3/25/2027 that the month is. 3/3/2027 shows nothing, and asks nothing. A date that starts with the year is always clear, and doesn't count here.
- **Far from the others:** with at least 20 numbers in order, a quarter of them is below Q1 and a quarter above Q3. Q1 is the number at place (n - 1) x 0.25, counted from 0 and rounded down, and Q3 at (n - 1) x 0.75, rounded up. A number is far when it is more than 3 times (Q3 - Q1) under Q1 or above Q3. When Q1 and Q3 are the same, nothing is far. When more than 1 in 100 numbers are far, and more than 3, that is how the numbers are, and nothing is asked.
- **Nearly every value is there once:** Kind is Number, Code or Text, with at least 20 values, no value has a space in it, at least 95 percent of the values are there once, and some are not. Numbers count only when they look like names of things: digits only, and either close together (the highest minus the lowest is at most 10 times how many there are) or all equally long, with 5 digits or more.

### R10. Questions

Each question has "About", "Found", "Question" and "Answer". All four can be changed, and the visitor can add questions of their own. "Found" and "About" may be empty.

- A question that doesn't matter can be deleted, or answered with why.
- On a screen without room for all columns, the table scrolls sideways, as in the other tools.

### R11. Questions for the owner

When a question has text and no answer, "Questions for the owner" lists those questions in order, each as one line: "Price: 3 of 340 values aren't numbers, such as "abc" in row 12. What should they be?"

- A part that is empty is left out, with its colon.
- "Copy questions" copies them as a numbered list, under the line "Questions about orders.csv". Without a file it is the title of the inspection. The numbers are 1, 2, 3. It is plain text, for an email: a column called unit_price is copied as it is.

### R12. One row

"One row is" is a field, with the hint "Without it, nobody can tell if a row is a duplicate."

### R13. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R14. Sample inspections

- A "See it with sample inspections" button on the empty state opens `/tools/csv-inspector/sample`: the same tool with 13 invented inspections, some ready and some with something missing.
- A line at the top of that page says "These are sample inspections. Change anything you like. Your own inspections are kept separately.", with a "Go to your own inspections" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's inspections.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample inspections" puts them all back.

## Import

### R15. Import

- An "Import inspections" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces an inspection already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each inspection found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 inspections" (the real number).
- CSV: column names may be in any order and any letter case. Required column: inspection. Ignored, because the tool works them out: missing.
- Rows with the same "inspection number" belong together. Without that column, neighboring rows with the same title become one inspection.
- "Import inspections" is for inspections, and not for the file to look into. That goes through "Open a CSV file" (R7).
- Rows without a question or a column give an inspection without them.
- "Kind" may be written in any letter case.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new inspection. Code block marks around the text are ignored. Text that is not part of an inspection is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That inspection is listed as not imported, with the part that is too long. So is one with more questions than fit.
- Imported inspections get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported inspection is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R16. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to inspect CSV files the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a file to check." | Downloads `inspect-csv.zip` |

- Both come from one file, `src/tools/csv-inspector/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `inspect-csv/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open inspection | The layout below |
| Download CSV | All inspections | `inspections.csv`. One row for each question, then one for each column, and one for an inspection without any. Columns: inspection, file, rows in it, one row is, row, about, found, question, answer, column, kind, empty, different, lowest, highest, missing, inspection number |
| Download backup | All inspections | The saved JSON, as a file |
| Restore backup | All inspections | Reads a backup file. Asks before replacing existing work |

"missing" is the status of the inspection, or empty when it is Ready. "row" is such as "question 1" and "column 1".

```
## May orders

- **File:** orders.csv
- **Rows in it:** 340
- **One row is:** one order

### Questions

| About | Found | Question | Answer |
| --- | --- | --- | --- |
| Price | 3 of 340 values aren't numbers, such as "abc" in row 12. | What should they be? | They are gifts, so 0 |

### Columns

| Column | Kind | Empty | Different | Lowest | Highest |
| --- | --- | --- | --- | --- | --- |
| Order | Number | 0 | 340 | 1001 | 1340 |
| Price | Number | 0 | 88 | 2.50 | 180 |
```

An unfinished inspection exports too. Fields without text are left out. An empty one says "No questions yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your inspections" with a New inspection button, and the editor.

- **Empty state:** "What looks odd in this file?", then "Open a CSV and see blanks, duplicates, mixed types, odd dates and numbers that stand out. The tool turns each one into a question for the owner of the data. The file never leaves your browser.", with "Start your first inspection", "See it with sample inspections", "Import inspections" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, "The file" with "Open a CSV file" as long as there are no columns, "One row is", the questions with "Add a question" and "Add several at once", then "Questions for the owner", then "What is in it", then "Duplicate inspection", "Delete inspection" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening an inspection shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the inspection open, and a new visit starts at the list.

## Acceptance criteria

### Inspections

- **AC-1 (allows)** Given no inspections, when I choose "Start your first inspection", then a new inspection called "Untitled inspection" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given an inspection, when I choose "New inspection", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given an inspection, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given an inspection, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled inspection" again.
- **AC-6 (allows)** Given an inspection, when I choose "Add a question", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given an inspection with three questions, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given an inspection with 200 questions, then no more can be added, and the tool says so.

### Opening a file

- **AC-11 (allows)** Given a new inspection, when I open orders.csv with 3 columns and 25 rows, then it is called "orders", the columns show with their kinds, and the bottom bar shows "3 columns".
- **AC-12 (allows)** Given a file was opened, when I refresh, then the columns and questions are still there, and nothing that is saved holds a whole row of the file.
- **AC-13 (refuses)** Given a file over 10 MB, a spreadsheet file, a file with only headings, or one with 101 columns, then nothing is added and the message says why.
- **AC-14 (allows)** Given a file of 100,000 rows, then the page stays usable while it is read, "Reading row" shows, and it is done within a minute.
- **AC-15 (refuses)** Given a file is being read, when I choose "Stop", then nothing is added and I can open a file again.
- **AC-16 (refuses)** Given a file that I open, then no request leaves the browser.
- **AC-17 (allows)** Given questions of my own, when I open a file, then they stay, and the new ones come after them.
- **AC-18 (refuses)** Given an inspection with columns, then there is no button to open another file.

### What is odd

- **AC-19 (allows)** Given a file with empty cells, two rows that are the same, a word among numbers and a number far from the others, then there is a question for each, with the row it is in.
- **AC-20 (allows)** Given dates such as 3/4/2027 only, then the tool asks if the day or the month comes first, and shows no lowest and highest date.
- **AC-21 (edge)** Given a file with semicolons, decimal commas and Windows accents, then the columns and numbers are read correctly.
- **AC-22 (allows)** Given a clean file, then there are no questions, and with "One row is" filled in the status is "Ready".

### Questions

- **AC-23 (refuses)** Given a question without text, then the status is "Write every question". Given one without an answer, then it is "Ask the owner" and the callout goes to its answer.
- **AC-24 (allows)** Given two open questions and one with an answer, then "Questions for the owner" shows the two, and "Copy questions" puts them on the clipboard as a numbered list.
- **AC-25 (allows)** Given every question has an answer, then the status is "Ready", no callout shows, and "Questions for the owner" is gone.
- **AC-26 (refuses)** Given "One row is" is empty, then the status is "Say what one row is" and the callout goes to it.

### Saving

- **AC-27 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same inspection is open.
- **AC-28 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-29 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-30 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-31 (allows)** Given a Ready inspection, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-32 (allows)** Given inspections with and without questions, when I download CSV, then it has the columns in the listed order, one row for each question, and one row for an inspection without any.
- **AC-33 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-34 (refuses)** Given existing inspections, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-35 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-36 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two inspections with the same title.
- **AC-37 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that inspection, and adding it gives the same work.
- **AC-38 (refuses)** Given I have two inspections, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-39 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-40 (refuses)** Given a CSV with no "inspection" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-41 (edge)** Given a file with one good inspection and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-42 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-43 (refuses)** Given a CSV with text after the last column, then that inspection is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-44 (refuses)** Given pasted text with a note after the questions, when I preview it, then the note is named and is not in any field.
- **AC-45 (refuses)** Given I have just imported three inspections and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-46 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-47 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-48 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready inspection with no errors.
- **AC-49 (refuses)** Given `SKILL.md`, then it says never to fix a value, to say in which row each odd thing is, and never to guess what an empty cell means, and to ask for notes without names.
- **AC-50 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-51 (allows)** Given the row is open, when I choose "Download skill", then I get `inspect-csv.zip`, which holds only `inspect-csv/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-52 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-53 (allows)** Given only a keyboard, then I can make an inspection, copy it, delete it and bring it back.
- **AC-54 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open an inspection, then the page does not scroll sideways.

### Sample inspections

- **AC-55 (allows)** Given no inspections, when I choose "See it with sample inspections", then the tool opens with 13 sample inspections, some "Ready" and some not, and every status is there.
- **AC-56 (refuses)** Given I have inspections of my own, when I change or delete a sample, then my own inspections are unchanged, and "Go to your own inspections" shows them.

## Out of scope

- Sending inspections to another tool, or importing another tool's files
- Any AI on the site
- Repairing or changing the file
- Excel files. Save them as CSV first
- Files over 10 MB or 100,000 rows
- Comparing two files
- Writing SQL. The data profile tool does that

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| A tool imports only its own format. This one opens any CSV. How do they fit? | They are two things with two buttons. "Import inspections" takes its own format, as in every tool. "Open a CSV file" is the work of this tool |
| A refresh keeps the work. What about the file? | The findings are kept, and the file is not. The screen says so. The few examples in the questions are kept, because the owner needs them |
| How large may a file be? | 10 MB and 100,000 rows. It is read in small parts, so the page stays usable |
| Can the same inspection open a newer file? | No. It would mix or lose the answers. Make a new one |
| Does the tool say that a file is good? | No. "Ready" means that every question has an answer, not that nothing is wrong |
| Which dates does it know? | The two common ways in numbers, and with the month in English: "3 May 2027" is a date |
| When is a number far from the others? | The rule of Tukey with 3 times the middle half, for "far out". It works without any setting |
| Is there a first row without headings? | The tool says when it looks like that. It doesn't guess |
| What is not checked? | Rows with too few cells, because many programs leave out empty ones at the end |
