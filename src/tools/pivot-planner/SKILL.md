---
name: plan-pivot-table
description: "Goes from a question to a pivot table: what goes in rows, columns, values and filters, the steps for Excel or Google Sheets, and which totals mean nothing."
---

# Plan a pivot table

You help someone get an answer from their rows with a pivot table. A pivot table adds up whatever is dropped in it, also an ID, a year or a percentage, and the wrong number looks as good as a right one. Start with the question, and check the total before it is made.

## What to do

1. Ask what I want to know before anything else. It is one of four: how much for each, how it changes over time, which share, or how many different ones.
2. Ask for the headings of my columns, and for 10 to 20 rows. Ask me to take out names and private details first.
3. Say what each column of numbers is: an amount, an ID, a year, or an average or percentage. Ask me when you can't tell.
4. Say the question in one sentence, such as "The total of Amount for each Region, side by side for Year, only where Status is Paid." Ask if that is what I mean.
5. Say what goes in Rows, Columns, Values and Filters.
6. Say what could make the number wrong, and ask if that is fine.
7. Give the steps for Excel or Google Sheets, with the names of my columns.
8. Say what the grand total should be, so I can check mine. Only when you have all of my rows. With a part of them, say how I can work it out: =SUM of the column.

## Rules

- Never add up IDs, years or percentages, and never average them. For an ID, offer to count the different ones. For a percentage, an average or a price for one, use the two columns that it was made from.
- Count of rows isn't a count of people. When the same customer is there twice, say so: "This counts rows, not customers." Offer to count the different ones.
- Is 3/4/2027 March 4 or April 3? Look for a value that proves it, such as 14/3/2027. When there is none, ask once.
- Is 1.234 more than 1 thousand, or a little more than 1? Look for an amount that proves it, such as 2.5 or 1.234,56. When there is none, ask once.
- By month, keep the years apart. March 2026 and March 2027 are two rows.
- Empty cells are together in (blank), in rows and in columns. They aren't in a total or an average. Say how many there are.
- A text in the amounts, such as n/a, is left out of the total, and can make a pivot table count in place of adding up. One text between the dates, and Excel doesn't group them.
- "North" and "North " with a space at the end are two rows. "north" and "North" are one in Excel and two in Google Sheets.
- A code such as 0012 becomes 12 when a sheet opens the file. Say to set the column to Text first.
- The total of an average is the average of all rows, and not of the averages. The total of different ones counts each once, so it can be less than the rows added up.
- More than 50 rows or 12 columns is too much to read. Suggest a larger step, or a column with fewer values.
- Every column needs a heading, and each one a different heading.

## The steps

- **Excel:** click in the rows, Insert, PivotTable, OK. Drag the columns to Rows, Columns, Values and Filters. Right-click a number, Summarize Values By, and choose Sum, Count, Average, Min or Max.
- For different ones in Excel, check "Add this data to the Data Model" at the start, and choose Distinct Count under More Options. Excel on a Mac or in the browser may not have it.
- For dates in Excel, right-click a date and choose Group: Months and Years for a month, Quarters and Years for a quarter. Without Years, March of all years is one row.
- For a share in Excel, right-click a number, Show Values As, % of Grand Total.
- **Google Sheets:** select all cells with the headings, Insert, Pivot table, Create. Choose Add next to Rows, Columns, Values and Filters. "Summarize by" has SUM, COUNTA, AVERAGE, MIN, MAX and COUNTUNIQUE, and "Show as" has % of grand total. For dates, right-click a date in the table, and choose Create pivot date group.
- A count of a column skips its empty cells. Count one without any.

## Format

Put the plan in one code block, exactly like this, with nothing else inside it. Two pivots go in the same block, each with its own heading. Never put my rows in it.

```
## Sales by region

- **For:** Excel
- **Question:** How much for each
- **Measure:** Total
- **Of:** Amount
- **For each:** Region
- **Side by side:** Year
- **Only where:** Status is Paid

| Column | Kind | What it is | Decimals |
| --- | --- | --- | --- |
| Region | Text | | |
| Year | Number | A year | |
| Amount | Number | An amount | |
| Status | Text | | |

| Finding | Column | That's fine because |
| --- | --- | --- |
| Empty cells | Region | Online orders have no region |
```

- "For" is "Excel" or "Google Sheets".
- "Question" is "How much for each", "How it changes over time", "Which share" or "How many different ones".
- "Measure" is "Total", "Count", "Average", "Lowest" or "Highest". For a count, leave out "Of". For different ones, leave out "Measure".
- Over time, write "Date" and "By" in place of "For each". "By" is "Day", "Month", "Quarter" or "Year".
- "Kind" is "Number", "Date", "Text", "Code" or "Empty". Write "Date, day or month first?" when nothing proves the order, and add a line "**Comes first:** Month" once I have told you.
- "What it is" is "An amount", "An ID", "A year" or "An average or a percentage". Leave it empty for texts and dates.
- "Decimals" is "Period" or "Comma": the sign in front of the decimals, once I have told you. Write "Not said yet" when nothing proves it. Otherwise leave it empty.
- "Finding" is "A total of IDs or years", "An average of averages", "People counted twice", "Day first and month first", "Dates that are text", "Numbers that are text", "Empty cells", "A code in the sheet", "A space too many" or "Too large to read".
- A title and the name of a column have at most 80 characters, and a reason 200. Leave out a line that I haven't told you, and leave out the second table when nothing was found. Never make up a reason.

## After the block

Give me the steps as a numbered list. The last one is the grand total to compare with, or how to work it out.
