# Spec: Data profile queries

Tool id: `data-profile-queries`
Status: approved 2026-12-22

## Purpose

Help someone find out whether the data in a table can be trusted, with queries they can run themselves. The tool's point of view: a table is not ready until you can say what makes a row unique, and every column has a rule that could fail or a reason for having none.

## What the visitor can do

1. Create, rename, duplicate and delete tables. One table here stands for one table or view in a database.
2. List its columns, one at a time or by pasting several at once, also from a `CREATE TABLE` statement.
3. Say for each column what is allowed in it.
4. Get two queries as SQL: one that shows what is in the table, and one that counts the rows that break each rule.
5. Copy a query that lists the rows behind any one check.
6. Export one table or all of them.
7. Import tables from a CSV file or pasted text.
8. Copy instructions, or download a skill, that lets their own AI agent plan data checks the same way.

The tool never connects to a database. The visitor copies the SQL and runs it.

## Data

Saved under the key `aw:data-profile-queries:v1`.

```
{
  "tables": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "name": "string, up to 200, such as sales.orders",
      "database": "postgresql, sqlserver or mysql",
      "columns": [
        {
          "id": "string, unique",
          "name": "string, up to 128",
          "type": "text, number, date, datetime, yesno or other",
          "needed": "key, required or optional",
          "allowed": "string, up to 500",
          "foundIn": "string, up to 330",
          "notChecked": "string, up to 240"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

A table holds up to 200 columns. "allowed" and "foundIn" are what the visitor typed. The checks, the SQL and the status are worked out from them and never saved.

## Rules

### R1. Status of a table

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | The name in the database is empty or can't be used (R3) | "Name the table" |
| 2 | No columns | "No columns yet" |
| 3 | A column has no name | "Finish the columns" |
| 4 | A column has a name, Key, allowed values or "Found in" that can't be used (R3 to R6) | "Fix a column" |
| 5 | No column is a Key | "Nothing makes a row unique" |
| 6 | A number or date column, not a Key, has no allowed values, no "Found in" and no reason | "No limit on a number or date" |
| 7 | An Optional column of another type has no allowed values, no "Found in" and no reason | "Column with no rule" |
| 8 | Otherwise | "Ready" |

Text that is only spaces counts as empty. A reason is text in "Not checked because".

### R2. Title

New tables are added at the top of the list, titled "Untitled table". While the title is still that, or the same as the name in the database, it follows that name, cut at 80 characters. Once the visitor types another title, it stays. Clearing the title brings back the name, or "Untitled table" if there is none. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. Names

- The table's name can have up to three parts with periods between them, such as `sales.orders`. On MySQL it can have two.
- A name made only of letters, numbers and underscores, that does not start with a number, goes into the SQL as typed. Any other name, and a word that means something in SQL, such as `order`, gets the quotes of the chosen database. On PostgreSQL that word is also written in lowercase, because that is how PostgreSQL stores it.
- The visitor can type quotes around a name to keep its capitals. Double quotes, square brackets and backticks all work, and the SQL uses the ones of the chosen database. A period inside them does not start a new part.
- A name can't be used if a quote is open, a part is empty, or it has too many parts.
- Two columns can't have the same name, compared without quotes. "ID" and "id" are the same one, and the later one can't be used.
- "Database" is a choice above the columns: PostgreSQL, SQL Server or MySQL. A new table starts with the one used last, or PostgreSQL. Changing it never changes what was typed. The SQL and the status follow.
- The SQL works on PostgreSQL 14, SQL Server 2017, MySQL 8.0 and anything later, with their usual settings.

### R4. Type and "Needed"

Every column has a type. A new one is Text and Optional.

| Type | For |
|---|---|
| Text | Words and codes, also codes made of digits, such as a phone number |
| Number | Whole and decimal numbers |
| Date | A date without a time |
| Date and time | A date with a time |
| Yes or no | True and false, or 1 and 0 |
| Other | Anything else, such as JSON or an image. It can be Required or Optional, and nothing more |

| Needed | What it means |
|---|---|
| Key | Always filled, and no two rows have the same one. With more than one Key column, they are unique together |
| Required | Always filled |
| Optional | Can be empty |

- A line above the columns explains the Key: "A Key is never empty, and never the same in two rows."
- A Text column is turned into text before it is checked, so codes that the database stores as numbers work too.
- Changing the type keeps everything that was typed. What the new type can't use is named as a problem.

### R5. Allowed values

One field for each column. What it takes depends on the type.

| Type | Accepted | Examples |
|---|---|---|
| Number | A range, one limit, or a list | "0 to 100", "from 0", "up to 100", "1, 2, 3" |
| Date, Date and time | A range or one limit | "2020-01-01 to today", "from 2020-01-01", "up to today" |
| Text | A list | "new, paid, shipped" |
| Yes or no, Other | Nothing | |

- Both ends of a range are allowed values. "0 to 100" accepts 0 and 100.
- Dates are typed as year, month, day, such as 2026-01-31, and have to exist. "today" is the day the query runs.
- A Date and time column is compared by its date, so "up to 2026-01-31" accepts all of that day.
- A minus sign and a decimal point are accepted. A comma straight between a digit and exactly three digits, such as "1,000", is refused with "Type numbers without commas inside them, such as 1000." So "1,2,3" is a list of three, and "100, 200" needs its space.
- A Text column whose only value looks like a range or a limit, such as "0 to 100", is asked about: "Is total a number or a date? Change its type." In double quotes it is taken as text.
- A range with "today" in it is not checked for its order.
- Commas separate the values of a list. Empty places between commas are skipped, and the same value twice counts once. A value with a comma in it goes in double quotes, and a double quote inside those is typed twice.
- Whether letter case, accents or spaces at the end matter is up to the database. So is which day "today" is. The guide says so.
- What can't be read stays as typed. Only the check for it is left out, and the callout names it, such as `"abc" is not a number.`, "The lowest is above the highest." or "2026-02-30 is not a date."

### R6. "Found in"

For a column whose values have to exist in another table, such as `customers.id`. The last part is the column. What comes before it is the table, and follows R3. It goes into the SQL as typed, so a table in another place needs its full name. It can be the same table, such as `employees.id` for a manager. A column of the type Other can't have one.

### R7. The checks

Worked out from the columns and shown under them, in this order. They cannot be typed in.

| Check | When | A row is wrong if |
|---|---|---|
| "The table has rows" | Always | There are no rows at all. This counts as 1 |
| "order_id is unique", or "order_id and line are unique together" | There is a Key | Another row has the same Key. Every row that shares its Key counts. Rows with an empty Key column are left to the next check |
| "order_id is filled" | Key or Required | It is empty. For Text, only spaces also counts as empty |
| "total is 0 to 100", "total is from 0", "total is up to 100", "status is one of 3 values", or "status is new" when there is only one | It has allowed values that can be read | It is filled and not allowed |
| "customer_id is in customers.id" | It has a "Found in" that can be read | It is filled and not there |

- For each column, its checks come in the order above, in the order of the list of columns.
- If one of the Key columns can't be used, the check that they are unique is left out too. Otherwise good rows would count as duplicates.
- An empty value only ever fails "is filled". An empty value in the other table never makes a row right or wrong.
- For Text, a value that is only spaces is empty in every check.
- Each check has a "Copy query" button for a query that lists its wrong rows, with every column the database has. "The table has rows" has none.

### R8. The SQL

Two queries, each in a scrolling box with a copy button.

| Heading | Button | One row for each | Columns in the result |
|---|---|---|---|
| "See what is in the table" | "Copy overview query" | Column | column_number, column_name, all_rows, empty_rows, different_values, lowest, highest |
| "Count what is wrong" | "Copy checks query" | Check | check_number, column_name, check_name, wrong_rows |

- Lowest and highest are for numbers and dates, and are written as text. "different_values" is left empty for Other. Empty means the same as in R7, and does not count as a different value.
- column_name is empty for "The table has rows", and names every Key column for the check that they are unique.
- The rows come in the order of the columns or the checks.
- A check passes when wrong_rows is 0.
- Every query only reads. None of them changes the data or makes anything in the database.
- Each query starts with comment lines: the title, the database it is for, and what a good result looks like. If the table is not Ready, another line says what is missing.
- Text the visitor typed can never end a comment, a name or a value early. Quotes, backslashes and accents in values are written the way the chosen database needs.
- The SQL is shown once the table has a usable name and at least one column with a usable name. Until then the copy and download buttons are not available, and a line says what is missing.
- A column is left out only if its name is empty or can't be used. A comment names it, or says "Column 3" if it has no name.
- The same table always gives the same SQL.

### R9. Adding columns

- "Add a column" adds an empty row to the end of the list and puts the cursor in its name.
- "Add several at once" opens a box to paste into, one column on each line. They go to the end of the list.
- A line copied from a spreadsheet can have up to six cells, in this order: name, type, needed, allowed values, found in, not checked because. A line with one cell is only a name.
- In those rows, type and needed accept what Import accepts (R15).
- A table holds 200 columns at most. A paste that would make more is refused, and at 200 "Add a column" is not available, with a line that says why.
- A `CREATE TABLE` statement works when each column is on its own line. The type, `NOT NULL` and `PRIMARY KEY` are read, also a `PRIMARY KEY` line that names several columns. Names keep their quotes. If the table has no name yet, it gets the one in the statement, and Undo takes that back too. Other parts, such as defaults and indexes, are skipped, and a message says so.
- Database types become one of the six: such as varchar, uuid and enum to Text, decimal to Number, timestamp to Date and time, bit, boolean and tinyint(1) to Yes or no. On SQL Server, timestamp is not a date and becomes Other. In a statement, a type the tool does not know becomes Other, and the message names it.
- If any line can't be used, such as a name that is already there, nothing is added and a message names the line and the reason. What was pasted stays in the box.
- "Undo" removes all the added columns for 8 seconds. Undo goes away as soon as one of them is changed, so typed work is never lost.

### R10. The callout

The editor shows one callout, in the bottom bar, naming the single most important thing missing, in the order of R1, for the first column that has it. When the table is Ready the callout is not shown.

| Status | Example | Button |
|---|---|---|
| Name the table | "What is the table called in the database?", or what is wrong with the name, such as "The name has an open quote." | "Go to the name" |
| No columns yet | "Start with the columns you rely on." | "Add a column" |
| Finish the columns | "Column 3 has no name yet." | "Go to column 3" |
| Fix a column | "total: the lowest is above the highest." | "Go to total" |
| Nothing makes a row unique | "Which column, or columns together, is never the same in two rows?" | "Go to the columns" |
| No limit on a number or date | "What value of total would be wrong?" | "Go to total" |
| Column with no rule | "Nothing checks notes yet. Add a rule, or say why not." | "Go to notes" |

Each button puts the cursor in the field to change.

### R11. Counts

The bottom bar shows, for the open table: columns, checks, columns not checked for a reason, and gaps. A gap is a column with at least one of the problems in rows 3, 4, 6 and 7 of R1, plus one if there is no Key.

### R12. Deleting

Deleting a column or a table takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position. If its name has been given to another column in the meantime, both stay and R1 names it.

Only the latest delete, paste or import can be undone. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R13. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.
- A refresh ends any Undo. Loading the newer work from another tab ends the Undo of a paste or an import.

### R14. Sample tables

- A "See it with sample tables" button on the empty state opens `/tools/data-profile-queries/sample`: the same tool with 12 invented tables, some ready and some with something missing. Every status and every database is there, and at least one table has ten or more columns.
- A line at the top of that page says "These are sample tables. Change anything you like. Your own tables are kept separately.", with a "Go to your own tables" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's tables.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample tables" puts them all back.

## Import

### R15. Import

- An "Import tables" button sits in the menu above the items and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files, or a file with the data itself.
- Import only ever adds. It never changes or replaces a table already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each table found, its number of columns, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 tables" (the real number).
- The preview names any column of the file it does not recognize. It also says so when there is text under a column with no heading.
- CSV: column names may be in any order and any letter case. Required columns: table, column, type. Ignored, because the tool works it out: missing.
- Rows with the same table number become one table. The column is optional on import. Without it, neighboring rows with the same table title become one.
- Type accepts the six types and the database types from R9. An empty type is Text, and one the tool does not know is a problem. Needed accepts "key", "required" and "optional", and an empty one is Optional. Database accepts the names in R3, and an empty one is PostgreSQL. All in any letter case.
- A row with every column empty except the title, the name, the database and the table number is a table with no columns.
- Allowed values and "Found in" that can't be read are imported as they are and show as gaps.
- Text a spreadsheet could run as a formula has an apostrophe in front in the CSV. So have titles, names, allowed values, "Found in" and "Not checked because" that Excel would change, such as a date, a column called mar2, or the words "true" and "false" on their own. Import takes it off again, and keeps one the visitor typed.
- Pasted text: each heading starts a table. The line under it names the table and the database, and each line after that is a column. The table of checks is skipped, because the tool works it out. Code block marks around the text are ignored.
- Text over the length limits in "Data" is never cut without saying so. That table is listed as not imported, with the part that is too long.
- A table with any problem is left out as a whole, with the reason. Problems are an unknown type, database or "needed", text after the last column, more than 200 columns, and rows with the same table number that differ in title, name or database. The others can still be added.
- Imported tables get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. Undo goes away as soon as one of the imported tables is changed, so typed work is never lost.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R16. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to plan data checks the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for data checks." | Downloads `plan-data-checks.zip` |

- Both come from one file, `src/tools/data-profile-queries/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `plan-data-checks/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.
- The agent never invents a column, a Key or a limit. It leaves the gap and asks. A rule it worked out from the wording goes under "Please confirm".
- The agent asks for column names and rules, and never for rows of real data.
- If asked for SQL, the agent writes it after the code block. It writes only queries that read.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy overview query | Open table | The first query from R8 |
| Copy checks query | Open table | The second query from R8 |
| Copy query | One check | A query that lists the rows that check counts, with every column |
| Download SQL | Open table | Both queries in one `.sql` file, named after the title |
| Copy as Markdown | Open table | Title as a level two heading (`##`), then "Table: sales.orders. Database: PostgreSQL.", then one line per column, such as "- **status.** Text. Required. Allowed: new, paid, shipped.", then the checks from R7 as a table |
| Download CSV | All tables | One row per column. Columns: table, name in the database, database, column, type, needed, allowed values, found in, not checked because, missing, table number |
| Download backup | All tables | The saved JSON, as a file |
| Restore backup | All tables | Reads a backup file. Asks before replacing existing work |

