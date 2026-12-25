# Spec: Join checker

Tool id: `join-checker`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Says what happens to your rows when you join two tables: whether they repeat, disappear or stay the same, and gives the SQL to prove it. The tool's point of view: most wrong totals come from a join that repeats rows before a sum, a filter that quietly turns a left join into an inner one, and links that can be empty.

## What the visitor can do

1. Create, rename, duplicate and delete joins.
2. Name two tables, what one row is in each, and the columns that link them.
3. Say whether a link can be there twice, and whether it can be empty.
4. See which rows repeat, which disappear and which stay the same.
5. See a sum that counts rows twice, and a filter that undoes a left join.
6. Copy SQL that proves each of these in PostgreSQL, SQL Server or MySQL.
7. Keep something that was flagged, with a reason.
8. See at a glance which joins are ready and what each unready one is missing.
9. Export one join or all of them.
10. Import joins from a CSV file or pasted text.
11. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:join-checker:v1`.

```
{
  "joins": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "database": "postgresql, sqlserver or mysql",
      "left": "string, up to 120 characters",
      "leftRow": "string, up to 120 characters",
      "leftTwice": "empty, no or yes",
      "right": "string, up to 120 characters",
      "rightRow": "string, up to 120 characters",
      "rightTwice": "empty, no or yes",
      "kind": "left or inner",
      "sum": "string, up to 120 characters",
      "filter": "string, up to 300 characters",
      "place": "where or on",
      "keep": "string, up to 200 characters",
      "links": [
        {
          "id": "string, unique within the join",
          "a": "string, up to 120 characters",
          "b": "string, up to 120 characters",
          "aEmpty": "empty, no or yes",
          "bEmpty": "empty, no or yes"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the array is display order. A join holds up to 5 links, for tables that need more than one column to link them.

## Rules

### R1. Status of a join

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | The first or the second table has no name, or one that can't be read (R8) | "Name both tables" |
| 2 | "One row is" is empty for one of them | "Say what one row is" |
| 3 | There are no links | "Add a link" |
| 4 | A link has no column for one of the tables, or one that can't be read | "Name both columns" |
| 5 | It isn't said whether the link can be there twice in one of the tables | "Say if it can repeat" |
| 6 | It isn't said whether a column can be empty | "Say if it can be empty" |
| 7 | The column to add up can't be read (R10) | "Fix the sum" |
| 8 | The filter can't be used (R11) | "Fix the filter" |
| 9 | The sum counts rows more than once (R10), and there is no reason to keep it | "The sum counts twice" |
| 10 | The filter undoes the left join (R11), and there is no reason to keep it | "The filter drops rows" |
| 11 | Rows repeat in both tables (R9), and there is no reason to keep it | "Rows repeat both ways" |
| 12 | A column can be empty in a way that loses rows (R12), and there is no reason to keep it | "Empty links never match" |
| 13 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, the first table comes before the second, and the first link counts.

### R2. Title

New joins are added at the top of the list, titled "Untitled join". A title can't be empty: clearing it gives "Untitled join" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the join is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Name both tables | Which table do you start with? | Go to the first table |
|  | Which table do you join to the first one? | Go to the second table |
|  | The name of the first table can't be used: the name has an open quote. | Go to the first table |
| Say what one row is | What is one row in "customers"? | Go to the first table |
| Add a link | Which column links the two tables? | Add a link |
| Name both columns | Which column of "orders" is in link 1? | Go to link 1 |
| Say if it can repeat | Can two rows of "orders" have the same link? If you're not sure, run the SQL below. | Go to the second table |
| Say if it can be empty | Can the link be empty in "orders"? If you're not sure, run the SQL below. | Go to link 1 |
| Fix the sum | Put a. or b. in front of the column to add up, such as a.amount or b.amount. | Go to the sum |
|  | Name one column to add up, such as a.amount. Put quotes around a name with signs in it. | Go to the sum |
| Fix the filter | Put a. or b. in front of each column in the filter, so it is clear which table it comes from. | Go to the filter |
| The sum counts twice | A row of "orders" appears once for each match in "payments", so a.total is added up more than once. Can you get the other table down to one row for each link first, and then join? | Go to the sum |
| The filter drops rows | The filter on "payments" also drops the rows of "orders" without a match. Did you want to keep those? | Go to the filter |
| Rows repeat both ways | The same link can appear more than once in both tables. Two rows that match three rows become six. Is there another column that links them? | Go to link 1 |
| Empty links never match | Rows of "orders" with an empty link never match. Is that fine? If so, say why under "Keep it because". | Go to link 1 |

### R4. Counts

The bottom bar shows, for the open join: the number of links, and how many findings are open and kept, such as "1 link", "2 to look at" and "0 kept". The findings are those of the last four statuses, each at most once. More links are "2 links". A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The two tables

| Field | Meaning |
|---|---|
| Database | "PostgreSQL", "SQL Server" or "MySQL". A new join has PostgreSQL. It only changes the SQL |
| First table | The one you start with. In the SQL it is `a` |
| One row is | What one row of it stands for, such as "one order" |
| Can two rows have the same link? | "No" or "Yes", for each table. A new join has "Choose". "Yes" when two rows can have the same values in all the columns that link |
| Second table | The one you join to it. In the SQL it is `b` |
| Kind of join | "Left join: keep every row of the first table" or "Inner join: keep only rows with a match". A new join is a left join |

Other joins are not offered. A right join is a left join with the tables the other way around.

### R8. Links and names

Each link has "Column in the first table", "Column in the second table", and "Empty in the first?" and "Empty in the second?", with "No" and "Yes". A new link has "Choose" for those.

Names of tables and columns are read as in the data profile queries: up to 3 parts for a table (2 in MySQL), one for a column, and quotes around a part with a space, a period or a word that SQL uses. In the SQL the tool puts quotes around a name when it needs them. When a name can't be read, the callout says why.

Both tools use the same code for names in `src/lib/`.

### R9. Which rows repeat

| Can two rows have the same link? | What happens |
|---|---|
| In neither | Each row matches at most one row. Nothing repeats |
| Only in the second table | A row of the first table is there once for each match |
| Only in the first table | A row of the second table is there once for each match. The rows of the first table don't repeat |
| In both | Both repeat. This is a finding |

### R10. Adding up

"Column to add up" is optional, and takes a column with its table, such as `a.total` or `b.amount`. A filled one without `a.` or `b.`, or with a name that can't be read, has to be fixed.

The sum counts rows more than once when the rows of its table can repeat (R9): `a.` when the link can be there twice in the second table, and `b.` when it can be there twice in the first.

### R11. The filter

"Filter" is optional, and is written in SQL, such as `b.status = 'paid'`. "Where it goes" is "In WHERE, after the join" or "In ON, as part of the join". A new join has WHERE.

- It needs `a.` or `b.` in front of its columns. A filter without either of them has to be fixed, and so does one where a name without them is compared, such as `a.x = 1 and status = 2`. That last check is left out when there is a "select" in the filter. Text between single quotes doesn't count, and a name in quotes, such as `a."x;y"`, counts as one name.
- The filter undoes a left join when it is in WHERE and a part of it has `b.` in it, because a row without a match has nothing in the columns of `b`. The parts are what stands between "and". A part is fine when it can be true for such a row: with "b.column is null" in it and no "not" in front, or with "coalesce(", "ifnull(", "isnull(", "nvl(" or "is distinct from". So `b.status = 'paid' and b.deleted_at is null` undoes the join, and `b.status = 'paid' or b.id is null` doesn't.
- The filter is put in the SQL as it was typed, on one line. It can't have a semicolon, `--`, `/*` or, in MySQL, `#` outside quotes: then it has to be fixed, and the callout says "Take any ; and comments out of the filter." With an open quote it says "The filter has an open quote. Put a ' at the end of the text." or "The filter has an open quote. Close it at the end of the name." When the parentheses don't fit, it says "Check the filter. Each ( needs a )."

### R12. Empty links

Empty means NULL. An empty value never matches anything, not even another empty one. Blank text does match other blank text, and a line above the links says so. So a row with an empty link has no match.

- For a left join it is a finding when the column in the first table can be empty: those rows stay, but nothing is ever found for them. An empty link in the second table loses only rows that a left join leaves out anyway.
- For an inner join it is a finding when the column in either table can be empty: those rows disappear.

### R13. What happens to the rows

When both tables have a name and it is said whether the link can be there twice in each, "What happens to the rows" is a table with these rows, as far as they apply. The words "first" and "second" are replaced by the names of the tables.

| Row | Left join | Inner join |
|---|---|---|
| Rows of the first table with one match | Stay the same | Stay the same |
| Rows of the first table with more than one match, when the link can be there twice in the second | Repeat, once for each match | Repeat, once for each match |
| Rows of the first table without a match | Stay, with nothing from the second. With a filter that undoes the join: Disappear, because of the filter | Disappear |
| Rows of the first table with an empty link, when it can be empty | Stay, with nothing from the second. With such a filter: Disappear, because of the filter | Disappear |
| Rows of the second table without a match | Disappear | Disappear |
| Rows of the second table with more than one match, when the link can be there twice in the first | Repeat, once for each match | Repeat, once for each match |

With a filter there is one more row. When the filter is in WHERE, or in ON of an inner join: "Rows that don't fit the filter", with "Disappear, because of the filter". When it is in ON of a left join: "Matches that don't fit the filter", with "Don't count as a match".

When both tables have the same name, they are called "employees (a)" and "employees (b)", also in the callout and under "What was found".

Above it is one line that sums it up. Rows can also disappear because of the filter: "Rows of orders can repeat.", "Rows of orders can disappear.", "Rows of orders can repeat and can disappear." or "Rows of orders stay the same: each one appears once."

### R14. What was found

Under that, "What was found" has a line for each finding.

| Finding | Line |
|---|---|
| The sum counts twice | "a.total is added up once for each match, so the total is too high. Add up payments first, so there is one row for each link, and then join." |
| The filter drops rows | "The filter is in WHERE, so rows of orders without a match disappear. Put it in ON to keep them." With `a.` in the filter too: "Put only the part with b. in ON to keep them." |
| Rows repeat both ways | "The same link can appear more than once in both tables. Two rows that match three rows become six." |
| Empty links | "Rows of orders with an empty link never match." With both tables for an inner join when both can be empty |

- "Keep it because" under it takes a reason in the visitor's own words, and closes all findings of this join. They still show, with "Kept: " and the reason. It doesn't stand in for something that is missing.
- When nothing is found, it says "No problems found. Run the SQL below to check that your answers are right."
- While the first eight statuses are not settled, the findings that can be told already show. While there are none, the part is not shown.

### R15. The SQL

When the names of both tables and of all links can be read, "SQL to prove it" shows the first four of these queries, so they can help to find the answers. The others are there when the first eight statuses are settled. Each has a line that says what it should give. For a question without an answer that is "If it gives rows, choose Yes. If it gives none, choose No." Each has a "Copy" button, and "Copy all SQL" copies them all with those lines as comments.

| Query | Shows | It should give |
|---|---|---|
| Can two rows have the same link in the second table? | The links that are there more than once, with how often | "Should give no rows, because you said no." or "Should give some rows, because you said yes." |
| Can two rows have the same link in the first table? | The same for the first | The same |
| Is the link ever empty? | How many rows of each table have an empty link | "Should give 0 for each one you said can't be empty." |
| How many rows have no match? | How many rows of the first table have no match, and how many of the second | "These rows disappear, or stay with nothing beside them." |
| How many rows before and after? | The number of rows of the first table, and of the join | "Should give the same number twice, if every row stays and none repeats." |
| Is the sum still right? Only with a column to add up | The sum in its own table, and after the join | "Should give the same number twice, if no row repeats or disappears." |
| The join itself | The join, with the filter and, with a column to add up, its sum | "This is the join as you described it." |

- Every query only reads. Lists are cut to the first 100 rows.
- With more than one link, the empty ones are counted for each column.
- A filter that is only about the first table, and drops rows, is also in the number of rows and the sum before the join, when those are of the first table. So both numbers are about the same rows.
- When rows can both repeat and disappear, equal numbers prove nothing. Then the line also says "Rows that repeat and rows that disappear can cancel each other out."
- The filter is in the last two queries and in the number of rows after the join.
- Under it, always: "Run these in your own database. The site never sees your data. The SQL for SQL Server has not been tested on a real database."

### R16. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R17. Sample joins

- A "See it with sample joins" button on the empty state opens `/tools/join-checker/sample`: the same tool with 14 invented joins, some ready and some with something missing.
- A line at the top of that page says "These are sample joins. Change anything you like. Your own joins are kept separately.", with a "Go to your own joins" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's joins.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample joins" puts them all back.

## Import

### R18. Import

- An "Import joins" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a join already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each join found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 joins" (the real number).
- CSV: column names may be in any order and any letter case. Required column: join. Ignored, because the tool works them out: rows, found, missing.
- Rows with the same "join number" belong together. Without that column, neighboring rows with the same title become one join.
- Rows without a link give a join without links.
- Dropdowns are read in any letter case, by their words or by a short one: "left" and "inner", "where" and "on", "yes" and "no". Empty means what a new join has. Anything else is a problem, and the message says what it can be.
- The fields of the join are on each of its rows in the CSV. They can't differ from row to row.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new join. Code block marks around the text are ignored. Text that is not part of a join is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That join is listed as not imported, with the part that is too long. So is one with more links than fit.
- Imported joins get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported join is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R19. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to check a join the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a check of a join." | Downloads `check-join.zip` |

- Both come from one file, `src/tools/join-checker/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `check-join/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open join | The layout below |
| Download CSV | All joins | `joins.csv`. One row for each link, and one for a join without any. Columns: join, database, first table, one row of the first is, same link twice in the first, second table, one row of the second is, same link twice in the second, kind of join, column to add up, filter, where it goes, keep it because, row, column in the first table, column in the second table, empty in the first, empty in the second, rows, found, missing, join number |
| Download backup | All joins | The saved JSON, as a file |
| Restore backup | All joins | Reads a backup file. Asks before replacing existing work |

"rows" is the line that sums it up (R13). "found" holds `The sum counts twice`, `The filter drops rows`, `Rows repeat both ways` and `Empty links never match`, with "; " between them. "missing" is the status of the join, or empty when it is Ready.

```
## Orders with their customer

- **Database:** PostgreSQL
- **First table:** orders
- **One row of the first is:** One order
- **Same link twice in the first:** Yes
- **Second table:** customers
- **One row of the second is:** One customer
- **Same link twice in the second:** No
- **Kind of join:** Left join
- **Column to add up:** a.total
- **Where it goes:** WHERE
- **Rows:** Rows of orders stay the same: each one appears once.

| Column in the first table | Column in the second table | Empty in the first | Empty in the second |
| --- | --- | --- | --- |
| customer\_id | id | No | No |
```

An unfinished join exports too. Fields without text are left out. Empty cells stay empty. An empty one says "No links yet."

"Kind of join" is `Left join` or `Inner join`, and "where it goes" is `WHERE` or `ON`.

## Screens

Three columns as in `DESIGN.md`: tool list, "Your joins" with a New join button, and the editor.

- **Empty state:** "What does this join do to your rows?", then "Name two tables and what links them. The tool says which rows repeat, which disappear and which stay the same, and gives you the SQL to prove it.", with "Start your first join", "See it with sample joins", "Import joins" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, "The tables", "The links" with "Add a link" and "Add several at once", "The sum and the filter", then "What happens to the rows", then "What was found", then "SQL to prove it", then "Duplicate join", "Delete join" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a join shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the join open, and a new visit starts at the list.

## Acceptance criteria

### Joins

- **AC-1 (allows)** Given no joins, when I choose "Start your first join", then a new join called "Untitled join" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a join, when I choose "New join", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a join, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a join, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled join" again.
- **AC-6 (allows)** Given a join, when I choose "Add a link", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a join with three links, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a join with 5 links, then no more can be added, and the tool says so.

### The tables and the links

- **AC-11 (refuses)** Given a table name with an open quote, then the status is "Name both tables" and the callout says why.
- **AC-12 (refuses)** Given two tables and nothing under "One row is", then the status is "Say what one row is".
- **AC-13 (refuses)** Given a link with both columns, then the tool asks whether it can be there twice in each table, and whether it can be empty.
- **AC-14 (allows)** Given two links, then every query uses both columns.

### What happens to the rows

- **AC-15 (allows)** Given the link can be there twice in the second table, then rows of the first table repeat. Given only in the first, then they don't.
- **AC-16 (allows)** Given an inner join, then rows of the first table without a match disappear. Given a left join, then they stay.
- **AC-17 (allows)** Given a left join and a link that can be there twice in neither table, then the line says that each row is there once.

### What was found

- **AC-18 (refuses)** Given a.total and a link that can be there twice in the second table, then the status is "The sum counts twice". Given b.amount, then it is not.
- **AC-19 (refuses)** Given a left join and the filter b.status = 'paid' in WHERE, then the status is "The filter drops rows". Given the same filter in ON, or "b.status is null", then it is not.
- **AC-20 (refuses)** Given a filter without a. or b., then the status is "Fix the filter".
- **AC-21 (refuses)** Given a link that can be there twice in both tables, then the status is "Rows repeat both ways".
- **AC-22 (refuses)** Given a left join and an empty link in the first table, then the status is "Empty links never match". Given it can only be empty in the second, then it is not. Given an inner join, then it is.
- **AC-23 (allows)** Given findings, when I give a reason under "Keep it because", then they no longer count, and they still show with the reason. Then the status is "Ready", no callout shows, and the bottom bar shows "0 to look at".

### The SQL

- **AC-24 (allows)** Given a ready join, when I choose "Copy" on a query, then the clipboard holds that query. "Copy all SQL" copies all of them.
- **AC-25 (allows)** Given small tables in a real PostgreSQL that repeat, lose and keep rows, when the queries run on them, then each gives the numbers counted by hand.
- **AC-26 (edge)** Given a table called "order" and a column with a space, then the queries still run in PostgreSQL.
- **AC-27 (allows)** Given SQL Server or MySQL, then names have that database's quotes, and a line says that the SQL for SQL Server has not been tested on a real database. The product owner ran the queries for MySQL by hand on MySQL 8.0, and they gave the right results.
- **AC-28 (refuses)** Given a table or a link has no name, then no SQL shows. Given only an answer is missing, then the queries that find it show, and the join itself doesn't.

### Saving

- **AC-29 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same join is open.
- **AC-30 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-31 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-32 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-33 (allows)** Given a Ready join, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-34 (allows)** Given joins with and without links, when I download CSV, then it has the columns in the listed order, one row for each link, and one row for a join without any.
- **AC-35 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-36 (refuses)** Given existing joins, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-37 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-38 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two joins with the same title.
- **AC-39 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that join, and adding it gives the same work.
- **AC-40 (refuses)** Given I have two joins, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-41 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-42 (refuses)** Given a CSV with no "join" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-43 (edge)** Given a file with one good join and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-44 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-45 (refuses)** Given a CSV with text after the last column, then that join is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-46 (refuses)** Given pasted text with a note after the links, when I preview it, then the note is named and is not in any field.
- **AC-47 (refuses)** Given I have just imported three joins and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-48 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-49 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-50 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready join with no errors.
- **AC-51 (refuses)** Given `SKILL.md`, then it says to ask what one row is in each table before writing SQL, never to guess whether a link can repeat or be empty, and to say that rows can repeat before a sum, and to ask for notes without names.
- **AC-52 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-53 (allows)** Given the row is open, when I choose "Download skill", then I get `check-join.zip`, which holds only `check-join/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-54 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-55 (allows)** Given only a keyboard, then I can make a join, copy it, delete it and bring it back.
- **AC-56 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a join, then the page does not scroll sideways.

### Sample joins

- **AC-57 (allows)** Given no joins, when I choose "See it with sample joins", then the tool opens with 14 sample joins, some "Ready" and some not, and every status is there.
- **AC-58 (refuses)** Given I have joins of my own, when I change or delete a sample, then my own joins are unchanged, and "Go to your own joins" shows them.

## Out of scope

- Sending joins to another tool, or importing another tool's files
- Any AI on the site
- Checks on one table on its own. The data profile queries do that
- More than two tables. Check them two at a time
- Right, full and cross joins
- Reading your database, or running the SQL
- Knowing whether your answers about the tables are true. That is what the SQL is for

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| Which joins are there? | Left and inner. A right join is a left join with the tables turned around, and the other two are rare in reports |
| How does the tool know which table a column is from? | By `a.` and `b.`, as in the SQL. There is no guessing |
| Is an empty link in a left join a finding? | Yes, when it is in the first table. The rows stay, but look as if they had no match |
| One reason for each finding, or one for the join? | One for the join |
| Does the tool offer a corrected query? | It says in words what to do, such as adding up first. A rewritten query would need more questions |
| Which databases? | The same three as the data profile queries. A test runs the SQL for PostgreSQL. The product owner ran the SQL for MySQL by hand on MySQL 8.0. The SQL for SQL Server never ran |
| Is there a safe way to compare text of two kinds? | Not here. When the two columns have different types, the database says so |
