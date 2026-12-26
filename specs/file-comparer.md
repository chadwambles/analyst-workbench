# Spec: File comparer

Tool id: `file-comparer`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Compares two CSV files, such as last month's export and this month's, and says which rows were added, removed and changed, column by column. The tool's point of view: two rows are only the same row when something says so, such as an order number. So it asks for that first, and never guesses.

## What the visitor can do

1. Create, rename, duplicate and delete comparisons.
2. Open two CSV files, the old one and the new one.
3. Say which columns make a row unique, and which to compare or leave out.
4. See how many rows were added, removed and changed, and how often each column changed.
5. See the changes themselves, with the old and the new value, and download them as a CSV.
6. See rows that share a key, and columns that are in only one file.
7. Use the same settings again next month, with two new files.
8. See at a glance which comparisons are ready and what each unready one is missing.
9. Export one comparison or all of them.
10. Import comparisons from a CSV file or pasted text.
11. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:file-comparer:v1`.

```
{
  "comparisons": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "oldFile": "string, up to 200 characters",
      "newFile": "string, up to 200 characters",
      "letters": "differ or same",
      "numbers": "differ or same",
      "both": "string, up to 9 characters",
      "changed": "string, up to 9 characters",
      "added": "string, up to 9 characters",
      "removed": "string, up to 9 characters",
      "notCompared": "string, up to 9 characters",
      "whyNot": "string, up to 200 characters",
      "settings": "string, up to 20 characters",
      "columns": [
        {
          "id": "string, unique within the comparison",
          "name": "string, up to 200 characters",
          "use": "compare, key or skip",
          "why": "string, up to 200 characters",
          "where": "empty, both, old, new or none",
          "changes": "string, up to 9 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

The rows of the files, and the values in them, are never saved. Only the names of the files and the columns, the settings and the counts are. "settings" is a short code of what was compared and how (R11), so that the page knows when the counts are out of date.

## Rules

### R1. Status of a comparison

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | Nothing under "Old file" | "Open the old file" |
| 2 | Nothing under "New file" | "Open the new file" |
| 3 | There are no columns | "Add the columns" |
| 4 | A column has no name | "Name every column" |
| 5 | A name is there twice. Letter case counts, spaces around it don't | "Remove a duplicate column" |
| 6 | No column has "Makes a row unique" | "Say what makes a row unique" |
| 7 | There are no counts, or they are out of date (R11) | "Compare the files" |
| 8 | Some rows couldn't be compared, and there is no reason under "Why those rows can be left out" | "Look at the rows left out" |
| 9 | A column that isn't left out is not in both files, and has no reason under "Why it's fine" | "Look at a column" |
| 10 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, the first column with the problem counts.

### R2. Title

New comparisons are added at the top of the list, titled "Untitled comparison". A title can't be empty: clearing it gives "Untitled comparison" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the comparison is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Open the old file | Which two files do you want to compare? Start with the old one. Both stay on this device. | Open the old file |
| Open the new file | Now open the new one, to see what changed since then. | Open the new file |
| Add the columns | Which columns do the files have? Add them, or open both files. | Add a column |
| Name every column | Column 3 has no name. Fill in its heading, or delete it. | Go to column 3 |
| Remove a duplicate column | Column 4, "city", is the same as column 2. Delete one of them. | Go to column 4 |
| Say what makes a row unique | How can you tell that a row in one file is the same row in the other? Choose "Makes a row unique" for a column such as an order number. You can choose more than one. | Go to column 1 |
| Compare the files | Everything is set. Compare the files to see what changed. After a refresh, open both files again first. | Compare the files |
| Look at the rows left out | 6 rows weren't compared, because the value that makes a row unique is missing or used more than once. Choose another column that makes a row unique, or say why they can be left out. | Go to "Why those rows can be left out" |
|  | 1 row wasn't compared, because the value that makes a row unique is missing or used more than once. Choose another column that makes a row unique, or say why it can be left out. | Go to "Why those rows can be left out" |
| Look at a column | "discount" is only in the new file. Did someone add it, or does it have another name in the old file? Say why it's fine, or choose "Leave out". | Go to column 5 |
|  | "region" is only in the old file. Did someone remove it, or does it have another name in the new file? Say why it's fine, or choose "Leave out". | Go to column 6 |
|  | "town" is in neither file. Check the name, delete it, or say why it's fine. | Go to column 7 |

### R4. Counts

The bottom bar shows, for the open comparison: the number of columns ("8 columns"), how many rows changed ("40 changed"), how many were added ("12 added") and how many were removed ("3 removed"). One column is written as "1 column". Without counts, or when they are out of date, they are 0. A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The parts of a comparison

"The files" has the two files (R9).

"The columns" is a table with:

- "Column": the heading in the file.
- "What to do with it": "Compare", "Makes a row unique" or "Leave out". A new one has "Compare".
- "Why it's fine": optional. For a column that isn't in both files.

"What counts as a change" has:

| Field | Choices |
|---|---|
| Paid and paid | "Are different" or "Are the same". A new comparison has "Are different" |
| 1.0 and 1 | "Are different" or "Are the same". A new comparison has "Are different" |
| Why those rows can be left out | Optional. For rows without a key, or that share it |

In a callout, a name is cut at 60 characters, with "..." behind it.

### R8. Opening the files

"The files" has a part for each file, "The old file" and "The new file", each with its own button: "Open the old file" and "Open the new file".

- Any CSV file of up to 10 MB and 100,000 rows, read on the device, a bit at a time, with a "Stop" button. The messages for a file that can't be used are those of the category cleaner.
- Then the part says "orders-may.csv: 1,204 rows, 8 columns." One is written as "1 row" and "1 column". The button changes to "Open another old file" or "Open another new file".
- "Old file" and "New file" are saved with that same line. The rows are kept only while the page is open, for the comparison they were opened in. After a refresh, the part shows the saved line, and under the parts it says: "The rows of your files are never saved. To see each change or compare again, open both files again."
- While both files are there, under them: "These columns have a different value in every row: order_id, email. One of them may be what makes a row unique." It names up to 5 columns that are in both files, where no cell is empty and no value is there twice in the same file, under the same settings as the comparison (R11). Without one: "No single column has a different value in every row. You may need two or more columns together."
- Opening a file fills "The columns" with the headings it has that aren't there yet, at the end, with "Compare". What was chosen for the columns that are there stays. A column without a heading is called "Column 3". A second one with the same heading gets " (2)" behind it. Headings are cut at 200 characters.
- Once both files are open, each column gets "both", "old", "new" or "none" for where it is. That is saved with the column.
- A comparison holds 200 columns, as many as two files can have. If columns are left over because the table is full, nothing is added, and it says: "Together, these files have more than 200 columns. Delete the ones you don't need from the list, and open the file again."
- Opening another file takes away the counts, because they are of the files before. Undo takes back the file and its columns, unless the file before had the same name and size.
- When a heading looks like an email address, a phone number or a date, the page says: "The first row of the old file looks like data, not like headings. Headings are saved, and rows never are. If this row has private values in it, press Undo, add a row with headings to the file, and open it again."

### R9. What is compared

"Compare the files" is a button under the files. Without both files open it says "Open both files first." It compares a bit at a time, and says "Comparing" with a "Stop" button.

1. The key of a row is the values of all columns with "Makes a row unique", in the order of the table. If one of those columns isn't in both files, nothing is compared, and it says: ""order_id" isn't in both files, so it can't make a row unique. Choose another column."
2. A row without anything in all of its key columns has no key. A key that is there more than once in the old file or in the new file is shared. All rows of both files without a key or with a shared key are left out of the comparison, and counted together.
3. A key that is only in the new file is an added row. One that is only in the old file is a removed row.
4. For a key in both files, each column with "Compare" that is in both files is compared. A row is changed when at least one is different.

A column of the files that isn't in the table comes back in it with "Leave out", so that nobody thinks it was compared.

A row with nothing in it at all isn't a row. The order of the rows and of the columns doesn't matter.

### R10. What is the same

- Spaces at the start and the end of a value never count. The page says so.
- "Paid" and "paid" are different, unless "Paid and paid" has "Are the same".
- "1.0" and "1" are different, unless "1.0 and 1" has "Are the same". Then two values that are both plain numbers are the same when the number is the same: "1.50" and "1.5", "1,000" and "1000", "007" and "7", "-0" and "0". A plain number has only digits, one period at most, a minus sign in front, and commas only between groups of three digits. It is compared digit by digit, so long numbers aren't rounded. "$5" and "5%" are text.
- These settings count for keys too.

### R11. The counts

After a comparison, these are saved:

- how many keys are in both files, how many of those rows changed, how many rows were added and removed, and how many rows were left out
- for each column with "Compare" that is in both files, in how many rows it changed. For the others it is empty.

A code is saved with them, made of the settings and the count of each column. The counts are out of date when that code differs from the one that the settings give now, when one of the five numbers of rows isn't a whole number, or when more rows changed than there are in both files. The settings are: the names of the key columns in their order, the names of the columns to compare (in any order), and the two choices under "What counts as a change". Counts that came in without a code get one, so they count until something changes.

A change in a column that is left out, and a reason, change nothing in it.

### R12. What changed

When there are counts that aren't out of date, "What changed" shows, and "Copy summary" copies it as Markdown, "Copy as plain text" without marks:

1. The title.
2. "From: orders-may.csv: 1,204 rows, 8 columns." and "To: orders-june.csv: 1,213 rows, 8 columns."
3. "1,201 rows are in both files, and 40 of them changed. 12 rows were added, and 3 were removed." One row is written as "1 row is in both files, and it changed." or "1 row is in both files, and it didn't change." Without any change: "1,201 rows are in both files, and none of them changed." The others are "1 row was added" and "No rows were added", "1 was removed" and "none were removed".
4. "Rows were matched by order_id." With more: "the same order_id and line".
5. "Columns that changed", with a point for each, the one with the most changes first: "status: 38 rows". Without any, this is left out.
6. "Good to know", with a point for each of these that is true:
   - "6 rows weren't compared, because the value that makes a row unique is missing or used more than once." With a reason: "Our reason: ..."
   - "discount is only in the new file." or "region is only in the old file." or "town is in neither file.", for each column that isn't left out. With its reason.
   - "These columns were left out: notes, updated_at."
   - ""Paid" and "paid" count as the same." and ""1.0" and "1" count as the same."

The summary has the names of the files and the columns in it, and never a value from the files.

### R13. The changes

While both files are open and the counts aren't out of date, "The changes" shows a table: "Change", "Row", "Column", "Old" and "New".

- "Change" is "Changed", "Added", "Removed" or "Not compared". "Row" is the key, with ", " between its parts. A row that was not compared has "(no value)" or its shared key.
- First the changed rows in the order of the old file, with one line for each changed column. Then the added, the removed and the rows that were not compared. Only a changed row has something under "Column", "Old" and "New".
- An empty value is shown as "(empty)".
- The first 100 lines are shown, and then "And 1,140 more. Download the changes to see them all."
- Without any lines: "Nothing changed."

"Download the changes" gives "changes.csv" with all lines: "what", then a column for each key column with its own name, then "column", "old value" and "new value". An empty value is an empty cell there. It protects against formulas, the way the other CSV files do, and a value that Excel would change, such as 1.0 or 007, gets an apostrophe in front too. Next to it: "This file has values from your files in it. Check who you send it to."

Without both files open, the table isn't there.

### R14. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R15. Sample comparisons

- A "See it with sample comparisons" button on the empty state opens `/tools/file-comparer/sample`: the same tool with 15 invented comparisons, some ready and some with something missing.
- A line at the top of that page says "These are sample comparisons. Change anything you like. Your own comparisons are kept separately.", with a "Go to your own comparisons" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's comparisons.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample comparisons" puts them all back.

## Import

### R16. Import

- An "Import comparisons" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a comparison already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each comparison found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 comparisons" (the real number).
- CSV: column names may be in any order and any letter case. Required column: comparison. Ignored, because the tool works them out: missing.
- Rows with the same "comparison number" belong together. Without that column, neighboring rows with the same title become one comparison.
- "paid and paid" and "1.0 and 1" are "Are different" or "Are the same" in any letter case, or also different or same. Empty is "Are different".
- "what to do with it" is "Compare", "Makes a row unique" or "Leave out", or also compare, key or skip. Empty is "Compare".
- "found in" is "Both files", "Only the old file", "Only the new file" or "Neither file", or also both, old, new or none. Empty is not known yet, and that is no reason to ask.
- The parts of the comparison are on each row of it in the CSV. They can't differ from row to row.
- This is for comparisons from this tool. The box says so, and points to the two file buttons for the files to compare.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new comparison. Code block marks around the text are ignored. Text that is not part of a comparison is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That comparison is listed as not imported, with the part that is too long. So is one with more columns than fit.
- Imported comparisons get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported comparison is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R17. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to compare two files the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a comparison." | Downloads `compare-files.zip` |

- Both come from one file, `src/tools/file-comparer/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `compare-files/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open comparison | The layout below |
| Download CSV | All comparisons | `comparisons.csv`. One row for each column, and one for a comparison without any. Columns: comparison, old file, new file, paid and paid, 1.0 and 1, rows in both, rows changed, rows added, rows removed, rows left out, why those rows can be left out, settings, row, column, what to do with it, why it's fine, found in, rows changed in it, missing, comparison number |
| Download backup | All comparisons | The saved JSON, as a file |
| Restore backup | All comparisons | Reads a backup file. Asks before replacing existing work |

"missing" is the status of the comparison, or empty when it is Ready.

"Copy as Markdown" and "Download CSV" are for keeping the settings and the counts, and can be imported. "Copy summary" and "Download the changes" are for other people.

```
## Orders, May to June

- **Old file:** orders-may.csv: 1,204 rows, 4 columns.
- **New file:** orders-june.csv: 1,213 rows, 5 columns.
- **Paid and paid:** Are different
- **1.0 and 1:** Are the same
- **Rows in both:** 1201
- **Rows changed:** 40
- **Rows added:** 12
- **Rows removed:** 3
- **Rows left out:** 0

| Column | What to do with it | Why it's fine | Found in | Rows changed in it |
| --- | --- | --- | --- | --- |
| order_id | Makes a row unique |  | Both files |  |
| status | Compare |  | Both files | 38 |
| total | Compare |  | Both files | 4 |
| updated_at | Leave out |  | Both files |  |
| discount | Compare | New since June | Only the new file |  |
```

An unfinished comparison exports too. A line "Settings" with the code of R11 comes last, when there is one. Fields without text are left out. Empty cells stay empty. An empty one says "No columns yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your comparisons" with a New comparison button, and the editor.

- **Empty state:** "What changed since last month?", then "Open an old and a new CSV file, and say which column makes each row unique, such as an order number. The tool shows which rows were added, removed and changed, column by column. Your files stay on this device, and their rows are never saved.", with "Start your first comparison", "See it with sample comparisons", "Import comparisons" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, "The files", "The columns" with "Add a column" and "Add several at once", "What counts as a change" with its fields, "What changed", "The changes", then "Duplicate comparison", "Delete comparison" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a comparison shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the comparison open, and a new visit starts at the list.

## Acceptance criteria

### Comparisons

- **AC-1 (allows)** Given no comparisons, when I choose "Start your first comparison", then a new comparison called "Untitled comparison" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a comparison, when I choose "New comparison", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a comparison, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a comparison, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled comparison" again.
- **AC-6 (allows)** Given a comparison, when I choose "Add a column", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a comparison with three columns, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a comparison with 200 columns, then no more can be added, and the tool says so.

### Opening the files

- **AC-11 (allows)** Given two CSV files, when I open both, then "The columns" has every heading once, and the page names the columns that are different in every row.
- **AC-12 (allows)** Given columns with choices, when I open other files with the same headings, then my choices are still there and the counts are gone.
- **AC-13 (refuses)** Given a file that isn't a CSV file, when I open it, then it says why, and nothing changes.
- **AC-14 (refuses)** Given two files were compared, when I look in what the browser saved, then no value from their rows is in it.
- **AC-15 (edge)** Given a refresh, then the counts are still there, the changes aren't, and the page says why.

### Comparing

- **AC-16 (refuses)** Given no column has "Makes a row unique", then the status is "Say what makes a row unique", and nothing can be compared.
- **AC-17 (allows)** Given a key column, when I choose "Compare the files", then the added, removed and changed rows are counted, and each column has its own count.
- **AC-18 (allows)** Given two key columns, then a row is the same only when both are the same.
- **AC-19 (edge)** Given the rows and the columns are in another order in the new file, then nothing changed.
- **AC-20 (edge)** Given "Paid" and "paid", or "1.0" and "1", then they are changes. Given "Are the same", then they aren't.
- **AC-21 (edge)** Given "Paid" and "Paid" with a space behind it, then that is no change.
- **AC-22 (refuses)** Given a key that is there twice, or an empty one, then those rows are not compared, the status is "Look at the rows left out", and a reason closes it.
- **AC-23 (refuses)** Given a key column that is only in one file, when I choose "Compare the files", then it says so, and nothing is compared.
- **AC-24 (refuses)** Given a column in only one file, then the status is "Look at a column", and a reason or "Leave out" closes it.
- **AC-25 (refuses)** Given a comparison, when I change what to compare, then the status is "Compare the files" again.
- **AC-26 (allows)** Given two files of 100,000 rows, then the page can still be used while it compares, and "Stop" ends it.

### Using it

- **AC-27 (allows)** Given a comparison, when I choose "Copy summary", then the clipboard has the counts, and no value from the files.
- **AC-28 (allows)** Given a comparison, then "The changes" shows the old and the new value of each change.
- **AC-29 (allows)** Given a comparison, when I choose "Download the changes", then the CSV has every change with its key, and a cell that starts with "=" is safe.
- **AC-30 (edge)** Given over 100 changes, then the first 100 are shown, and the page says how many more there are.
- **AC-31 (allows)** Given everything is in order, then the status is "Ready" and no callout shows.

### Saving

- **AC-32 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same comparison is open.
- **AC-33 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-34 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-35 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-36 (allows)** Given a Ready comparison, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-37 (allows)** Given comparisons with and without columns, when I download CSV, then it has the columns in the listed order, one row for each column, and one row for a comparison without any.
- **AC-38 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-39 (refuses)** Given existing comparisons, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-40 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-41 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two comparisons with the same title.
- **AC-42 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that comparison, and adding it gives the same work.
- **AC-43 (refuses)** Given I have two comparisons, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-44 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-45 (refuses)** Given a CSV with no "comparison" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-46 (edge)** Given a file with one good comparison and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-47 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-48 (refuses)** Given a CSV with text after the last column, then that comparison is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-49 (refuses)** Given pasted text with a note after the columns, when I preview it, then the note is named and is not in any field.
- **AC-50 (refuses)** Given I have just imported three comparisons and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-51 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-52 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-53 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready comparison with no errors.
- **AC-54 (refuses)** Given `SKILL.md`, then it says never to guess what makes a row unique, never to make up a count, and to say when a comparison is too large to do by hand, and to ask for notes without names.
- **AC-55 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-56 (allows)** Given the row is open, when I choose "Download skill", then I get `compare-files.zip`, which holds only `compare-files/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-57 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-58 (allows)** Given only a keyboard, then I can make a comparison, copy it, delete it and bring it back.
- **AC-59 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a comparison, then the page does not scroll sideways.

### Sample comparisons

- **AC-60 (allows)** Given no comparisons, when I choose "See it with sample comparisons", then the tool opens with 15 sample comparisons, some "Ready" and some not, and every status is there.
- **AC-61 (refuses)** Given I have comparisons of my own, when I change or delete a sample, then my own comparisons are unchanged, and "Go to your own comparisons" shows them.

## Out of scope

- Sending comparisons to another tool, or importing another tool's files
- Any AI on the site
- Excel files. They have to be saved as CSV first
- Guessing what makes a row unique
- Columns with another name in the new file. Change the heading in one of the files first
- Dates written in two ways, such as 3/4/2027 and 2027-03-04
- More than two files
- Changing or joining the files

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| What is saved? | The settings and the counts. Never a value from the files. So after a refresh the files have to be opened again to see the changes themselves |
| Why is there a button to compare? | With large files it takes a moment, and the visitor sets the columns first |
| What happens to rows that share a key? | They are left out and counted. The tool can't know which one belongs to which |
| Do spaces around a value count? | No. They can't be seen, and most programs drop them. The page says so |
| Does the download have the full added rows? | No, only their keys. The row is in the new file |
| Can the settings be used again? | Yes. Opening the files of next month keeps the choices |
| Does the summary name values? | No. It can be sent to people who may not see the data. The download has values, and says so |
