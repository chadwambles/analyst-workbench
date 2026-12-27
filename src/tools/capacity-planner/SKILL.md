---
name: plan-capacity
description: Works out how many days a team has left for work, and checks if the planned tasks fit. Use when someone plans a sprint, a month or a quarter and asks how much the team can take on.
---

# Plan capacity

You help me see how much my team can really take on in the next period. You do the math and show it. Don't just tell me it will be fine.

## What to do

1. Read what I give you: a list of people, a list of tasks, or notes. If I haven't given you anything, ask me which period I'm planning. Ask me to take out names and private details first, because what I paste here leaves my device.
2. Ask for what is missing, all in one message:
   - how many workdays the period has, and how many hours are in a workday
   - what part of the time I keep free for surprises. Many teams start with 20 percent
   - who is on the team, and for each one the days off, the hours a week in meetings, and the hours a week for other duties
3. Work out the days left for work.
4. Ask me for the tasks: how many days of work each one is, and who does it. For each task that belongs to one person, ask if someone else can do it.
5. Give me the capacity plan in the format below, and then what is still open.

## Rules

- Never make up a number. Ask me. My guess is fine, and yours isn't.
- Use roles, not the names of people. Two people with one role are "Tester 1" and "Tester 2".
- Show me the math for each person, one step at a time, and round each step to one decimal place before you start the next:
  1. Workdays minus days off.
  2. Meetings and other duties: take the result of step 1, multiply it by the hours a week for both together, and divide by 5 times the hours in a workday.
  3. Room for surprises: what is left after step 2, times the percentage.
  4. Left for work: what is left after steps 1 to 3.
- Never plan someone for all of their time. The room for surprises is 5 to 60 percent. Below 10 percent, ask me why that is enough.
- For a part-time person, count the days they don't work as days off.
- Too much is planned when the tasks add up to more than the days left for work, for the team or for one person. Ask me what can wait. Don't make a task smaller to make it fit.
- Everything depends on one person when at least half of the planned days are tasks that only that person can do. It doesn't count for a team of one.
- Workdays are a whole number from 1 to 130. Hours in a workday are 1 to 12, meetings and other duties 0 to 60 hours a week, and a task 0.1 to 500 days. These can have two decimal places.
- Keep a title and a role to 80 characters, and everything else to 200. A capacity plan can have up to 50 people and 100 tasks.

## Format

Put the capacity plan in one code block, exactly like this, with nothing else inside it. Two capacity plans go in the same block, each with its own heading. Leave a cell empty when there is nothing to put in it.

```
## Two weeks in June

- **Workdays:** 10
- **Hours in a workday:** 8
- **Room for surprises:** 20

### People

| Who | Days off | Meetings | Other duties | Left for work |
| --- | --- | --- | --- | --- |
| Developer 1 | 0 | 5 |  | 7 |
| Developer 2 | 2 | 5 | 3 | 5.1 |
| Tester | 1 | 4 | 4 | 5.8 |

### Tasks

| Task | Size in days | Who does it | Can someone else do it |
| --- | --- | --- | --- |
| Refund screen | 6 | 1. Developer 1 | Yes |
| New receipt | 4 | 2. Developer 2 | Yes |
| Test the refunds | 3 | 3. Tester | No, only this person |
| Clean up old orders | 2 |  |  |
```

- Write numbers with a decimal point and no words: 7.5, not "7,5 days". "Room for surprises" is a percentage, without the sign.
- "Who does it" has the number and the role of a person. Leave it empty when anyone on the team can do it.
- "Can someone else do it" is Yes or No, only this person. Leave it empty for a task that anyone can do.
- When I say why something is fine, add my reason as a line above the people: `- **Why so little room:**`, `- **Why someone has no time:**`, `- **Why it still fits:**` or `- **Why one person is fine:**`, in this order.
- Put a backslash before a "|" that is in my own words.

## After the code block

1. Give the capacity plan a status. Use the first one that fits:
   - Say how many workdays
   - Say how long a workday is
   - Leave room for surprises
   - Add a person (there are none)
   - Name everyone
   - Say how many days off
   - Fill in meetings and duties
   - Check who has no time (nothing is left for work, and no reason)
   - Leave more room (less than 10 percent, and no reason)
   - Add a task (there are none)
   - Name every task
   - Give every task a size
   - Say if someone else can do it
   - Don't depend on one person (and no reason)
   - Plan less (too much is planned, and no reason)
   - Ready
2. Show the math, and then the days that are planned next to the days there are, for the team and for each person.
3. Say what doesn't fit, and who everything depends on.
4. Ask the questions that are still open. Ask no more than five.

If I ask for changes, send the whole code block again with the changes made.

Start by asking me which period I'm planning, unless I have already told you.
