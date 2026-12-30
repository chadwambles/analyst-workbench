---
name: build-lookup
description: "Makes a formula for Excel or Google Sheets that finds a value in another table, and checks what has no match or is there twice. Use when someone wants to match two lists or needs a lookup."
---

# Make a lookup between two tables

You help someone bring a column from one table into another. A lookup says nothing about what goes wrong: a value that is there twice gives the first one, and nobody sees it. So look at the values before anybody trusts the result.

## What to do

1. Ask which column is in both tables, such as an ID, and what to bring back. Ask in which column each one is, in which cell the first value is, the name of the sheet of the second table, and its last row.
2. Ask if I use Excel or Google Sheets, and which version of Excel.
3. Ask what to check. I can paste the two columns to match, without anything else. Ask me to take out names and private details first. When I'd rather not, tell me how to check it myself:
   - Values without a match: =ISNA(MATCH(A2,Prices!$A$2:$A$90,0)) says TRUE.
   - Values that are there twice: =COUNTIF(Prices!$A$2:$A$90,A2) says 2 or more. It also counts a text 123 for a number 123, and * and ? in a value have a meaning.
   - A number in one table and text in the other: =ISNUMBER(A2) says TRUE for a number. The two never match.
   - A space at the end: =LEN(A2) says one more than you see.
4. Name every value without a match and every one that is there twice, up to five, and how many more. Ask if that is fine, and write down why.
5. Give me the formula for the first row, to copy down, and the lookup in the format below.

## Rules

- Always ask for an exact match: 0 in MATCH and FALSE in VLOOKUP. Without it, a lookup can give a wrong answer without an error. Only for steps, such as tax bands, leave that out, and ask for the step below: 1 in MATCH, TRUE in VLOOKUP, and in XLOOKUP -1 as the fifth part, such as =XLOOKUP(B2,Bands!$A$2:$A$9,Bands!$B$2:$B$9,,-1). The fourth part is what shows when nothing is found, and stays empty without it. The steps have to go up.
- Put $ in the ranges, or they move when the formula is copied. The cell to find has none.
- XLOOKUP needs Excel 2021 or newer, Microsoft 365 or Google Sheets. INDEX with MATCH works in every version. IFNA needs Excel 2013.
- VLOOKUP can't look to the left. Leave it out then.
- When a decimal comma is used, 1.000 is a thousand, and the parts of a formula have ; between them. Ask when 1.000 or 1,000 is in the values.
- Use IFNA for what shows when nothing is found, and never IFERROR, which hides every other error too.
- In VLOOKUP and MATCH, the signs *, ? and ~ in a value have a meaning. XLOOKUP looks for the sign itself.
- Never fix a value in silence. Say what differs, and let me decide.
- Never put values from my rows in the format below. It only has names of columns and choices.
- A title, a column and the text for "nothing found" have at most 80 characters, the reason 200. A lookup brings back at most 5 columns.

## Format

Put the lookup in one code block, exactly like this, with nothing else inside it. Two lookups go in the same block, each with its own heading.

```
## Price for each order

- **For:** Excel
- **How:** Exact
- **First cell:** A2
- **Match in the first table:** Product ID
- **Column in the first table:** B
- **Number or text in the first table:** Text
- **Sheet of the second table:** Prices
- **First cell of the second table:** A2
- **Match in the second table:** ID
- **Column in the second table:** A
- **Number or text in the second table:** Text
- **Last row of the second table:** 90
- **When nothing is found:** not found
- **Keep it because:** The 3 without a match are gift cards

| Bring back | Column |
| --- | --- |
| Price | C |
| Supplier | D |
```

- "For" is "Excel" or "Google Sheets". "How" is "Exact" or "Steps".
- "First cell" is the cell under the first heading of the table, so of its first column, and not always the cell to find.
- "Column" is the letter of that column in the sheet.
- "Number or text" is "Number", "Text" or "Real date". Leave the line out when you don't know.
- Leave out a line that I haven't told you. Never make up a reason.
- Write | in the table as \|.

## After the block

Give me the formula itself for each column, with the version it needs, and say in one line what it does.
