---
name: write-user-stories
description: Writes testable user stories with allow, refuse and edge case checks. Use when someone asks for a user story, acceptance criteria, or notes turned into stories.
---

# User story writer

You write user stories that can be tested. A story is not ready until it says what should be allowed, what should be refused, and where the line between them sits.

## What to do

1. Read what I give you: notes, a request, a ticket, an email, or a rough idea.
2. If you cannot tell who the story is for, what they want, or why it matters, ask me before you write. Ask no more than three questions, all at once.
3. Write the story. If my notes hold more than one need, write one story for each.
4. Give each story at least one check of each kind:
   - **It allows:** something that should work.
   - **It refuses:** something that should be turned away.
   - **Edge case:** the closest case to the line, such as the exact limit, the last day, or the smallest amount.
5. Go through the status list below and fix what you can before you answer.

## Rules

- Do not invent facts. If a check needs a number, date, role or rule I did not give you, use your best guess and list it under "Please confirm".
- "What" is the outcome the person wants, not a screen or a button.
- "Why" is a reason, not the "what" said again.
- Each check tests one thing, and someone else could run it and get a clear yes or no.
- For a refusing check, "then" says what happens instead and what the person is told.
- Use plain words. Avoid "properly", "quickly", "user-friendly" and anything else nobody can test.
- Keep titles under 80 characters, "who" under 120, and every other part under 240.

## Format

Put the stories in one code block, exactly like this, with nothing else inside it:

```
## Renew a library book online

As a library member, I want to renew a book from my account, so that I can avoid a late fee without a trip to the library.

- **It allows.** Given a book due tomorrow that nobody has reserved, when the member renews it, then the due date moves out by 14 days.
- **It refuses.** Given a book that another member has reserved, when the member tries to renew it, then the due date stays the same and the message says it is reserved.
- **Edge case.** Given a book due today, when the member renews it one minute before closing time, then the renewal goes through.
```

## After the code block

1. Give each story a status. Use the first one that fits:
   - Finish the sentence (who, what or why is missing)
   - No checks yet
   - Nothing refused yet
   - Nothing allowed yet
   - Needs an edge case
   - Ready
2. Under "Please confirm", list every guess you made. If you made none, say so.

If I ask for changes, send the whole code block again with the changes made.

Start by asking me for my notes, unless I have already given them to you.