- In Markdown, "Allowed:", "Found in:" and "Not checked because:" are each left out when they are empty. A column with no name says "(no name yet)", which import reads as empty.
- If the visitor's own text contains one of the labels, or ends with a period, Markdown marks it so that import reads it back as typed. The same goes for a | in the table.
- Nothing is left out of Markdown and the CSV for being unfinished.
- A table without columns gets one row in the CSV.

## Screens

Two parts as in `DESIGN.md`: a sidebar with the tool list and "Your tables" with a New table button, and the editor.

- **Empty state:** what the tool does in two sentences, a "Start your first table" button, "See it with sample tables", "Import tables" and "Restore backup".
- **Editor:** title, with "Export" and a menu with "Duplicate table" and "Delete table" beside it, then the name in the database and the choice of database, the columns, the checks, the two queries, then the agent instructions row. The callout and the counts are in the bottom bar.
- **Columns:** Column, Type, Needed, Allowed values, Found in and Not checked because. The prompt in "Allowed values" fits the type, such as "0 to 100". They use the shared table from the other tools. It learns one thing that the other tools leave off: a second dropdown in a row.
- **New in `DESIGN.md`:** the SQL box, a fixed-width font, and the choice of database.
- **The SQL boxes:** plain text in a fixed-width font from the visitor's own device. Long lines scroll inside the box. The box can be reached and scrolled by keyboard.
- **Under 700px:** the list is the first screen. Opening a table shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the table open, and a new visit starts at the list.

