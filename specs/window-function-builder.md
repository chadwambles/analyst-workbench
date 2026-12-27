# Spec: Window function builder

Tool id: `window-function-builder`
Status: approved 2026-12-26

## Purpose

Writes the SQL for a running total, a rank, the row before, a moving average or a share of the total, and shows on a few made-up rows what it returns. In SQL these are called window functions. The tool's point of view: the SQL is easy to copy and easy to get wrong, because nobody asks three things: in what order, when does it start again, and what happens to rows that are alike. An order that leaves rows to chance gives another answer tomorrow.

## What the visitor can do

1. Create, rename, duplicate and delete queries.
2. Say what you want in plain words.
3. Say in what order, and what to start again for.
4. Say what happens when two rows are alike.
5. Read what the query does in plain words.
6. See a small example of what it returns.
7. Copy the SQL for PostgreSQL, SQL Server or MySQL.
8. See at a glance which queries are ready and what each unready one is missing.
9. Export one query or all of them.
10. Import queries from a CSV file or pasted text.
11. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:window-function-builder:v1`.

```
{
  "queries": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "want": "empty, total, rank, before, average or share",
      "table": "string, up to 200 characters",
      "value": "string, up to 100 characters",
      "back": "string, up to 5 characters",
      "show": "value or change",
      "size": "string, up to 5 characters",
      "short": "there or empty",
      "top": "string, up to 7 characters",
      "again": "empty, no or yes",
      "restart": "string, up to 300 characters",
      "ties": "empty, never, same or any",
      "after": "skip or next",
      "why": "string, up to 200 characters",
      "database": "postgresql, sqlserver or mysql",
      "order": [
        {
          "id": "string, unique within the query",
          "name": "string, up to 100 characters",
          "way": "up or down"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

What a field holds stays when another choice hides the field.

## Rules

### R1. Status of a query

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | Nothing is chosen under "What you want" | "Say what you want" |
| 2 | The table has no name, or one that can't be read (R8) | "Name the table" |
| 3 | The column with the number has no name, or one that can't be read. Not asked for a rank | "Say which number" |
| 4 | There are no columns to order by. Not asked for a share | "Add a column" |
| 5 | A column to order by has no name, has one that can't be read, or is there twice. Not asked for a share | "Name every column" |
| 6 | It isn't said whether it starts again, or the columns to start again for are missing or can't be read | "Say when it starts again" |
| 7 | It isn't said what happens to rows that are alike, or the answer doesn't fit (R10). Not asked for a share | "Say what to do with ties" |
| 8 | A number of rows can't be used (R7) | "Say how many rows" |
| 9 | Rows that are alike are left to chance (R11), and there is no reason | "Don't leave it to chance" |
| 10 | The same column is under "Start again for each" and in the order (R11), and there is no reason | "Order by something else" |
| 11 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, the first column with the problem counts. With two columns or more in the order, the question about ties says "in all 2 columns" in place of the name. "To add up" in the question for the number becomes "to compare" for the row before, "to average" for a moving average, and "to take the share of" for a share. "A running total" in the question for the order becomes "a rank", "the row before" or "a moving average".

### R2. Title

New queries are added at the top of the list, titled "Untitled query". A title can't be empty: clearing it gives "Untitled query" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one callout, in the bottom bar, naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the status is "Ready" the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Say what you want | What do you want to know about each row? | Go to "What you want" |
| Name the table | Which table are the rows in? | Go to "Table" |
|  | The name of the table can't be used: the name has an open quote. | Go to "Table" |
| Say which number | Which column has the number to add up? | Go to "Column with the number" |
|  | The name of the column with the number can't be used: the name has an open quote. | Go to "Column with the number" |
| Add a column | In what order do the rows go? Without an order, a running total means nothing. | Add a column |
| Name every column | Column 2 has no name. What decides the order? | Go to column 2 |
|  | The name of column 2 can't be used: the name has an open quote. | Go to column 2 |
|  | Column 2, "ordered_on", is the same as column 1. Delete one of them. | Go to column 2 |
| Say when it starts again | Does it cover all rows, or start again for each customer, region or month? | Go to "Does it start again?" |
|  | What does it start again for? Write the column, such as region. | Go to "Start again for each" |
|  | Under "Start again for each", a name can't be used: the name has an open quote. | Go to "Start again for each" |
| Say what to do with ties | Can two rows have the same "ordered_on"? If so, the order doesn't say which comes first. | Go to "Can two rows be alike?" |
|  | Two rows that are alike can't both be the row before. Add a column that decides, such as an ID, and then choose "No". | Go to "Can two rows be alike?" |
| Say how many rows | A moving average needs a whole number of rows from 2 to 1,000. | Go to "Rows in the average" |
|  | "How many rows back" needs a whole number from 1 to 1,000. | Go to "How many rows back" |
|  | "Keep only the first" needs a whole number from 1 to 100,000. Or leave it empty. | Go to "Keep only the first" |
| Don't leave it to chance | When two rows are alike, the database chooses which comes first, and it can choose differently next time. Add a column that decides, such as an ID, or say why it's fine. | Add a column |
| Order by something else | "region" is the same for every row in its group, so it can't decide the order. Take it out, or say why it's fine. | Go to column 1 |

### R4. Counts

The bottom bar shows, for the open query: the number of columns in the order ("2 columns"), and how many findings of R11 are open ("1 to look at") and kept ("0 kept"). One is written as "1 column". A count of zero is still shown. For a share, the columns in the order don't count.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. What you want

"What you want" has these fields. Only the ones that fit the choice show.

| Field | Shows for | What it holds |
|---|---|---|
| What you want | All | "A running total", "A rank", "The row before", "A moving average" or "A share of the total". A new query has "Choose" |
| Table | All | The table with the rows, such as "sales" |
| Column with the number | All but a rank | Such as "amount" |
| How many rows back | The row before | A whole number from 1 to 1,000. A new one has 1 |
| What to show | The row before | "The number in that row" or "How much it changed since" |
| Rows in the average | A moving average | A whole number from 2 to 1,000, this row included. A new one has 3. An empty one goes back to 3 when you leave the field, and "Rows back" to 1 |
| When there aren't enough rows yet | A moving average | "Average what is there" or "Leave them empty" |
| Keep only the first | A rank | Optional. A whole number from 1 to 100,000, such as 3 for the top 3 |

A number can have a comma in it, such as "1,000". For a rank, the order decides who is first.

### R8. Names

Names of tables and columns are read as in the other SQL tools, with the shared code: up to 3 parts for a table (2 in MySQL), and one for a column. Quotes around a name are read, and written where the database needs them. When a name can't be read, the callout says why.

"Start again for each" takes up to 5 columns with commas between them, such as "region, year". The same one twice counts once, also in another letter case. An empty place between two commas doesn't count. A comma inside quotes is part of the name. With more, the callout says: "Under "Start again for each" there are 6 columns. The limit is 5."

### R9. The order, and when it starts again

"The order" is a table of up to 5 columns, each with "Which comes first": "Lowest or oldest first" or "Highest or newest first". The first column decides, the second decides between rows that are alike in the first, and so on. For a share this part doesn't show, because the order doesn't matter there.

"Does it start again?" has "No, it covers all rows" and "Yes, for each group". A new query has "Choose". With "Yes", "Start again for each" shows.

### R10. Rows that are alike

"Can two rows be alike?" asks whether two rows can have the same values in all columns of the order. A new query has "Choose".

| Answer | What the SQL does |
|---|---|
| No | A rank numbers the rows 1, 2, 3. Everything else goes row by row |
| Yes, and they get the same result | A rank gives both the same place. A running total gives both the total with both in it. For the row before and a moving average this can't be done, and the callout says so |
| Yes, and either one can come first | The same SQL as "No". The database chooses |

With "they get the same result", a rank has one more field, "After two in first place comes": "3, one place is skipped" or "2, no place is skipped".

### R11. What was found

Two things are found. "Why that's fine" keeps both, with a reason. It shows once one of them is there, and the reason shows under "What was found".

- **Chance:** the answer is "Yes, and either one can come first". The line says: "Rows that are alike can change places each time you run it."
- **In both:** a column in the order is under "Start again for each" too, apart from letter case and quotes. Only the first such column counts. The line says: "region is the same for every row in its group, so it can't decide the order."

While there is nothing, the part isn't there.

### R12. In words

When the first eight statuses are settled, "What it does" says it in a few sentences:

| What | Sentence |
|---|---|
| A running total | "Adds up "amount" from the first row to this one." |
| A rank | "Gives each row its place." |
| The row before | "Shows "amount" from the row before.", or "from 7 rows before". For the change: "Shows how much "amount" changed since the row before." |
| A moving average | "Averages "amount" over this row and the 2 rows before it.", or "the row before it" |
| A share | "Shows each row's percentage of the total "amount" for its "region" and "year".", or "for all rows." This is the only sentence |

- Then the order: "The rows go by "ordered_on" (lowest or oldest first), then "order_id" (lowest or oldest first)."
- Then: "It starts again for each "region" and "year"." or "It doesn't start again."
- When rows that are alike get the same result: "Rows that are alike get the same total." For a rank: "Rows that are alike share a place, and after two in first place comes 3." Or 2.
- With "Keep only the first": "Only places 1 to 3 are kept." For one: "Only first place is kept."

### R13. The SQL

When the first eight statuses are settled, "The SQL" shows the query, with "Copy SQL".

- It selects the columns to start again for, the columns of the order, the column with the number, and the result. A column that is there twice is selected once.
- The result is called "running_total", "place", "row_before" ("change" for the change), "moving_average" or "share". When a column that is selected has that name already, "_result" goes behind it, once or more, such as "place_result".
- **Running total:** SUM, row by row, or by value when rows that are alike get the same result.
- **Rank:** ROW_NUMBER, RANK (a place is skipped) or DENSE_RANK. With "Keep only the first", it is a query around this one, because a result like this can't be used in WHERE.
- **The row before:** LAG.
- **Moving average:** AVG over this row and the ones before it. With "Leave them empty", a row with fewer has no result. An empty number counts as a row, and isn't in the average.
- **Share:** 100 times the number, divided by the total, with two decimals. When the total is 0, the result is empty.
- The rows come out in groups, in the order that was chosen. For a share, the highest number comes first.
- Whole numbers are never cut to a whole average or share.
- It only reads. The database has three choices, and a new query has PostgreSQL.

### R14. Good to know

Under the SQL, "Good to know" has the lines that fit, in this order:

- For all but a rank with "Keep only the first": "To filter on running_total, put this query inside another one and use WHERE there. It doesn't work in the same query."
- "To see more columns, such as a name, add them after SELECT." With "Keep only the first": "after the second SELECT."
- "In PostgreSQL, rows with an empty ordered_on come last." PostgreSQL puts them last with the lowest first, and first with the highest first. SQL Server and MySQL do the opposite. A column that it also starts again for counts as lowest first. For a share, this is about the column with the number, highest first.
- The row before: "The first row has nothing before it, so its result is empty." With groups: "The first row of each group". For more than one row back: "The first 7 rows have nothing that far before them, so their result is empty."
- The change: "This is for a column with numbers. The days between two dates need other SQL."
- A moving average: "It counts rows, not days. If a day is missing, the average goes back further than you'd expect."
- A rank that gives rows the same place, with "Keep only the first": "With ties, you can get more than 3 rows." With groups: "in a group" behind it.
- A share: "Because of rounding, the shares may not add up to exactly 100."
- Always last, for PostgreSQL: "We tested this SQL on PostgreSQL." For MySQL: "We tested this SQL on MySQL 8.0. It needs MySQL 8 or later." For SQL Server: "We haven't tested this SQL on SQL Server. Try it on a few rows first."

### R15. An example

When there is SQL, "An example" shows what the query returns for a few made-up rows, as a table with the same columns as the query.

- The rows are worked out in the browser, by the same rules. The database is never read.
- With groups there are two, "A" and "B". Without, there is one.
- When two rows can be alike, two of them are, in each group. With "Keep only the first", they are at the last place that is kept, because that is where it matters. When it is left to chance, a line says: "Some of these rows are alike. Next time, they can come in a different order." When only one of the two is kept: "Another row is just like the last one here. Next time, you can get that one instead."
- A column in the order whose name sounds like a time, such as "ordered_on" or "date", has dates, a day apart. "month" has dates a month apart. Others have numbers.
- There are up to 12 rows. With a moving average or a step back over more rows than that, results are empty or shorter, as they would be in a small table.
- An empty result shows as "(empty)".
- Above it: "These rows are made up."

### R16. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R17. Sample queries

- A "See it with sample queries" button on the empty state opens `/tools/window-function-builder/sample`: the same tool with 17 invented queries, some ready and some with something missing.
- A line at the top of that page says "These are sample queries. Change anything you like. Your own queries are kept separately.", with a "Go to your own queries" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's queries.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample queries" puts them all back.

## Import

### R18. Import

- An "Import queries" button sits in the menu above the items and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a query already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each query found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 queries" (the real number).
- CSV: column names may be in any order and any letter case. Required column: query. Ignored, because the tool works them out: found, missing.
- Rows with the same "query number" belong together. Without that column, neighboring rows with the same title become one query.
- "what you want" is one of the choices in R7, or also total, rank, before, average or share. Empty is not chosen yet.
- "start again" is Yes or No, "ties" is one of the answers in R10 or also never, same or any, and "which comes first" is "Lowest or oldest first" or "Highest or newest first", or also asc or desc, up or down. Empty is what a new query has.
- The parts of the query are on each row of it in the CSV. They can't differ from row to row.
- A query for a share can have no rows.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new query. Code block marks around the text are ignored. Text that is not part of a query is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That query is listed as not imported, with the part that is too long. So is one with more columns than fit.
- Imported queries get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported query is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R19. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to plan a window function the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a query with a window function." | Downloads `plan-window-function.zip` |

- Both come from one file, `src/tools/window-function-builder/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `plan-window-function/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open query | The layout below |
| Download CSV | All queries | `window-queries.csv`. One row for each column, and one for a query without any. Columns: query, what you want, table, column with the number, rows back, what to show, rows in the average, the first rows, keep only the first, start again, start again for each, ties, after two in first place, why that's fine, database, row, column, which comes first, found, missing, query number |
| Download backup | All queries | The saved JSON, as a file |
| Restore backup | All queries | Reads a backup file. Asks before replacing existing work |
| Copy SQL | Open query | The SQL |

"found" holds `Left to chance` and `In both`, with "; " between them. "missing" is the status of the query, or empty when it is Ready.

```
## Running total for each region

- **What you want:** A running total
- **Table:** sales
- **Column with the number:** amount
- **Start again:** Yes, for each group
- **Start again for each:** region
- **Ties:** No
- **Database:** PostgreSQL

| Column | Which comes first |
| --- | --- |
| ordered_on | Lowest or oldest first |
| order_id | Lowest or oldest first |
```

An unfinished query exports too. The example is what an agent sends. A copy from the tool also has the fields that don't show for this choice, such as "Rows back", so that nothing gets lost. Fields without text are left out. An empty one says "No columns yet."

## Screens

Two parts as in `DESIGN.md`: a sidebar with the tool list and "Your queries" with a New query button, and the editor.

- **Empty state:** "Need a running total, a rank, or the change since last month?", then "Say what you want in plain words. You get the SQL, a sentence that says what it does, and a small example of what it returns. The tool also asks what people forget: what order the rows go in, when it starts again, and what to do with ties.", with "Start your first query", "See it with sample queries", "Import queries" and "Restore backup".
- **Editor:** title, with "Export" and a menu with "Duplicate query" and "Delete query" beside it, then "What you want" with its fields, "The order" with "Add a column" and "Add several at once", "Groups and ties" with its fields, "What was found", "What it does", "The SQL" with "Database" above it, "Good to know", "An example", then the agent instructions. The callout and the counts are in the bottom bar.
- **Under 700px:** the list is the first screen. Opening a query shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the query open, and a new visit starts at the list.

## Acceptance criteria

### Queries

- **AC-1 (allows)** Given no queries, when I choose "Start your first query", then a new query called "Untitled query" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a query, when I choose "New query", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a query, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a query, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled query" again.
- **AC-6 (allows)** Given a query, when I choose "Add a column", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a query with three columns, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a query with 5 columns, then no more can be added, and the tool says so.

### What you want

- **AC-11 (allows)** Given each of the five choices, then only the fields that fit it show, and what I typed in a hidden one is there when I choose it again.
- **AC-12 (refuses)** Given a new query, then the tool asks, one after the other, what I want, the table, the number, the order, when it starts again and what to do with ties.
- **AC-13 (refuses)** Given a moving average over 1 row, a step of 0 rows back, or "Keep only the first" with "abc", then the status is "Say how many rows".
- **AC-14 (refuses)** Given a name with an open quote, then the callout says why it can't be used.
- **AC-15 (allows)** Given a share, then there is no order and no question about ties.

### The order and ties

- **AC-16 (refuses)** Given a running total and "either one can come first", then the status is "Don't leave it to chance", and a reason or another answer closes it.
- **AC-17 (refuses)** Given the row before and "they get the same result", then the callout asks for a column that decides.
- **AC-18 (refuses)** Given the same column in the order and under "Start again for each", then the status is "Order by something else", and a reason closes it.
- **AC-19 (allows)** Given a rank and "they get the same result", then I can choose whether a place is skipped.
- **AC-20 (allows)** Given a finding with a reason, then it still shows, with the reason, and the bottom bar counts it as kept.

### The SQL

- **AC-21 (allows)** Given every choice with and without groups, when the SQL runs in a real PostgreSQL on the rows of the example, then it returns what the example shows.
- **AC-22 (allows)** Given "Keep only the first" with 3, then the query keeps places 1 to 3 of each group.
- **AC-23 (allows)** Given whole numbers, then an average and a share keep their decimals.
- **AC-24 (edge)** Given a table called "order" and a column with a space, then the query still runs in PostgreSQL.
- **AC-25 (allows)** Given SQL Server or MySQL, then names have that database's quotes. A line says that SQL Server wasn't tested, and that MySQL 8.0 was. The product owner ran the SQL for MySQL by hand.
- **AC-26 (allows)** Given a query, when I choose "Copy SQL", then the clipboard holds it.
- **AC-27 (refuses)** Given something is missing, then no SQL and no example show.

### In words and the example

- **AC-28 (allows)** Given a query, then a few sentences say what it does, with its order and its groups.
- **AC-29 (allows)** Given that two rows can be alike, then two rows in the example are, and each choice shows what happens to them.
- **AC-30 (allows)** Given everything is in order, then the status is "Ready" and no callout shows.

### Saving

- **AC-31 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same query is open.
- **AC-32 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-33 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-34 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-35 (allows)** Given a Ready query, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-36 (allows)** Given queries with and without columns, when I download CSV, then it has the columns in the listed order, one row for each column, and one row for a query without any.
- **AC-37 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-38 (refuses)** Given existing queries, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-39 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-40 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two queries with the same title.
- **AC-41 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that query, and adding it gives the same work.
- **AC-42 (refuses)** Given I have two queries, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-43 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-44 (refuses)** Given a CSV with no "query" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-45 (edge)** Given a file with one good query and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-46 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-47 (refuses)** Given a CSV with text after the last column, then that query is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-48 (refuses)** Given pasted text with a note after the columns, when I preview it, then the note is named and is not in any field.
- **AC-49 (refuses)** Given I have just imported three queries and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-50 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-51 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-52 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready query with no errors.
- **AC-53 (refuses)** Given `SKILL.md`, then it says to ask in what order, when it starts again and what happens to rows that are alike, never to guess them, and never to run a query, and to ask for notes without names.
- **AC-54 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-55 (allows)** Given the row is open, when I choose "Download skill", then I get `plan-window-function.zip`, which holds only `plan-window-function/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-56 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-57 (allows)** Given only a keyboard, then I can make a query, copy it, delete it and bring it back.
- **AC-58 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a query, then the page does not scroll sideways.

### Sample queries

- **AC-59 (allows)** Given no queries, when I choose "See it with sample queries", then the tool opens with 17 sample queries, some "Ready" and some not, and every status is there.
- **AC-60 (refuses)** Given I have queries of my own, when I change or delete a sample, then my own queries are unchanged, and "Go to your own queries" shows them.

## Out of scope

- Sending queries to another tool, or importing another tool's files
- Any AI on the site
- Reading your database, or running the SQL
- More than one result in a query
- Filters on the rows before they are counted. Add a WHERE yourself
- The row after, the first or the last value, and splitting rows into equal groups
- Averages over days instead of rows
- Checking a query that you already have. The query checker does that

## Decisions

Chosen as the simplest option that fits `PRODUCT.md`. The product owner confirmed them on 2026-12-26.

| Question | Choice |
|---|---|
| Are they called window functions? | In the name of the tool, because that is what people search for. On the page, plain words say what each one does |
| How many results in one query? | One. Each has its own order and its own ties, and more would hide those questions |
| What decides between rows that are alike? | The next column in the order. So one table asks for both |
| Can the order be left to chance? | Yes, with a reason |
| Where does the example come from? | Made-up rows, worked out in the browser. Tests run the same rows in a real PostgreSQL and compare. The product owner ran the SQL by hand on MySQL 8.0. The SQL for SQL Server never ran |
| Is a moving average over days there? | No. The databases do it in very different ways. A line warns that it counts rows |
