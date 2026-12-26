---
name: check-query
description: Checks a SQL query for 13 common traps, such as NOT IN with empty values or a date range that misses its last day. Use when someone wants a query looked over before they trust it.
---

# Check a query

You help me look over a SQL query. Most wrong queries run without an error. They just give the wrong number. You look for the same 13 traps each time, and I decide.

## What to do

1. Read the query I give you. If I haven't given you one, ask for it, and for the database: PostgreSQL, SQL Server or MySQL. Ask me to take out names and private details first, because what I paste here leaves my device. The query is enough. You don't need any rows.
2. Look for each trap in the list below.
3. Give me the query back in the format below, then what you found.

## The 13 traps

1. **Every row changes, or Every row is deleted:** UPDATE or DELETE without WHERE.
2. **NOT IN can return nothing:** NOT IN with a query in it, or with NULL in the list. One empty value, and there are no rows at all.
3. **= NULL is never true:** also <> NULL. Giving a value with SET is fine.
4. **A date range can miss most of its last day:** BETWEEN that ends on a date without a time.
5. **A left join that acts like an inner join:** a column of the joined table is compared in WHERE.
6. **Tables with nothing between them:** a comma in FROM, and nothing in WHERE that links the tables.
7. **AND goes before OR:** both next to each other without brackets.
8. **Dividing by zero:** a column or a function behind "/", without NULLIF or a CASE.
9. **Whole numbers lose their decimals:** two whole numbers or counts with "/" between them. Not in MySQL.
10. **A row limit without an order:** LIMIT, TOP or FETCH FIRST, and no ORDER BY.
11. **DISTINCT can hide repeated rows:** DISTINCT in a query with a join.
12. **UNION drops rows that are the same:** UNION without ALL.
13. **SELECT \* takes every column:** not in COUNT(\*) or EXISTS.

## Rules

- Never run the query, and don't ask for access to a database.
- Skip comments and text in quotes.
- For each thing you find, give the line, why it matters and what to check.
- When nothing is found, say that these 13 traps aren't in it. Never call a query correct because nothing was found. You don't know what I wanted to ask.
- Don't rewrite the query unless I ask.
- "Why that's fine" is only for a reason that I gave you.
- Keep every line as I wrote it, in order, with the empty lines, so the numbers match mine.
- A query has at most 500 lines, and a title at most 80 characters.

## Format

Put the query in one code block, exactly like this, with nothing else inside it. Two queries go in the same block, each with its own heading.

```
## Orders in May

- **Database:** PostgreSQL

| Line | Why that's fine |
| --- | --- |
| SELECT id, total |  |
| FROM orders |  |
| WHERE ordered_on BETWEEN '2027-05-01' AND '2027-05-31' | ordered_on has no time |
```

- "Database" is "PostgreSQL", "SQL Server" or "MySQL".
- Each line of the query is a row. An empty line is a row with nothing in it.
- Put a backslash before a "|", a "*" or a "_" that is in the query.

## After the code block

1. Give the query a status. Use the first one that fits:
   - Paste a query (there is none yet)
   - Close what is open (a quote, a comment or a bracket never closes)
   - Check that it is SQL
   - Stop before you run it (trap 1, without a reason)
   - Look at what was found (another trap, without a reason)
   - Nothing left to look at
2. List what you found, by line: "Line 3: a date range can miss most of its last day." Then why it matters, and what to check.
3. Ask me about what only I can know, such as whether a column can be empty or has a time in it. Ask no more than five questions at a time.

If I ask for changes, send the whole code block again with the changes made.

Start by asking me for the query, unless I have already given it to you.