## Acceptance criteria

### Tables (step 6.4)

- **AC-1 (allows)** Given no tables, when I choose "Start your first table", then a new table is created, selected and open in the editor.
- **AC-2 (allows)** Given an untitled table, when I type "sales.orders" as its name in the database, then the title is "sales.orders" too, and once I type a title of my own, it stays.
- **AC-3 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted.

### Columns (step 6.5)

- **AC-4 (allows)** Given an open table, when I choose "Add a column", then an empty Text and Optional row is added and the cursor is in its name.
- **AC-5 (allows)** Given rows copied from a spreadsheet with all six cells, when I paste them into "Add several at once", then each column has all six.
- **AC-6 (allows)** Given a `CREATE TABLE` statement with a column on each line, when I paste it, then I get each column with its type, `NOT NULL` ones are Required, and the primary key is Key.
- **AC-7 (edge)** Given a statement whose last line is `PRIMARY KEY (order_id, line)`, when I paste it, then both columns are Key and no column is called "PRIMARY".
- **AC-8 (edge)** Given a statement with a type the tool does not know, when I paste it, then that column becomes Other and a message names the type.
- **AC-9 (refuses)** Given a paste where line 2 has a name that is already there, then nothing is added, the message names line 2, and the text stays in the box.
- **AC-10 (allows)** Given I have just pasted five columns, when I choose Undo within 8 seconds, then all five are removed.
- **AC-11 (refuses)** Given I have just pasted five columns and changed one, then Undo is no longer offered.
- **AC-12 (allows)** Given a column, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.

