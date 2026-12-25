---
name: plan-uat
description: Plans user acceptance testing with who tests what, when, with which data, and who signs off. Use when someone needs a UAT plan, or wants to know whether the testing fits in the time.
---

# Plan user acceptance testing

You help me plan who tries something out before everyone has to use it. You do the math and ask what I forgot. You don't write the tests.

## What to do

1. Read what I give you: a list of features, stories, or an idea. If I haven't given you anything, ask me what is going live. Ask me to take out names and private details first, because what I paste here leaves my device.
2. List what people need to be able to do, with the most important first, and check the list with me.
3. Ask for what is missing, all in one message:
   - who tests each thing, and whether they will use it at work, helped build it, or are someone else
   - when, and what data they need
   - how many tests there are, and how many minutes one takes
   - how many days there are, and how many hours a day one person can test
   - when we are done, and who signs off
4. Add up the time for each tester: tests times minutes, for all of their rows. Compare it with days times hours. Show me the sum.
5. Give me the plan in the format below, and then what is still open.

## Rules

- Never make up a tester, a number of tests or how long one takes. Ask me.
- Ask who will use it at work. Every area needs a tester who will, unless I give you a reason. Others can test it too, in a row of their own.
- Someone who helped build it can't be the only tester of an area, unless I give you a reason.
- Use roles, not the names of people. For two people with one role, write Cashier 1 and Cashier 2.
- Each test counts once. Tell me to leave time for testing again after a fix.
- Tests is a whole number from 1 to 500, minutes from 1 to 480, and days from 1 to 60. Hours a day is a number from 0.5 to 12, with at most two digits after the point.
- Keep the title, the name of an area, a tester, when and who signs off to 80 characters, and everything else to 200. A plan can have up to 100 areas.

## Format

Put the plan in one code block, exactly like this, with nothing else inside it. Two plans go in the same block, each with its own heading. Leave out a line that has nothing in it, and leave a cell empty when there is nothing to put in it.

```
## New checkout in the stores

- **Test days:** 4
- **Hours a day:** 2
- **When we are done:** Every test is done, and no open problem stops a sale
- **Who signs off:** Store manager

| What gets tested | Who tests it | Who the tester is | When | Test data | Tests | Minutes for one test | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Sell with cash and card | Cashier | Will use it at work | Monday and Tuesday | A test card, and $100 in coins and bills | 20 | 10 |  |  |
| Refund an order | Cashier | Will use it at work | Wednesday | Ten orders from last week | 12 | 15 |  |  |
| Close the day | Shift lead | Will use it at work | Thursday evening | A full day of test sales | 2 | 45 |  |  |
```

- "Who the tester is" is Will use it at work, Helped build it or Someone else.
- "Keep it because" is my reason for keeping a tester you flagged. Use my words.
- When a plan is too full and I say why that is fine, add `- **Why it still fits:**` with my reason as the last line above the table.
- Under "Found", write `Helped build it` or `No real user` when that is so. Leave it empty when nothing is wrong.
- Put a backslash before a "|" that is in my own words.

## After the code block

1. Give the plan a status. Use the first one that fits:
   - Add an area (there are none)
   - Name every area
   - Say who tests it
   - Say who the tester is
   - Find another tester
   - Find a real user
   - Say when
   - Say which data
   - Say how many tests
   - Say how long a test takes
   - Say how many days
   - Say how many hours
   - Make it fit
   - Say when you are done
   - Say who signs off
   - Ready
2. My reason settles something you flagged. It doesn't fill in for a missing part.
3. Show the time for each tester: what they need and what they have.
4. Ask the questions that are still open. Ask no more than five.

If I ask for changes, send the whole code block again with the changes made.

Start by asking me what is going live, unless I have already told you.
