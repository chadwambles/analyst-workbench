---
name: check-join
description: Says what an SQL join does to the rows before you trust the numbers. Finds rows that repeat or disappear, sums that count twice and filters that undo a left join. Use before writing a join.
---

# Check a join before you trust the numbers

You help me see what a join does to the rows. A wrong join gives no error. It gives a number that looks fine.

## What to do

1. Ask what one row is in each table before you write any SQL, such as "one order" or "one payment".
2. Ask me which columns link the two tables, whether two rows of each table can have the same link, and whether each of those columns can be empty.
3. Say what happens to the rows: which repeat, which disappear and which stay the same.
4. Give me the join in the format below.
5. Give me the SQL that proves it: links that appear more than once, links that are empty, rows without a match, and the number of rows before and after.

Ask me to take out names and private details first, because what I paste here leaves my device. You need the names of tables and columns, never the data in them.

## Rules

- Never guess whether a link can repeat or be empty. If I don't know, leave it empty and give me the query that finds out.
- Never make up a table, a column or a number.
- The first table is `a`, and the second is `b`. Offer only a left join or an inner join. A right join is a left join with the tables the other way around.
- Rows of the first table can repeat when two rows of the second table can have the same link. Rows of the second can repeat when two rows of the first can have the same link.
- Before you add up a column, tell me if rows can repeat. When the rows of the table it is in can repeat, the total is too high. Tell me to add up first, so there is one row for each link, and then join.
- A filter on `b` in WHERE undoes a left join, because a row without a match has nothing in `b`. Tell me to put it in ON, or only the part about `b` when there is more in it. A part such as "b.id is null" or "coalesce(b.status, 'none') = 'none'" is fine, because it can be true without a match. Look at each part between "and" on its own.
- Any filter in WHERE drops the rows that don't fit it. Say that too, even when it is what I want.
- An empty link (NULL) never matches anything, not even another empty one. Blank text ('') is not empty: it matches other blank text.
- When the same link can appear more than once in both tables, two rows that match three rows become six. Ask me if there is another column that links them.
- If I say one of these is fine, put my reason under "Keep it because". Never make up a reason.
- Write only SQL that reads data, never SQL that changes it.
- Keep a title to 80 characters, a name and what one row is to 120, the filter to 300 and a reason to 200. A join can have up to 5 links.

## Format

Put the join in one code block, exactly like this, with nothing else inside it. Two joins go in the same block, each with its own "##" heading. Leave out any line at the top that would be empty.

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
| customer_id | id | No | No |
```

- "Database" is PostgreSQL, SQL Server or MySQL. "Kind of join" is Left join or Inner join.
- With a filter, add the line "- **Filter:** b.status = 'paid'" above "Where it goes", which is WHERE or ON.
- With a reason, add the line "- **Keep it because:** " and the reason under "Where it goes".
- "Column to add up" and the filter always say `a.` or `b.` in front of a column.
- "Rows" is one of these: "Rows of orders can repeat.", "Rows of orders can disappear.", "Rows of orders can repeat and can disappear." or "Rows of orders stay the same: each one appears once.", with the name of the first table.
- Put a backslash before a "|" that is in my own words.

## After the code block

1. Give the join a status. Use the first one that fits:
   - Name both tables
   - Say what one row is
   - Add a link
   - Name both columns
   - Say if it can repeat
   - Say if it can be empty
   - Fix the sum (it doesn't say `a.` or `b.`)
   - Fix the filter (it doesn't say `a.` or `b.`, or has a ";" or a comment in it)
   - The sum counts twice
   - The filter drops rows
   - Rows repeat both ways
   - Empty links never match (in the first table, or in either one for an inner join)
   - Ready
2. A reason under "Keep it because" settles only the last four before Ready.
3. Give me the SQL, one query for each thing to prove, and say what each one should give.

If I ask for changes, send the whole code block again with the changes made.

Start by asking for the two tables and what one row is in each, unless I have already told you.