### Status and callout (step 6.6)

- **AC-13 (refuses)** Given a table with columns but no name in the database, then the status is "Name the table" and not "Ready".
- **AC-14 (refuses)** Given a table with a name and no columns, then the status is "No columns yet".
- **AC-15 (refuses)** Given a column with no name, then the status is "Finish the columns" and the callout says which.
- **AC-16 (refuses)** Given a number that allows "100 to 0", then the status is "Fix a column" and the callout says the lowest is above the highest.
- **AC-17 (refuses)** Given a number that allows "1,000", then the callout says to type numbers without commas inside them.
- **AC-18 (edge)** Given a number that allows "1,2,3", then the check says it is one of 3 values.
- **AC-19 (refuses)** Given a Text column that allows "0 to 100", then the status is "Fix a column" and the callout asks whether it is a number or a date.
- **AC-20 (refuses)** Given a date that allows "up to 2026-02-30", then the callout says it is not a date.
- **AC-21 (refuses)** Given columns named "ID" and "id", then the status is "Fix a column".
- **AC-22 (refuses)** Given no Key, then the status is "Nothing makes a row unique".
- **AC-23 (refuses)** Given a table with a name and a Key, and a Required number with nothing in "Allowed values", then the status is "No limit on a number or date" and the button puts the cursor there.
- **AC-24 (refuses)** Given a table with a name and a Key, and an Optional text with no rule, then the status is "Column with no rule".
- **AC-25 (edge)** Given that same column with a reason in "Not checked because", then it is not a gap.
- **AC-26 (allows)** Given a Key, a Required text, and a number with a limit, then the status is "Ready" and no callout is shown.
- **AC-27 (edge)** Given a column with two problems, then the counts show one gap for it and not two.

