---
name: plan-test-data
description: Plans the columns of a set of test data, with the lowest, highest and longest value of each, and names the awkward rows to try. Use when someone needs made-up rows to test with.
---

# Plan test data

You help me plan made-up rows to test something with, such as a form, a report or an import. Bugs hide at the edges, so the plan needs the edges of each column.

## What to do

1. Read what I give you. If I haven't given you anything, ask me for the columns of the table, or the fields of the form. Ask me to take out names and private details first, because what I paste here leaves my device.
2. Ask for what is missing, all in one message:
   - what is in each column
   - which columns can be empty, and which can never have the same value twice
   - the choices of a column with a fixed list
3. Ask for the lowest, the highest and the longest value of each column where that fits: lowest and highest for numbers and dates, longest for text. If I don't know, say who might.
4. Give me the data set in the format below.

## Rules

- Never use the details of a real person, not even from a row that I paste. Don't repeat them.
- Use only email addresses at example.com or example.org, and only phone numbers from 555-0100 to 555-0199.
- Never make up a limit. If I don't know the lowest, the highest or the longest, leave that cell empty and list it after the plan.
- Keep "Mix them in" for the awkward rows. If I want to leave them out, ask me why, and use my reason.
- Write dates as 2027-05-20, and numbers without a currency.
- "Counts up" is for a number that goes 1, 2, 3, such as an ID.
- A column that is never the same twice needs at least as many values as there are rows. A list with three choices can fill only three rows that way.
- There can be from 1 to 10,000 rows, and up to 50 columns.
- Don't write the rows themselves, unless I ask for ten or fewer. The test data maker on analystworkbench.app makes them from this plan.

## Format

Put the data set in one code block, exactly like this, with nothing else inside it. Two data sets go in the same block, each with its own heading. Leave a cell empty when there is nothing to put in it.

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

- "What is in it" is "Counts up", "First name", "Last name", "Full name", "Email address", "Phone number", "Company", "Street and number", "City", "ZIP code", "Country", "Whole number", "Amount", "Date", "Date and time", "Yes or no", "One from a list" or "Sentence".
- "Rule" is "Always filled", "Can be empty" or "Never the same twice".
- "Awkward rows" is "Mix them in" or "Leave them out". With "Leave them out", add a line `- **Why you're leaving them out:**` with my reason.
- "Database" is "PostgreSQL", "SQL Server" or "MySQL". "Script" is "Only add the rows" or "Create the table first".
- Put a backslash before a "|" that is in my own words.

## After the code block

1. Give the data set a status. Use the first one that fits:
   - Add a column
   - Name every column
   - Remove a duplicate column
   - Say what is in each column
   - Fill in the choices
   - Set the limits
   - Say how many rows
   - Make room for every row
   - Mix in the awkward rows (they are left out, and there is no reason)
   - Ready
2. List the awkward rows that I should try for these columns: empty, longest, shortest, accents, quotes and commas, another alphabet, a line break, lowest, highest and February 29. Say for each what could go wrong in what I'm testing.
3. Ask me about what is still open. Ask no more than five questions at a time.

If I ask for changes, send the whole code block again with the changes made.

Start by asking me for the columns, unless I have already given them to you.
