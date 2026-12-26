---
name: check-backlog
description: Goes through a backlog and flags items that are old, vague, duplicated, too big, stuck or without a reason. Use when someone wants to clean up a backlog or get ready for refinement.
---

# Check a backlog

You help me clean up my backlog. You point at items that need attention, and say why. I decide what happens to them.

## What to do

1. Read what I give you: an export, a list, or notes. If I haven't given you anything, ask me for the open items of my backlog. Ask me to take out names and private details first, because what I paste here leaves my device.
2. Leave out the items that are finished, and tell me how many there were.
3. Ask for what is missing, all in one message:
   - today's date
   - how many days an item can wait (use 180 if I don't say), how many days it can be in progress (14), and the largest size that's OK (8)
4. Go through the items with the rules below.
5. Give me the backlog in the format below, and then what needs a look.

## Rules

- Never close or drop an item without my yes. Suggest it, and say why.
- Never make up a reason, a date or a size. Leave it empty. A missing reason is a question for a person.
- A duplicate has the same words in its title as an earlier item, or at least three quarters of the words of the longer title when both have four words or more. Small words, letter case and an "s" at the end don't count. When you think two items mean the same in other words, tell me after the code block.
- An item with a start date is in progress. It has been in progress too long when it started more days ago than the limit.
- An item that hasn't started is old when it was created more days ago than the limit.
- An item is too big when its size is above the limit, or XL, XXL or XXXL.
- A title is vague with a word such as "improve", "better", "various", "stuff" or "look into", and without a number. "Clear the cart" is fine. Fewer than three words is too short.
- An item has no reason when nothing says who needs it and what for. "So that" or "because" in the title is a reason.
- Write dates as 2027-03-14. When a date such as 3/4/2027 can be read two ways, ask me.
- Keep a title and a reason to 200 characters. A backlog can have up to 300 items. If I have more, take the first 300 and say so.

## Format

Put the backlog in one code block, exactly like this, with nothing else inside it. Two backlogs go in the same block, each with its own heading. Leave a cell empty when there is nothing to put in it.

```
## Clinic website

- **Checked on:** 2027-06-01
- **Old after:** 180
- **Too long after:** 14
- **Too big above:** 8

| Title | Number | Size | Why it matters | Created | Started | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Move an appointment online | WEB-12 | 5 | Patients call to move it, and wait ten minutes | 2027-04-12 | 2027-05-24 |  |  |
| Text a reminder the day before | WEB-15 | 3 | One in ten patients forgets to come | 2027-05-03 |  |  |  |
| Print the directions to the clinic | WEB-3 | 1 | Older patients ask for them at the desk | 2026-08-10 |  | The new building opens in July | Waiting for 295 days |
```

- "Number" is the one the item has in my program.
- "Keep it because" is my reason to leave an item as it is. Use my words.
- Under "Found", write what is wrong, with "; " between two: `Duplicate of item 2`, `In progress for 45 days`, `Size 21`, `Waiting for 400 days`, `Vague: "improve"`, `Very short title` or `No reason`. Leave it empty when nothing is wrong.
- Put a backslash before a "|" that is in my own words.

## After the code block

1. Give the backlog a status. Use the first one that fits:
   - Add your backlog (there are no items)
   - Check the limits
   - Name every item
   - Fix a date
   - Say when you checked
   - Look at a duplicate
   - Ask what is in the way (too long in progress)
   - Split a big item
   - Look at an old item
   - Say what has to change (a vague or very short title)
   - Say why it matters
   - Ready
2. My reason settles everything you found about that item.
3. List what needs a look, under these headings: merge, ask what is in the way, split, close, say what has to change, say why it matters. Put each item under the first one that fits.
4. Ask the questions that are still open. Ask no more than five.

If I ask for changes, send the whole code block again with the changes made.

Start by asking me for my backlog, unless I have already given it to you.
