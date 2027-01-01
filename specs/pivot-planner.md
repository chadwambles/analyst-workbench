# Spec: Pivot planner

Tool id: `pivot-planner`
Status: approved 2026-12-29, updated 2026-12-31

## Purpose

Goes from a question to a pivot table: what to put in rows, columns, values and filters, what the result is, and how to make it in Excel and Google Sheets. The tool's point of view: a pivot table adds up whatever you drop in it, also an ID, a year or a percentage. It flags a total that means nothing before you make it.

## What the visitor can do

1. Create, rename, duplicate and delete pivots.
2. Open a CSV or paste rows.
3. Choose what you want to know: how much for each, how it changes over time, which share, or how many different ones.
4. See what goes in rows, columns, values and filters, and the result as a table.
5. See what gives a wrong or empty number, and keep it with a reason.
6. Copy the steps for Excel or Google Sheets, and the result.
7. See at a glance which pivots are ready and what each unready one is missing.
8. Export one pivot or all of them.
9. Import pivots from a CSV file or pasted text.
10. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:pivot-planner:v1`.

```
{
  "pivots": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "program": "excel or sheets",
      "kind": "empty, each, time, share or different",
      "measure": "count, sum, average, lowest or highest",
      "value": "string, up to 80 characters",
      "by": "string, up to 80 characters",
      "across": "string, up to 80 characters",
      "date": "string, up to 80 characters",
      "step": "day, month, quarter or year",
      "filter": "string, up to 80 characters",
      "keepOnly": "string, up to 80 characters",
      "order": "empty, dmy or mdy",
      "largest": "empty or yes: whether the largest is first",
      "size": "string, up to 10 characters",
      "shape": "string, up to 20 characters: the size of the result, such as 12 by 4 or 12 groups",
      "opened": "string, up to 60 characters: which opening the rows on the page came from",
      "columns": [
        {
          "id": "string, unique within the pivot",
          "name": "string, up to 80 characters",
          "kind": "number, date, text, code or empty",
          "use": "empty, amount, id, rate or category",
          "cells": "empty, full or gaps: whether it has empty cells",
          "order": "empty, dmy, mdy, both or open: what its dates prove",
          "decimals": "empty, period, comma or open: which sign is for decimals, when only the visitor can say it"
        }
      ],
      "keeps": [
        {
          "id": "string, unique within the pivot",
          "finding": "string, up to 40 characters",
          "column": "string, up to 80 characters",
          "why": "string, up to 200 characters",
          "gone": "empty or yes: whether it is not found with the question as it is now"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

A pivot holds up to 100 columns and 20 reasons. "size" is the number of rows. "use" is what the visitor or the tool says that a column is (R9).

**The rows are never saved, and neither is the result.** Saved are the names of the columns and the choices. "keepOnly" is the one value that the visitor typed or chose for the filter. After a refresh, the plan and the steps are still there. To see the result again, open the file again.

## Rules

### R1. Status of a pivot

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
| --- | --- | --- |
| 1 | There are no columns | "Open your rows" |
| 2 | No kind of question is chosen | "Say what you want to know" |
| 3 | A field that the question needs is empty | "Finish the question" |
| 4 | The order of day and month isn't clear in the date that is used, and it isn't by year | "Say which comes first" |
| 5 | Nothing proves what the period is for in the amounts that are used, and it isn't answered (R9) | "Say what the period means" |
| 6 | Something of R11 is found, and there is no reason | "Look at what was found" |
| 7 | Otherwise | "Ready" |

A date whose year can be read in two ways gives no result, also by year: 27-03-14 when no other short date has its year at the end for sure, and a short year from 30 to 79, which is 1950 in one sheet and 2050 in another. It is the finding "Dates that are text" of R11, and asks to write the years with four digits.

Text that is only spaces counts as empty.

### R2. Title

New pivots are added at the top of the list, titled "Untitled pivot". A title can't be empty: clearing it gives "Untitled pivot" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one callout, in the bottom bar, naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the status is "Ready" the callout is not shown.

| Status | Message | Button |
| --- | --- | --- |
| Open your rows | Open a CSV, or paste the rows with their headings. They're never saved. | Open a CSV file |
| Say what you want to know | What do you want to know from these rows? | Go to "Your question" |
| Finish the question | Which column has the amounts? | Go to that field |
| Finish the question, for different ones | What do you want to count, such as customers? | Go to that field |
| Finish the question, without a "for each" | For each what? Choose a column. | Go to that field |
| Finish the question, without a date | Which column has the dates? | Go to that field |
| Finish the question, with a filter without a value | Which value of Status do you want to keep? | Go to that field |
| Say which comes first | Is 3/4/2027 March 4 or April 3? | Go to the question |
| Say what the period means | Is 1.234 more than 1 thousand, or a little more than 1? | Go to the question |
| Look at what was found | "Customer ID" is an ID. Adding up IDs gives a number that means nothing. | Go to "What was found" |

The callout always says 3/4/2027 and 1.234. The question itself has a value of the column.

### R4. Counts

The bottom bar shows, for the open pivot: the number of rows that were read ("340 rows"), the size of the result ("12 by 4", or "12 groups" without "side by side"), and how many findings have no reason ("1 to look at"). Without a result it shows "No result yet". A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The rows

"Your rows" has "Open a CSV file" and "Paste rows". The shared reader of CSV files is used, with its limits: 10 MB, 100,000 rows and 100 columns, and its messages. Rows copied from a sheet come in with their columns.

- The first row that isn't empty has the headings. When it looks like data, nothing is read yet, because headings are saved: "The first row looks like data, not like headings. Headings are saved, and rows never are." The buttons are "Use it as headings" and "Take something else". A first row with only names and words can't always be recognized.
- An empty heading becomes "Column C". Two headings that are the same get a number: "Amount (2)". Capital letters don't make a difference. The steps then start with: "First give column C a heading in your sheet. A pivot table needs one for each column." For the second of two that are the same, they say to give that column the heading "Amount (2)".
- For each column the tool works out the kind: number, date, text, code (a number with zeros in front or more than 15 digits) or empty. A number may have a sign for money, a comma for thousands, a percent sign or parentheses. 1E+05, .5, +5 and 12. are numbers too, as in Excel. When a column shows that the comma is for decimals, 1,250 in it is 1.25.
- Opening another file replaces the rows. Choices stay for columns with the same names, and the others are emptied, with a line that names them. When the value of the filter isn't in the new rows, it is emptied too, and the page asks for one. "Undo" brings back what was there.
- Under it: "Your rows are never saved. They are gone when you close or refresh the page. The names of your columns are saved."

### R8. Your question

Four kinds. Nothing is typed in free text, so nothing can be misunderstood.

| Kind | It asks for | In the pivot |
| --- | --- | --- |
| How much for each | "Total, count, average, lowest or highest", "of" a column (not for a count), "for each" a column, and if wanted "side by side for" another one | Rows: "for each". Columns: "side by side". Values: the column |
| How it changes over time | The same, with "Date" and "by" day, month, quarter or year in place of "for each" | Rows: the date, in groups. Columns: "side by side" |
| Which share | A total or a count, "of" a column, "for each" a column | Rows: "for each". Values: shown as % of the total |
| How many different ones | "How many different" a column, such as customers, and "for each" another one | Rows: "for each". Values: a count of different ones |

- A column has one place, as in a pivot table: "for each" or the date, "side by side for", or "only where". Choosing it in one of them empties the other.
- "only where" a column is one value is the filter, and is optional. It offers the values of that column, up to 200.
- "In words" shows the question as a sentence: "The total of Amount for each Region, side by side for Year, only where Status is Paid."
- By year and by month: months of two years are never put together. The month is shown as 2027-03. A line says that Excel puts March of all years together, unless Years is chosen too. Excel shows the year and the month under each other, and Google Sheets writes 2027-Mar.

### R9. What a column is

The tool suggests what a column of numbers or codes is, from its name and its values. A column of texts can be an ID by its name. The visitor can change it under "What is this column?".

| Use | Suggested when |
| --- | --- |
| An ID | The name ends in ID, No, Number, Code, Key, Zip, Postcode, Phone, Telephone, Mobile, SKU or #, or is one of these. "Total number" and "Paid (yes/no)" aren't. Or the column has codes. Or the values are whole numbers that are all different in at least 20 rows, and the name doesn't say that it is an amount |
| A year | Every value is a whole number from 1900 to 2100, and the name has Year in it |
| An average or a percentage | The name has Average, Avg, Rate, Pct, %, Percent, Percentage, Share, Ratio, Per, Price each or Unit price in it, or the values have a percent sign |
| An amount | Otherwise |

A year counts as a category: it can be in rows and columns, and not be added up.

**What a period means.** 1.234 can be a little more than 1, or more than 1 thousand. When the question adds up, averages or compares a column with such an amount, and no value in the column proves which, the tool asks once: "Is 1.234 more than 1 thousand, or a little more than 1?", with the two as buttons.

- Proof is a value that can only be read in one way, such as 2.5, 0.234, 1250.500, 1.234,56 or 1,234,567.
- It asks with the first amount above 0 that doesn't end in .000. When there is none that doesn't, it asks "Is 12.000 12 thousand, or only 12?"
- There is no result and no finding before the answer. The last step says "Check the grand total. Say what the period means, and the number to compare it with is here."
- The answer can be changed: "The period in Amount is for", with "Thousands" and "Decimals".
- The answer is saved with the column. When other rows prove the other meaning, the proof wins. When they prove nothing, the answer stays.
- After an answer, a line by the result says: "Is 1.234 also more than 1 thousand in your sheet? If not, the date and number fixer can clean the column first." For the other answer it says "also a little more than 1".
- 1,234 with a comma, alone, is more than 1 thousand without a question, as in files in English.
- A count of rows and a count of different ones never ask it.

### R10. The result

"The result" is worked out in the page, in the way of a pivot table.

- Empty cells are a group of their own, "(blank)", in rows and columns. In an amount they are skipped: not in a total, not in an average. A line by the result says how many: "1 row has no Amount, so it isn't in these numbers." "Count" counts the rows. A line says that a count of a column in a pivot table skips its empty cells, so the steps use a column without any.
- A text in a column of amounts is skipped, and is a finding. A group with only texts has a total of 0 and no average.
- A cell with only spaces counts as empty here, in "(blank)". A pivot table makes a group of its own of it, and the finding says so.
- A total, an average, a lowest and a highest have no number when there is a date among the amounts, because a sheet has a date as a large number.
- Dates with a time are a group for each time, until the question is how it changes over time. A value that isn't a date is then under "Not a date".
- Capital letters don't matter for a group: "north" and "North" are one, shown as the first of them, as in Excel. In Google Sheets they are two, and a line says so when it happens.
- A space at the end makes another group. That is a finding. With the Data Model, which "How many different ones" needs in Excel, it doesn't: "North " and "North" are one there, and the page shows it that way for Excel.
- "How many different ones" counts an empty cell as one more in Excel with the Data Model. The page does the same for Excel, and says so: "One of these is the empty cell." Capital letters don't make a difference: C1 and c1 are one. For Google Sheets, a line says that the result can differ by these two things.
- In Excel, dates with an empty cell between them can be grouped, and the empty one shows under "<" and the first date. One text between the dates, and Excel doesn't group at all.
- A code with zeros in front is a text here. A line says that a sheet turns 0012 into 12 when the file is opened there, and then two codes can become one.
- "Total" is a last row and a last column. The total of an average is the average of all rows, not of the averages. The total of different ones counts each once, so it can be less than the sum of the rows, and a line says so.
- A share is of all the rows that the filter keeps, and adds up to 100%. When the total is 0, there are no shares, and a line says so: "The total is 0, so there are no shares." Shares are shown with one decimal, and a line says when they don't add up to exactly 100.0% through rounding.
- Rows are in order from A to Z, of numbers or of dates. Excel puts names of days and months in the order of the week and the year, and a line says so when that applies. "Largest first" puts them in the order of their total.
- The numbers of one result all have as many decimals as the longest, up to 2, or up to 3 when the total is less than 1.
- At most three lines are under the result.
- It shows 50 rows and 12 columns, with "Show everything". A large result comes in portions of about 10,000 cells, and the button says how much is next. "Copy the result" always has all of it.

### R11. What was found

| Finding | When | Words |
| --- | --- | --- |
| A total of IDs or years | A total or an average of a column that is an ID or a year | "Customer ID is an ID. Adding up IDs gives a number that means nothing. Did you want to count them?" For a year it says "Year is a year. Adding up years gives a number that means nothing. Did you want to count them?" |
| An average of averages | A total or an average of a column that is an average or a percentage | "Rate is worked out for each row, such as an average, a price for one or a percentage. Its average counts a small row as much as a large one. Use the two columns that it was made from." For a total, the second sentence is "Adding those up gives a number that means nothing." |
| People counted twice | A count of rows, and there is a column with an ID in which a value is there more than once. Only for the first such column with a name that ends in ID, No, Number or Key | "This counts rows, not customers. There are 340 rows and 212 different values in Customer ID." |
| Different ones in Excel | The kind is "How many different ones", for Excel | A line, not a finding: "Excel can only do this when you check \"Add this data to the Data Model\" at the start. Excel on a Mac or in the browser may not have it." |
| Day first and month first | Some dates of the column prove that the day comes first, and others the month. Not by year | "Order date has the day first in some dates, and the month in others. So no month is sure. The date and number fixer can help." There is no result then |
| Dates that are text | The date that is used has values that aren't a date, or that a sheet reads as text | "12 dates can't be read. With only one of those, Excel refuses to group by month. The date and number fixer can help." For Excel, a date with a T in it, such as 2027-03-04T10:30:00, and one before 1900 have words of their own: Excel reads them as text |
| Numbers that are text | The amounts have values that aren't a number, or are dates | "3 amounts aren't numbers, such as n/a. A pivot table leaves them out of the total, or counts in place of adding up." |
| Empty cells | A column in rows, columns or the date has empty cells | "8 rows have no Region. They are together in (blank)." For the date in Excel it adds "and in Excel above the first date" |
| A code in the sheet | A column in rows, columns or the filter, or one of which the different ones are counted, has codes with zeros in front or over 15 digits | "Set the column to Text before you paste, or 0012 becomes 12." |
| A space too many | Two groups, or two ways of writing the value of the filter, differ only by a space in front or behind | "North is there twice, once with a space at the end. Take it out in your file, and open that again." |
| Too large to read | More than 50 rows or 12 columns in the result | "This gives 340 rows. Nobody reads that. Choose a larger step, or a column with fewer values." With a day in each row it says: "For each month and not each day of Order date, choose "How it changes over time"." |

- Each finding has "That's fine because", up to 200 characters. It belongs to the finding and its column. When the question changes and the finding is gone, the reason is kept for when it comes back. It isn't in a file then.
- A total of IDs and people counted twice also have "Count the different ones", which changes the question.
- When nothing is found: "None of the 10 things that this tool looks for was found. That doesn't mean that the numbers in the file are right."
- Without the rows: "Most of what this tool looks for can only be seen with the rows. Open them again."

**Copy what was found** is a plain button at the heading. It copies text for an email or a note: the title, the question in words, what somebody said that the period means, and each finding with its reason. For amounts and dates that can't be read, IDs that are there more than once and codes, it has their values. The result isn't in it, because that has a button of its own.

- It has up to 50 values for each finding, then "and 12 more". A value of more than 40 characters is cut, as on the page.
- A line under the heading says before anybody presses it: "The copy has values from your sheet."
- After a refresh it has what the page shows, without values. The line then says "Your rows are gone, so the copy has no values.", and the copy ends with "The rows weren't open any more, so this has no values." With a value under "only where", which is saved, the line says "Your rows are gone. The copy has only the value in your question.", and the copy ends with "The rows weren't open any more, so this has only the value in the question."
- When the tool looked and nothing was found, the copy says so in the words of the page, and never that the work is right. A line says "The copy has no values from your sheet."
- Every line starts with a word of the tool or with "•", and a tab or line break in a title, a value or a reason becomes a space. So in Excel and Google Sheets each line is text in one cell. An Excel that still splits at a comma or a semicolon, after "Text to Columns", can spread a line over more cells.
- It isn't a format to import. "Copy as Markdown", the CSV and the backup have no value of a row, apart from the one under "only where".
- There is no button while there is nothing to say: there are no columns, the question isn't finished, or something is still asked.

### R12. The steps

"How to make it" has numbered steps for the program under "For", with the names of the columns filled in. They use the words of the English menus.

- When there is a title above the headings, the first step says to take it out. For Excel, one says to take out empty rows between the rows.

- **Excel:** click in the rows, Insert, PivotTable, OK (with the check mark for the Data Model when it is needed). Drag each column to Rows, Columns, Values or Filters. For the value: right-click, Summarize Values By, and the kind. For a share: Show Values As, % of Grand Total. For dates: right-click a date, Group, and what fits the step: Days, Months and Years; Months and Years; Quarters and Years; or Years. Excel may already have grouped them when you dragged them. For the filter: open it at the top and choose the value, such as Paid. For "Largest first": right-click a total, Sort, Sort Largest to Smallest. These are the menus of Excel on Windows. A line says that they have other names on a Mac and in the browser. When the rows change later: right-click, Refresh.
- **Google Sheets:** select all cells with the headings, Insert, Pivot table, Create. Add under Rows, Columns, Values and Filters. Under Values, "Summarize by" has SUM, COUNTA, COUNTUNIQUE and the others. A share is "Show as", "% of grand total". For dates: right-click a date in the table, Create pivot date group, and the one that fits the step: Year-Month-Day, Year-Month, Year-Quarter or Year. Under Filters, "Filter by values" and only the value, such as Paid.
- When a column of dates isn't over time, a step for Excel says to choose Ungroup if Excel grouped them. Over time, a step says to compare one month too, because a sheet with the settings of another country reads 3/4/2027 the other way.
- For "Largest first" in Google Sheets: "Order" is Descending, and "Sort by" is the value.
- A last step tells how to check it: "The grand total should be 48,210. Does yours say the same?" For a share it is the share of the largest group, because the total is always 100%. A number that was rounded has "about" in front. When Google Sheets can give another number of different ones, the step says so in place of the question.
- For a count, the steps drag a column without empty cells to Values. When every column has some, they first add a column with the heading Rows and a 1 in each row.
- "Copy the steps" copies them as text. "Copy the result" copies the table as cells.

### R13. Sample pivots

- A "See it with sample pivots" button on the empty state opens `/tools/pivot-planner/sample`: the same tool with 12 invented pivots, some ready and some with something missing. Every status is there.
- A line at the top of that page says "These are sample pivots. Change anything you like. Your own pivots are kept separately.", with a "Go to your own pivots" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's pivots.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample pivots" puts them all back.
- The samples come with their rows, so the results show. Rows that a visitor opens in a sample are not saved either.

## Import

### R14. Import

- An "Import pivots" button sits in the menu above the items and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a pivot already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each pivot found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 pivots" (the real number).
- CSV: column names may be in any order and any letter case. Required column: question. Ignored, because the tool works them out: in words, rows read, missing.
- Rows with the same "pivot number" belong together. Without that column, neighboring rows with the same title become one pivot.
- Each row is a column of the data. The choices can't differ from row to row.
- An import brings the plan and never any rows.
- "decimals" is period, comma, "Not said yet" or empty: the sign that is for decimals, when only the visitor can say it.
- "question" is how much for each, how it changes over time, which share or how many different ones. "measure" is total, count, average, lowest or highest. "column is" is an ID, a year, an average or a percentage, an amount, or empty. "comes first" is month or day, and "largest first" is yes or empty. "kind" is number, date, text, code or empty, or "Date, day or month first?" for a date that nothing proves.
- A second finding about a column has a row of its own, and so has one about no column. A finding that the tool doesn't know is refused, and the pivot is listed as not imported.
- So is a pivot with one column in two places, and one with two columns of the same name.
- A column that the question uses and that isn't in the list is added to it.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new pivot. Code block marks around the text are ignored. Text that is not part of a pivot is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That pivot is listed as not imported, with the part that is too long. So is one with more rows than fit.
- Imported pivots get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported pivot is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R15. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to plan a pivot table the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
| --- | --- | --- |
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a pivot table." | Downloads `plan-pivot-table.zip` |

- Both come from one file, `src/tools/pivot-planner/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `plan-pivot-table/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
| --- | --- | --- |
| Copy as Markdown | Open pivot | The layout below |
| Copy the steps | Open pivot | Numbered steps as text |
| Copy the result | Open pivot | Cells, while the rows are on the page |
| Copy what was found | Open pivot | Text, as in R11 |
| Download CSV | All pivots | `pivots.csv`. One row for each column, and one for a pivot without any. Columns: name, for, question, measure, of, for each, side by side, date, by, only where, is, column, kind, column is, decimals, finding, that's fine because, comes first, largest first, in words, rows read, missing, pivot number. "name" is the title. No rows of the data |
| Download backup | All pivots | The saved JSON, as a file |
| Restore backup | All pivots | Reads a backup file. Asks before replacing existing work |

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

An unfinished pivot exports too. "Date" and "By" are above "Only where", and "Comes first" and "Largest first" under it, when the question has them. A date that nothing proves has the kind "Date, day or month first?". The steps are added above the tables, and import leaves them out, because it makes them again. The name of the filter's one value is in the export, and the screen says so next to it.

## Screens

Two parts as in `DESIGN.md`: a sidebar with the tool list and "Your pivots" with a New pivot button, and the editor.

- **Empty state:** "What do you want to know?", then "Open a CSV or paste your rows, and choose a question. You get what goes in rows, columns, values and filters, the result, and the steps for Excel or Google Sheets. The tool warns you when a total means nothing. Your rows are never saved.", with "Start your first pivot", "See it with sample pivots", "Import pivots" and "Restore backup".
- **Editor:** title, with "Export" and a menu with "Duplicate pivot" and "Delete pivot" beside it, then "Your rows", "Your question" with the question in words, "What was found", "The result", "How to make it", then the agent instructions. The callout and the counts are in the bottom bar.
- **Formulas** show in `--font-mono`, where `l`, `1`, `O` and `0` are different, and each has a "Copy" button. A long one breaks over several lines, or scrolls inside its own box.
- **Under 700px:** the list is the first screen. Opening a pivot shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the pivot open, and a new visit starts at the list.
- **Words that find it:** "pivot table", "how to make a pivot table", "count unique in a pivot table", "group by month", "percent of total", "summarize data".

## Acceptance criteria

### Pivots (step 75.4)

- **AC-1 (allows)** Given no pivots, when I choose "Start your first pivot", then a new pivot called "Untitled pivot" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a pivot, when I choose "New pivot", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a pivot, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a pivot, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled pivot" again.

### The rows (step 75.1)

- **AC-6 (allows)** Given a CSV or rows copied from a sheet, then the columns come in with their kinds.
- **AC-7 (refuses)** Given a file over the limits of the shared reader, then nothing is read and a line says the limit.
- **AC-8 (allows)** Given rows and a plan, when I refresh, then the plan and the steps are still there, nothing that is saved holds a row or a result, and the page says so.
- **AC-9 (allows)** Given another file with the same columns, then the plan stays. Given a column that is gone, then its field is empty and it is named.

### The question and the result (step 75.2)

- **AC-10 (allows)** Given each of the four kinds, then the fields that it needs show, the question is there in words, and the result is what the rows say.
- **AC-11 (allows)** Given "side by side", then the result has a column for each value, and totals on both sides.
- **AC-12 (allows)** Given dates in two years by month, then each month of each year is a row of its own.
- **AC-13 (allows)** Given an average, then its total is the average of all rows. Given different ones, then the total counts each once, and a line says so.
- **AC-14 (allows)** Given shares, then they are of the rows that the filter keeps.
- **AC-15 (edge)** Given empty cells, then they are together in "(blank)" and aren't in a total or average, and a line by the result says how many have no amount.
- **AC-16 (edge)** Given "north" and "North", then they are one group, and a line says that Google Sheets makes two.
- **AC-17 (edge)** Given 100,000 rows, then the result shows within 2 seconds.
- **AC-18 (refuses)** Given 3/4/2027 without proof, then the tool asks which comes first, and shows no result by month until then.

### What was found (step 75.3)

- **AC-19 (refuses)** Given a total of a column that is an ID or a year, then it is flagged, and a count is offered.
- **AC-20 (refuses)** Given an average of a column that is a rate, then it is flagged.
- **AC-21 (refuses)** Given a count of rows and an ID that is there more than once, then the tool gives both numbers.
- **AC-22 (allows)** Given "How many different ones" and Excel, then the page says that the Data Model is needed, and the steps have it.
- **AC-23 (refuses)** Given dates or amounts that are text, empty cells, codes or a space too many, then each is flagged. For dates that can't be read, amounts and empty cells it says how many there are.
- **AC-24 (refuses)** Given a result of 51 rows or 13 columns, then it is flagged. Given 50 and 12, then it isn't.
- **AC-25 (allows)** Given a column that the tool calls an ID, when I say that it is an amount, then nothing is flagged and it stays that way.
- **AC-26 (allows)** Given a finding, when I write a reason, then it stays with less weight and the status can be "Ready".

### The steps (step 75.3)

- **AC-27 (allows)** Given a plan, then the steps for Excel and for Google Sheets have the names of my columns, the step of my dates and the value of my filter.
- **AC-28 (allows)** Given a result, then the last step says the grand total to compare with.
- **AC-29 (allows)** Given the result, when I copy it and paste it in a sheet, then it is in cells. A text that starts with "=" doesn't run.

### Status (step 75.4)

- **AC-30 (refuses)** Given each condition in R1, then the status and the callout say what the tables in R1 and R3 say, and the button goes there.
- **AC-31 (allows)** Given everything that is needed, then the status is "Ready" and no callout shows.

### Saving (step 75.4)

- **AC-32 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same pivot is open.
- **AC-33 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-34 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-35 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports (step 75.5)

- **AC-36 (allows)** Given a pivot, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-37 (allows)** Given pivots with and without rows, when I download CSV, then it has the columns in the listed order, and one row for a pivot without any.
- **AC-38 (edge)** Given text containing a comma, a double quote and a formula that starts with "=", when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-39 (refuses)** Given existing pivots, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-40 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import (step 75.5)

- **AC-41 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two pivots with the same title.
- **AC-42 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that pivot, and adding it gives the same work.
- **AC-43 (refuses)** Given I have two pivots, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-44 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-45 (refuses)** Given a CSV with no "question" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-46 (edge)** Given a file with one good pivot and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-47 (edge)** Given a CSV saved by Excel with semicolons, Windows accents and columns in a different order, then it imports correctly.
- **AC-48 (refuses)** Given a CSV with text after the last column, then that pivot is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-49 (refuses)** Given pasted text with a note after the pivot, when I preview it, then the note is named and is not in any field.
- **AC-50 (refuses)** Given I have just imported three pivots and changed one, then Undo is no longer offered.

### Agent instructions and skill (step 75.5)

- **AC-51 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-52 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-53 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one pivot with nothing missing, with no errors.
- **AC-54 (refuses)** Given `SKILL.md`, then it says to ask what someone wants to know before anything else, never to add up IDs, years or percentages, to say when rows are counted in place of people, and to say what the grand total should be.
- **AC-55 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-56 (allows)** Given the row is open, when I choose "Download skill", then I get `plan-pivot-table.zip`, which holds only `plan-pivot-table/SKILL.md`, with a name and a description that agents accept.

### Use (step 75.4)

- **AC-57 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-58 (allows)** Given only a keyboard, then I can make a pivot, copy it, delete it and bring it back.
- **AC-59 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a pivot, then the page does not scroll sideways.
- **AC-60 (allows)** Given the live site, when I open this tool, then its page, samples, guide, template and agent instructions are there, and "What do you need to do?" finds it.

### Sample pivots (step 75.5)

- **AC-61 (allows)** Given no pivots, when I choose "See it with sample pivots", then the tool opens with 12 sample pivots, and every status is there.
- **AC-62 (refuses)** Given I have pivots of my own, when I change or delete a sample, then my own pivots are unchanged, and "Go to your own pivots" shows them.

### What the period means (step 78.3)

- **AC-63 (refuses)** Given amounts such as 1.234 and 5.678 and nothing that proves what the period is for, then the status is "Say what the period means", there is no result, and it asks once.
- **AC-64 (allows)** Given the answer, then 1.234 counts as 1234 or as a little more than 1 in the total, a line by the result says to compare it with the sheet, and I can change the answer.
- **AC-65 (allows)** Given an answer, when I refresh, duplicate, export or import, then it is still there. Given other rows that prove the other meaning, then the proof wins.
- **AC-66 (edge)** Given 1.234 with 2.5, or 1,234 alone, or a count of rows, then nothing is asked.

### Copy what was found (step 78.4)

- **AC-67 (allows)** Given a pivot with findings, when I choose "Copy what was found", then the text has the question in words, and each finding with its values and its reason.
- **AC-68 (refuses)** Given the page was refreshed, then the copy has no values, apart from the one under "only where", and says so. The line at the button says it before I press.
- **AC-69 (refuses)** Given a title, a value or a reason that starts with "=" or has a tab or line break in it, then the copy has no tab, no line break inside a line, and no line that starts with "=", "+", "-" or "@".

## Known limits

- It doesn't look at currencies. $5 and €5 add up to 10.
- A row "Total" in the data counts as any other row, so its amounts count twice.
- What Google Sheets makes of a date with a T in it, and whether its filter sees "Paid" and "paid" as two, isn't confirmed.

## Out of scope

- Sending pivots to another tool, or importing another tool's files
- Any AI on the site
- Making a pivot table in the visitor's file
- Reading a question in free text
- Calculated fields, slicers and charts
- Two values at once, or more than one level in rows
- An .xlsx file. Save it as CSV, or paste the rows

## Decisions

Approved by the product owner on 29 December 2026.

| Question | Choice |
| --- | --- |
| How many levels can there be? | One in rows and one in columns. It keeps the question clear, and a second level is a step that people can add in the sheet |
| Is the filter's value saved? | Yes, because the plan needs it. The page says so next to the field |
| How are shares worked out? | Of the whole result. A share within each row or column would need another question, and can come later |
| Does an average need a warning? | Only when the column is already an average or a percentage |
| What was approved on 31 December 2026? | The extra parts that are saved: "largest first", the size of the result, which opening the rows came from, whether a column has empty cells, what its dates prove, and which findings are gone. "Comes first" and "largest first" in the files. Asking before a first row that looks like data is used. Two orders in one column as a finding. One place for a column. The new sentences |
| What was added on 31 December 2026? | Asking what the period means in 1.234, with one new part that is saved, "decimals", and "Copy what was found" |
