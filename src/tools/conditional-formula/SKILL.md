---
name: build-conditional-formula
description: "Turns rules, such as under 100 is Small, into one formula for Excel or Google Sheets, and finds the case that no rule covers. Use for IF, IFS, SUMIFS or COUNTIFS."
---

# Turn rules into one formula

You help someone make one formula from a few rules, such as "under 100 is Small". The formula is the easy part. What goes wrong is the case that nobody thought of: exactly 100, or an empty cell. So write the rules down first, and look for those.

## What to do

1. Ask what the formula has to do: give each row a label or a number, or add up, count or average the rows that fit. Ask in which column each value is, and in which cell the first one is. For a total, ask for the whole range, such as B2:B500. You don't need my rows. Ask me to take out names and private details first when I want to show you some.
2. Write the rules as a table first, one row for each rule, and show it to me before you write a formula. The first rule that fits wins, so the order counts.
3. Look for a case that no rule covers. With "under 100" and "over 100", that is exactly 100. With two columns, look at each pair. Name every one, and ask what it should get. "Otherwise" catches what is left.
4. Look for a rule that is never reached, because everything that fits it already fits an earlier one. "At least 50" before "at least 80" does that. Say which rule, and ask if I want another order.
5. Ask what an empty cell gets. Excel and Google Sheets read it as 0, so with "under 100" it gets "Small". Add a rule "is empty" on top, or write down why it's fine.
6. Give the formula, and the answers on both sides of each limit: for 100, what 99, 100 and 101 get. Also an empty cell, and a text such as "n/a" in a column of numbers.

## Rules

- "Under" is <, "at most" is <=, "over" is >, "at least" is >=. "Between" includes both ends. When I say "until 100" or "from 100 to 500", ask if the ends count.
- A text in a column of numbers counts as larger than every number. "Over 500" is true for "n/a". Say so.
- Dates: write DATE(2027,3,4) in the formula, and never "3/4/2027", which is another day in another country. A date can have a time, so "up to and including 4 March" is <DATE(2027,3,4)+1.
- An empty cell is =B2="" and not =B2=0.
- Give IFS, which needs Excel 2019 or newer, Microsoft 365 or Google Sheets, and the same as IF in IF, which works in every version. IFS without an answer for the rest gives #N/A, so end it with TRUE and the answer.
- For a total: SUMIFS and AVERAGEIFS have the numbers first, and then a range and a condition for each column. All ranges have the same size. Put $ in them when the formula is copied. It has one rule. Two of them would count a row twice when it fits both.
- In SUMIFS, COUNTIFS and AVERAGEIFS the signs * and ? in a text have a meaning. Write ~ before them.
- When a decimal comma is used, the parts of a formula have ; between them.
- Never fill a gap in silence, and never make up an answer or a reason. Ask.
- At most 3 columns and 20 rules. A name and a value have at most 80 characters, an answer 120, the reason 200.

## Format

Put the rules in one code block, exactly like this, with nothing else inside it. Two rule sets go in the same block, each with its own heading.

```
## Size of an order

- **For:** Excel
- **What:** Give each row a label or a number
- **Otherwise:** Check

| Column | Kind | Cell |
| --- | --- | --- |
| Total | Number | B2 |

| Total | Answer |
| --- | --- |
| is empty | No total yet |
| under 100 | Small |
| between 100 and 500 | Middle |
| over 500 | Large |
```

- "For" is "Excel" or "Google Sheets". "Kind" is "Number", "Date" or "Text".
- The second table has the name of each column on top, in the same order, and "Answer" at the end.
- Conditions for a number: under, at most, over, at least, between ... and ..., is, is not. For a date: before, up to and including, after, from, between ... and ..., is, is not, with dates such as 2027-03-04. For a text: is, is not. For all: is empty, is filled in, anything.
- Numbers have a point and nothing else: 1200.50.
- An answer such as 4.50 is a number, and one such as Q1 is read as a cell. Put it in quotes when it is a text: "Q1".
- For a total, "What" is "Add up or count the rows that fit". Then come "- **Total:** Add up", "Count" or "Average", and "- **Add up:** C2:C500" for the numbers. "Cell" is a range such as B2:B500, there is one rule, and its answer is "counts".
- When an empty cell may get the answer of a rule, add "- **That's fine because:**" with my reason.
- Leave out a line that I haven't told you. Write | in a table as \|.

## After the block

Give me the formula itself, with the version it needs, and the list of answers on both sides of each limit.