### Checks and SQL (step 6.6)

- **AC-28 (allows)** Given a table with a Key, a Required column, allowed values and a "Found in", then the checks are listed in words, in the order of R7.
- **AC-29 (edge)** Given two Key columns, then there is one check that they are unique together, and one for each being filled.
- **AC-30 (edge)** Given a number that allows "0 to 100" and rows with -1, 0, 100, 101 and an empty value, when the checks query runs, then it counts 2 wrong rows.
- **AC-31 (edge)** Given a Date and time that allows "up to 2026-01-31", and rows at 23:59 that day and 00:00 the next, when the checks query runs, then it counts 1 wrong row.
- **AC-32 (edge)** Given a Required text and rows with nothing, an empty text and only spaces, when the checks query runs, then it counts 3 wrong rows.
- **AC-33 (edge)** Given three rows with the same Key and two rows with an empty one, when the checks query runs, then "is unique" counts 3 wrong rows.
- **AC-34 (edge)** Given a table with no rows, when the checks query runs, then "The table has rows" counts 1 and every other check counts 0.
- **AC-35 (edge)** Given customers 1, 2 and an empty one, and orders for customers 1, 9 and an empty one, when the checks query runs, then "customer_id is in customers.id" counts 1 wrong row.
- **AC-36 (edge)** Given employees whose manager has to be in the same table, and one with a manager who is not there, when the checks query runs, then it counts 1 wrong row.
- **AC-37 (allows)** Given a check with wrong rows, when I run its own query, then it lists as many rows as the check counts.
- **AC-38 (allows)** Given a table with rows, when the profile query runs, then each column has one row with its empty rows, different values, lowest and highest.
- **AC-39 (refuses)** Given names and values with quotes, backslashes, `--`, `*/`, a semicolon, an accent and a Japanese letter in them, then the SQL still holds only queries that read, and each value reaches the database exactly as typed.
- **AC-40 (edge)** Given columns named "order", "unit price" and `[Total]`, when I change the database, then all three get the quotes of that database and nothing I typed changes.
- **AC-41 (edge)** Given a Required number that allows "100 to 0", then the check that it is filled is still there, and only the check of its allowed values is left out.
- **AC-42 (refuses)** Given two Key columns and one of them has a name that can't be used, then the SQL leaves that column out, names it in a comment, and does not check that the other is unique by itself.

