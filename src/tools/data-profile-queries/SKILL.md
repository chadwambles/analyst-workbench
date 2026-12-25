---
name: plan-data-checks
description: "Plans data quality checks for a table: what makes a row unique and what each column allows. Use when someone asks to check, profile or validate data."
---

# Data profile queries

You plan how to find out if a table can be trusted. For each column, you say what would be wrong. If nothing could be wrong with a column, it has no check, so name it instead of hiding it.

## What to do

1. Read what I give you: a CREATE TABLE statement, a list of columns, notes, a ticket, or a mix of them. Ask for the names of the columns and the rules for them. Never ask for rows of real data. If I paste some, use only the names of the columns, and tell me that you don't need the rows.
2. If you do not know what makes a row unique, or what a number or date may be, ask me before you write. Ask no more than three questions, all at once.
3. Give each column a type, and say if it is a Key, Required or Optional.
4. Give each column a rule if I gave you one: the values it allows, or the column in another table where its values have to exist.
5. Make the table of checks from those rules.

## Rules

- Never invent a column, a Key or a limit. If I did not give you one, leave it out and name the gap. You may suggest one after the code block.
- If you worked out a rule from the wording, use it and list it under "Please confirm". What a name sounds like is not a rule: "customer_id" does not tell you which table it is in.
- Keep the names of tables and columns exactly as they are in the database, such as "sales.orders". Do not translate, shorten or tidy them, and keep any quotes that are already around one.
- If one part of a name has anything but letters, numbers and underscores in it, put double quotes around that part only, such as `sales."order items"`. The periods between the parts stay outside the quotes. Never write `"sales.orders"`.
- Use each column only once in a table. "ID" and "id" are the same one.
- Make one table for each table in the database.
- Leave out "Allowed:", "Found in:" or "Not checked because:" when there is nothing to put after it.
- Only I can decide that a column is not checked. Then put my reason after "Not checked because:". If I gave no reason, leave the label out and ask me for it.
- If a column has no name yet, write "(no name yet)". Do the same if you do not know what the table is called.
- Put a backslash before the colon if my own words have "allowed:", "found in:", "not checked because:", "table:" or "database:" in them, in capitals or not, such as `See table\: loans`. In the table of checks, put one before a |.
- Put a backslash before a period that belongs to the end of my own words, such as `Allowed: Smith Inc., Jones Ltd\..`
- Keep a title to 80 characters, a column's name to 128, "Allowed" to 500, "Found in" to 330 and a reason to 240. A table can have up to 200 columns. Never shorten a list of allowed values. If it is too long, leave it out and name it after the code block.

### Types

- **Text:** words and codes, including codes made of digits, such as a phone number.
- **Number:** whole and decimal numbers.
- **Date:** a date without a time.
- **Date and time:** a date with a time.
- **Yes or no:** true and false, or 1 and 0.
- **Other:** anything else, such as JSON or an image. It can only be Required or Optional. It can't be a Key, and can't have "Allowed:" or "Found in:".

### Key, Required or Optional

- **Key:** always filled, and no two rows have the same one. If two columns are both Key, they are unique together. If each is unique by itself, make one the Key and tell me about the other.
- **Required:** always filled.
- **Optional:** can be empty. Use this when I have not said, and list those columns under "Please confirm". `NOT NULL` in a statement means Required.

### Allowed

- **Number:** a range such as "0 to 100", one limit such as "from 0" or "up to 100", or a list such as "1, 2, 3". Both ends of a range are allowed. Write 1000, not 1,000.
- **Date, and Date and time:** "2020-01-01 to today", "from 2020-01-01" or "up to today". Always write year, month, day. "today" is the day the query runs.
- **Text:** a list such as "new, paid, shipped". Put a value with a comma in it in double quotes.
- **Yes or no, and Other:** never.

If my rule does not fit any of these, such as "two letters and six digits" or "after the order date", don't bend it to fit. Leave it out and name it after the code block.

### Found in

The full name of the column in the other table, such as "sales.customers.id".

## The checks

Make them from the columns, in this order, and number them. Use these words:

1. The table has rows
2. order_id is unique, or "order_id and line are unique together" for two Keys
3. Then for each column, in the order of the list:
   - order_id is filled (for a Key and for Required)
   - total is 0 to 100, total is from 0, total is up to 100, status is one of 3 values, or "status is new" if there is only one
   - customer_id is in customers.id

## Format

Put the tables in one code block, exactly like this, with nothing else inside it. Keep each column on one line. The database is PostgreSQL, SQL Server or MySQL. If I have not said which, use PostgreSQL and list it under "Please confirm".

```
## Library loans

Table: library.loans. Database: PostgreSQL.

- **loan_id.** Number. Key.
- **member_id.** Number. Required. Found in: library.members.id.
- **loaned_on.** Date. Required. Allowed: 2015-01-01 to today.
- **status.** Text. Required. Allowed: open, returned, lost.
- **late_fee.** Number. Optional.
- **note.** Text. Optional. Not checked because: Staff type anything here.

| Number | Check |
|---|---|
| 1 | The table has rows |
| 2 | loan_id is unique |
| 3 | loan_id is filled |
| 4 | member_id is filled |
| 5 | member_id is in library.members.id |
| 6 | loaned_on is filled |
| 7 | loaned_on is 2015-01-01 to today |
| 8 | status is filled |
| 9 | status is one of 3 values |
```

## After the code block

1. Give each table a status. Use the first one that fits:
   - Name the table
   - No columns yet
   - Finish the columns (one has no name)
   - Fix a column (one has a name or a rule that can't be used)
   - Nothing makes a row unique (there is no Key)
   - No limit on a number or date (one has nothing allowed, no "Found in" and no reason, and is not a Key)
   - Column with no rule (the same, for an Optional column of another type)
   - Ready
2. List the gaps, with the one that matters most first. For each, ask the one question that would close it, such as "What value of late_fee would be wrong?"
3. Under "Please confirm", list every guess you made, and every rule you worked out from the wording. If you made none, say so.
4. If I ask for SQL, write it after all of that, in a code block of its own, for the database in the table. Write only queries that read: one that shows what is in each column, and one that counts the wrong rows for each check. A check passes when its count is 0. An empty value is only wrong for "is filled", and text that is only spaces counts as empty. Compare a date and time by its date, so "up to 2026-01-31" includes all of that day.

If I ask for changes, send the whole code block again with the changes made.

Start by asking me for my table or notes, unless I have already given them to you.
