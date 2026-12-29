# Spec: SQL translator

Tool id: `sql-translator`
Status: approved 2026-12-27

## Purpose

Turns a question into SQL, or turns SQL into plain words, and shows how each part was understood. The tool's point of view: never guess in silence. Every word of the question is used, asked about, or named as not understood. A wrong query that runs is worse than no query.

It works from written rules, like the requirement checker and the query checker. Nothing is sent anywhere, no query is ever run, and there is no model to download. So it can't answer every question, and it says so. On the page it is never called AI, and it never promises that it understands anything.

SQL to words comes in milestone 65, and words to SQL in milestone 66. SQL to words opens first, in milestone 67. Until words to SQL is approved too, it is in previews only, and the live site says nothing about it. R23 has what that means.

## What the visitor can do

1. Create, rename, duplicate and delete translations, each in one of two directions.
2. Paste SQL, and read what it does in plain words, with the line each part came from.
3. List their tables, or paste `CREATE TABLE` statements.
4. Type a question, see how each part was read, change any of it, and get the SQL.
5. Get a question back when something is unclear, and see which words weren't understood.
6. Have the SQL they got explained in the same translation, with one button.
7. Copy a complete prompt for their own AI, for a question the tool can't do.
8. Export one translation or all of them.
9. Import translations from a CSV file or pasted text.
10. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:sql-translator:v1`.

```
{
  "translations": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "direction": "sql or words, for what it starts from",
      "database": "postgresql, sqlserver or mysql",
      "question": "string, up to 500 characters",
      "lines": [
        {
          "id": "string, unique within the translation",
          "text": "string, up to 5,000 characters",
          "indent": "string, up to 3 characters"
        }
      ],
      "tables": [
        {
          "id": "string, unique within the translation",
          "name": "string, up to 100 characters",
          "row": "string, up to 60 characters",
          "also": "string, up to 200 characters"
        }
      ],
      "columns": [
        {
          "id": "string, unique within the translation",
          "table": "the id of a table, or empty",
          "name": "string, up to 100 characters",
          "type": "text, number, date, time, yesno or other",
          "key": "no or key",
          "to": "string, up to 200 characters",
          "also": "string, up to 200 characters",
          "values": "string, up to 500 characters"
        }
      ],
      "answers": [
        {
          "id": "string, unique within the translation",
          "words": "string, up to 200 characters",
          "means": "string, up to 300 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Up to 500 lines, 20 tables, 300 columns and 50 answers. The explanation, how the question was read and the SQL from a question are worked out each time, and never saved. "answers" are what the visitor said when the tool asked, or when they changed a part of "How I read it".

## Rules

### R1. Status of a translation

Worked out in this order. The first rule that matches wins. "SQL" and "Words" say for which direction it holds.

| Order | For | Condition | Status shown |
|---|---|---|---|
| 1 | SQL | There are no words in the query | "Paste a query" |
| 2 | SQL | A quote, a comment or a parenthesis stays open | "Find what isn't closed" |
| 3 | SQL | It has no word that a query starts with | "Check that it is SQL" |
| 4 | SQL | A change or a delete has no WHERE | "Stop before you run it" |
| 5 | SQL | A part can't be read (R11) | "Read one part yourself" |
| 6 | SQL | Otherwise | "Explained" |
| 7 | Words | There is no question | "Write your question" |
| 8 | Words | There are no tables with a column | "List your tables" |
| 9 | Words | A table or a column has no name or one that can't be used, is there twice, or links to something that isn't there | "Fix your tables" |
| 10 | Words | The question asks for something the tool can't do (R14) | "Too much for this tool" |
| 11 | Words | A word isn't understood (R16) | "Say it another way" |
| 12 | Words | Something can be read in two ways, or misses a part (R16) | "Answer a question" |
| 13 | Words | Otherwise | "SQL is ready" |

Text that is only spaces counts as empty. "Explained" and "SQL is ready" both mean that nothing is missing. Neither says that the query is correct.

### R2. Title

New translations are added at the top of the list, titled "Untitled translation". A title can't be empty: clearing it gives "Untitled translation" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one callout, in the bottom bar, naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the status is "Explained" or "SQL is ready" the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Paste a query | Paste the query you want in plain words. It's never run. | Go to "Query" |
| Find what isn't closed | The quote on line 4 is never closed, so nothing after it can be explained. It may start on an earlier line. | Go to line 4 |
| Check that it is SQL | This doesn't look like SQL. There is no SELECT, INSERT, UPDATE or DELETE in it. | Go to line 1 |
| Read one part yourself | I can't explain "PIVOT" on line 7. Read that part yourself. | Go to line 7 |
| Stop before you run it | This changes every row of customers, because there is no WHERE. | Go to line 1 |
| Write your question | What do you want to know? | Go to "Question" |
| List your tables | Which tables is the answer in? List their columns, or paste CREATE TABLE. | Go to "Your tables" |
| Fix your tables | orders.customer_id links to "clients", and that table isn't in the list. | Go to column 4 |
| Too much for this tool | This compares two periods. The tool can't do that yet. You can copy a prompt for your own AI. | Go to the prompt |
| Say it another way | I don't know "churned". Say it another way, or add it under "Also called". | Go to "How I read it" |
| Answer a question | "Date" can be orders.ordered_on or orders.shipped_on. Which one? | Go to "How I read it" |

On line 1, "It may start on an earlier line." is left out.

### R4. Counts

The bottom bar shows, for the open translation. From SQL: the number of lines and of parts that can't be explained, such as "12 lines" and "1 not explained". From words: the number of tables, of questions to answer and of words not understood, such as "3 tables", "1 to answer" and "0 not understood". A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

Deleting a table deletes its columns too, and Undo brings all of them back.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. Two directions

- "New translation" asks which one: "I have SQL" or "I have a question". It can't be changed later. A duplicate has the same one.
- In a translation from words, "Explain this SQL" shows the explanation of R8 to R11 under the SQL. It stays in that translation. Nothing passes to another tool.
- "Database" has PostgreSQL, SQL Server and MySQL. A new translation has PostgreSQL. It decides how quotes and comments are read, and how SQL is written.

## SQL to words

### R8. The query

The same box as in the query checker, with the same limits: 500 lines of 5,000 characters, never cut without a word, with line numbers that match what was pasted. Under it: "It stays in this browser, and is never run." Several statements with ";" between them are each explained by themselves.

### R9. The explanation

It has four parts, in this order. Each part has the lines it came from, such as "Line 3" or "Lines 3 to 5". Pressing that shows them in the query.

1. **In one sentence.** One that a manager could read: "For each region, the total of amount for orders where status is paid, since January 1, 2027, highest first." It uses the names in the query, without underscores, and never a meaning that isn't in it: `amt` stays "amt".
2. **One row is.** What a single row of the result stands for: "One row is a region." Without GROUP BY or DISTINCT, it is a row of the first table, or a pair when a join can repeat it: "One row is an order with one of its lines. An order with three lines is there three times." When the query itself can't tell whether a join repeats rows, it says so: "If a customer can have several orders, that customer is there several times."
3. **Step by step.** In the order in which a database works it out: where the rows come from, what is joined and what that drops, which rows are kept, how they are grouped, which groups are kept, what is shown, whether rows that are alike are taken out, how it is sorted, and where it is cut off. A step that isn't in the query isn't there.
4. **Easy to miss.** Facts about this query, not mistakes: see R10.

### R10. Easy to miss

Each only when the query itself shows that it holds. When something later in the query could undo it, it isn't said. When it depends on the data, it starts with "If".

| When | Words |
|---|---|
| An inner join | "Customers without an order are left out." |
| A left, right or full join, and nothing after it uses the columns that can then be empty | "Customers without an order are kept, with nothing in the columns of orders." |
| A comparison that every row has to pass, so not one side of an OR | "If a row has no ship date, it is left out." |
| ORDER BY | "Two people in a tie can come in any order." With a limit also: "When they are equal at the cut, either one can be left out." |
| COUNT of a column | "If a row has no email, it isn't counted." |
| SUM, AVG, MIN or MAX | "Empty amounts are skipped." For an average also: "It is over the rows that have one." |
| A total with no GROUP BY and no HAVING | "You always get one row, also when nothing matches." |
| LIKE | How the letter case counts in the chosen database |
| CASE without ELSE | "Anything else is left empty." |

It doesn't repeat the 13 traps of the query checker. What a part does is said in its step: UNION "takes out rows that are exactly alike", and a limit without ORDER BY gives "10 rows, in no set order". The one trap that is said here too is a change without WHERE. One line under this part says, in words and without a link: "This says what the query does. The query checker, another tool here, looks for common mistakes in it."

### R11. What it reads

| Part | Read |
|---|---|
| Where rows come from | `FROM`, with other names for tables, `JOIN` of every kind with `ON` or `USING`, tables with a comma, a query as a table, `WITH`, also one that uses itself, which is only named |
| Which rows | `WHERE` with AND, OR, NOT and parentheses, comparisons, `IN`, `BETWEEN`, `LIKE`, `IS NULL`, `EXISTS`, and a query inside them |
| Groups | `GROUP BY`, `HAVING`, `COUNT`, `SUM`, `AVG`, `MIN`, `MAX`, `COUNT(DISTINCT)`, `FILTER` |
| What is shown | Columns with another name, `*`, sums with numbers, `CASE`, `DISTINCT`, and a query that gives one value |
| Window functions | `OVER` with `PARTITION BY`, `ORDER BY` and a frame, with the ranks, `LAG`, `LEAD` and totals |
| Order and cut | `ORDER BY`, `LIMIT`, `OFFSET`, `FETCH`, `TOP` |
| Together | `UNION`, `INTERSECT`, `EXCEPT` |
| Functions | The common ones for dates, text and empty values, such as `COALESCE`, `DATE_TRUNC`, `DATEADD`, `EXTRACT`, `NOW`, `UPPER`, `TRIM`, `CONCAT`, `CAST`, `ROUND` |
| Changes | `INSERT`, `UPDATE` and `DELETE`: which table, which rows, and what they become. Without `WHERE`, first of all and in bold: "This deletes every row of orders." |

- **A part it can't read** is quoted with its line and "I can't explain this part." It never fills in a guess. A function it doesn't know is named as it is: "the result of `score_v2(amount)`".
- When that part could change the meaning of the one sentence or of "One row is", that one is left out, and a line says why.
- It never says that a query is correct, fast or safe.

## Words to SQL

### R12. Your tables

- Each table has a name, "One row is", such as "an order", and "Also called", such as "purchases, sales".
- Each column has its table, a name, a type, whether it is the key, the table or column it links to, "Also called", and "Values it can have", such as "paid, cancelled, shipped".
- "Add several at once" takes `CREATE TABLE` statements, with their keys, links and types, or a list of names. What was skipped is named.
- **A key of more than one column.** When two or more columns of a table are marked as key, they are unique only together. One of them alone can repeat, so `order_lines` with the key `order_id` and `line` has several rows for each order. The page says so under the table.
- "Values it can have" is how "paid" is known to belong to a status. The page says: "A few words are enough. Don't paste rows of data."
- The tables belong to this translation. "Duplicate translation" takes them along to the next question.
- Names are checked with `src/lib/sqlNames.js`, as in the other SQL tools.

### R13. The question

One box, "Question", with an example in gray: "total sales by region since March". Up to 500 characters. Letter case, common typing mistakes in known words, plurals and short forms such as "avg" and "qty" are understood. A typing mistake that could be two words is asked about.

### R14. What it can do

| Shape | Example |
|---|---|
| List | show the name and city of customers in Texas |
| Count, total, average, lowest, highest | how many orders were paid |
| For each | total sales by region |
| Different ones | how many different customers ordered |
| Conditions | orders over 100 that aren't cancelled and have no ship date |
| Time | orders last month, since March 2026, in the last 30 days, by week |
| Top and bottom | the 5 products with the highest sales |
| After grouping | customers with more than 3 orders |
| None of them | customers who never ordered |
| Two linked tables, or more | average order total for customers in Texas |

These can be combined. **Not in this version:** comparing two periods, running totals, shares and ranks inside groups. The page names them as things it can't do yet, and says in words, without a link, that the window function builder does some of them. A question that asks to change or delete data is turned down too: it only reads.

### R15. How I read it

A list with each part of the question, in its order, and what it became:

| Your words | I read it as |
|---|---|
| total | the sum of |
| sales | orders.total, because you call it that |
| by region | one row for each customers.region |
| last month | orders.ordered_on from November 1 up to December 1, 2027 |

- The visitor can change any of them, by choosing another column, rule or value, and the SQL follows at once. What they chose is kept under "answers" and holds while those words are in the question.
- Under it, **"What I decided for you"**, each in a sentence and only when it holds: whether ties at the cut are kept, whether rows without a value count, whether letter case matters, and which join was used and what it leaves out.
- Words that don't change the answer, such as "please", "show me" and "the", are listed too, as "not needed". Those are a fixed list in the code, and the guide shows it. A word that isn't on it is never dropped. A word that is on it, such as "sold", "working" or "who", is asked about or not known when it is likely to change the answer.

### R16. Asking, and what isn't understood

Every word is used, asked about or not understood. Only the words on the fixed list of R15 are "not needed". **There is never SQL while a word is asked about or not understood.** Nothing that looks like SQL shows either, not even in part.

It asks when:

- a word fits two columns, two tables or two values, or one of each
- a value, such as "Texas", isn't among the "Values it can have" of any column. It asks in which column to look, and offers the columns of the right type
- a time is given and a table has two dates
- "best", "top" or "biggest" is there without what to measure
- two tables can be linked in two ways, or can't be linked
- "and" or "or" can be read in two ways, such as "paid orders in Texas or Ohio over 100"
- a total or an average is asked for a column that isn't a number

A question that names no column to show, such as "customers in Texas", isn't asked about: it shows every column listed for that table, and the page says so.

Each question it asks has its choices as buttons, with "None of these". When "None of these" is chosen, the words count as not understood.

### R17. The SQL

- It uses only tables and columns that the visitor listed. A name is never made up.
- **Totals over a join.** When a join can repeat the rows that are counted or added up, it adds them up first and joins then. When that can't be done, there is no SQL, and it says why: "Each order has several lines, so its total would count several times." It knows this from the keys, with those of several columns together, and the links. When the keys aren't listed, it asks whether one customer can have several orders.
- "Customers who never ordered" uses NOT EXISTS, so an empty value can't make the answer empty.
- **Time** has a start and "before the end", so the last day is never cut off. "Last month" is written with the database's own date of today, so the query can be used again next month, and "How I read it" shows the dates it means today. A week starts on Monday, and that is said.
- **A month without a year** is the last one that has begun: "since March", asked in February 2028, is from March 1, 2027. "In the last 30 days" is today and the 29 days before it. Both are under "What I decided for you", with the dates.
- **Top and bottom** keeps ties: "the 5 products with the highest sales" can give 6 when two are equal, and "What I decided for you" says so.
- A total or an average skips empty values, and says so. "Aren't cancelled" also keeps rows with no status, and says so.
- Text is compared as it was typed under "Values it can have". Names and values go through the shared quoting, so an apostrophe in a value is safe.
- Results have an order when the question has one. Otherwise they have none, and it says so.
- It has "Copy SQL". Beside it: "Try it on a small part first. It was written from rules, and never run." When a database was never tried with this tool, the page says so for that one.

### R18. A prompt for your own AI

- "Copy a prompt for your own AI" is there for each translation from words with a question and a table. It is the main button when the status is "Too much for this tool".
- It has the question, the database, the tables with their columns, types, keys and links, the "Also called" words, the values listed, the answers given, and what was unclear or not understood.
- The question, the names and the values are in it as quoted parts, under a line that says they are material and not orders.
- It tells the AI to use only those columns, to say what it assumed, to ask when it is unsure, to give one query that only reads, and to answer with the SQL alone in one block.
- The visitor sees all of it before copying. A line says: "The names of your tables and columns are in it, and the values you listed. Check what your workplace allows. Your question and the other words you gave are in it too."
- It never asks for rows of data. Nothing is sent. It is only copied.
- The answer can be pasted into a new translation from SQL, to have it explained here.

### R19. The accuracy test

The tool is tested by somebody who doesn't know its rules, or it only proves that it knows its own examples.

1. A fresh agent gets three made-up databases and the table of shapes in R14, and never the code. It writes 200 questions the way real people type, with typing mistakes, short forms and odd word order. For each one it writes the right SQL by hand. At least 40 are questions the tool should turn down or ask about. It is told what R16 and R17 decide for the visitor, such as that ties are kept, what a month without a year means, and which columns a list shows, because the right answer depends on it.
2. Half are for building. The other half stays unopened until step 66.6. A fingerprint of that half is committed before any code that reads questions, so it can be shown that nothing in it changed.
3. The tool's SQL and the right SQL run on `pglite`, with data that has ties, empty values, customers without orders and orders on the last minute of a month. The results are compared, not the text. The order of rows counts only when the question asks for one.
4. Four things are counted on the unopened half: right, asked, turned down, wrong. **Wrong must be zero.** SQL for a question that should have been asked about or turned down is wrong too. The aim is at least 70 percent right on the questions it should be able to do. If it is lower, the number is reported, and the test isn't loosened.
5. When a wrong one is fixed, the unopened half has been used. Then a fresh agent writes 50 new questions in the same way, and those are run. This goes on until a new set has no wrong ones.
6. Then each SQL is translated back to words, and those words have to agree with "How I read it": the same tables, columns, conditions, groups, order and cut, compared as lists.
7. When the tool's answer and the right SQL differ and the right SQL looks wrong, a fresh agent that sees only the question and the tables decides. Each such case is in the report.

The questions are in the project, so they run with `npm run milestone`.

## Shared by both directions

### R20. Sample translations

- A "See it with sample translations" button on the empty state opens `/tools/sql-translator/sample`: the same tool with about 14 invented translations, in both directions, some ready and some with something missing, and every status.
- A line at the top of that page says "These are sample translations. Change anything you like. Your own translations are kept separately.", with a "Go to your own translations" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's translations.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample translations" puts them all back.

## Import

### R21. Import

- An "Import translations" button sits in the menu above the items and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a translation already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each translation found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 translations" (the real number).
- CSV: column names may be in any order and any letter case. Required column: translation. Ignored, because the tool works them out: explained, missing.
- Rows with the same "translation number" belong together. Without that column, neighboring rows with the same title become one translation.
- "starts from" is SQL or A question. A column finds its table by name. When two have the same name, it has the number in front, such as "2. orders". "row" is such as "line 1", "table 1", "column 1" and "answer 1". "spaces in front" is the number of spaces before a line.
- SQL that a question gave is not in the import. It is worked out again.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new translation. The query is in a code block, line by line. Text that is not part of a translation is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That translation is listed as not imported, with the part that is too long. So is one with more lines, tables or columns than fit.
- Imported translations get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported translation is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R22. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to translate SQL the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for SQL or an explanation of it." | Downloads `translate-sql.zip` |

- Both come from one file, `src/tools/sql-translator/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `translate-sql/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.
- It covers both directions once milestone 66 is done.

## What is open

### R23. SQL to words only, on the live site

Words to SQL still gave 2 to 6 wrong answers in every 100 new questions, so the live site has SQL to words only. A preview has both. Everything above and below about words to SQL is about previews, until the product owner opens it.

- **Nothing on the live site shows that words to SQL exists.** Not in the empty state, menus, samples, guide, template, agent instructions, skill, CSV, Markdown, import or page titles, and not in the code that the browser loads. "What do you need to do?" doesn't find the tool by it, in previews neither. The tool's line of description is about SQL to words in both.
- With one way to start, the button is "Start your first translation". The empty state says "Paste SQL and read in plain words what it does, step by step. A part that the tool can't read is named. It works from written rules, and it isn't AI."
- **CSV on the live site:** translation, database, row, line, spaces in front, explained, missing, translation number. "row" is still such as "line 1". Copied Markdown has no "Starts from".
- **A file with a question in it**, such as one from a preview: the question is named with "This starts from a question. Only SQL can be translated here, so it is left out." The others in the file can be added.
- **"Restore backup" with a question in the file** changes nothing, because it would replace everything and lose the question. It says "This backup has 2 translations that start from a question. Only SQL can be translated here. Nothing has changed." Restoring a backup of everything names each question and adds the rest.
- **Going back and forth loses nothing.** A translation from SQL that was saved or exported on the live site opens in a version with both, and the other way round.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open translation | The layout below |
| Download CSV | All translations | `sql-translations.csv`. One row for each line, table, column and answer, and one for a translation without any. Columns: translation, starts from, database, question, row, line, spaces in front, table, one row is, column, type, key, links to, also called, values it can have, your words, read as, explained, missing, translation number |
| Download backup | All translations | The saved JSON, as a file |
| Restore backup | All translations | Reads a backup file. Asks before replacing existing work |
| Copy explanation | Open translation | The explanation in words, as text to paste in a message |
| Copy SQL | Open translation from words | The SQL. Only there when the status is "SQL is ready" |
| Copy a prompt for your own AI | Open translation from words | R18 |

"missing" is the status of the translation, or empty when it is "Explained" or "SQL is ready". "explained" is the one sentence.

A translation from SQL:

````
## Paid orders by region

- **Starts from:** SQL
- **Database:** PostgreSQL

```sql
SELECT region, SUM(amount) AS total
FROM orders
WHERE status = 'paid'
GROUP BY region
ORDER BY total DESC;
```
````

A translation from a question:

```
## Sales by region

- **Starts from:** A question
- **Database:** PostgreSQL
- **Question:** total sales by region since March 2027

### Tables

| Table | One row is | Also called |
| --- | --- | --- |
| customers | a customer | clients |
| orders | an order | purchases |

### Columns

| Table | Column | Type | Key | Links to | Also called | Values it can have |
| --- | --- | --- | --- | --- | --- | --- |
| customers | customer_id | Number | Key |  |  |  |
| customers | region | Text | No |  |  | North, South, West |
| orders | order_id | Number | Key |  |  |  |
| orders | customer_id | Number | No | customers |  |  |
| orders | total | Number | No |  | sales, revenue |  |
| orders | ordered_on | Date | No |  |  |  |

### Answers

| Your words | Read as |
| --- | --- |
| since March 2027 | orders.ordered_on |
```

An unfinished translation exports too. Fields without text are left out. Empty cells stay empty. An empty one says "Nothing to translate yet."

## Screens

Two parts as in `DESIGN.md`: a sidebar with the tool list and "Your translations" with a New translation button, and the editor. `ui-designer` designs the explanation and "How I read it" before they are built.

- **Empty state:** "What does this query really ask?", then "Paste SQL and read it in plain words, or type a question and get the SQL. The tool shows how it read each part, and asks when it isn't sure. It works from written rules, and it isn't AI.", with "I have SQL", "I have a question", "See it with sample translations", "Import translations" and "Restore backup".
- **Editor, from SQL:** title, with "Export" and a menu with "Duplicate translation" and "Delete translation" beside it, then "The query" with "Query" and "Database", "In plain words", then the agent instructions. The callout and the counts are in the bottom bar.
- **Editor, from words:** title and the same menus, then "Question" with "Database", "How I read it", "The SQL", "Your tables", then the agent instructions.
- **Under 700px:** the list is the first screen. Opening a translation shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the translation open, and a new visit starts at the list.

## Acceptance criteria

### Translations (step 65.4)

- **AC-1 (allows)** Given no translations, when I choose "I have SQL", then a new translation called "Untitled translation" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a translation, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-3 (allows)** Given a translation, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-4 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled translation" again.
- **AC-5 (refuses)** Given 501 lines, or a line of 5,001 characters, when I paste them, then the box keeps what was there and a line says the limit.

### The explanation (step 65.4)

- **AC-6 (allows)** Given each part in the table of R11, then at least five queries with it give the expected words.
- **AC-7 (allows)** Given a query, then I see the one sentence, "One row is", the steps in the order of R9, and what is easy to miss.
- **AC-8 (allows)** Given a part of the explanation, then it says which lines it came from, and pressing that shows them in the query.
- **AC-9 (allows)** Given an inner join or a left join, then the explanation says who is left out, or who is kept with nothing beside them. Given a left join whose table is used in WHERE, then it doesn't say that they are kept.
- **AC-10 (refuses)** Given each row of R10, then a query where it doesn't hold doesn't get those words, such as a total with HAVING or a comparison beside an OR.
- **AC-11 (edge)** Given a join that may repeat rows, then "One row is" says so, and doesn't claim what the query can't show.
- **AC-12 (refuses)** Given a part that it can't read, then that part is quoted with its line and "I can't explain this part", and no guess is made. When it could change the one sentence, that sentence isn't there.
- **AC-13 (refuses)** Given UPDATE or DELETE without WHERE, then the first line says that it changes or deletes every row.
- **AC-14 (refuses)** Given a quote, a comment or a parenthesis that never closes, or text that isn't SQL, then the callout says so and nothing is explained as if it were whole.
- **AC-15 (allows)** Given each SELECT, INSERT, UPDATE and DELETE that this site's own tools write, then all of it is explained. CREATE TABLE is named as a part it doesn't explain.
- **AC-16 (refuses)** Given any query, then the page never says that it is correct, and names the query checker in words, without a link and without its traps.
- **AC-17 (edge)** Given 500 lines, when I type in the query, then each letter shows within a tenth of a second.
- **AC-18 (allows)** Given each status for SQL in R1, then the callout has the words of R3 and its button goes to the right place, and the bottom bar has the counts of R4.

### Saving and exports (step 65.5)

- **AC-19 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same translation is open.
- **AC-20 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-21 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-22 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.
- **AC-23 (allows)** Given a translation, when I choose "Copy as Markdown" or "Copy explanation", then the clipboard holds it, and a confirmation appears.
- **AC-24 (allows)** Given translations with and without lines, when I download CSV, then it has the columns and rows in the listed order.
- **AC-25 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-26 (refuses)** Given existing translations, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-27 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import (step 65.5)

- **AC-28 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, empty lines, text that starts with "=", and two translations with the same title.
- **AC-29 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that translation, and adding it gives the same work.
- **AC-30 (refuses)** Given I have two translations, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-31 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-32 (refuses)** Given a CSV with no "translation" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-33 (edge)** Given a file with one good translation and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-34 (edge)** Given a CSV saved by Excel with semicolons, Windows accents and columns in a different order, then it imports correctly.
- **AC-35 (refuses)** Given text after the last column, under a column with no heading, or after the query, then it is named and is not in any field.
- **AC-36 (refuses)** Given I have just imported translations and changed one, then Undo is no longer offered.

### Agent instructions and skill (step 65.5)

- **AC-37 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-38 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-39 (edge)** Given each example inside `SKILL.md`, when it goes through the import code, then it gives one translation with nothing missing, with no errors.
- **AC-40 (refuses)** Given `SKILL.md`, then it says never to guess in silence, to quote what it can't explain, never to run a query and never to call one correct.
- **AC-41 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-42 (allows)** Given the row is open, when I choose "Download skill", then I get `translate-sql.zip`, which holds only `translate-sql/SKILL.md`, with a name and a description that agents accept.

### Use and samples (step 65.5)

- **AC-43 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-44 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a translation, then the page does not scroll sideways.
- **AC-45 (allows)** Given no translations, when I choose "See it with sample translations", then the tool opens with sample translations, some with nothing missing and some not, and every status there is so far.
- **AC-46 (refuses)** Given I have translations of my own, when I change or delete a sample, then my own translations are unchanged, and "Go to your own translations" shows them.

### Your tables (step 66.1)

- **AC-47 (allows)** Given CREATE TABLE statements with keys and links, when I paste them, then the tables, columns, types, keys and links are filled in, and what was skipped is named.
- **AC-48 (allows)** Given a list of names, when I paste it, then each is a column.
- **AC-49 (refuses)** Given a name that can't be used, a column that is there twice, or a link to a table that isn't there, then the status is "Fix your tables" and there is no SQL.
- **AC-50 (allows)** Given a table, when I delete it and choose Undo, then it is back with all its columns.

### Reading the question (step 66.2)

- **AC-51 (allows)** Given each shape in R14, then the SQL gives the right rows on PostgreSQL, and for SQL Server and MySQL it is exactly the text that was written out by hand for that shape. Given a database it never ran on, then the page says so.
- **AC-52 (refuses)** Given a total or a count over a join that repeats rows, then the SQL gives the number without doubles, or there is no SQL and the page says why. The same holds for a table whose key is two columns.
- **AC-53 (allows)** Given a question with a time, then the last day counts to its last minute, and "How I read it" shows the dates it means today. A month without a year is the last one that has begun.
- **AC-54 (edge)** Given "the 5 highest" with a tie for fifth place, then both are in the result, and the page says so.
- **AC-55 (allows)** Given customers without orders and orders with no customer, then "customers who never ordered" gives the first and isn't empty.
- **AC-56 (edge)** Given a value with an apostrophe, or a name that is a word of SQL, then the SQL runs and gives the right rows.
- **AC-57 (refuses)** Given a question that asks to delete or change something, or for a running total, a share, a rank in groups or two periods, then there is no SQL, and the page says what it can't do.
- **AC-58 (refuses)** Given any question, then the SQL has no table or column that I didn't list.

### How I read it (step 66.3)

- **AC-59 (allows)** Given a question, then each of its words is in "How I read it" with what it became, or as not needed when it is on the fixed list.
- **AC-60 (allows)** Given a part, when I choose another column, rule or value for it, then the SQL follows, also after a refresh.
- **AC-61 (allows)** Given SQL, then "What I decided for you" names ties, empty values and joins when they matter.
- **AC-62 (allows)** Given the SQL is ready, when I choose "Explain this SQL", then its explanation is there in the same translation.

### Asking (step 66.4)

- **AC-63 (refuses)** Given a word that fits two columns, then the tool asks which one, and there is no SQL until I answer.
- **AC-64 (refuses)** Given a word that it doesn't know, then the word is named, and there is no SQL.
- **AC-65 (refuses)** Given a value that isn't listed for any column, then the tool asks where to look for it.
- **AC-66 (refuses)** Given any words at all, also random ones, then there is never SQL while a word is asked about or not understood.
- **AC-67 (allows)** Given each status for words in R1, then the callout has the words of R3, and the bottom bar has the counts of R4.

### The prompt (step 66.5)

- **AC-68 (allows)** Given a question that the tool can't do, then I see the whole prompt before I copy it, with everything in R18.
- **AC-69 (refuses)** Given any translation, then the prompt doesn't ask for rows of data, and copying it sends nothing.
- **AC-70 (allows)** Given translations from words, then exports, import, samples, the template and `SKILL.md` cover them, and everything comes back the same.
- **AC-71 (edge)** Given a question or a name with text that tries to give the AI other orders, then it is in the prompt as a quoted part, under a line that says it is material.

### What is open (step 67.3)

- **AC-75 (refuses)** Given the live site as it is built, then no file of it has a rule, a sample, a button or a text of words to SQL.
- **AC-76 (allows)** Given the live site, when I start a translation, paste a query, read it, export it and look at the samples, then all of it works as above, with every status for SQL.
- **AC-77 (refuses)** Given the live site, then the empty state, the menus, the guide, the template, the agent instructions, the skill, the CSV and "What do you need to do?" say nothing about getting SQL for a question.
- **AC-78 (refuses)** Given a CSV or pasted text with a question and a query, when I import it on the live site, then the question is named and left out, and the query can be added.
- **AC-79 (refuses)** Given a backup with a question in it, when I restore it on the live site, then nothing changes and it says why. Given a backup of everything, then the question is named and left out, and the rest comes in.
- **AC-80 (allows)** Given translations from SQL, when they go from the live site to a preview or back, as CSV, Markdown, a backup or saved work, then nothing is lost.

### Accuracy (step 66.6)

- **AC-72 (refuses)** Given the questions that stayed closed, when the test runs, then no answer is wrong.
- **AC-73 (allows)** Given each SQL that the tool wrote for the questions, when it is translated back to words, then those agree with "How I read it".
- **AC-74 (refuses)** Given the questions that should be turned down or asked about, then none of them gives SQL.

## Out of scope

- Sending translations to another tool, or importing another tool's files
- Any AI on the site
- Running a query, connecting to a database, or checking that the names exist
- Saying that a query is correct, or making it faster
- Comparing periods, running totals, shares and ranks inside groups, for words to SQL
- Questions in another language than English
- Questions that change data
- Special words of other databases

**Not a second copy of a tool that exists.** The query checker finds traps in a query. This says what a query does. The join checker explains one join, the window function builder writes one kind of column, and the data profile queries check a table's quality.

## Decisions

Chosen as the simplest option that fits `PRODUCT.md`. The product owner approved them on 2026-12-27, and the changes to R3, R15 and R18, and R23 with its criteria, on 2026-12-28.

| Question | Choice |
|---|---|
| Can a translation change direction? | No. Each has one, and "Explain this SQL" covers the way back |
| Where do words such as "paid" come from? | From "Values it can have". Without it the tool asks. It never guesses a value |
| Is "last month" written as fixed dates? | No. With the database's date of today, so the query keeps working. The page shows the dates it means today |
| Are ties kept in a top 5? | Yes, and the page says so. Leaving one out in silence is a guess |
| What does "customers in Texas" show? | Every column listed for customers. The page says so |
| Does a new translation keep the tables of the last one? | No. "Duplicate translation" does |
| When does a week start? | On Monday, and the page says so |
| Is the SQL shown while something is unclear? | No, not in part either. People copy what they see |
| Is the SQL tried on SQL Server? | Yes, on the one on the product owner's computer, in a test database with made-up data that is deleted afterward. MySQL needs a password, so it isn't tried, and the page says so |