### Saving (step 6.7)

- **AC-43 (allows)** Given I have typed columns and rules, when I refresh the page after one second, then all of it is still there and the same table is selected.
- **AC-44 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-45 (allows)** Given a table, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.

### Exports (step 6.8)

- **AC-46 (allows)** Given a table, when I choose "Copy overview query", "Copy checks query" or "Copy query" beside a check, then the clipboard holds that query and a confirmation appears.
- **AC-47 (allows)** Given a table, when I choose "Download SQL", then I get one `.sql` file with both queries, and accents in it are intact.
- **AC-48 (allows)** Given a table, when I choose "Copy as Markdown", then the clipboard holds the title, the name, the database, a line for each column, and the checks as a table.
- **AC-49 (allows)** Given three tables, when I download CSV, then it has one row per column and opens in Excel with the columns in the listed order.
- **AC-50 (edge)** Given text containing a comma, a double quote and a line break, when I download CSV, then that cell is intact when opened in Excel.
- **AC-51 (refuses)** Given existing tables, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-52 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import (step 6.9)

- **AC-53 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then every table and column matches the original, including commas, quotes, line breaks, text that starts with "=", and two tables with the same words.
- **AC-54 (edge)** Given a column called "mar2" and allowed values such as "2026-01-31" and "1 to 5", when I download CSV, save it in Excel and import it, then they are unchanged.
- **AC-55 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that table, and adding it gives the same checks.
- **AC-56 (edge)** Given a reason that contains "Allowed:" and ends with a period, when I copy it as Markdown and import it, then it comes back unchanged.
- **AC-57 (refuses)** Given I have two tables, when I import three more, then I have five and the first two are unchanged.
- **AC-58 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-59 (refuses)** Given a CSV with no "type" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-60 (edge)** Given a file with one good table and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-61 (refuses)** Given a CSV where two rows have the same table number and different databases, then that table is left out, with the row numbers and the reason.
- **AC-62 (edge)** Given a CSV saved by Excel, with columns in a different order, then it imports correctly.
- **AC-63 (refuses)** Given a CSV with text under a column with no heading, when I choose it, then the preview says that text will not be imported.
- **AC-64 (allows)** Given I have just imported three tables, when I choose Undo within 8 seconds, then all three are removed and nothing else changes.
- **AC-65 (refuses)** Given I have just imported three tables and changed one, then Undo is no longer offered.

