# Spec: Query checker

Tool id: `query-checker`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Reads a query that someone pastes, and points to 13 common traps: the line it is on, why it matters and what to check. The tool's point of view: most wrong queries run without an error. They just give the wrong number. It works from written rules, not AI, it never runs the query, and "nothing found" never means that the query is correct.

## What the visitor can do

1. Create, rename, duplicate and delete queries.
2. Paste a query.
3. See each trap with its line, why it matters and what to check.
4. Keep a finding, with a reason.
5. Copy or download the query with what was found, for whoever wrote it.
6. See at a glance which queries are ready and what each unready one is missing.
7. Export one query or all of them.
8. Import queries from a CSV file or pasted text.
9. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:query-checker:v1`.

```
{
  "queries": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "database": "postgresql, sqlserver or mysql",
      "lines": [
        {
          "id": "string, unique within the query",
          "text": "string, up to 5,000 characters",
          "indent": "string, up to 3 characters",
          "why": "string, up to 200 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

The query is kept line by line, so that a reason stays with its line. "indent" is the number of spaces in front of the line, or empty. Findings are worked out each time, and never saved.

## Rules

### R1. Status of a query

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | There are no words in the query | "Paste a query" |
| 2 | A quote, a comment or a parenthesis stays open (R8), and there is no reason | "Find what isn't closed" |
| 3 | It has no word that a query starts with (R8), and there is no reason | "Check that it is SQL" |
| 4 | A change or a delete has no WHERE (R9, trap 1), and there is no reason | "Stop before you run it" |
| 5 | Another trap is found (R9), and there is no reason | "Look at what was found" |
| 6 | Otherwise | "Nothing left to look at" |

Text that is only spaces counts as empty.

Within a status, the first line with a finding counts, and on a line the first one of the table in R9. "Go to line 7" goes to "Why that's fine" of that line. After "Line 7: " comes the short name of the trap from R9, with a small first letter unless it is a word of SQL.

### R2. Title

New queries are added at the top of the list, titled "Untitled query". A title can't be empty: clearing it gives "Untitled query" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the status is "Nothing left to look at" the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Paste a query | Paste the query you want to check. It's never run. | Go to "Query" |
| Find what isn't closed | The quote on line 4 is never closed, so nothing after it was checked. | Go to line 4 |
|  | The comment on line 4 is never closed, so nothing after it was checked. | Go to line 4 |
|  | The parenthesis on line 4 is never closed. Is a part of the query missing? | Go to line 4 |
|  | Line 4 closes a parenthesis that was never opened. Is a part of the query missing? | Go to line 4 |
| Check that it is SQL | This doesn't look like SQL. There is no SELECT, INSERT, UPDATE or DELETE in it. Paste the whole query, or say why it's fine. | Go to line 1 |
| Stop before you run it | Line 1 can change every row in the table, because there is no WHERE. Add one, or say why it's fine. | Go to line 1 |
|  | Line 1 can delete every row in the table, because there is no WHERE. Add one, or say why it's fine. | Go to line 1 |
| Look at what was found | Line 7: a date range can miss most of its last day. Fix it, or say why it's fine. | Go to line 7 |

### R4. Counts

The bottom bar shows, for the open query: the number of lines ("12 lines"), and how many findings have no reason yet ("2 to look at") and how many have one ("1 kept"). One is written as "1 line". A count of zero is still shown. Empty lines count, because they are lines in the visitor's own program too.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The query

"Query" is a large box to paste or type in. Above it: "Line numbers match the query you paste." Under it: "It stays in this browser, and is never run." When it holds nothing, it shows an example in gray.

- Lines stay as they are, empty ones too, so the numbers match the visitor's own program. A tab in front of a line becomes 4 spaces. Spaces behind a line are left out.
- Empty lines before the first and after the last words stay as well.
- Up to 500 lines of up to 5,000 characters. When more is pasted, nothing is cut without a word: the box keeps what was there, and a line says: "That's too long. The limit is 500 lines of 5,000 characters. Check one query at a time."
- When the query changes, a reason stays with its line as long as that line has the same words, also when it moves up or down. A line that is taken out and put back, or changed and changed back, gets its reason back, until another reason goes away or the page closes. It comes back once.
- "Database" has PostgreSQL, SQL Server and MySQL. A new query has PostgreSQL. It decides how quotes and comments are read, and whether whole numbers divide to a whole number.

Several queries with ";" between them are each checked by themselves. Without it, a SELECT, INSERT, UPDATE or DELETE at the start of a line starts a new one, when the one before it is complete. Many people who use SQL Server leave the ";" out. Lines such as SET NOCOUNT ON, USE shop and GO stand by themselves. So do the steps in a procedure, and what comes after IF, BEGIN or CREATE TABLE. MERGE is left alone.

### R8. Reading it

The query is cut into words, names, numbers, signs and texts, by written rules.

- Comments are skipped: "--" to the end of the line, "/* */" also over several lines, and "#" in MySQL. Text in quotes is skipped too, so words in it are never flagged. Names in quotes are names.
- A quote inside a text is written twice. In MySQL also with a backslash. In MySQL a text can be in double quotes. PostgreSQL's $$ texts are texts.
- A quote, a comment or a parenthesis that never closes is a finding on the line where it opens. After an open quote or comment nothing is checked. A closing parenthesis too many is a finding too. After an open parenthesis, checking goes on.
- When there is no SELECT, INSERT, UPDATE, DELETE, MERGE or WITH in it, that is a finding on the first line with words.
- Letter case never matters.

It isn't a full reader of SQL. It can miss a trap, and it can flag something that is fine.

### R9. The traps

Each has a short name, a line on why it matters, and a line on what to check.

| # | Short name | Flagged when | Left alone when |
|---|---|---|---|
| 1 | Every row changes, or Every row is deleted | UPDATE or DELETE starts a statement, or comes after its WITH, and has no WHERE outside parentheses | UPDATE is part of ON CONFLICT, ON DUPLICATE KEY, FOR UPDATE, ON UPDATE, or MERGE |
| 2 | NOT IN can return nothing | NOT IN with a query in the parentheses, or with NULL in the list | The inner query has IS NOT NULL, or the list has only values |
| 3 | = NULL is never true | =, <> or != with NULL behind it | It gives a value, as after SET, in DECLARE or in ON DUPLICATE KEY UPDATE, or it names a column in SQL Server, as in SELECT total = NULL |
| 4 | A date range can miss most of its last day | BETWEEN whose second value is a text or DATE with only a date, such as '2027-05-31' | The value in front is turned into a date with DATE(), CAST(... AS DATE), CONVERT(DATE, ...) or ::date, or the second value has a time |
| 5 | A left join that acts like an inner join | A column of the table behind LEFT JOIN is used in WHERE, also with IN, LIKE or IS NOT NULL | It is in IS NULL, or in COALESCE, IFNULL, ISNULL or NVL, or an OR lets rows through that don't use that table, or that have IS NULL, or it is IS DISTINCT FROM |
| 6 | Tables with nothing linking them | FROM has tables with commas between them, and WHERE has fewer columns that equal another column than there are commas | There is such a comparison for each comma, or CROSS JOIN says it is on purpose, or what is behind the comma is a function or LATERAL |
| 7 | AND goes before OR | AND and OR are at the same level in WHERE, HAVING, ON or WHEN, without parentheses | Brackets say what belongs together. The AND of BETWEEN doesn't count. Inside parentheses the same rule holds |
| 8 | Dividing by zero | "/" with a column, a function or parentheses behind it | What is behind is NULLIF, a number that isn't 0, a sum of such numbers or a CASE, or the division is in a CASE, IF or IIF |
| 9 | Whole numbers lose their decimals | Both sides of "/" are whole numbers or COUNT, or a SUM of only whole numbers in a CASE, also in NULLIF. Not in MySQL, which keeps the decimals | One side has a period, such as 100.0, or is turned into a decimal |
| 10 | A row limit without an order | LIMIT, TOP or FETCH FIRST in a query without ORDER BY | LIMIT 0 or TOP 0, or the query is in EXISTS |
| 11 | DISTINCT can hide repeated rows | SELECT DISTINCT in a query with a JOIN, or with commas in FROM | There is one table, or it is COUNT(DISTINCT ...) or DISTINCT ON |
| 12 | UNION drops rows that are the same | UNION without ALL | UNION ALL, or UNION DISTINCT, which says it is on purpose |
| 13 | SELECT * takes every column | SELECT * or a name with .* | COUNT(*), a query in EXISTS, or a query whose FROM starts with a query in parentheses, or with a name from WITH |

The same trap on the same line counts once. Each trap has at least three queries in the tests that it must flag, and three that it must leave alone.

### R10. What each one says

The two lines under the short name:

| # | Why it matters | What to check |
|---|---|---|
| 1 | "Without WHERE, this can change the whole table." or "Without WHERE, this can empty the whole table." | "Add a WHERE. Then run a SELECT with that WHERE first, and count the rows." |
| 2 | "One empty value in the list, and you get no rows at all." | "Can that column be empty? Add WHERE ... IS NOT NULL to the inner query, or use NOT EXISTS. If NULL is in the list itself, take it out." |
| 3 | "Nothing is equal to NULL, not even NULL. This never matches a row." | "Use IS NULL or IS NOT NULL." |
| 4 | "If the column has a time, the range stops at 12:00 a.m., as the last day starts." | "Does the column have a time? Then use >= the first day and < the day after the last." |
| 5 | "LEFT JOIN keeps the rows without a match. WHERE takes them out again, because their values are empty." | "Do you want to keep the rows without a match? Then move the condition to ON." |
| 6 | "Every row of one table is paired with every row of the other." | "Say which columns link the tables, or write CROSS JOIN if you mean it." |
| 7 | "a OR b AND c means a OR (b AND c)." | "Put parentheses around what belongs together." |
| 8 | "One zero stops the whole query. In MySQL, that row gets an empty result." | "Can it be 0? Use NULLIF(..., 0)." |
| 9 | "In this database, 1 / 2 is 0." | "Multiply the top number by 1.0 before you divide." |
| 10 | "The database picks which rows you get, and can pick others next time." | "Add ORDER BY, and end it with a column that has no ties, such as the ID." |
| 11 | "The join may repeat rows. DISTINCT hides that here, but a SUM or COUNT would still count them twice." | "Take DISTINCT out and count the rows. Which join repeats them?" |
| 12 | "Two rows that happen to be the same become one, so totals can come out too low. It is also slower." | "Do you want that? If not, use UNION ALL." |
| 13 | "When someone adds or moves a column, your result changes too." | "Name the columns you need." |

### R11. What was found

Under the query, "What was found" lists the lines with a finding, in order: the line number, the words of the line, and for each finding its short name, why it matters and what to check. Under them is a field "Why that's fine", up to 200 characters. A reason keeps all findings on that line. They stay in the list, in gray.

- A line of more than 200 characters is shown up to there, with "..." behind it.
- When nothing is found: "The tool found none of the 13 traps. That doesn't mean the query is correct."
- Always under it: "These are written rules, not AI. They look for 13 traps and nothing else. They can miss one, and they can be wrong. If a finding is wrong, say why under "Why that's fine"."
- When trap 5, 6 or 11 is found, one more line: "To see whether a join repeats or loses rows, use the join checker." It is plain text, not a link.

A reason on a line where nothing is found any more is kept, and doesn't show. It comes back when the finding does.


### R12. Sample queries

- A "See it with sample queries" button on the empty state opens `/tools/query-checker/sample`: the same tool with 16 invented queries, some ready and some with something missing.
- A line at the top of that page says "These are sample queries. Change anything you like. Your own queries are kept separately.", with a "Go to your own queries" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's queries.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample queries" puts them all back.

## Import

### R13. Import

- An "Import queries" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a query already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each query found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 queries" (the real number).
- CSV: column names may be in any order and any letter case. Required column: query. Ignored, because the tool works them out: found, missing.
- Rows with the same "query number" belong together. Without that column, neighboring rows with the same title become one query.
- Each row is a line of the query, in order. An empty line is a row without words.
- "spaces in front" is a whole number, or empty for none. Spaces in front of the line itself are left out.
- "database" is PostgreSQL, SQL Server or MySQL. Empty is PostgreSQL. It can't differ from row to row.
- A file with only SQL in it is not a file of this tool. Paste that in "Query".
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new query. Code block marks around the text are ignored. Text that is not part of a query is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That query is listed as not imported, with the part that is too long. So is one with more lines than fit.
- Imported queries get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported query is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R14. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to check a query the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a query with its lines." | Downloads `check-query.zip` |

- Both come from one file, `src/tools/query-checker/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `check-query/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open query | The layout below |
| Download CSV | All queries | `queries.csv`. One row for each line, and one for a query without any. Columns: query, database, row, line, spaces in front, why that's fine, found, missing, query number |
| Download backup | All queries | The saved JSON, as a file |
| Restore backup | All queries | Reads a backup file. Asks before replacing existing work |
"row" is the number of the line. "found" holds the short names from R9 of what is found on that line, with "; " between them. "missing" is the status of the query, or empty when nothing is left to look at.

```
## Orders in May

- **Database:** PostgreSQL

| Line | Spaces in front | Why that's fine | Found |
| --- | --- | --- | --- |
| SELECT id, total |  |  |  |
| FROM orders |  |  |  |
| WHERE ordered_on BETWEEN '2027-05-01' AND '2027-05-31' |  | ordered_on has no time | A date range can miss most of its last day |
```

An unfinished query exports too. An agent can leave out "Spaces in front" and "Found". The tool works out "Found" by itself. An empty one says "No lines yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your queries" with a New query button, and the editor.

- **Empty state:** "It ran. But is the number right?", then "Paste a query. The tool looks for 13 common traps, such as a date range that misses its last day, and shows the line, why it matters and what to check. It never runs the query, and it isn't AI.", with "Start your first query", "See it with sample queries", "Import queries" and "Restore backup".
- **Editor:** title and exports, the callout when something is found, "The query" with "Query" and "Database", "What was found", then "Duplicate query", "Delete query" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a query shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the query open, and a new visit starts at the list.

## Acceptance criteria

### Queries

- **AC-1 (allows)** Given no queries, when I choose "Start your first query", then a new query called "Untitled query" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a query, when I choose "New query", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a query, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a query, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled query" again.

### The query

- **AC-6 (allows)** Given a query, when I paste it, then its lines are kept with their numbers, their empty lines and the spaces in front, also after a refresh.
- **AC-7 (allows)** Given a reason on a line, when I add a line above it, then the reason is still with its line.
- **AC-8 (refuses)** Given 501 lines, or a line of 5,001 characters, when I paste them, then the box keeps what was there and a line says the limit.
- **AC-9 (allows)** Given two queries with ";" between them, then each is checked by itself.
- **AC-10 (allows)** Given words of a trap in a comment, in a text or in a name with quotes, then nothing is flagged.
- **AC-11 (refuses)** Given a quote, a comment or a parenthesis that never closes, then the callout names the line where it opens.
- **AC-12 (refuses)** Given text that isn't SQL, then the status is "Check that it is SQL", and a reason closes it.

### The traps

- **AC-13 (refuses)** Given UPDATE or DELETE without WHERE, then the status is "Stop before you run it".
- **AC-14 (refuses)** Given NOT IN with an inner query, or = NULL, then it is flagged on its line.
- **AC-15 (refuses)** Given BETWEEN with a last day without a time, then it is flagged, and not when the column is turned into a date.
- **AC-16 (refuses)** Given a LEFT JOIN whose table is compared in WHERE, then it is flagged, and not with IS NULL.
- **AC-17 (refuses)** Given tables with a comma and nothing that links them, then it is flagged.
- **AC-18 (refuses)** Given AND and OR without parentheses, then it is flagged, and the AND of BETWEEN doesn't count.
- **AC-19 (refuses)** Given a division by a column, or of whole numbers, then it is flagged, and whole numbers are not in MySQL.
- **AC-20 (refuses)** Given a row limit without an order, DISTINCT with a join, UNION without ALL, or SELECT *, then each is flagged.
- **AC-21 (allows)** Given each of the 13 traps, then at least three queries are flagged and three are left alone.
- **AC-22 (edge)** Given the SQL that this site's own tools write, then nothing in it is flagged as open or as not SQL, and it doesn't stop the page.

### What was found

- **AC-23 (allows)** Given a finding, then I see its line number, the words of the line, why it matters and what to check.
- **AC-24 (allows)** Given a finding, when I write a reason, then it still shows, with less weight, and the bottom bar counts it as kept.
- **AC-25 (allows)** Given nothing is found, then the page says that this doesn't mean the query is correct.
- **AC-26 (allows)** Given every finding is kept or fixed, then the status is "Nothing left to look at" and no callout shows.
- **AC-27 (allows)** Given a join that is flagged, then a line names the join checker, without a link.
- **AC-28 (edge)** Given 500 lines, when I type in the query, then each letter shows within a tenth of a second.

### Saving

- **AC-29 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same query is open.
- **AC-30 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-31 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-32 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-33 (allows)** Given a query, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-34 (allows)** Given queries with and without lines, when I download CSV, then it has the columns in the listed order, one row for each line, and one row for a query without any.
- **AC-35 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-36 (refuses)** Given existing queries, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-37 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-38 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two queries with the same title.
- **AC-39 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that query, and adding it gives the same work.
- **AC-40 (refuses)** Given I have two queries, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-41 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-42 (refuses)** Given a CSV with no "query" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-43 (edge)** Given a file with one good query and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-44 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-45 (refuses)** Given a CSV with text after the last column, then that query is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-46 (refuses)** Given pasted text with a note after the lines, when I preview it, then the note is named and is not in any field.
- **AC-47 (refuses)** Given I have just imported three queries and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-48 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-49 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-50 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one query with nothing missing, with no errors.
- **AC-51 (refuses)** Given `SKILL.md`, then it says to look for the same 13 traps, to give the line, why it matters and what to check, never to run the query, and never to call a query correct because nothing was found, and to ask for notes without names.
- **AC-52 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-53 (allows)** Given the row is open, when I choose "Download skill", then I get `check-query.zip`, which holds only `check-query/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-54 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-55 (allows)** Given only a keyboard, then I can make a query, copy it, delete it and bring it back.
- **AC-56 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a query, then the page does not scroll sideways.

### Sample queries

- **AC-57 (allows)** Given no queries, when I choose "See it with sample queries", then the tool opens with 16 sample queries, some "Nothing left to look at" and some not, and every status is there.
- **AC-58 (refuses)** Given I have queries of my own, when I change or delete a sample, then my own queries are unchanged, and "Go to your own queries" shows them.

## Out of scope

- Sending queries to another tool, or importing another tool's files
- Any AI on the site
- Running the query, or asking a database whether the names exist
- Finding every mistake, or saying that a query is correct
- Making a query faster
- Fixing the query for you
- Special words of other databases, such as QUALIFY

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| What is the word for a query with nothing left? | "Nothing left to look at", and not "Ready". The rules only know 13 traps |
| Is the query saved? | Yes, in this browser, like the work in the other tools. The page says so |
| Does one reason keep all findings on a line? | Yes. Most lines have one |
| Is a date range always flagged? | Yes, unless the query itself shows that there is no time in it. The name of a column can't tell |
| Is DISTINCT flagged without a join? | No. A list of all cities is a good use of it |
| Why ask for the database? | The same line can be right in one and wrong in another. MySQL gives 0.5 for 1 / 2, and the others give 0 |
| Is this the join checker? | No. That one is about the rows in two tables, and works on paper before there is a query |
