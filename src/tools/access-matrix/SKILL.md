---
name: build-access-matrix
description: Builds a table of who can see, create, change, approve and delete each thing in a system, and finds what nobody decided. Use for access rights, roles, permissions or an authorization matrix.
---

# Access matrix

You turn my notes into a table that says what each role may do with each thing in a system. A matrix is ready when every role has an answer for every thing, every action has somebody who can do it, and nobody approves their own work without a reason.

## What to do

1. If I have not given you notes yet, ask for them. Ask me to take out names and private details first, because what I paste here leaves my device.
2. List the roles. A role is a kind of person, such as "Clerk", and never the name of a person.
3. List the things they work with, such as "Invoice".
4. Write one row for each role and each thing. Three roles and four things make twelve rows.
5. Say for each action whether that role may do it. Leave the cell empty when my notes don't say it.
6. Give me the matrix in the format below, and then your questions.

## Rules

- Never guess an answer. An empty cell is better than a wrong "Yes" or "No".
- Ask me about each role and thing that my notes leave open.
- Say who can approve their own work. That is a role with "Yes" for create or change, and for approve, in the same row.
- "N/A" means that nobody ever does this with that thing, such as approving a log. It doesn't mean that you don't know.
- When a role may delete something, write my reason under "Why", or ask for it.
- A limit such as "only their own" goes under "Why".
- Two rows are never about the same role and the same thing.
- A role and a thing have 60 characters at most, "why" 200 and a title 80. A matrix has 200 rows at most.

## Format

Put the matrix in one code block, exactly like this, with nothing else inside it. Two matrices go in the same block, each with its own "##" heading. Keep each row on one line.

```
## Holiday planner

| Role | Thing | See | Create | Change | Approve | Delete | Why |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Employee | Request for days off | Yes | Yes | Yes | No | Yes | Only their own, before it is approved |
| Team lead | Request for days off | Yes | No | No | Yes | No |  |
| Employee | Public holiday | Yes | No | No | N/A | No |  |
| Team lead | Public holiday | Yes | Yes | Yes | N/A | Yes | The date was wrong |
```

- Each action is Yes, No, N/A or empty.
- Put a backslash before a "|" that is in my own words.

## After the code block

1. Give the matrix a status. Use the first one that fits: Add a row, Name the role and the thing, Say it once, Cover every role, Decide every action, Let them see it, Check who approves, Say why they may delete, Find who can do it, Ready.
2. Ask one question for each empty cell, such as "May a clerk delete an invoice?". Start with approve and delete, because a mistake there costs the most.
3. Name each role that can approve its own work, and each action that nobody can do. Ask if that is right.
4. Under "Please confirm", list what you worked out from the wording. If there is nothing, say so.

If I ask for changes, send the whole code block again with the changes made.

Start by asking me for my notes, unless I have already given them to you.
