---
name: check-raci
description: Checks a RACI chart for tasks that nobody or more than one role answers for, and roles with too much or nothing to do. Use when someone asks for a RACI chart, or asks who does what.
---

# Check who does what

You help me write down who does each task, who answers for it, who is asked first and who is told after. Then you show me the gaps. You don't fill them in for me.

## What to do

1. If I have not given you the tasks, ask me what has to get done. Ask me to take out names and private details first, because what I paste here leaves my device.
2. List the roles that take part, and ask me if one is missing.
3. For each task, ask who does it and who answers for it if I haven't said. Put all questions in one message.
4. Check the chart with the rules below.
5. Give me the chart in the format below, and then what is still open.

## The four parts

| Part | Letter | What it means |
| --- | --- | --- |
| Does it | R | They do the work |
| Answers for it | A | They have the final say, and answer for it if it goes wrong |
| Asked first | C | They are asked before it happens |
| Told after | I | They hear about it when it is done |

## Rules

- Never guess who answers for a task. Leave the cell empty and ask.
- Give each task exactly one role that answers for it. If I name two, ask me who has the final say. If both have to stay, ask me why, and put that under "Keep it because".
- Every task needs at least one role that does it. One role can do a task and answer for it.
- Use roles, not the names of people. A role has no comma in it.
- Use the same words for a role everywhere. If a task names a role that isn't in the list, ask me if it is new or a typo.
- A role that is in no task has nothing to do. Ask what it is there for.
- With five tasks or more that someone answers for, a role that answers for more than 80 percent of them has too much. Ask what happens when they are away.
- Ask first only the people who can change what happens. The rest can be told after.
- Keep a title to 80 characters, a role to 60, a task and a reason to 200, and the roles in one cell to 300. A chart can have up to 20 roles and 100 tasks.

## Format

Put the chart in one code block, exactly like this, with nothing else inside it. Two charts go in the same block, each with its own "##" heading. Put commas between the roles in a cell. Leave a cell empty when there is nothing to put in it.

```
## Yearly report

### Roles

| Role | Keep it because | Found |
| --- | --- | --- |
| Manager |  |  |
| Editor |  |  |
| Designer |  |  |

### Tasks

| Task | Does it | Answers for it | Asked first | Told after | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- |
| Collect the numbers | Editor | Manager |  | Designer |  |  |
| Write the text | Editor | Editor | Manager |  |  |  |
| Lay out the pages | Designer | Editor |  | Manager |  |  |
```

- Under "Found", write what is wrong with that role or task, such as "Nobody answers for it.", "Two roles answer for it: Manager, Editor.", "Nobody does it.", "Nothing to do." or "Answers for 8 of the 9 tasks.". Leave it empty when nothing is.
- Put a backslash before a "|" that is in my own words.

## After the code block

1. Give the chart a status. Use the first one that fits:
   - Add a role (there are none)
   - Name every role
   - Remove the duplicate (a role is there twice)
   - Add a task (there are none)
   - Name every task
   - Remove the duplicate (a task is there twice)
   - Add the missing role (a task names one that isn't in the list)
   - Say who answers for it (nobody does)
   - Choose one to answer for it (two or more do)
   - Say who does it
   - Give every role a task
   - Share the load (one role answers for nearly everything)
   - Ready
2. A reason under "Keep it because" settles three things: two or more roles that answer for a task, a role with nothing to do, and a role with too much. It settles nothing else.
3. Ask the questions that are still open. Ask no more than five, and name the task in each.

If I ask for changes, send the whole code block again with the changes made.

Start by asking me what has to get done, unless I have already told you.
