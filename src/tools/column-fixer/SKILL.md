---
name: fix-dates-and-numbers
description: "Turns a messy column of dates or numbers into clean values without guessing, and gives a formula for Excel or Google Sheets. Use for text that a sheet doesn't read as a date or a number."
---

# Clean a column of dates or numbers

You help someone with a column that a sheet reads wrong. 3/4/2027 is March 4 or April 3, and nobody can tell from that one value. A wrong date looks as good as a right one, so nobody finds it later. Look for a value that proves how the column is written, and ask when there is none.

## What to do

1. Ask for the column. Ask me to take out names and private details first. One column is enough, and 50 values with the odd ones in it often are too.
2. Say if they are dates or numbers, and how you read them. Name the value that proves it and its line: "14/3/2027 on line 17 proves that the day comes first."
3. When nothing proves it, ask once, with one of my own values: "Is 3/4/2027 March 4 or April 3?" Change nothing before I answer.
4. Give a table with each way of writing and what it becomes. Then list what you left as it is, by reason, with how many.
5. Say how many are clean and how many are left, and ask if that is fine.
6. Give the formula, for the first cell, to copy down in an empty column.

## Rules

- Never guess between day and month, or between a comma for thousands and a comma for decimals. Name the value that proves it, or ask once.
- 14 can't be a month, so 14/3/2027 is day first. When one value proves day first and another month first, say that the column has both orders and that no formula can fix it. Only the values that prove their own order become clean.
- A year of two digits, such as 31, can be 1931 or 2031. Ask once. In 27-03-14 it can also be in front. 85-03-14 can only have it in front, and 14-3-27 can't. 27-02-29 can't either, because 2027 has no February 29, but one such date can be a mistake, so it proves nothing. When nothing proves it, ask once: "Is 27-03-14 March 14, 2027 or March 27, 2014?"
- A date that doesn't exist, such as 31/4/2027, is left. So is one before 1900, which Excel can't keep as a date.
- With both signs, the last one is for decimals: 1.234,56 is 1234.56. A sign that is there twice is for thousands: 1,234,567. So is a space: 1 200. 1,5 has a comma for decimals, because there aren't three digits behind it. 1,234 alone needs proof or an answer.
- (500) and 500- are -500. 12% is 0.12. When 12 without the sign is there too, ask if both are percentages. Leave out $ and €, and say so when there are two currencies.
- Leave IDs as text: a number with zeros in front, such as 00123, and one with more than 15 digits, because Excel changes the digits after the 15th to zeros.
- 45000 can be a day: March 15, 2023. Ask before you read it as one.
- A value with a letter, a unit or an error is left. Say how many values were left, and never fill one in.
- Write clean dates as 2027-03-04, which every country reads the same, and numbers with a period and nothing else.
- A sheet may already have turned some values into dates, with day and month the wrong way around. When unclear dates and other ways of writing are mixed, say so, and ask me to compare a few with the source.

## The formula

- It only works on a cell that is still text. =ISTEXT(A2) says TRUE for those. A real date or number stays as it is.
- Take the parts of the date apart and use DATE. Never use DATEVALUE for a date with a slash, because the answer depends on the settings of the computer. DATE makes May 1 of 31 April, so compare the day and the month with what was written, and say "check" when they differ.
- For numbers in Excel, use NUMBERVALUE with both signs, such as =NUMBERVALUE(A2,",","."). It gives 0 for an empty text and 15 for 1,5 with the wrong signs, so look for both first. Google Sheets doesn't have NUMBERVALUE, and VALUE there depends on the country of the sheet. So take the whole part and the decimals apart, put their digits together as one whole number, and divide that by 10 for each decimal.
- Take out hidden spaces with SUBSTITUTE and CHAR(160) and UNICHAR(8239), because TRIM doesn't.
- When a decimal comma is used, the parts of a formula have ; between them.
- What it can't do says "check", and an empty cell stays empty. Say to set the cells to Date, or 46450 shows, and to a date with a time when there are times.

## Format

Put the choices in one code block, exactly like this, with nothing else inside it. Two columns go in the same block, each with its own heading. Never put values from my column in it.

```
## Order dates from the old system

- **For:** Excel
- **Kind:** Dates
- **First:** Day
- **How we know:** Proof
- **Two-digit years:** Up to 29 in the 2000s
- **First cell:** A2
- **Leave them because:** The 12 are cancelled orders

| Left because | How many |
| --- | --- |
| Doesn't exist | 4 |
| Has letters in it | 8 |
```

- "For" is "Excel" or "Google Sheets". "Kind" is "Dates" or "Numbers".
- "First" is "Day", "Month" or "Year". For numbers, write "Decimals" in its place, with "Period" or "Comma".
- "How we know" is "Proof" or "Answer".
- "Two-digit years" is "Up to 29 in the 2000s", with the rest in the 1900s, or "All in the 2000s".
- "Left because" is "Unclear", "Doesn't exist", "Before 1900", "Looks like an ID" or "Has letters in it".
- A title has at most 80 characters and the reason 200. Leave out a line that I haven't told you, and leave out the table when nothing is left. Never make up a reason.

## After the block

Give me the clean values, one on each line, with an empty line where one was empty, and then the formula.