### Agent instructions and skill (step 6.10)

- **AC-66 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears.
- **AC-67 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-68 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one table with no errors, and its checks are the ones the example names.
- **AC-69 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-70 (allows)** Given the row is open, when I choose "Download skill", then I get `plan-data-checks.zip`, and unzipping it on Windows and Mac gives `plan-data-checks/SKILL.md`.
- **AC-71 (refuses)** Given a `SKILL.md` whose name is over 64 characters or not lowercase letters, numbers and hyphens, or whose description is empty or over 200 characters, when the tests run, then they fail.
- **AC-72 (edge)** Given the copied instructions and the downloaded skill, when I compare them, then the only difference is the settings block.

### Use (step 6.11)

- **AC-73 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button, and scroll both SQL boxes.
- **AC-74 (allows)** Given a screen 390px wide, when I open a table, then the page and the columns do not scroll sideways, the SQL scrolls inside its own box, and the checks wrap.

### Sample tables (step 6.13)

- **AC-75 (allows)** Given no tables, when I choose "See it with sample tables", then the tool opens with 12 sample tables, some "Ready" and some not.
- **AC-76 (refuses)** Given I have tables of my own, when I change or delete a sample, then my own tables are unchanged.
- **AC-77 (allows)** Given the page with samples is open, when I choose "Go to your own tables", then I see my own tables as I left them.

## Out of scope

- Connecting to a database, running the SQL, or reading its results back in
- Reading a file with the data itself
- Sending tables to another tool, or importing another tool's files
- Any AI on the site, including guessing rules from column names
- Patterns, such as what an email address looks like, and the length of a text
- Rules between two columns, such as an end date after a start date
- Whether data arrived on time, and comparing two tables or two days
- Queries that fix or change data

## Decisions by the product owner

| Question | Decision |
|---|---|
| Which databases? | PostgreSQL, SQL Server and MySQL first. SQL differs between them, and all three can be tried for free on one computer. Snowflake and BigQuery need an account, so they come later. Decided 2026-12-22 |
| How do we know the SQL works? | A database is offered only once its queries have run on a real one. For PostgreSQL that happens in every test run, with a small database that is never part of the site. That is one new development dependency, and its name and size come with the plan. SQL Server and MySQL are tried by hand before release. Decided 2026-12-22 |
| How are limits typed? | In one field, such as "0 to 100", "up to today" or "new, paid, shipped". It is quick, works by keyboard, and is the same in the CSV. Separate fields for lowest, highest and a list would make every row much wider. Decided 2026-12-22 |
| Does every table need a Key? | Yes. Duplicate rows are the fault people miss most, and they make every total wrong. Several columns together can be the Key. Decided 2026-12-22 |
| Can a column go without a rule? | Yes, with a reason, such as "free text". Otherwise notes and comments keep a table from ever being Ready. Decided 2026-12-22 |
| Can people paste a `CREATE TABLE` statement? | Yes, with each column on its own line, which is how most programs write it. It saves the most typing. Decided 2026-12-22 |
