# Spec: Category cleaner

Tool id: `category-cleaner`
Status: approved 2026-12-26

## Purpose

Groups the spellings of the same thing in one column, such as "NY", "ny" and "New York". It makes a lookup table, and the SQL to use it. The tool's point of view: a computer can see that two spellings look alike, and only a person knows if they are the same thing. So it suggests, and never groups anything by itself. The data stays as it is: the groups go next to it.

## What the visitor can do

1. Create, rename, duplicate and delete cleanups.
2. Open a CSV file and pick the column, or paste a column.
3. See each different spelling, and how often it is there.
4. Get suggestions for spellings that differ in case, spaces, marks, accents or one typing mistake.
5. Group other spellings by hand, such as "NY" and "New York".
6. See spellings that are in no group, and two groups with the same name.
7. Download the lookup table, and copy the SQL.
8. See at a glance which cleanups are ready and what each unready one is missing.
9. Export one cleanup or all of them.
10. Import cleanups from a CSV file or pasted text.
11. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:category-cleaner:v1`.

```
{
  "cleanups": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "table": "string, up to 200 characters",
      "column": "string, up to 200 characters",
      "database": "postgresql, sqlserver or mysql",
      "twins": "string, up to 200 characters",
      "file": "string, up to 400 characters",
      "spellings": [
        {
          "id": "string, unique within the cleanup",
          "spelling": "string, up to 200 characters",
          "count": "string, up to 9 characters",
          "group": "string, up to 200 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

The rows of a file are never saved. Only the different spellings of the chosen column, how often each is there, and the groups are.

## Rules

### R1. Status of a cleanup

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | There are no spellings | "Add a column" |
| 2 | A row has no spelling | "Fill in every spelling" |
| 3 | A spelling is there twice, exactly the same | "Remove a double spelling" |
| 4 | There is a suggestion (R9) | "Look at a suggestion" |
| 5 | A spelling has no group | "Put every spelling in a group" |
| 6 | Two groups have the same name, apart from letter case, spaces, marks or accents, and there is no reason under "Why both names can stay". Two groups that each hold only the spelling they are named after don't count: the visitor kept those apart | "Look at two group names" |
| 7 | "Table" or "Column" has something in it that can't be a name in SQL | "Check the names for the SQL" |
| 8 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, the first spelling with the problem counts.

### R2. Title

New cleanups are added at the top of the list, titled "Untitled cleanup". A title can't be empty: clearing it gives "Untitled cleanup" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one callout, in the bottom bar, naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the cleanup is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Add a column | Which column has many spellings of the same thing? Open a CSV file, or paste the column below. It stays on this device. | Open a CSV file |
| Fill in every spelling | Spelling 4 is empty. Fill it in, or delete it. | Go to spelling 4 |
| Remove a double spelling | Spelling 5, "ny", is the same as spelling 2. Delete one of them. | Go to spelling 5 |
| Look at a suggestion | "New York" and 2 other spellings look like the same thing. Are they? | Go to the suggestions |
|  | "New York" and "new york" look like the same thing. Are they? | Go to the suggestions |
| Put every spelling in a group | 3 spellings aren't in a group yet. The first is "NYC". Group it with others, or keep it as it is. | Go to spelling 7 |
|  | 1 spelling isn't in a group yet: "NYC". Add it to a group, or keep it as it is. | Go to spelling 7 |
| Look at two group names | Two groups have almost the same name: "New York" and "new york". Give them one name. If they are two things, say why under "Why both names can stay". | Go to spelling 8 |
| Check the names for the SQL | "shop..orders" can't be the name of a table: the name has an empty part. Fix it, or leave it empty. | Go to "Table" |
|  | "a.b" can't be the name of a column: a column name with a period in it needs quotes around it. Fix it, or leave it empty. | Go to "Column" |

### R4. Counts

The bottom bar shows, for the open cleanup: the number of spellings ("23 spellings"), the number of groups ("5 groups"), and how many spellings are in no group ("3 in no group"). One is written as "1 spelling" and "1 group". A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The parts of a cleanup

"The spellings" is a table with:

- "Spelling": the text as it is in the data.
- "How often": how many times it is there. Optional.
- "Group": the name that all spellings of this thing get. Two spellings with exactly the same text under "Group" are in one group. Spaces around it don't count.

"Names for the SQL" has:

| Field | What it is for |
|---|---|
| Table | Optional, such as shop.orders |
| Column | Optional, such as city. Opening a file fills in the heading |
| Database | "PostgreSQL", "SQL Server" or "MySQL". A new cleanup has "PostgreSQL" |
| Why both names can stay | Optional. For two groups with almost the same name |

In a callout, a spelling and a name are cut at 60 characters, with "..." behind them.

### R8. Adding a column

While there are no spellings, there are two ways to add a column:

- "The file" has a button "Open a CSV file". It takes any CSV file of up to 10 MB and 100,000 rows, and reads it on the device, a bit at a time, with a "Stop" button. The messages for a file that can't be used are those of the backlog health check. Then a dropdown "Column to clean" has the headings of the file. A column without a heading is called "Column 3". Nothing is chosen yet, unless there is only one. "Use this column" adds the spellings. Without a choice it says "Choose the column to clean." For a column with only empty cells it says "This column has nothing in it. Choose another one, or open another file." "Open another file" starts over.
- "Or paste a column" has a box "One value on each line, without the heading", and a button "Use these values". Without any text it says "Paste a column first." Quotes that a spreadsheet puts around a cell with a line break in it are taken off. With more than one column it says "This is more than one column. Copy only the one to clean." More than 100,000 lines are refused: "This is over 100,000 lines. Nothing was added." After pasting more than 1,000 lines, the box makes way for a line such as "41,200 lines pasted.", with a button "Paste something else". Chrome can freeze with that much text in a box.

Then:

- Each different value becomes one spelling, with how often it is there. The most common one comes first. With the same count, the one that was there first.
- Spaces at the start and the end don't count, and a line break in a cell is a space. Anything else that differs makes another spelling, also letter case.
- Empty cells are left out. Values over 200 characters are left out too.
- The 500 most common spellings are kept.
- An untitled cleanup gets the heading of the column as its title. The heading also goes under "Column", in double quotes when it isn't a plain name (R12). A heading over 80 characters is cut in the title, and one over 190 isn't filled in under "Column". Pasted values fill in neither.
- "The file" then says what was read: "Read from orders.csv, column city: 412 rows, 23 spellings." For pasted values it is "Pasted: 412 rows, 23 spellings." When they are there, it goes on: "5 empty cells were left out." "2 values over 200 characters were left out." "Only the 500 most common of 1,204 spellings are here. If this column isn't a list of categories, choose another one in a new cleanup." The names of the file and the column are cut at 60 characters. A column without a heading fills in nothing under "Column".
- The focus goes to the first suggestion. Without one, it goes to the first spelling without a group.
- One is written as "1 row", "1 spelling", "1 empty cell was left out." and "1 value over 200 characters was left out."
- Under the button: "Your file is never saved. This tool only keeps the names of the file and the column, the different spellings, how often each one appears, and your groups."

### R9. Suggestions

The tool compares only spellings that are in no group yet, with each other and with the groups that are there. Two spellings look alike when one of these is true:

1. **The same letters.** They are the same without letter case, accents on Latin and Greek letters, spaces and marks. "&" counts as "and". Some marks do count, because they make something else of it: "+" and "#" (C, C++ and C#), "<", ">", "=", "≤", "≥", "~", "%", "$", "€", "£", "¥", a "-" at the very end or before a number (A and A-, -5 and 5), and what stands between two digits (1.5, 1-5 and 15). A spelling with only marks is compared as it is.
2. **One typing mistake.** One letter is added, missing or different, or two letters next to each other are swapped. Both have 5 letters or digits or more, and the same digits and marks in the same order. When both have the same number of words, the word that differs has 4 letters or more in both. So "Product A" and "Product B" don't look alike, and neither do "Order 1" and "Order 2".

A suggestion is made like this:

- The spellings without a group are taken from the most common to the least common. Without a good number, "How often" counts as 0. With the same count, the order of the table counts.
- Each one goes to the first group that is there with a spelling, or a name, that has the same letters. Without one, to the first group with one typing mistake.
- Otherwise it goes to an earlier spelling that started a suggestion, also first by the same letters and then by one typing mistake. Without one, it starts its own.
- A suggestion for a new group needs two spellings or more, and gets the name of the first one, which is the most common. One for a group that is there needs one.

So a spelling is in one suggestion at most, and each one looks like the first of its suggestion, and not only like the one before it.

### R10. Answering a suggestion

"Suggestions" shows them while there are any, first those with the most rows of data together. Each has:

- The spellings, with how often each is there: "New York (120)", "new york (14)". Without a number there are no brackets.
- Why: "The same letters. Only capitals, spaces, accents or marks differ." Or, when at least one has a typing mistake: "Almost the same letters. Look closely, because they could be different things."
- "Group as New York": puts all of them in that group.
- "Keep apart": gives each its own group, with its own spelling as the name. They aren't suggested again. When that is the name of the very group it is kept apart from, " (2)" goes behind it.

The first 20 are shown, and then "And 14 more after these."

Undo takes back the last of these, whole. The same goes for grouping by hand and for adding a column.

When two suggestions or more only have the same letters, "Group all with the same letters" does all of those at once.

### R11. Grouping by hand

"In no group yet" shows while a spelling has no group. It has:

- A field "Find a spelling", when there are more than 10. It shows the ones that have that text in them, in any letter case.
- A checkbox for each spelling, with how often it is there. The first 100 are shown, and then "And 140 more. Use the search to find them."
- A field "Name of the group", with the names of the groups that are there as suggestions while typing. When it is empty, the group gets the most common of the chosen spellings as its name.
- "Group the chosen ones". Without any it says "Choose at least one spelling."
- "Keep the rest as they are": gives every spelling without a group its own spelling as its group, also the ones that aren't shown. Those in a suggestion still need an answer. When there are no others, it says "Each of these is in a suggestion. Answer those first."

Every group can also be typed or changed in the table. A name is cut at 200 characters.

### R12. The groups and the lookup table

When a spelling has a group, "The groups" shows a table: "Group", "Spellings" and "How often", first the group with the most rows of data. The spellings are in the order of the table, with ", " between them. "How often" is empty when none of them has a good number.

"Download lookup table" gives a CSV file with two columns, "spelling" and "group", and a row for each spelling with a group. The file is called "lookup-table.csv". It protects against formulas, the way the other CSV files do. When that changes a cell, a line says so: "In the file, a cell that starts with =, +, - or @ gets an apostrophe in front, so that a spreadsheet doesn't take it for a formula."

### R13. The SQL

When a spelling has a group, "The SQL" shows it, with "Copy SQL". For PostgreSQL:

```
CREATE TABLE city_groups (
  spelling VARCHAR(200) PRIMARY KEY,
  group_name VARCHAR(200) NOT NULL
);

INSERT INTO city_groups (spelling, group_name) VALUES
  ('New York', 'New York'),
  ('NY', 'New York'),
  ('O''Fallon', 'O''Fallon');

SELECT
  t.*,
  COALESCE(g.group_name, t.city) AS city_group
FROM shop.orders AS t
LEFT JOIN city_groups AS g
  ON g.spelling = TRIM(t.city);
```

- Without a name, it uses your_table and your_column, and says "Fill in "Table" and "Column" above, and the SQL will use your names."
- A name is read and written as in the join checker (R8 there): it gets quotes when it needs them. The new names are the column with "_groups" and with "_group" behind it.
- A single quote in a text is written twice. For MySQL, a backslash is too.
- For SQL Server, the texts are written as N'New York', the columns are NVARCHAR, "spelling" has COLLATE Latin1_General_100_BIN2 behind its type, and so do "group_name", TRIM(t.city) and the t.city inside COALESCE. For MySQL, "spelling" and "group_name" have CHARACTER SET utf8mb4 COLLATE utf8mb4_bin behind their types, and the column is read as CONVERT(TRIM(t.city) USING utf8mb4) COLLATE utf8mb4_bin, and inside COALESCE without the TRIM. Without that, those databases can see "ny" and "NY" as the same.
- A spelling without a group isn't in it. It keeps its own spelling in the result. A double spelling is there once, the first time.
- Under it: "Try it on a copy first. Values with a tab, a line break or an unusual space in them won't match, so they stay as they are." For SQL Server also: "We haven't tested this SQL on a real SQL Server database."

### R14. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R15. Sample cleanups

- A "See it with sample cleanups" button on the empty state opens `/tools/category-cleaner/sample`: the same tool with 15 invented cleanups, some ready and some with something missing.
- A line at the top of that page says "These are sample cleanups. Change anything you like. Your own cleanups are kept separately.", with a "Go to your own cleanups" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's cleanups.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample cleanups" puts them all back.

## Import

### R16. Import

- An "Import cleanups" button sits in the menu above the items and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a cleanup already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each cleanup found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 cleanups" (the real number).
- CSV: column names may be in any order and any letter case. Required column: cleanup. Ignored, because the tool works them out: missing.
- Rows with the same "cleanup number" belong together. Without that column, neighboring rows with the same title become one cleanup.
- "database" may be the name in any letter case, or also postgresql, sqlserver or mysql. An empty one is PostgreSQL.
- An empty group is no group yet.
- Names for the SQL are on each row of the cleanup in the CSV. They can't differ from row to row.
- This is for cleanups from this tool. The box says so, and points to "Open a CSV file" for any other file.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new cleanup. Code block marks around the text are ignored. Text that is not part of a cleanup is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That cleanup is listed as not imported, with the part that is too long. So is one with more spellings than fit.
- Imported cleanups get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported cleanup is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R17. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to clean up a column the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a cleanup." | Downloads `clean-categories.zip` |

- Both come from one file, `src/tools/category-cleaner/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `clean-categories/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open cleanup | The layout below |
| Download CSV | All cleanups | `cleanups.csv`. One row for each spelling, and one for a cleanup without any. Columns: cleanup, table, column, database, why both names can stay, read from, row, spelling, how often, group, missing, cleanup number |
| Download backup | All cleanups | The saved JSON, as a file |
| Restore backup | All cleanups | Reads a backup file. Asks before replacing existing work |

"missing" is the status of the cleanup, or empty when it is Ready.

"Copy as Markdown" and "Download CSV" are for keeping the work, and can be imported. "Download lookup table" and "Copy SQL" are for using it.

```
## Cities

- **Table:** shop.orders
- **Column:** city
- **Database:** PostgreSQL

| Spelling | How often | Group |
| --- | --- | --- |
| New York | 120 | New York |
| NY | 41 | New York |
| new york | 14 | New York |
| Boston | 88 | Boston |
| Bostn | 2 | Boston |
```

An unfinished cleanup exports too. Fields without text are left out. Empty cells stay empty. An empty one says "No spellings yet."

## Screens

Two parts as in `DESIGN.md`: a sidebar with the tool list and "Your cleanups" with a New cleanup button, and the editor.

- **Empty state:** "Six ways to write New York", then "Open a CSV file and pick a column, or paste one. The tool lists every spelling, and suggests which ones might be the same thing. You decide. Then you get a lookup table, with each spelling next to its group, and the SQL to use it. Your file is never saved.", with "Start your first cleanup", "See it with sample cleanups", "Import cleanups" and "Restore backup".
- **Editor:** title, with "Export" and a menu with "Duplicate cleanup" and "Delete cleanup" beside it, then "The file" and "Or paste a column" while there are no spellings, or only "The file" with what was read, then "Suggestions", "In no group yet", "The spellings" with "Add a spelling" and "Add several at once", "Names for the SQL" with its fields, "The groups", "The SQL", then the agent instructions. The callout and the counts are in the bottom bar.
- **Under 700px:** the list is the first screen. Opening a cleanup shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the cleanup open, and a new visit starts at the list.

## Acceptance criteria

### Cleanups

- **AC-1 (allows)** Given no cleanups, when I choose "Start your first cleanup", then a new cleanup called "Untitled cleanup" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a cleanup, when I choose "New cleanup", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a cleanup, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a cleanup, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled cleanup" again.
- **AC-6 (allows)** Given a cleanup, when I choose "Add a spelling", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a cleanup with three spellings, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a cleanup with 500 spellings, then no more can be added, and the tool says so.

### Adding a column

- **AC-11 (allows)** Given a CSV file, when I open it and choose a column, then each different value is a spelling with how often it is there, the most common one first, and "Column" has the heading.
- **AC-12 (allows)** Given a column copied from a spreadsheet, when I paste it and choose "Use these values", then its spellings are added in the same way.
- **AC-13 (refuses)** Given no column is chosen, then it says "Choose the column to clean." Given nothing pasted, then it says "Paste a column first." Nothing is added.
- **AC-14 (edge)** Given "NY", " NY " and "ny", then there are two spellings, and "NY" is there twice.
- **AC-15 (edge)** Given a file with empty cells and 501 different values, then the page says how many cells were left out, and that only the 500 most common are here.
- **AC-16 (refuses)** Given a file was read, when I look in what the browser saved, then the other columns of the file are not in it.

### Suggestions

- **AC-17 (allows)** Given "New York", "new york" and "New-York", then they are one suggestion, with the most common one as its name.
- **AC-18 (allows)** Given "Boston" and "Bostn", then they are suggested with a line that says to look closely.
- **AC-19 (refuses)** Given "Product A" and "Product B", or "Order 1" and "Order 2", then nothing is suggested.
- **AC-20 (refuses)** Given a suggestion, then no spelling has a group until I choose one of its buttons.
- **AC-21 (allows)** Given a suggestion, when I choose "Keep apart", then each spelling is its own group, and they are not suggested again.
- **AC-22 (allows)** Given a group with "Boston" in it, when a spelling "boston" has no group, then the suggestion is to add it to that group.
- **AC-23 (allows)** Given two suggestions with the same letters and one with a typing mistake, when I choose "Group all with the same letters", then the first two are grouped, and the last one is still there.

### Grouping by hand

- **AC-24 (allows)** Given "NY" and "New York", when I choose both and "Group the chosen ones", then they are in one group with the name of the most common one.
- **AC-25 (allows)** Given chosen spellings and a name, then the group gets that name. Given none is chosen, then it says "Choose at least one spelling."
- **AC-26 (allows)** Given spellings without a group, when I choose "Keep the rest as they are", then each one is its own group.
- **AC-27 (refuses)** Given a spelling without a group, then the status is "Put every spelling in a group", and the callout names it.
- **AC-28 (refuses)** Given the groups "New York" and "new york", then the status is "Look at two group names", and a reason closes it.
- **AC-29 (refuses)** Given a spelling that is there twice, then the status is "Remove a double spelling". Given an empty one, then it is "Fill in every spelling".

### Using it

- **AC-30 (allows)** Given groups, then "The groups" shows each with its spellings and how often they are there together.
- **AC-31 (allows)** Given groups, when I choose "Download lookup table", then the CSV has "spelling" and "group", and a cell that starts with "=" is safe.
- **AC-32 (allows)** Given groups, when I choose "Copy SQL" and run it on PostgreSQL, then every row has the group of its spelling, and a value that isn't in the lookup table stays as it is.
- **AC-33 (edge)** Given a spelling with a single quote, then the SQL still runs, and nothing in a spelling can end the text.
- **AC-34 (allows)** Given SQL Server or MySQL, then the SQL has that database's quotes and rules for comparing. For SQL Server, a line says that it has not been tried there.
- **AC-35 (refuses)** Given a name that can't be read, then the status is "Check the names for the SQL". Given no names, then the SQL has your_table and your_column, and says so.
- **AC-36 (allows)** Given everything is grouped, then the status is "Ready", no callout shows, and the bottom bar shows "0 in no group".

### Saving

- **AC-37 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same cleanup is open.
- **AC-38 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-39 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-40 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-41 (allows)** Given a Ready cleanup, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-42 (allows)** Given cleanups with and without spellings, when I download CSV, then it has the columns in the listed order, one row for each spelling, and one row for a cleanup without any.
- **AC-43 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-44 (refuses)** Given existing cleanups, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-45 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-46 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two cleanups with the same title.
- **AC-47 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that cleanup, and adding it gives the same work.
- **AC-48 (refuses)** Given I have two cleanups, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-49 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-50 (refuses)** Given a CSV with no "cleanup" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-51 (edge)** Given a file with one good cleanup and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-52 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-53 (refuses)** Given a CSV with text after the last column, then that cleanup is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-54 (refuses)** Given pasted text with a note after the spellings, when I preview it, then the note is named and is not in any field.
- **AC-55 (refuses)** Given I have just imported three cleanups and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-56 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-57 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-58 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready cleanup with no errors.
- **AC-59 (refuses)** Given `SKILL.md`, then it says never to group spellings without the visitor's yes when it isn't sure, never to change or drop a spelling, and to ask for the different values and not for whole rows, and to ask for notes without names.
- **AC-60 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-61 (allows)** Given the row is open, when I choose "Download skill", then I get `clean-categories.zip`, which holds only `clean-categories/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-62 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-63 (allows)** Given only a keyboard, then I can make a cleanup, copy it, delete it and bring it back.
- **AC-64 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a cleanup, then the page does not scroll sideways.

### Sample cleanups

- **AC-65 (allows)** Given no cleanups, when I choose "See it with sample cleanups", then the tool opens with 15 sample cleanups, some "Ready" and some not, and every status is there.
- **AC-66 (refuses)** Given I have cleanups of my own, when I change or delete a sample, then my own cleanups are unchanged, and "Go to your own cleanups" shows them.

## Out of scope

- Sending cleanups to another tool, or importing another tool's files
- Any AI on the site
- Knowing what "NY" stands for. That is done by hand
- Changing your file, or giving back a changed copy
- Two columns at once, such as city and state
- Numbers and dates
- Reading your database, or running the SQL

## Decisions

Chosen as the simplest option that fits `PRODUCT.md`. The product owner confirmed them on 2026-12-26.

| Question | Choice |
|---|---|
| Is anything grouped by itself? | No. Not even spellings with the same letters. "Group all with the same letters" takes one press |
| What is kept from the file? | The different spellings of one column, how often each is there, and the name of the file. Never the rows |
| How different can two spellings be? | One typing mistake, in words of 5 letters or more. Two mistakes would also match "North Korea" and "South Korea" |
| How many spellings? | Up to 500. A column with more is hardly a list of categories. The most common ones are kept, and the page says so |
| Does the SQL change the data? | No. It makes a table next to it and joins it. The original spelling stays |
| What about spaces around a value? | They don't count, and the SQL takes them off before it compares |
| Which databases? | The same three as the join checker. A test runs the SQL on PostgreSQL. The product owner ran it by hand on MySQL 8.0. The SQL for SQL Server never ran |
