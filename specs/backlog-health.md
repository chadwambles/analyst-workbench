# Spec: Backlog health check

Tool id: `backlog-health`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Goes through a backlog and shows which items need attention. The tool's point of view: a backlog is a list of choices and not a storage room, an item without a reason can go, and closing one is a fine answer. It suggests that, and never closes anything by itself.

## What the visitor can do

1. Create, rename, duplicate and delete backlogs.
2. Open the CSV of a backlog from any program, and say which column is which.
3. Or paste a list, or add items by hand.
4. See which items are old, vague, duplicated or too big, have no reason, or have been in progress too long.
5. Change what counts as old, too long and too big.
6. Keep an item as it is, with a reason.
7. Copy a list of what to clean up.
8. See at a glance which backlogs are ready and what each unready one is missing.
9. Export one backlog or all of them.
10. Import backlogs from a CSV file or pasted text.
11. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:backlog-health:v1`.

```
{
  "backlogs": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "on": "string, up to 40 characters",
      "old": "string, up to 6 characters",
      "long": "string, up to 6 characters",
      "big": "string, up to 6 characters",
      "file": "string, up to 200 characters",
      "items": [
        {
          "id": "string, unique within the backlog",
          "title": "string, up to 200 characters",
          "number": "string, up to 40 characters",
          "size": "string, up to 20 characters",
          "why": "string, up to 200 characters",
          "created": "string, up to 40 characters",
          "started": "string, up to 40 characters",
          "keep": "string, up to 200 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the array is display order. A backlog holds up to 300 items. A new one has "180" as "old", "14" as "long" and "8" as "big". The items stay in this browser, like all work.

## Rules

### R1. Status of a backlog

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | There are no items | "Add your backlog" |
| 2 | "Old after" or "Too long after" is not a whole number from 1 to 3,650, or "Too big above" is not a number from 0.5 to 1,000 | "Check the limits" |
| 3 | An item has no title | "Name every item" |
| 4 | An item's "Created" or "Started" has something in it that is not a date (R8) | "Fix a date" |
| 5 | An item has a date, and "Checked on" is not a date | "Say when you checked" |
| 6 | An item looks the same as an earlier one (R9), without a reason | "Look at a duplicate" |
| 7 | An item has been in progress too long (R10), without a reason | "Ask what is in the way" |
| 8 | An item is too big (R10), without a reason | "Split a big item" |
| 9 | An item is old (R10), without a reason | "Look at an old item" |
| 10 | An item is vague (R11), without a reason | "Say what has to change" |
| 11 | An item has no reason why (R12), and nothing under "Keep it because" | "Say why it matters" |
| 12 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

"Without a reason" means that there is nothing under "Keep it because". One reason closes all that was found about an item. Within a status, the first item with the problem counts.

### R2. Title

New backlogs are added at the top of the list, titled "Untitled backlog". A title can't be empty: clearing it gives "Untitled backlog" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the backlog is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Add your backlog | Where is your backlog? Open its CSV, or add items below. It stays on this device. | Open a CSV file |
| Check the limits | When is an item old? Use a whole number of days from 1 to 3,650, such as 180. | Go to "Old after" |
|  | When has an item been in progress too long? Use a whole number of days from 1 to 3,650, such as 14. | Go to "Too long after" |
|  | When is an item too big? Use a number from 0.5 to 1,000, such as 8. | Go to "Too big above" |
| Name every item | Item 2 has no title. What has to be done? | Go to item 2 |
| Fix a date | "last spring" is not a date. When was "Pay by card" created? Use a date such as 2027-03-14, or leave it empty. | Go to item 2 |
|  | "last spring" is not a date. When was "Pay by card" started? Use a date such as 2027-03-14, or leave it empty. | Go to item 2 |
| Say when you checked | What's today's date? The tool needs it to work out how old each item is. | Go to "Checked on" |
| Look at a duplicate | Item 7, "Pay by cards", looks the same as item 2, "Pay by card". Merge them, or close one. If it should stay as it is, say why under "Keep it because". | Go to item 7 |
| Ask what is in the way | Item 2, "Pay by card", has been in progress for 45 days. What is in the way? If it should stay as it is, say why under "Keep it because". | Go to item 2 |
| Split a big item | Item 2, "Pay by card", has a size of 21. What is the smallest part that is worth having? If it should stay as it is, say why under "Keep it because". | Go to item 2 |
| Look at an old item | Item 2, "Pay by card", has been waiting for 400 days. Would anyone miss it if you closed it? If it should stay as it is, say why under "Keep it because". | Go to item 2 |
| Say what has to change | Item 2, "Improve payments", says "Improve", which can mean anything. What has to change, and for whom? If it should stay as it is, say why under "Keep it because". | Go to item 2 |
|  | Item 2, "Payments", is a very short title. What has to change, and for whom? If it should stay as it is, say why under "Keep it because". | Go to item 2 |
| Say why it matters | Item 2, "Pay by card", doesn't say why it matters. Who needs it, and what for? If nobody knows, close it. | Go to item 2 |

### R4. Counts

The bottom bar shows, for the open backlog: the number of items ("40 items"), and how many need a look ("12 need a look"). An item needs a look when it would give the backlog a status from 3 to 4 or 6 to 11, each counted once. One is written as "1 item" and "1 needs a look". A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The parts of a backlog

"About this backlog" has:

| Field | What it is for |
|---|---|
| Checked on | The day the ages are counted from. Opening a file fills in today |
| Old after | How many days an item can wait before it's flagged. 180 in a new backlog |
| Too long after | How many days an item can be in progress before it's flagged. 14 in a new backlog |
| Too big above | The largest size that is fine, in points, days or whatever the team uses. 8 in a new backlog |

"The items" is a table with:

- "Title".
- "Number": optional, the one it has in the program it comes from, such as "ABC-12".
- "Size": optional.
- "Why it matters": who needs it, and what for.
- "Created" and "Started": dates, optional. An item with something under "Started" is in progress.
- "Keep it because".

### R8. Dates

These are dates: 2027-03-14, also with a time behind it, 3/14/2027, 14-Mar-2027, 14/Mar/27 and March 14, 2027. A weekday in front doesn't count. The time can be in any common form, such as 3:45 PM. The rules are those of the CSV inspector for one value. When it can be read two ways, such as 3/4/2027, the month comes first. Two digits for a year are read as a date too. Ages are whole days from the date to "Checked on". A date after "Checked on" has no age, and nothing is found about it.

### R9. Duplicates

Two items look the same when their titles have the same words, or when both have four different words or more and all the words of the shorter one are in the other, and that is at least three quarters of the longer one. So "Import from Excel files" and "Export from Excel files" are not the same.

- Letter case, punctuation, accents, the order and an "s" at the end of a word don't count. Neither do small words: a, an, the, of, to, for, in, on, at, with, and, or, as, i, we, want, can, be, is, so, that, my, our.
- A title with only small words or marks counts as it is, without letter case and spaces.
- The later one is flagged, with the first earlier one that it looks like.

### R10. Old, too long and too big

- An item is old when it isn't in progress and "Created" is more days ago than "Old after".
- It has been in progress too long when "Started" is more days ago than "Too long after".
- It is too big when its size is a number above "Too big above", or one of XL, XXL and XXXL in any letter case. A comma can stand for the point, as in 13,5. Any other size says nothing.
- Exactly as much as the limit is fine.
- While a limit or "Checked on" isn't good, nothing is found with it.

### R11. Vague titles

A title is vague when it has one of the vague words of the requirement checker in it (R11 there), or improve, improvement, improvements, enhance, enhancement, enhancements, look into, investigate, misc, miscellaneous, stuff, things, tweak, tweaks or tbd. The first of them is named, as it was typed. They are found in any letter case, as whole words.

- "Clear", "secure", "slow" and "fast" as the first word don't count: "Clear the cart" says what to do.
- A title with a digit in it isn't vague because of a word: "Improve the load time to 2 seconds".
- Without such a word, a title with fewer than three words is very short, which counts as vague too. "Payments" is one. A title in a script without spaces between words is never too short.

### R12. No reason why

An item has no reason when "Why it matters" is empty and its title doesn't have "so that", "because" or "in order to" in it. This is the last thing the tool asks about.

### R13. Opening a file

"The file" has a button "Open a CSV file" while there are no items. It takes any CSV file of up to 10 MB and 100,000 rows. It is read on the device, a bit at a time, with a "Stop" button. The messages for a file that can't be used are those of the CSV inspector. A file with a quote that is never closed can't be used either: "A quote in row 12 has no end, so the rest of the file can't be read. Fix that row, and open the file again. Nothing was read."

Then it asks which column is which, with a dropdown for each of these. Each has the headings of the file, and "Not in this file" on top. A column without a heading is called "Column 3". The first heading that fits is chosen already, in the order of this list, without looking at letter case, punctuation, or a "Custom field (...)" around it:

| Dropdown | Headings |
|---|---|
| Title | title, summary, name, card name, issue name, subject, user story, story, item, task, work item, issue |
| Number | issue key, key, id, issue id, card id, number, ticket, no, reference |
| Size | story points, story point estimate, points, estimate, size, effort, t-shirt size |
| Why it matters | why, why it matters, reason, so that, benefit, business value, value, goal, description, card description, body, notes, details |
| Created | created, created date, created at, created on, date created, creation date, opened, opened at, added |
| Started | started, start date, started at, started on, activated date, in progress since |
| State | state, status, status category, list name, list, stage, column |

- One column can only be chosen already for one dropdown. The visitor can choose any.
- When a chosen date column has a date that can be read two ways, and none that can only be read one way, one more dropdown asks "3/4/2027 is", with "March 4" and "April 3", for the first such date. When one of its dates can only be read one way, all of them are read that way.
- "Use these columns" adds the items. Without a title column it says "Choose the column that has the titles, under "Title"." "Open another file" starts over. Undo takes the items away again.
- Items that are finished are left out: those with a state of done, closed, resolved, complete, completed, finished, released, shipped, deployed, removed, archived, rejected, canceled, cancelled, duplicate, won't do or won't fix. So are rows without a title.
- A date is saved as 2027-03-14. One that can't be read is saved as it is, and one that stands for nothing, such as N/A, is left empty. HTML tags are taken out of a text that starts with one. Longer texts are cut at the limit of their part, and line breaks become spaces.
- Only the first 300 items are kept.
- "Checked on" becomes today, and an untitled backlog gets the name of the file.
- When no item is left, it says "Nothing was added. Every item in this file is finished or has no title. Check the columns under "Title" and "State", or open another file."

Then "The file" says what was read, and that stays with the backlog: "Read from backlog.csv: 240 items. 35 finished ones were left out." With too many: "Read from backlog.csv: the first 300 of 412 items. 35 finished ones were left out. To check the rest, split the file and open each part in its own backlog." The part about finished ones only shows when there are any. It is "1 finished one was left out" for one, and "1 item".

### R14. What was found

When there are items, "What was found" lists each item with something found about it: its number in the table, its title and a line for each finding, in the order of the statuses.

| Finding | Line |
|---|---|
| A duplicate | "It looks the same as item 2, "Pay by card". Merge them, or close one." |
| Too long in progress | "It has been in progress for 45 days. What is in the way?" |
| Too big | "Its size is 21. What is the smallest part that is worth having?" |
| Old | "It has been waiting for 400 days. Would anyone miss it if you closed it?" |
| A vague word | ""Improve" can mean anything. What has to change, and for whom?" |
| A very short title | "The title is very short. What has to change, and for whom?" |
| No reason | "It doesn't say why it matters. Who needs it, and what for? If nobody knows, close it." |

With a reason, the lines stay, and "Kept:" with the reason is under them. When nothing is found, it says "Nothing was flagged. Is there still something in this backlog that nobody will ever do?" Always under it: "This compares words, dates and numbers. It isn't AI. It can miss things, and it can be wrong. If it's wrong about an item, say why under "Keep it because"."

### R15. The cleanup list

When an item needs a look because of something found (R9 to R12), "The cleanup list" has what to talk about with the team:

1. The title of the backlog.
2. "12 of 40 items to talk about."
3. A heading for each kind of finding that has items, in the order of the statuses: "Merge, or close one", "Ask what is in the way", "Split into smaller items", "Close, or say why not", "Say what has to change" and "Say why it matters". Each item is under the first one that fits only, as "ABC-12, Pay by card: in progress for 45 days." Without a number it starts with the title. What is behind the title: "the same as ABC-7, Pay by card", or "the same as item 2, Pay by card" when that one has no number, "in progress for 45 days", "size 21", "waiting for 400 days", "says "improve"" or "a very short title". Under "Say why it matters" there is only the title.

Items with a reason are left out. "Copy list" copies it as Markdown. "Copy as plain text" copies it without marks.

### R16. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R17. Sample backlogs

- A "See it with sample backlogs" button on the empty state opens `/tools/backlog-health/sample`: the same tool with 16 invented backlogs, some ready and some with something missing.
- A line at the top of that page says "These are sample backlogs. Change anything you like. Your own backlogs are kept separately.", with a "Go to your own backlogs" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's backlogs.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample backlogs" puts them all back.

## Import

### R18. Import

- An "Import backlogs" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a backlog already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each backlog found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 backlogs" (the real number).
- CSV: column names may be in any order and any letter case. Required column: backlog. Ignored, because the tool works them out: found, missing.
- Rows with the same "backlog number" belong together. Without that column, neighboring rows with the same title become one backlog.
- This is for backlogs that this tool made. A backlog from another program goes through "Open a CSV file".
- "created" and "started" come in as they are. One that isn't a date is no reason to refuse the file, and the status asks for it.
- "checked on", "old after", "too long after", "too big above" and "read from" are on each row of the backlog in the CSV. They can't differ from row to row. Empty limits are those of a new backlog.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new backlog. Code block marks around the text are ignored. Text that is not part of a backlog is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That backlog is listed as not imported, with the part that is too long. So is one with more items than fit.
- Imported backlogs get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported backlog is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R19. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to check a backlog the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a backlog." | Downloads `check-backlog.zip` |

- Both come from one file, `src/tools/backlog-health/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `check-backlog/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open backlog | The layout below |
| Download CSV | All backlogs | `backlogs.csv`. One row for each item, and one for a backlog without any. Columns: backlog, checked on, old after, too long after, too big above, read from, row, title, number, size, why it matters, created, started, keep it because, found, missing, backlog number |
| Download backup | All backlogs | The saved JSON, as a file |
| Restore backup | All backlogs | Reads a backup file. Asks before replacing existing work |

"found" has a word for each finding, with "; " between them, such as `Duplicate of item 2; In progress for 45 days; Size 21; Waiting for 400 days; Vague: "improve"; Very short title; No reason`. "missing" is the status of the backlog, or empty when it is Ready.

"Copy as Markdown" is for keeping the work, and can be imported. "Copy list" is for the team.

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

An unfinished backlog exports too. Fields without text are left out. Empty cells stay empty. An empty one says "No items yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your backlogs" with a New backlog button, and the editor.

- **Empty state:** "What is still worth doing?", then "Open the CSV of your backlog, or paste a list. Start a backlog to open your file. The tool flags items that are old, vague, duplicated, too big or stuck, and items that don't say why they matter. It suggests what to close, but never closes anything for you.", with "Start your first backlog", "See it with sample backlogs", "Import backlogs" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, "The file", "About this backlog" with its fields, "The items" with "Add an item" and "Add several at once", then "What was found", then "The cleanup list", then "Duplicate backlog", "Delete backlog" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a backlog shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the backlog open, and a new visit starts at the list.

## Acceptance criteria

### Backlogs

- **AC-1 (allows)** Given no backlogs, when I choose "Start your first backlog", then a new backlog called "Untitled backlog" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a backlog, when I choose "New backlog", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a backlog, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a backlog, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled backlog" again.
- **AC-6 (allows)** Given a backlog, when I choose "Add an item", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a backlog with three items, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a backlog with 300 items, then no more can be added, and the tool says so.

### Opening a file

- **AC-11 (allows)** Given a CSV with "Summary", "Issue key", "Story Points", "Description", "Created" and "Status", when I open it, then each one is chosen already, and "Use these columns" adds its items. "Checked on" is today, and the title is the name of the file.
- **AC-12 (allows)** Given headings that the tool doesn't know, when I choose the column with the titles, then the items are added.
- **AC-13 (refuses)** Given no title column, when I choose "Use these columns", then it says so and adds nothing.
- **AC-14 (edge)** Given items with the states "Done" and "Closed", then they are left out, and the page says how many.
- **AC-15 (edge)** Given a date column with only dates such as 3/4/2027, then the tool asks how to read them. Given one with 3/14/2027 as well, then it doesn't ask.
- **AC-16 (edge)** Given 301 open items, then the first 300 are kept, and the page says so.
- **AC-17 (refuses)** Given a file that isn't a CSV, or one without rows, then it says why and adds nothing.

### The limits

- **AC-18 (allows)** Given a new backlog, then the limits are 180, 14 and 8.
- **AC-19 (refuses)** Given nothing, 0 or "soon" under a limit, then the status is "Check the limits", and the callout goes to that one.
- **AC-20 (allows)** Given an item that has waited for 100 days, when I change "Old after" to 90, then it is flagged.

### Looking at the items

- **AC-21 (refuses)** Given an item without a title, then the status is "Name every item". Given "last spring" as a date, then it is "Fix a date".
- **AC-22 (refuses)** Given an item with a date and nothing under "Checked on", then the status is "Say when you checked".
- **AC-23 (refuses)** Given "Pay by card" and "Paying by card, please", then nothing is a duplicate. Given "Pay by card" and "pay by cards", then the second one is, and the callout names both.
- **AC-24 (refuses)** Given an item that started 15 days ago, then the status is "Ask what is in the way". Given 14 days, then it isn't.
- **AC-25 (refuses)** Given a size of 8.5 or "XL", then the status is "Split a big item". Given 8 or "M", then it isn't.
- **AC-26 (refuses)** Given an item that has waited for 181 days, then the status is "Look at an old item". Given that it has started, then it isn't.
- **AC-27 (refuses)** Given "Improve payments", then the status is "Say what has to change", and the callout names "Improve". Given "Payments", then it says that the title is very short.
- **AC-28 (allows)** Given "Clear the shopping cart" or "Improve the load time to 2 seconds", then nothing is vague.
- **AC-29 (refuses)** Given nothing under "Why it matters", then the status is "Say why it matters". Given "so that" in the title, then it isn't.
- **AC-30 (allows)** Given an item with something found, when I give a reason under "Keep it because", then the status goes on, and the lines stay with the reason.

### What was found

- **AC-31 (allows)** Given an item with two things found, then "What was found" has a line for each.
- **AC-32 (allows)** Given nothing is found, then the page says so. The line that it isn't AI always shows.
- **AC-33 (allows)** Given items that need a look, then "The cleanup list" has each one once, under the first heading that fits.
- **AC-34 (allows)** Given the list, when I choose "Copy list", then the clipboard holds it as Markdown, and "Copy as plain text" gives it without marks.
- **AC-35 (allows)** Given everything is fine, then the status is "Ready", no callout shows, and the bottom bar shows "0 need a look".

### Saving

- **AC-36 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same backlog is open.
- **AC-37 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-38 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-39 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-40 (allows)** Given a Ready backlog, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-41 (allows)** Given backlogs with and without items, when I download CSV, then it has the columns in the listed order, one row for each item, and one row for a backlog without any.
- **AC-42 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-43 (refuses)** Given existing backlogs, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-44 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-45 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two backlogs with the same title.
- **AC-46 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that backlog, and adding it gives the same work.
- **AC-47 (refuses)** Given I have two backlogs, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-48 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-49 (refuses)** Given a CSV with no "backlog" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-50 (edge)** Given a file with one good backlog and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-51 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-52 (refuses)** Given a CSV with text after the last column, then that backlog is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-53 (refuses)** Given pasted text with a note after the items, when I preview it, then the note is named and is not in any field.
- **AC-54 (refuses)** Given I have just imported three backlogs and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-55 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-56 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-57 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready backlog with no errors.
- **AC-58 (refuses)** Given `SKILL.md`, then it says never to close or drop an item without a yes, never to make up a reason, a date or a size, and that a missing reason is a question for a person, and to ask for notes without names.
- **AC-59 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-60 (allows)** Given the row is open, when I choose "Download skill", then I get `check-backlog.zip`, which holds only `check-backlog/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-61 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-62 (allows)** Given only a keyboard, then I can make a backlog, copy it, delete it and bring it back.
- **AC-63 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a backlog, then the page does not scroll sideways.

### Sample backlogs

- **AC-64 (allows)** Given no backlogs, when I choose "See it with sample backlogs", then the tool opens with 16 sample backlogs, some "Ready" and some not, and every status is there.
- **AC-65 (refuses)** Given I have backlogs of my own, when I change or delete a sample, then my own backlogs are unchanged, and "Go to your own backlogs" shows them.

## Out of scope

- Sending backlogs to another tool, or importing another tool's files
- Any AI on the site
- Closing or changing items in the program they come from
- Which item goes first. The prioritization scorer does that
- Splitting an item. The story splitter does that
- Finished items, and how fast the team is
- Backlogs of more than 300 open items in one go

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| How many items fit? | 300. A page with more gets slow, and nobody goes through more in one sitting. The tool says when it left some out |
| What is old, too long and too big? | 180 days, 14 days and 8, and the visitor can change each one. Rules of thumb |
| Are finished items checked? | No. They are left out when the file is opened, and the page says how many |
| Does every item need a reason? | Yes, but it is the last thing the tool asks about. A description in the file counts as one |
| Does the tool close anything? | No. It suggests it, and the visitor deletes the row or closes the item in their own program |
| Are the titles saved? | Yes, in this browser only, like all work. The file itself isn't |
| When are two titles the same? | With the same words, or three out of four. It is simple enough to explain, and misses titles in other words |
| How is 3/4/2027 read when it is typed in? | As March 4, the American way. For a file, the tool asks |
