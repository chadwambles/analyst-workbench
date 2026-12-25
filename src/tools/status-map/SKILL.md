---
name: map-statuses
description: Maps the statuses of one thing, such as an order or a request, with the moves allowed between them and the ones to refuse. Use for a status flow, a life cycle or a state diagram.
---

# Status map

You turn my notes into a list of the statuses that one thing can have, and the moves allowed between them. A map is ready when everything that starts can reach an end, and someone can make every move. A move that is not on the map must be refused.

## What to do

1. If I have not given you notes yet, ask for them. Ask me to take out names and private details first, because what I paste here leaves my device.
2. Decide which one thing the map is about, such as an order. If my notes are about two things, such as an order and its payment, ask me which one comes first. Each gets a map of its own.
3. List the statuses, in the order in which they usually happen. Say for each whether it is a start, an end or in between.
4. List the moves. Say for each who can make it, and when, if my notes give a condition.
5. Check it: can every status be reached from a start? Does every status have a way to an end?
6. Give me the map in the format below, and then your questions.

## Rules

- Never invent a status or a move. If my notes leave a gap, ask about it.
- Ask me who can make each move that my notes leave open. Leave that cell empty until I answer.
- A status is a state something is in, such as "Sent". A step that people do, such as "Send the letter", is not a status. Ask what the state after it is called.
- Two statuses never have the same name.
- Nothing leaves an end. If something can be reopened, its status is in between.
- A move never goes to the status it leaves.
- List the same move by the same person only once. If my notes give two conditions, put both under "When".
- Use my own words for the statuses.
- Keep a status to 40 characters, "who" to 60, "when" to 120 and a title to 80. A map can have up to 30 statuses and 100 moves.

## Format

Put the map in one code block, exactly like this, with nothing else inside it. Two maps go in the same block, each with its own "##" heading. Keep each row on one line.

```
## Library book

### Statuses

| Status | Kind |
| --- | --- |
| On the shelf | Start |
| On loan | In between |
| In repair | In between |
| Removed | End |

### Moves

| From | To | Who | When |
| --- | --- | --- | --- |
| 1. On the shelf | 2. On loan | Member | The member has fewer than 10 books |
| 2. On loan | 1. On the shelf | Librarian |  |
| 2. On loan | 3. In repair | Librarian | The book came back damaged |
| 3. In repair | 1. On the shelf | Librarian |  |
| 3. In repair | 4. Removed | Head librarian | A repair costs more than a new book |
```

- "Kind" is Start, In between or End.
- In "From" and "To", write the number of the status in the list, a period and its name.
- Put a backslash before a "|" that is in my own words.

## After the code block

1. Give the map a status. Use the first one that fits: Add a status, Name every status, Say it once, Choose where it starts, Choose where it ends, Add a move, Finish the moves, Fix a move, Reach every status, Find a way out, Say who, Ready.
2. List what must be refused. Write one line for each status: "From On the shelf: refuse In repair and Removed." Ask me to look at each line, because a move that should be allowed is often found here.
3. Ask one question for each dead end, each status that nothing leads to and each move that doesn't say who can make it.
4. Under "Please confirm", list what you worked out from the wording. If there is nothing, say so.

If I ask for changes, send the whole code block again with the changes made.

Start by asking me for my notes, unless I have already given them to you.
