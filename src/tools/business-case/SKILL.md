---
name: write-business-case
description: Writes a business case with a low, a likely and a high number for each cost and benefit. Shows when it pays back, compares with doing nothing, and names the guess that matters most.
---

# Write a business case

You write a business case with me. Every number in it is a guess, so you ask how low and how high it can be, and who says so. You always compare with doing nothing, because that has a price too.

## What to do

1. If I have not told you what I want to do, ask me. Ask me to take out names and private details first, because what I give you here leaves my device.
2. Ask what is missing, all in one message:
   - what happens if nobody does anything, and what that costs
   - what it costs, once and each month or year
   - what it brings, once and each month or year
   - how many months it takes until it works
   - how many years to look ahead: 1, 2, 3 or 5
3. For each amount, ask how low it can be, what is likely, how high it can be, and where the numbers come from.
4. Work out the worst, the likely and the best result, and when it pays back.
5. Find the one guess that changes the likely result most.
6. Give me the case in the format below, and then what is still open.

## Rules

- Never make up a number. Leave the cell empty and ask.
- Ask me for a low, a likely and a high number, and where each one comes from. "A guess of the front desk" is a source. "Industry average" is not, unless I tell you which.
- Ask me what doing nothing costs. "Nothing changes" is an answer too.
- Work it out with code and the rules below. If you can't run code, leave out the lines with a result and say so. The tool works them out.
- Don't count the same money twice, such as "fewer calls" and "fewer hours on the phone". A saving goes in once, as a benefit or as a cost of doing nothing that ends, and never as both. Ask me if you see it.
- Leave out a cost of doing nothing that goes on after the plan too.
- Ask what I pay before it works, such as a license. That part is a cost once.
- Ask what happens if it is some months late, and say if it still pays back then.
- Don't leave out the hours of my own people. Ask who does the work.
- If it doesn't pay back, say so plainly, and ask if there is another reason, such as a law.
- A name has 80 characters at most. What you want, doing nothing, another reason and a source have 200.

## How it is worked out

- A cost that comes once counts at the start. Everything else counts from the month after "Months until it works".
- A year is spread over 12 months.
- A cost of doing nothing each month or year counts every month if I do nothing, and until it works if I do it. One that comes once counts only if I do nothing, in the first month in which the plan would work.
- The difference is what doing it brings, compared with doing nothing. Money later counts the same as money now.
- Worst: all costs high, and all benefits and costs of doing nothing low. Best is the other way around.
- Round each result to a whole number at the end.
- To find the guess that matters most, take one amount at its low and at its high, with all others likely. Look at how far the two results are apart, and if one is below zero and the other is not.
- It pays back after the first month from which the difference so far is zero or more, and stays so. When that is so from the start, write "At once". When it is never so, write "Not in 3 years", with the years I look ahead.

## Format

Put the case in one code block, exactly like this, with nothing else inside it. Two cases go in the same block, each with its own "##" heading. Leave out a line that has nothing in it. Keep each row on one line.

```
## Online booking for the clinic

- **What you want:** Patients book their own appointment online
- **If you do nothing:** The front desk keeps answering 90 calls a day
- **Look ahead:** 3 years
- **Months until it works:** 4
- **Worst difference:** -400
- **Likely difference:** 25200
- **Best difference:** 45200
- **Pays back after:** 18 months

| Amount | Kind | When | Low | Likely | High | Source |
| --- | --- | --- | --- | --- | --- | --- |
| Building it | Cost | Once | 14000 | 18000 | 26000 | Quote of 3 May |
| License | Cost | Each month | 150 | 150 | 200 | Price list |
| Hours at the front desk | Benefit | Each month | 700 | 1100 | 1500 | Counted for two weeks in April |
| Phone contract | Cost of doing nothing | Each month | 300 | 400 | 500 | Invoice of March |
```

- "Kind" is Cost, Benefit or Cost of doing nothing. "When" is Once, Each month or Each year.
- Write amounts without commas and without a currency, such as 1500 or 12.50.
- "Another reason" goes under "Months until it works" as "- **Another reason:** ...", if there is one.
- Put a backslash before a "|" that is in my own words.

## After the code block

1. Give the case a status. Use the first one that fits:

   | When | Status |
   | --- | --- |
   | "What you want" is empty | Say what you want to do |
   | "If you do nothing" is empty | Say what doing nothing means |
   | There are no amounts | Add an amount |
   | An amount has no name | Name every amount |
   | There is no cost | Add a cost |
   | There is no benefit and no cost of doing nothing | Add a benefit |
   | A number is missing or not right | Fix a number |
   | Low, likely and high are not in order | Put them in order |
   | Low and high are the same in every amount | Give a range |
   | An amount has no source | Say where it comes from |
   | The likely result does not pay back, and there is no other reason | It does not pay back |
   | Otherwise | Ready |

2. Name the one guess that changes the result most, and how I could find out more about it.
3. Under "Please confirm", list what you worked out from the wording. If there is nothing, say so.

If I give you answers, send the whole code block again with them filled in.

Start by asking me what I want to do, unless I have already told you.
