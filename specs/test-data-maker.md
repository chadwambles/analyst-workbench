# Spec: Test data maker

Tool id: `test-data-maker`
Status: approved 2026-12-26

## Purpose

Makes rows of invented data to test something with, as a CSV file or as SQL. The tool's point of view: bugs hide at the edges. So it asks for the edges of each column, and mixes in the rows that people forget: empty, longest, accents, quotes, and the lowest and the highest value. No real person is in it, and no email address in it can reach anyone.

## What the visitor can do

1. Create, rename, duplicate and delete data sets.
2. List the columns, and what is in each.
3. Say what the lowest and the highest value is, how long a text can be, and what can be empty.
4. Get up to 10,000 made-up rows, with the awkward ones mixed in.
5. See which rows are awkward, and what to watch for with each.
6. Download the rows as CSV or as SQL for PostgreSQL, SQL Server or MySQL.
7. Get the same rows again, or other ones.
8. See at a glance which data sets are ready and what each unready one is missing.
9. Export one data set or all of them.
10. Import data sets from a CSV file or pasted text.
11. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:test-data-maker:v1`.

```
{
  "sets": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "table": "string, up to 100 characters",
      "rows": "string, up to 6 characters",
      "variant": "string, up to 7 characters",
      "awkward": "yes or no",
      "whyNone": "string, up to 200 characters",
      "database": "postgresql, sqlserver or mysql",
      "script": "rows or table",
      "columns": [
        {
          "id": "string, unique within the data set",
          "name": "string, up to 100 characters",
          "kind": "empty, count, first, last, full, email, phone, company, street, city, zip, country, whole, amount, date, time, yesno, list or text",
          "low": "string, up to 20 characters",
          "high": "string, up to 20 characters",
          "most": "string, up to 5 characters",
          "rule": "filled, empty or unique",
          "list": "string, up to 500 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

The rows themselves are not saved. The same settings always give the same rows (R12).

## Rules

### R1. Status of a data set

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | There are no columns | "Add a column" |
| 2 | A column has no name | "Name every column" |
| 3 | A name is there twice. Letter case and spaces around it don't count, because a database sees them as the same | "Remove a duplicate column" |
| 4 | A column has nothing under "What is in it" | "Say what is in each column" |
| 5 | A column with "One from a list" has fewer than one choice | "Fill in the choices" |
| 6 | "Lowest", "Highest" or "Longest" is missing where it is needed, or can't be used (R9) | "Set the limits" |
| 7 | "Rows" isn't a whole number from 1 to 10,000, or "Version" isn't a whole number from 1 to 999,999 | "Say how many rows" |
| 8 | There are more awkward rows than rows, or a column that is never the same twice has fewer values than there are rows | "Make room for every row" |
| 9 | "Awkward rows" has "Leave them out", and there is no reason | "Mix in the awkward rows" |
| 10 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, the first column with the problem counts. From "Mix in the awkward rows" on, the rows can be made.

### R2. Title

New data sets are added at the top of the list, titled "Untitled data set". A title can't be empty: clearing it gives "Untitled data set" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one callout, in the bottom bar, naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the data set is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Add a column | Which columns does the table have? Add the first one. | Add a column |
| Name every column | Column 3 has no name. What is it called in the table? | Go to column 3 |
| Name every column | The name of column 2 has 80 characters. MySQL takes 64 at most. | Go to column 2 |
| Remove a duplicate column | Column 4, "city", is the same as column 2. Delete one of them. | Go to column 4 |
|  | PostgreSQL only keeps the first 63 characters of a name, and columns 1 and 2 are the same up to there. Make one of them shorter. | Go to column 2 |
| Say what is in each column | What is in "city"? Choose what fits best. | Go to column 2 |
| Fill in the choices | What can "status" be? Write the choices with commas between them, such as: open, paid, canceled. | Go to column 5 |
| Set the limits | What are the lowest and highest values "age" can have? Bugs hide at the edges, so each gets its own row. | Go to column 3 |
|  | "start_date" needs dates such as 2027-05-20 for its lowest and highest. | Go to column 3 |
|  | "age" needs whole numbers for its lowest and highest, such as 18 and 120. | Go to column 3 |
|  | "price" needs numbers with up to two decimals for its lowest and highest, such as 0.50 and 999.99. | Go to column 3 |
|  | The lowest value for "age" is higher than the highest. Change one of them. | Go to column 3 |
|  | "Longest" for "email" needs to be a whole number from 16 to 254. | Go to column 4 |
| Say how many rows | How many rows do you need? It can be any number from 1 to 10,000. | Go to "Rows" |
|  | The version needs to be a whole number from 1 to 999,999. Each number gives different rows. | Go to "Version" |
| Make room for every row | There are 8 awkward rows, but you asked for only 5. Ask for at least 8. | Go to "Rows" |
|  | "status" is never the same twice, but it has only 3 values, and you asked for 20 rows. Allow more values, or ask for fewer rows. | Go to column 5 |
| Mix in the awkward rows | Neat rows hide bugs. Mix in the awkward ones, or say why this test doesn't need them. | Go to "Why you're leaving them out" |

### R4. Counts

The bottom bar shows, for the open data set: the number of columns ("8 columns"), of rows ("20 rows") and of awkward rows ("8 awkward"). One is written as "1 column" and "1 row". When "Rows" can't be used, it is 0 rows. When the rows can't be made, it is 0 awkward. A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The parts of a data set

"The columns" is a table with:

- "Column": the name in the table, such as "first_name".
- "What is in it": one of the kinds in R8. A new one has none, and shows "Choose".
- "Lowest" and "Highest": for numbers and dates. "Counts up" can have a lowest, the number to start at.
- "Longest": how many characters fit. For the kinds with text.
- "Rule": "Always filled", "Can be empty" or "Never the same twice". A new one has "Always filled".
- "Choices": for "One from a list", with commas between them.

"The rows" has:

| Field | What it is |
|---|---|
| Rows | How many. A new data set has 20 |
| Version | A number. Another number gives other rows. A new data set has 1 |
| Awkward rows | "Mix them in" or "Leave them out". A new data set has "Mix them in" |
| Why you're leaving them out | Only shown with "Leave them out" |

"The SQL" has:

| Field | What it is |
|---|---|
| Table | Its name. Without one, it is "test_data" |
| Database | PostgreSQL, SQL Server or MySQL. A new data set has PostgreSQL |
| Script | "Only add the rows" or "Create the table first". A new data set has "Only add the rows" |

What is filled in and doesn't count for the kind is kept and not used. In a callout, a name is cut at 60 characters, with "..." behind it.

### R8. What can be in a column

| In the file | Kind | What it gives |
|---|---|---|
| Counts up | count | 1, 2, 3. It is never empty and never the same twice, whatever the rule says |
| First name | first | "Maria" |
| Last name | last | A made-up one, such as "Thistlewick". Nobody can promise that no person in the world has it |
| Full name | full | "Maria Thistlewick" |
| Email address | email | "maria.thistlewick17@example.com". Always at example.com or example.org. These are reserved, so nobody gets the mail. Before the @ only 64 characters fit, so the longest one has the rest behind it, in front of example.com. That is reserved too |
| Phone number | phone | "(212) 555-0142". Always from 555-0100 to 555-0199. These are reserved for invented numbers. The area code is never one for free or paid calls, such as 800 |
| Company | company | "Copper Lantern Bakery" |
| Street and number | street | "48 Juniper Street" |
| City | city | An invented one, such as "Fairhollow" |
| ZIP code | zip | Five digits, such as "04217" |
| Country | country | "Canada" |
| Whole number | whole | From the lowest to the highest |
| Amount | amount | With two decimals, from the lowest to the highest |
| Date | date | "2027-05-20", from the lowest to the highest |
| Date and time | time | "2027-05-20 14:35:00". Lowest and highest are dates, and both whole days count |
| Yes or no | yesno | "true" or "false" |
| One from a list | list | One of the choices |
| Sentence | text | "The blue kettle arrived two days early." |

First names are common ones. Last names, companies, streets and cities are lists of invented ones in the code, so that no row is about a real person.

Kinds with text are: first name, last name, full name, email address, company, street and number, city, and sentence. Only these use "Longest".

"One from a list" uses the choices with the spaces around them taken off. Empty ones and ones that are there twice are left out. Every choice is used before one comes back.

### R9. The limits

- A whole number has up to 12 digits, and can have a minus sign and commas between groups of three digits. "Lowest" and "Highest" are both needed.
- An amount is the same, with up to two decimals.
- A date is written as year, month and day, "2027-05-20", and has to be a real one, from 1000 to 9999. Both are needed.
- "Lowest" of "Counts up" is optional. Without one it starts at 1. It is a whole number. If it can't be used, the callout says: ""customer_id" needs a whole number for its lowest, such as 1000."
- "Longest" is optional, a whole number from 1 to 1,000. For an email address it is from 16 to 254, because the shortest one here has 16 characters. Without one, the longest row has 254 characters for an email address, and 255 for the others.
- The lowest can be the same as the highest. It can't be higher.

### R10. The rows

Each row has a value for each column.

- With "Can be empty", about one in ten is empty.
- With "Never the same twice", no value is there twice, also not in another letter case, and none is empty.
- A text is never longer than "Longest". When an ordinary one doesn't fit, another one is taken that does. When none fits, it is cut.
- A name and an email address in the same row belong together when there is one column of each kind: "Maria", "Thistlewick", "maria.thistlewick17@example.com".

When a column has fewer different values than there are rows and is never the same twice, no rows can be made.

### R11. The awkward rows

With "Mix them in", these rows are part of the rows. A row is only there when at least one column has a value for it. The other columns have ordinary values.

| Row | What it has | For which columns | What to watch for |
|---|---|---|---|
| Empty | Nothing | "Can be empty" | Does it show something odd, such as "null"? |
| Longest | Exactly as many characters as fit, with END at the end when there are 10 or more | Kinds with text | Is it cut off, or does it push other things off the screen? |
| Shortest | One letter. For an email address the shortest one | Kinds with text | Is it refused? |
| Accents | "Zoë", "Muñoz-Sørensen" | Names, company, street, city, country and sentence | Do the letters still look right after you save them? |
| Quotes and commas | O'Dell, "Al" and a comma | Names, company, street, city, email address and sentence | Does it break a file, a search or a page? |
| Another alphabet | Letters that aren't Latin, and an emoji in a sentence | Names, company, city and sentence | Do you see question marks or boxes instead of letters? |
| Line break | A sentence on two lines | Sentence | Does one row become two? |
| Lowest | The lowest value. The first ZIP code starts with a zero: "00501" | Numbers, dates and ZIP code | Is it refused? With a ZIP code also: Did the zero at the start disappear? |
| Highest | The highest value | Numbers, dates and ZIP code | Is it refused, or too wide to fit? |
| Leap day | The first February 29 from the lowest to the highest | Dates | Is it refused, or does it become March 1? |

A value for an awkward row that is longer than "Longest" is cut to fit. If a cut one or a wrong one would be there twice in a column that is never the same twice, that column has an ordinary value in the row.

The awkward rows are spread over the first 100 rows, or over all when there are fewer. "The awkward rows" on the page lists them: "Row 7, longest: name, city. Is it cut off, or does it push other things off the screen?"

### R12. The same rows again

The same settings give the same rows, on every device and in every browser. Another "Version" gives other rows. The name of the data set, the order of the columns, and the three fields under "The SQL" change nothing in the values. A column that is added changes nothing in the others, unless it is a name or an email address that goes with them, or it adds an awkward row.

### R13. Using the rows

"The rows" on the page shows the first 10 rows as a table, once they can be made. An empty value is shown as "(empty)", and a value over 60 characters is cut there with "..." behind it.

- "Download the rows as CSV" gives "test-data.csv" with a first line of column names. An empty value is an empty cell. The way the other CSV files do, a cell that a spreadsheet would run as a formula gets an apostrophe in front.
- "Download the rows as SQL" gives "test-data.sql".
- "Copy the first 10 rows as SQL" copies the same script with only those.

The SQL:

- One "INSERT INTO" for every 500 rows, with the names of the columns.
- Names get quotes where the database needs them, the way the join checker does it.
- Text and dates are in single quotes, with a single quote inside written twice. For MySQL a backslash is written twice. For SQL Server text has an N in front.
- Numbers are written as they are, without commas. An empty value is NULL. Yes and no are true and false, and 1 and 0 for SQL Server.
- With "Create the table first", a "CREATE TABLE" comes first, with a type for each column, "NOT NULL" where it is always filled, and "UNIQUE" where it is never the same twice. It never deletes a table. "UNIQUE" is left out where the database can't keep it: a text of more than 768 characters in MySQL or 850 in SQL Server, and in MySQL a list with accents. In MySQL, texts become "TEXT" when a row is too wide otherwise.
- Above it are two comment lines: "-- Invented data from analystworkbench.app. No real people." and "-- Written for PostgreSQL. Try it on a test database first."

On the page it says: "We tested the SQL on PostgreSQL and MySQL 8.0, but not on SQL Server. Try it on a test database first."

### R14. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R15. Sample data sets

- A "See it with sample data sets" button on the empty state opens `/tools/test-data-maker/sample`: the same tool with 15 invented data sets, some ready and some with something missing.
- A line at the top of that page says "These are sample data sets. Change anything you like. Your own data sets are kept separately.", with a "Go to your own data sets" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's data sets.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample data sets" puts them all back.

## Import

### R16. Import

- An "Import data sets" button sits in the menu above the items and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a data set already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each data set found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 data sets" (the real number).
- CSV: column names may be in any order and any letter case. Required column: data set. Ignored, because the tool works them out: missing.
- Rows with the same "data set number" belong together. Without that column, neighboring rows with the same title become one data set.
- "what is in it" is one of the words in R8, in any letter case, or also the kind in the second column of that table. Empty is not chosen yet.
- "rule" is "Always filled", "Can be empty" or "Never the same twice", or also filled, empty or unique. Empty is "Always filled".
- "awkward rows" is "Mix them in" or "Leave them out", or also yes or no. "script" is "Only add the rows" or "Create the table first", or also rows or table. "database" is PostgreSQL, SQL Server or MySQL. Empty is what a new data set has.
- The parts of the data set are on each row of it in the CSV. They can't differ from row to row.
- This is for data sets from this tool, not for rows of data.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new data set. Code block marks around the text are ignored. Text that is not part of a data set is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That data set is listed as not imported, with the part that is too long. So is one with more columns than fit.
- Imported data sets get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported data set is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R17. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to plan test data the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a data set." | Downloads `plan-test-data.zip` |

- Both come from one file, `src/tools/test-data-maker/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `plan-test-data/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open data set | The layout below |
| Download CSV | All data sets | `data-sets.csv`. One row for each column, and one for a data set without any. Columns: data set, table, rows, version, awkward rows, why you're leaving them out, database, script, row, column, what is in it, lowest, highest, longest, rule, choices, missing, data set number |
| Download backup | All data sets | The saved JSON, as a file |
| Restore backup | All data sets | Reads a backup file. Asks before replacing existing work |

"missing" is the status of the data set, or empty when it is Ready.

"Copy as Markdown" and "Download CSV" hold the settings, and can be imported. The rows have buttons of their own (R13).

```
## Customers for the sign-up form

- **Table:** customers
- **Rows:** 50
- **Version:** 1
- **Awkward rows:** Mix them in
- **Database:** PostgreSQL
- **Script:** Only add the rows

| Column | What is in it | Lowest | Highest | Longest | Rule | Choices |
| --- | --- | --- | --- | --- | --- | --- |
| customer_id | Counts up |  |  |  | Never the same twice |  |
| full_name | Full name |  |  | 60 | Always filled |  |
| email | Email address |  |  | 254 | Never the same twice |  |
| birth_date | Date | 1920-01-01 | 2009-12-31 |  | Can be empty |  |
| plan | One from a list |  |  |  | Always filled | free, basic, team |
```

An unfinished data set exports too. Fields without text are left out. Empty cells stay empty. An empty one says "No columns yet."

## Screens

Two parts as in `DESIGN.md`: a sidebar with the tool list and "Your data sets" with a New data set button, and the editor.

- **Empty state:** "Test with the rows that people forget", then "List the columns of a table and get made-up rows, as a CSV file or as SQL. The awkward ones are mixed in: empty values, the longest text, accents, quotes, and the lowest and highest values. None of it is about real people.", with "Start your first data set", "See it with sample data sets", "Import data sets" and "Restore backup".
- **Editor:** title, with "Export" and a menu with "Duplicate data set" and "Delete data set" beside it, then "The columns" with "Add a column" and "Add several at once", "How many rows" with its fields, "The SQL" with its fields, "The rows", "The awkward rows", then the agent instructions. The callout and the counts are in the bottom bar.
- **Under 700px:** the list is the first screen. Opening a data set shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the data set open, and a new visit starts at the list.

## Acceptance criteria

### Data sets

- **AC-1 (allows)** Given no data sets, when I choose "Start your first data set", then a new data set called "Untitled data set" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a data set, when I choose "New data set", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a data set, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a data set, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled data set" again.
- **AC-6 (allows)** Given a data set, when I choose "Add a column", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a data set with three columns, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a data set with 50 columns, then no more can be added, and the tool says so.

### The columns

- **AC-11 (refuses)** Given a column without anything under "What is in it", then the status is "Say what is in each column", and there are no rows.
- **AC-12 (refuses)** Given a whole number, an amount or a date without a lowest or a highest, then the status is "Set the limits", and the callout asks for them.
- **AC-13 (refuses)** Given a lowest that is higher than the highest, or a date that doesn't exist, then the callout says so, and there are no rows.
- **AC-14 (refuses)** Given "One from a list" without choices, then the status is "Fill in the choices".
- **AC-15 (refuses)** Given a column that is never the same twice with fewer values than rows, then the status is "Make room for every row", and the callout says how many values there are.

### The rows

- **AC-16 (allows)** Given columns of every kind, then each value fits its kind, from the lowest to the highest, and no longer than the longest.
- **AC-17 (allows)** Given 10,000 rows of a column that is never the same twice, then no value is there twice, and none is empty.
- **AC-18 (refuses)** Given an email address, then it is always at example.com or example.org. Given a phone number, then it is always from 555-0100 to 555-0199.
- **AC-19 (allows)** Given the same settings, then the rows are the same after a refresh and in a copy of the data set. Given another version, then they are others.
- **AC-20 (refuses)** Given 0 or 10,001 rows, then the status is "Say how many rows", and there are none.
- **AC-21 (allows)** Given one name and one email column, then the email address has the name of the same row in it.

### The awkward rows

- **AC-22 (allows)** Given a text of up to 60 characters, then one row has exactly 60, and the page says in which row and what to watch for.
- **AC-23 (allows)** Given a column that can be empty, then one awkward row has it empty. Given none, then that row isn't there.
- **AC-24 (allows)** Given a number and a date, then there is a row with the lowest and one with the highest, and one with February 29 when it is in between.
- **AC-25 (allows)** Given names, then there are rows with accents, with quotes and commas, and with another alphabet.
- **AC-26 (refuses)** Given "Leave them out", then the status is "Mix in the awkward rows" until there is a reason, and the rows are there without them.
- **AC-27 (refuses)** Given more awkward rows than rows, then the status is "Make room for every row", and the callout says how many are needed.

### Using them

- **AC-28 (allows)** Given rows, when I choose "Download the rows as CSV", then the file has every row with every value, also those with quotes, commas and line breaks.
- **AC-29 (allows)** Given rows, when I choose "Download the rows as SQL", then PostgreSQL runs it, and has the same values as the page.
- **AC-30 (allows)** Given "Create the table first", then PostgreSQL makes the table and takes every row.
- **AC-31 (allows)** Given SQL Server or MySQL, then the names, the text and the yes and no are written the way that database needs.
- **AC-32 (allows)** Given rows, when I choose "Copy the first 10 rows as SQL", then the clipboard has 10 rows.
- **AC-33 (allows)** Given everything is in order, then the status is "Ready" and no callout shows.

### Saving

- **AC-34 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same data set is open.
- **AC-35 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-36 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-37 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-38 (allows)** Given a Ready data set, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-39 (allows)** Given data sets with and without columns, when I download CSV, then it has the columns in the listed order, one row for each column, and one row for a data set without any.
- **AC-40 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-41 (refuses)** Given existing data sets, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-42 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-43 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two data sets with the same title.
- **AC-44 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that data set, and adding it gives the same work.
- **AC-45 (refuses)** Given I have two data sets, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-46 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-47 (refuses)** Given a CSV with no "data set" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-48 (edge)** Given a file with one good data set and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-49 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-50 (refuses)** Given a CSV with text after the last column, then that data set is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-51 (refuses)** Given pasted text with a note after the columns, when I preview it, then the note is named and is not in any field.
- **AC-52 (refuses)** Given I have just imported three data sets and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-53 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-54 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-55 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready data set with no errors.
- **AC-56 (refuses)** Given `SKILL.md`, then it says never to use the details of a real person, to use only email addresses at example.com or example.org, and to ask for the lowest, the highest and the longest value of each column, and to ask for notes without names.
- **AC-57 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-58 (allows)** Given the row is open, when I choose "Download skill", then I get `plan-test-data.zip`, which holds only `plan-test-data/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-59 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-60 (allows)** Given only a keyboard, then I can make a data set, copy it, delete it and bring it back.
- **AC-61 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a data set, then the page does not scroll sideways.

### Sample data sets

- **AC-62 (allows)** Given no data sets, when I choose "See it with sample data sets", then the tool opens with 15 sample data sets, some "Ready" and some not, and every status is there.
- **AC-63 (refuses)** Given I have data sets of my own, when I change or delete a sample, then my own data sets are unchanged, and "Go to your own data sets" shows them.

## Out of scope

- Sending data sets to another tool, or importing another tool's files
- Any AI on the site
- Tables that belong together, with a key from one in the other
- Copying or masking real data. The CSV masker does that
- Rows that break the rules of a column on purpose, such as a letter in a number
- Running the SQL
- Names and addresses of other countries, apart from the rows with accents and another alphabet
- More than 10,000 rows

## Decisions

Chosen as the simplest option that fits `PRODUCT.md`. The product owner confirmed them on 2026-12-26.

| Question | Choice |
|---|---|
| Are the awkward rows extra? | No, they are part of the rows. So 50 rows is always 50 |
| Can the awkward rows be left out? | Yes, with a reason |
| Can several columns be awkward in the same row? | Yes. One row is empty in every column that can be, and so on. With a row for each column there would be dozens |
| Why ask for the lowest and the highest? | Only the visitor knows them, and the rows at the edges find the most bugs |
| Are the last names real? | No. They are invented, so that a first and a last name together are not a real person |
| Which phone numbers? | From 555-0100 to 555-0199, which are reserved for invented numbers |
| Does the script delete an old table? | No. Nobody should lose a table to test data |
| Is the SQL tried on all three databases? | No. A test runs it on PostgreSQL. The product owner ran it by hand on MySQL 8.0. SQL Server is untried, and the page says so |
| Are there tables that belong together? | Not yet. Make them one by one, and use the same numbers for "Counts up" |
