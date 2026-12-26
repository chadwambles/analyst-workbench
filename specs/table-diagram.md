# Spec: Table diagram

Tool id: `table-diagram`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Draws the tables of a database and how they link, from a list of their columns. The tool's point of view: a diagram is only useful when every table has a key and every link goes somewhere. So it looks for the tables and links where something is missing, before anyone writes a query on them.

## What the visitor can do

1. Create, rename, duplicate and delete diagrams.
2. List the columns of each table, or paste them from a spreadsheet or a query.
3. Say which columns are the key, and which link to another table.
4. See the diagram change with every edit.
5. See each link in words, for people who don't read diagrams.
6. Find tables without a key, links to a table that isn't there, and tables that link to nothing.
7. Save the diagram as a picture.
8. See at a glance which diagrams are ready and what each unready one is missing.
9. Export one diagram or all of them.
10. Import diagrams from a CSV file or pasted text.
11. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:table-diagram:v1`.

```
{
  "diagrams": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "columns": [
        {
          "id": "string, unique within the diagram",
          "table": "string, up to 100 characters",
          "name": "string, up to 100 characters",
          "key": "no or key",
          "to": "string, up to 200 characters",
          "link": "many, one or both",
          "why": "string, up to 200 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

The tables are not saved on their own. They are the different names under "Table", in the order in which they first appear.

## Rules

### R1. Status of a diagram

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | There are no columns | "Add a column" |
| 2 | A column has no table | "Name every table" |
| 3 | A column has no name | "Name every column" |
| 4 | The same column is there twice in one table | "Remove a duplicate column" |
| 5 | There are more than 30 tables in the list (R9) | "Make it smaller" |
| 6 | A link goes to a table that isn't there, without a reason | "Add the missing table" |
| 7 | There are more than 30 tables in the diagram, together with those that aren't in the list (R9) | "Make it smaller" |
| 8 | A link names a column that isn't in the table it goes to, without a reason | "Check a link" |
| 9 | A link is "Many to many", without a reason | "Add a table in between" |
| 10 | A table has no key, without a reason | "Choose a key" |
| 11 | There are two tables or more, and one of them has no link to another or from another, without a reason | "Link every table" |
| 12 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, the first column or table with the problem counts. Letter case and spaces around a name never count, because a database sees "Orders" and "orders" as the same.

### R2. Title

New diagrams are added at the top of the list, titled "Untitled diagram". A title can't be empty: clearing it gives "Untitled diagram" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the diagram is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Add a column | Which table do you want to start with? Add its first column. | Add a column |
| Name every table | Column 3 has no table. Which one is it in? | Go to column 3 |
| Name every column | Column 3 has no name. What is it called in "orders"? | Go to column 3 |
| Remove a duplicate column | Column 5, "status" in "orders", is the same as column 3. Delete one of them. | Go to column 5 |
| Make it smaller | There are 34 tables, and more than 30 are hard to read in one picture. Split them into two or more diagrams. | Go to column 95 |
| Add the missing table | "customer_id" in "orders" links to "customers", and that table isn't in the list. Add it, or say why it's fine. | Add "customers" |
| Check a link | "customer_id" in "orders" links to "id" in "customers", and that table has no such column. Check the name, or say why it's fine. | Go to column 2 |
| Add a table in between | "tag" in "products" has a many to many link to "tags". That needs a table in between, with a row for each pair. Add one, or say why it's fine. | Go to column 7 |
| Choose a key | "visits" has no key. Which column is different in every row? Choose "Key" for it, or fill in "Why it's fine" at column 9. | Go to column 9 |
| Link every table | "settings" links to nothing, and nothing links to it. Does one of its columns point to another table, or does another table point to it? Fill in "Links to", or fill in "Why it's fine" at column 12. | Go to column 12 |

### R4. Counts

The bottom bar shows, for the open diagram: the number of tables ("8 tables"), of columns ("41 columns") and of links ("9 links"). One is written as "1 table", "1 column" and "1 link". A table that a link goes to and that isn't in the list doesn't count. A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The columns

"The columns" is a table with:

| Field | What it holds |
|---|---|
| Table | The name of the table, such as "orders" |
| Column | The name of the column, such as "customer_id" |
| Key | "No" or "Key". A new one has "No". A key can be more than one column |
| Links to | Optional. The table that this column points to, such as "customers". Also with its column: "customers.customer_id" |
| Kind of link | "Many to one", "One to one" or "Many to many". A new one has "Many to one": many orders can have the same customer. It only counts for a column that links |
| Why it's fine | Optional. For what the tool flags about this column. At the first column of a table it also counts for that table |

"Add a column" fills in the table of the last column, so that nobody types it again.

In a callout, a name is cut at 60 characters, with "..." behind it.

### R8. Where a link goes

The text under "Links to" is read like this:

1. It is the name of a table in the list. That can have a period in it, such as "shop.orders".
2. Otherwise the part before the last period is the name of a table in the list, and the part behind it is a column.
3. Otherwise the table isn't there. Its name is the part before the last period. It is all of it when there is no period, or when a table in the list starts with the same word and has as many periods, such as "shop.customers" next to "shop.orders".

A link to its own table is a link too, such as "manager_id" in "employees". It doesn't count for "Link every table". One to a table that isn't there does.

With nothing before or after the last period, such as ".id" or "customers.", it is read as one name, or as a table with nothing behind it.

### R9. The diagram

"Diagram" shows a box for each table, with its name on top and its columns under it, in their order, and "key" behind each key.

- An arrow goes from a column to the table it links to. With "Many to many" it has a head at both ends.
- A box shows up to 12 columns. When there are more, keys and links come first, and under them it says "and 8 more".
- A table that isn't in the list, with a link to it, has a box with only its name and "not in the list".
- A name longer than 30 characters is cut there, with "..." behind it. A column or a link without a name isn't drawn.
- No arrow runs over a box, and no two boxes touch.
- Before there is a column with a table and a name, this part isn't there.
- With more than 30 boxes there is no diagram, and it says: "More than 30 tables are hard to read in one picture. Split them into two or more diagrams." A table that isn't in the list counts too.
- "Download picture" gives a PNG file with the title above the diagram, named after the title.
- It scrolls in its own box when it is wider than the page. The page itself never does.

### R10. The links in words

Under the diagram, "The links in words" has a point for each link, in the order of the columns:

- Many to one: "Each row in orders has one row in customers, through customer_id. A row in customers can have many rows in orders."
- One to one: "Each row in passports has one row in people, through person_id. A row in people has one row in passports at most."
- Many to many: "A row in products can have many rows in tags, through tag. A row in tags can have many rows in products."
- To its own table, whatever the kind: "Each row in employees can point to another row in employees, through manager_id."
- With a column behind the table: "through customer_id" becomes "matching customer_id to id", with the column of the other table last. When both have the same name, it is there once.

"Copy the links" copies the title and these points, as Markdown. Without links, this part isn't there.

### R11. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R12. Sample diagrams

- A "See it with sample diagrams" button on the empty state opens `/tools/table-diagram/sample`: the same tool with 17 invented diagrams, some ready and some with something missing.
- A line at the top of that page says "These are sample diagrams. Change anything you like. Your own diagrams are kept separately.", with a "Go to your own diagrams" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's diagrams.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample diagrams" puts them all back.

## Import

### R13. Import

- An "Import diagrams" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a diagram already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each diagram found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 diagrams" (the real number).
- CSV: column names may be in any order and any letter case. Required column: diagram. Ignored, because the tool works them out: missing.
- Rows with the same "diagram number" belong together. Without that column, neighboring rows with the same title become one diagram.
- "key" is "No" or "Key", or also yes, true or primary key. Empty is "No".
- "kind of link" is "Many to one", "One to one" or "Many to many", or also many, one or both. Empty is "Many to one".
- Import takes a diagram that has something to fix. It gets the status that says so.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new diagram. Code block marks around the text are ignored. Text that is not part of a diagram is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That diagram is listed as not imported, with the part that is too long. So is one with more columns than fit.
- Imported diagrams get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported diagram is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R14. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to map tables the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a table diagram." | Downloads `map-tables.zip` |

- Both come from one file, `src/tools/table-diagram/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `map-tables/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open diagram | The layout below |
| Download CSV | All diagrams | `table-diagrams.csv`. One row for each column, and one for a diagram without any. Columns: diagram, row, table, column, key, links to, kind of link, why it's fine, missing, diagram number |
| Download backup | All diagrams | The saved JSON, as a file |
| Restore backup | All diagrams | Reads a backup file. Asks before replacing existing work |
| Download picture | Open diagram | A PNG file of the diagram |
| Copy the links | Open diagram | The links in words, as Markdown |

"missing" is the status of the diagram, or empty when it is Ready.

```
## Web shop

| Table | Column | Key | Links to | Kind of link | Why it's fine |
| --- | --- | --- | --- | --- | --- |
| customers | customer_id | Key |  | Many to one |  |
| customers | email | No |  | Many to one |  |
| orders | order_id | Key |  | Many to one |  |
| orders | customer_id | No | customers | Many to one |  |
| order_lines | order_id | Key | orders | Many to one |  |
| order_lines | line | Key |  | Many to one |  |
| order_lines | product_id | No | products.product_id | Many to one |  |
| products | product_id | Key |  | Many to one |  |
```

An unfinished diagram exports too. Empty cells stay empty. An empty one says "No columns yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your diagrams" with a New diagram button, and the editor.

- **Empty state:** "Which tables belong together?", then "List the columns of your tables, and say which are keys and which link to another table. The tool draws the diagram, and finds tables without a key, links that go nowhere and tables that link to nothing.", with "Start your first diagram", "See it with sample diagrams", "Import diagrams" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, "The columns" with "Add a column" and "Add several at once", "Diagram", "The links in words", then "Duplicate diagram", "Delete diagram" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a diagram shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the diagram open, and a new visit starts at the list.

## Acceptance criteria

### Diagrams

- **AC-1 (allows)** Given no diagrams, when I choose "Start your first diagram", then a new diagram called "Untitled diagram" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a diagram, when I choose "New diagram", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a diagram, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a diagram, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled diagram" again.
- **AC-6 (allows)** Given a diagram, when I choose "Add a column", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a diagram with three columns, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a diagram with 300 columns, then no more can be added, and the tool says so.

### Tables and links

- **AC-11 (allows)** Given columns of three tables, then the bar at the bottom counts the tables, the columns and the links.
- **AC-12 (refuses)** Given a link to a table that isn't in the list, then the status is "Add the missing table", and the button adds a key column for it.
- **AC-13 (refuses)** Given a table without a key, then the status is "Choose a key", and "Key" or a reason at its first column closes it.
- **AC-14 (refuses)** Given a link that is "Many to many", then the status is "Add a table in between", and a reason closes it.
- **AC-15 (refuses)** Given a table that links to nothing and that nothing links to, then the status is "Link every table", and a link or a reason closes it. Given only one table, then it isn't asked.
- **AC-16 (refuses)** Given a link to a column that isn't in the other table, then the status is "Check a link", and a reason closes it.
- **AC-17 (edge)** Given "Orders" and "orders", then they are one table. Given a table named "shop.orders", then a link to "shop.orders" and one to "shop.orders.order_id" both find it.
- **AC-18 (allows)** Given everything is in order, then the status is "Ready" and no callout shows.

### The diagram

- **AC-19 (allows)** Given columns, then the diagram has a box for each table with its columns, and an arrow for each link, and it changes when I change a column.
- **AC-20 (edge)** Given 30 tables with 10 columns each and 60 links, then no arrow runs over a box, no two boxes touch, and the diagram is there within a second.
- **AC-21 (refuses)** Given 31 tables, then the status is "Make it smaller", and there is a line instead of the diagram.
- **AC-22 (edge)** Given a table with 20 columns, then its box shows 12, with the keys and the links among them, and says how many more there are.
- **AC-23 (allows)** Given a diagram, when I choose "Download picture", then I get a PNG file named after the diagram, without details of my device in it.
- **AC-24 (allows)** Given a wide diagram on a phone, then it scrolls in its own box, also by keyboard, and the page doesn't.

### The links in words

- **AC-25 (allows)** Given links of each kind, then each has a sentence that says how many rows belong to how many.
- **AC-26 (allows)** Given links, when I choose "Copy the links", then the clipboard has the title and the sentences.

### Saving

- **AC-27 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same diagram is open.
- **AC-28 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-29 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-30 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-31 (allows)** Given a Ready diagram, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-32 (allows)** Given diagrams with and without columns, when I download CSV, then it has the columns in the listed order, one row for each column, and one row for a diagram without any.
- **AC-33 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-34 (refuses)** Given existing diagrams, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-35 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-36 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two diagrams with the same title.
- **AC-37 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that diagram, and adding it gives the same work.
- **AC-38 (refuses)** Given I have two diagrams, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-39 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-40 (refuses)** Given a CSV with no "diagram" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-41 (edge)** Given a file with one good diagram and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-42 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-43 (refuses)** Given a CSV with text after the last column, then that diagram is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-44 (refuses)** Given pasted text with a note after the columns, when I preview it, then the note is named and is not in any field.
- **AC-45 (refuses)** Given I have just imported three diagrams and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-46 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-47 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-48 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready diagram with no errors.
- **AC-49 (refuses)** Given `SKILL.md`, then it says never to invent a table, a column or a link, to ask for the key of each table, and to put a table between two that link many to many only when I agree, and to ask for notes without names.
- **AC-50 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-51 (allows)** Given the row is open, when I choose "Download skill", then I get `map-tables.zip`, which holds only `map-tables/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-52 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-53 (allows)** Given only a keyboard, then I can make a diagram, copy it, delete it and bring it back.
- **AC-54 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a diagram, then the page does not scroll sideways.

### Sample diagrams

- **AC-55 (allows)** Given no diagrams, when I choose "See it with sample diagrams", then the tool opens with 17 sample diagrams, some "Ready" and some not, and every status is there.
- **AC-56 (refuses)** Given I have diagrams of my own, when I change or delete a sample, then my own diagrams are unchanged, and "Go to your own diagrams" shows them.

## Out of scope

- Sending diagrams to another tool, or importing another tool's files
- Any AI on the site
- Reading a database, or a script that makes tables
- Types of columns. The data dictionary has a place for those
- SQL to make the tables
- Moving the boxes by hand
- More than 30 tables in one picture
- Checking whether the links hold in the data. The join checker writes a query for that

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| How are the tables listed? | By their columns, in one list. That is how a database or a spreadsheet gives them, so they can be pasted at once |
| Where does a reason for a whole table go? | At its first column. A list of tables just for reasons would be one more thing to keep up |
| Why 30 tables? | More than that can't be read on one page |
| How does the diagram show how many? | It doesn't. An arrow goes to the table that a column links to, and the sentences under it say how many. The usual signs, such as a crow's foot, are only clear to people who know them |
| Can the boxes be moved? | No. The tool places them, so that arrows never run over a box |
| Can a table be allowed without a key or a link? | Yes, with a reason. A log or a list of settings can be fine that way |
