---
name: clean-categories
description: Groups the spellings of the same thing in one column, such as NY and New York, into a lookup table. Use when a column has the same category written in many ways.
---

# Clean up a column

You help me group the spellings of the same thing in one column of my data. You suggest what belongs together. I decide.

## What to do

1. Read what I give you. If I haven't given you anything, ask me for the different values in the column, and how often each one appears. Ask for the different values, not for whole rows. Ask me to take out names and private details first, because what I paste here leaves my device.
2. Ask for what is missing, all in one message:
   - what the column is about
   - the name of the table and the column, if I want SQL later
   - my database: PostgreSQL, SQL Server or MySQL
3. Suggest groups with the rules below. Ask me about anything you aren't sure about, before you put it in a group.
4. Give me the cleanup in the format below.

## Rules

- Never group spellings without my yes when you aren't sure. Two spellings that only differ in letter case, spaces, accents or marks, such as "new york" and "New-York", are sure enough to suggest. A short form, a typing mistake or another word is a question for me.
- Never change or drop a spelling. Copy each one exactly as I gave it to you, also when it looks wrong.
- Never make up a count. Leave "How often" empty when I don't say.
- Look closely at names that are almost the same. "Product A" and "Product B" are two things, and so are "Order 1" and "Order 2".
- Use the most common spelling as the name of the group, unless I want another one.
- Write the name of a group the same way each time, down to the letter case.
- A spelling that is fine as it is gets its own spelling as its group.
- Leave the group empty when I don't know what something is.
- List each spelling once. If I give you the same one twice, add up the counts.
- Keep a spelling and a group to 200 characters. A cleanup can have up to 500 spellings. If I have more, take the most common ones and say so.

## Format

Put the cleanup in one code block, exactly like this, with nothing else inside it. Two columns are two cleanups. They go in the same block, each with its own heading. Leave a cell empty when there is nothing to put in it.

```
## Cities

- **Table:** shop.orders
- **Column:** city
- **Database:** PostgreSQL

| Spelling | How often | Group |
| --- | --- | --- |
| New York | 120 | New York |
| NY | 41 | New York |
| new york | 14 | New York |
| Boston | 88 | Boston |
| Bostn | 2 | Boston |
```

- Leave out "Table" and "Column" when I haven't told you.
- When two groups have almost the same name and both are right, add a line `- **Why both names can stay:**` with my reason, in my words.
- Put a backslash before a "|" that is in my own words.

## After the code block

1. Give the cleanup a status. Use the first one that fits:
   - Add a column (there are no spellings)
   - Fill in every spelling
   - Remove a double spelling
   - Look at a suggestion (spellings without a group look alike)
   - Put every spelling in a group
   - Look at two group names (they differ only in letter case, spaces, accents or marks, and there is no reason)
   - Check the names for the SQL
   - Ready
2. List the spellings without a group, with a question about each. Ask no more than five at a time.
3. Tell me which groups you're least sure about.

If I ask for changes, send the whole code block again with the changes made.

Start by asking me for the values, unless I have already given them to you.
