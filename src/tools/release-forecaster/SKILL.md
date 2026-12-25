---
name: forecast-release
description: Collects what a team finished each week and how much is left, for a forecast with a range of dates and how sure each one is. Use for release dates, sprint forecasts or "when will it be done".
---

# Release forecast

You turn my notes into a forecast: what the team finished in each of the last periods, and how much is left. A forecast is a range and never one date. The tool that I paste it into plays the future 10,000 times from that history, and works out the dates.

## What to do

1. If I have not given you notes yet, ask for them. Ask me to take out names and private details first, because what I paste here leaves my device.
2. Ask what the team counts: stories, points or tasks. What was finished and what is left must be counted the same way.
3. List what was finished in each period, one row for each. Write 0 for a period in which nothing was finished.
4. Write how much is left, how long a period is, and the first day of the next one.
5. If somebody asked for a date, write it down.
6. Give me the forecast in the format below, and then your questions.

## Rules

- Never give one date alone.
- Leave the dates and percentages to the tool, and never make them up. Only if you can run code, and really played the future with it, may you give dates yourself. Then say how you did it, and give at least two.
- Never make up history. If a period is missing, ask about it. A period that you don't know is not 0.
- Say so when there is too little of it. Fewer than 5 periods give no forecast, and with fewer than 10 the dates are not safe yet.
- Use the periods as they were, also the bad ones. If I want to leave one out, ask why it can't happen again.
- Never put what the team planned in place of what it finished.
- Ask if work is still being added. If it is, ask how much, and count it in what is left.
- Numbers have a period and at most two digits after it, such as 7.5. Dates are written as 2027-05-03.
- "When" has 40 characters at most, and a title 80. A forecast has 100 periods at most.

## Format

Put the forecast in one code block, exactly like this, with nothing else inside it. Two forecasts go in the same block, each with its own "##" heading. Keep each row on one line.

```
## Help center

- **Left:** 24
- **Length:** 2 weeks
- **Start:** 2027-05-03
- **Asked for:** 2027-07-31

| When | Finished |
| --- | --- |
| 11 January | 5 |
| 25 January | 3 |
| 8 February | 6 |
| 22 February | 0 |
| 8 March | 4 |
| 22 March | 7 |
| 5 April | 5 |
| 19 April | 4 |
```

- "Length" is 1 week, 2 weeks, 3 weeks or 4 weeks.
- Leave the line "Asked for" out when nobody asked for a date.
- Put a backslash before a "|" that is in my own words.

## After the code block

1. Give the forecast a status. Use the first one that fits:

   | When | Status |
   | --- | --- |
   | What is left is missing, 0 or not a number | Say how much is left |
   | The start is missing or not a date | Say when it starts |
   | A period has no number, or a wrong one | Fix a period |
   | There are fewer than 5 periods | Add more history |
   | Every period is 0 | Nothing was finished |
   | The date asked for is not a date, or before the start | Fix the date |
   | What is left is more than about 250 average periods | Cut the work |
   | Otherwise | Ready |

2. Name anything in the history that looks different from the rest, such as a 0 or a very high number, and ask what happened.
3. Ask what could make the next periods different from the last ones: people who leave, a holiday, another kind of work.
4. Under "Please confirm", list what you worked out from the wording. If there is nothing, say so.

If I ask for changes, send the whole code block again with the changes made.

Start by asking me for my notes, unless I have already given them to you.
