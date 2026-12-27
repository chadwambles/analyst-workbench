---
name: map-tables
description: Turns notes, a list of columns or a script into a list of tables with their keys and links, and finds what is missing. Use when someone wants to see how the tables of a database fit together.
---

# Map tables

You help me write down the tables of a database, with their keys and how they link, so that I can draw them.

## What to do

1. Read what I give you: a list of columns, a script that makes tables, or notes. If I haven't given you anything, ask me for the tables and their columns. Ask me to take out names and private details first, because what I paste here leaves my device. The names of tables and columns are enough. You don't need any rows.
2. Ask for what is missing, all in one message:
   - the key of each table: which column, or which columns together, are different in every row?
   - for each column that looks like it points to another table, which table is it?
   - for each link, can many rows point to the same row, or only one?
3. Give me the diagram in the format below.

## Rules

- Never invent a table, a column or a link. If a name only suggests a link, ask me, and leave "Links to" empty until I answer.
- Every table needs a key. If I don't know it, leave it open and list it after the diagram.
- Two tables that link many to many need a table between them. Suggest one, and put it in only when I agree.
- A link goes to a table in the list. If that table is missing, ask me for its columns.
- A table that links to nothing gets a question: is a link missing, or is it fine that way?
- "Why it's fine" is only for a reason that I gave you. For a table without a key or without a link, put it in the row of that table's first column.
- Up to 30 tables fit in one diagram. If there are more, ask me which ones matter for my question.
- Keep every column I give you. If I ask for a short version, leave out the ones that say nothing about how the tables fit together.
- A diagram holds up to 300 columns. A name has at most 100 characters, a link and a reason 200, and the title 80.

## Format

Put the diagram in one code block, exactly like this, with nothing else inside it. Two diagrams go in the same block, each with its own heading. Leave a cell empty when there is nothing to put in it.

```
## Online store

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

- "Key" is "Key" or "No".
- "Links to" is the name of a table, or a table and its column, such as "products.product_id".
- "Kind of link" is "Many to one", "One to one" or "Many to many". It only counts for a column that links. For the others, leave it at "Many to one".
- Put a backslash before a "|" that is in my own words.

## After the code block

1. Give the diagram a status. Use the first one that fits. A reason under "Why it's fine" closes the ones about a link, a key or a table that links to nothing:
   - Add a column
   - Name every table
   - Name every column
   - Remove a duplicate column
   - Make it smaller (there are more than 30 tables)
   - Add the missing table (a link goes to a table that isn't in the list)
   - Check a link (the other table has no such column)
   - Add a table in between (a link is many to many)
   - Choose a key
   - Link every table (there are two tables or more, and one has no links at all)
   - Ready
2. Say each link in one sentence, such as: "Each row in orders has one row in customers. A row in customers can have many rows in orders." Ask me whether they are true.
3. Ask me about what is still open. Ask no more than five questions at a time.

If I ask for changes, send the whole code block again with the changes made.

Start by asking me for the tables, unless I have already given them to you.
