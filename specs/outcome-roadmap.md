# Spec: Outcome roadmap

Tool id: `outcome-roadmap`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Puts work under now, next and later, each with the result it is meant to bring and how you will see it. The tool's point of view: a feature is not a result, a result you can't see won't be missed, more than three things now means nothing comes first, and a date under "later" is a promise nobody can keep.

## What the visitor can do

1. Create, rename, duplicate and delete roadmaps.
2. List what you want to do, under now, next or later.
3. Say for each what it changes for people, and how you will see that.
4. See an item that is only a feature, a result without a number, and a date under "later".
5. See when there is too much under "now".
6. Keep something that was flagged, with a reason.
7. See the roadmap in three columns, and copy it for others.
8. See at a glance which roadmaps are ready and what each unready one is missing.
9. Export one roadmap or all of them.
10. Import roadmaps from a CSV file or pasted text.
11. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:outcome-roadmap:v1`.

```
{
  "roadmaps": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "much": "string, up to 200 characters",
      "items": [
        {
          "id": "string, unique within the roadmap",
          "text": "string, up to 200 characters",
          "when": "empty, now, next or later",
          "result": "string, up to 200 characters",
          "seen": "string, up to 200 characters",
          "keep": "string, up to 200 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the array is display order. A roadmap holds up to 50 items.

## Rules

### R1. Status of a roadmap

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | There are no items | "Add an item" |
| 2 | An item has no text | "Write every item" |
| 3 | An item is not under now, next or later | "Say when" |
| 4 | An item has no result | "Say what it changes" |
| 5 | A result is only a feature (R8), and there is no reason to keep it | "Say more than the feature" |
| 6 | An item has nothing under "How you will see it" | "Say how you will see it" |
| 7 | What you will see has no number (R9), and there is no reason to keep it | "Add a number" |
| 8 | An item under "Later" has a date (R10), and there is no reason to keep it | "Take the date out" |
| 9 | There are more than three items under "Now" (R11), and there is no reason for it | "Do less now" |
| 10 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, the first item with the problem counts.

### R2. Title

New roadmaps are added at the top of the list, titled "Untitled roadmap". A title can't be empty: clearing it gives "Untitled roadmap" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the roadmap is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Add an item | What are you working on now? | Add an item |
| Write every item | Item 2 has no text. What is it? | Go to item 2 |
| Say when | Is "Order by phone" for now, next or later? | Go to item 2 |
| Say what it changes | What will be different for people once "Order by phone" is done? | Go to item 2 |
| Say more than the feature | The result of "Order by phone" starts with "launch". That is the work, not the result. What changes for people when it is done? | Go to item 2 |
| Say how you will see it | How will you see that "Order by phone" worked? | Go to item 2 |
| Add a number | To see if "Order by phone" worked, you wrote "happier customers". How many, or how much? | Go to item 2 |
| Take the date out | "Order by phone" is for later, and it says "June". Take it out, or say why it can stay under "Keep it because". | Go to item 2 |
| Do less now | You have 5 things under "Now". Move some to "Next", or say why there are so many. | Go to the reason |

### R4. Counts

The bottom bar shows, for the open roadmap: how many items are under each, and how many have something open: "2 now", "3 next", "4 later" and "1 to change". To change are the items that would give the roadmap one of the statuses 2 to 8 on their own, each counted once. An item that isn't under now, next or later is only in the last number. A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. Items

Each item has "What you will do", "When", "What it changes", "How you will see it" and "Keep it because".

- "When" is a dropdown with "Now", "Next" and "Later". A new item has "Choose".
- "What it changes" is the result, for people: "Customers get an answer the same day".
- "How you will see it" is what you count or measure: "Calls about late orders go from 40 a week to 10".

### R8. Only a feature

A result is only a feature when one of these is true, in any letter case:

- Its first word is a word for making something: add, adding, build, building, create, creating, deliver, delivering, deploy, deploying, design, designing, develop, developing, finish, finishing, implement, implementing, install, installing, integrate, integrating, launch, launching, make, making, migrate, migrating, release, releasing, replace, replacing, roll out, rolling out, ship, upgrade, upgrading. "To" in front of it is skipped. A word that goes on after a dash doesn't count, such as "Add-ons". Neither does "shipping", which is often something people pay for.
- It says the same as "What you will do", apart from letter case, spaces and a period at the end.
- It ends in one of these, with or without a period: is live, are live, is done, is ready, is built, is launched, is released, works, goes live, exists.

The first one that is true counts, in the order: a word in front, the same words, words at the end. The callout names the words that were found. For words at the end it says "The result of "Order by phone" ends with "is live". That is the work, not the result. What changes for people when it is done?", and for the same words it says "The result of "Order by phone" just repeats the item. What changes for people when it is done?"

### R9. No number

What you will see has no number when there is no digit in it, and none of these words: zero, one, two, three, four, five, six, seven, eight, nine, ten, eleven, twelve, thirteen to nineteen, twenty, thirty, forty, fifty, sixty, seventy, eighty, ninety, hundred, thousand, million, half, third, quarter, once, twice, double, none, every, everyone, everybody, all, nobody, no one, never.

### R10. A date under later

For an item under "Later", the tool looks for a date in "What you will do", "What it changes" and "How you will see it". A date is one of these, as whole words:

- A month: January to December, or Jan, Feb, Apr, Jun, Jul, Aug, Sep, Sept, Oct, Nov, Dec. "May" and "March" count only with a capital, and not as the first word of the text. With a day behind them, such as "May 5" or "Mar 3", they always count.
- A quarter, such as "Q3".
- A year from 2020 to 2099.
- A day in numbers, with the month first, such as "3/5", "3/5/2027" or "2027-05-03". "24/7" is no day, and "1/2", "1/3", "1/4", "2/3" and "3/4" are parts of something. So is one with "of" behind it. Under "How you will see it", only a day with a year counts, because "9 out of 10" is often written as "9/10".
- by, by the, this or next with summer, winter, spring, fall or autumn, this or next with year, quarter or month, end of the year, end of year.

With more than one date, the first one counts. Dates under "Now" and "Next" are fine.

### R11. Too much now

More than three items under "Now" is too much. "Why so much now" is a line above the table that shows only then, or when there is text in it. With a reason there, the status goes on.

### R12. A reason to keep it

"Keep it because" beside an item closes what was found in it by R8, R9 and R10. It still shows under "What was found", with the reason. It doesn't stand in for a part that is empty.

The field is there for every item. A reason on an item without findings changes nothing.

### R13. The roadmap

When an item has text and a "When", "The roadmap" shows three columns, "Now", "Next" and "Later", each with its items in the order of the table. Under 700px they are below each other.

- An item shows what you will do, then what it changes, then "You will see: " and how. An empty part is left out.
- A column without items says "Nothing yet".
- Under it, when there are such items: "Items not on it yet: 2, 6. Say what you will do and when."
- "Copy roadmap" copies it as Markdown, with a heading for each column that has items.

### R14. What was found

Under the roadmap, "What was found" shows each item with a finding of R8, R9 or R10, in the order of the table: its number, what you will do, and a line for each.

| Kind | Line |
|---|---|
| Only a feature | "Only a feature: "launch". What changes for people?" or "Only a feature. It just repeats the item." |
| No number | "No number under "How you will see it". How many, or how much?" |
| A date under later | "A date under later: "June". Can you promise it?" |

- With a reason, one more line says "Kept: " and the reason.
- When nothing is found, it says "No problems found. Ask the people it is for whether they want these results."
- While no item has a result or a way to see it, the part is not shown.
- Under it, always: "This check looks for certain words. It isn't AI. It can miss things, and it can be wrong. If a finding is wrong, write why under "Keep it because"."

### R15. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R16. Sample roadmaps

- A "See it with sample roadmaps" button on the empty state opens `/tools/outcome-roadmap/sample`: the same tool with 13 invented roadmaps, some ready and some with something missing.
- A line at the top of that page says "These are sample roadmaps. Change anything you like. Your own roadmaps are kept separately.", with a "Go to your own roadmaps" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's roadmaps.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample roadmaps" puts them all back.

## Import

### R17. Import

- An "Import roadmaps" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a roadmap already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each roadmap found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 roadmaps" (the real number).
- CSV: column names may be in any order and any letter case. Required column: roadmap. Ignored, because the tool works them out: found, missing.
- Rows with the same "roadmap number" belong together. Without that column, neighboring rows with the same title become one roadmap.
- Rows without any text for an item give an empty roadmap. One with a number under "row" is an empty item.
- "when" is Now, Next or Later in any letter case. Empty means that nothing was chosen. Anything else is a problem, and the message says what it can be.
- "why so much now" is on each row of the roadmap in the CSV. It can't differ from row to row.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new roadmap. Code block marks around the text are ignored. Text that is not part of a roadmap is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That roadmap is listed as not imported, with the part that is too long. So is one with more items than fit.
- Imported roadmaps get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported roadmap is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R18. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to write a roadmap the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a roadmap." | Downloads `write-outcome-roadmap.zip` |

- Both come from one file, `src/tools/outcome-roadmap/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `write-outcome-roadmap/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open roadmap | The layout below |
| Download CSV | All roadmaps | `roadmaps.csv`. One row for each item, and one for a roadmap without any. Columns: roadmap, why so much now, row, what you will do, when, what it changes, how you will see it, keep it because, found, missing, roadmap number |
| Download backup | All roadmaps | The saved JSON, as a file |
| Restore backup | All roadmaps | Reads a backup file. Asks before replacing existing work |

"found" holds `Only a feature`, `No number` and `Date under later: "June"`, with "; " between them. "missing" is the status of the roadmap, or empty when it is Ready.

```
## Bike store, this year

| What you will do | When | What it changes | How you will see it | Keep it because | Found |
| --- | --- | --- | --- | --- | --- |
| Send a message when a repair is ready | Now | People stop calling to ask | Calls about repairs go from 60 a week to 20 |  |  |
| Show open times online | Next | People pick their own time | Half of the repairs are booked online |  |  |
| Sell parts online | Later | People outside the city can buy from us | More orders from out of town | Too early for a number | No number |
```

An unfinished roadmap exports too. Fields without text are left out. Empty cells stay empty. An empty one says "No items yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your roadmaps" with a New roadmap button, and the editor.

- **Empty state:** "What will be different for people?", then "List what you will do now, next and later, and what each item changes for people. The tool finds items that are only a feature, results without a number, and too much under "now".", with "Start your first roadmap", "See it with sample roadmaps", "Import roadmaps" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, "Why so much now" when it is needed, the table of items with "Add an item" and "Add several at once", then "The roadmap", then "What was found", then "Duplicate roadmap", "Delete roadmap" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a roadmap shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the roadmap open, and a new visit starts at the list.

## Acceptance criteria

### Roadmaps

- **AC-1 (allows)** Given no roadmaps, when I choose "Start your first roadmap", then a new roadmap called "Untitled roadmap" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a roadmap, when I choose "New roadmap", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a roadmap, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a roadmap, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled roadmap" again.
- **AC-6 (allows)** Given a roadmap, when I choose "Add an item", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a roadmap with three items, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a roadmap with 50 items, then no more can be added, and the tool says so.

### Items

- **AC-11 (refuses)** Given a new item with text, then the status is "Say when". Given "Now", then it is "Say what it changes".
- **AC-12 (refuses)** Given the result "Launch the app", then the status is "Say more than the feature" and the callout names "launch". Given "People stop calling to ask", then it is not.
- **AC-13 (refuses)** Given a result that is the same as the item, or that ends in "is live", then the status is "Say more than the feature".
- **AC-14 (refuses)** Given a result and no way to see it, then the status is "Say how you will see it".
- **AC-15 (refuses)** Given "Happier customers" under "How you will see it", then the status is "Add a number". Given "Half of the customers come back", then it is not.
- **AC-16 (refuses)** Given an item under "Later" with "in June" in it, then the status is "Take the date out" and the callout names "June". Given the same item under "Next", then it is not.
- **AC-17 (edge)** Given "People may pay later" under "Later", then "may" is not a date.
- **AC-18 (allows)** Given an item with a finding, when I give a reason under "Keep it because", then it no longer counts, and it still shows with the reason.
- **AC-19 (refuses)** Given a reason and no result, then the result is still asked for.

### Too much now

- **AC-20 (refuses)** Given four items under "Now", then the status is "Do less now", the callout says how many there are, and "Why so much now" shows.
- **AC-21 (allows)** Given a reason under "Why so much now", or one item moved to "Next", then the status is "Ready", no callout shows, and the bottom bar shows "0 to change".
- **AC-22 (edge)** Given three items under "Now", then "Why so much now" doesn't show.

### The roadmap

- **AC-23 (allows)** Given items under now, next and later, then each is in its own column with its result and how you will see it.
- **AC-24 (allows)** Given an item without a "When", then a line under the roadmap names its number.
- **AC-25 (allows)** Given the roadmap, when I choose "Copy roadmap", then the clipboard holds it with a heading for each column that has items.

### What was found

- **AC-26 (allows)** Given an item with two kinds of finding, then there is a line for each with its question.
- **AC-27 (allows)** Given nothing is found, then the page says so. The line that it is not AI always shows.

### Saving

- **AC-28 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same roadmap is open.
- **AC-29 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-30 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-31 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-32 (allows)** Given a Ready roadmap, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-33 (allows)** Given roadmaps with and without items, when I download CSV, then it has the columns in the listed order, one row for each item, and one row for a roadmap without any.
- **AC-34 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-35 (refuses)** Given existing roadmaps, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-36 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-37 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two roadmaps with the same title.
- **AC-38 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that roadmap, and adding it gives the same work.
- **AC-39 (refuses)** Given I have two roadmaps, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-40 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-41 (refuses)** Given a CSV with no "roadmap" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-42 (edge)** Given a file with one good roadmap and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-43 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-44 (refuses)** Given a CSV with text after the last column, then that roadmap is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-45 (refuses)** Given pasted text with a note after the items, when I preview it, then the note is named and is not in any field.
- **AC-46 (refuses)** Given I have just imported three roadmaps and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-47 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-48 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-49 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready roadmap with no errors.
- **AC-50 (refuses)** Given `SKILL.md`, then it says never to make up a result or a number, to ask what changes for people when an item is only a feature, and never to put a date under later, and to ask for notes without names.
- **AC-51 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-52 (allows)** Given the row is open, when I choose "Download skill", then I get `write-outcome-roadmap.zip`, which holds only `write-outcome-roadmap/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-53 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-54 (allows)** Given only a keyboard, then I can make a roadmap, copy it, delete it and bring it back.
- **AC-55 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a roadmap, then the page does not scroll sideways.

### Sample roadmaps

- **AC-56 (allows)** Given no roadmaps, when I choose "See it with sample roadmaps", then the tool opens with 13 sample roadmaps, some "Ready" and some not, and every status is there.
- **AC-57 (refuses)** Given I have roadmaps of my own, when I change or delete a sample, then my own roadmaps are unchanged, and "Go to your own roadmaps" shows them.

## Out of scope

- Sending roadmaps to another tool, or importing another tool's files
- Any AI on the site
- A score to rank the items. The prioritization scorer does that
- Dates on a line, and a Gantt chart
- Who does it, and how long it takes
- Knowing whether a result is worth it

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| How much is too much under "Now"? | More than three. A team that needs more says why, once for the whole roadmap |
| Must a way to see it have a number? | Yes, or a reason. Without one, everyone sees what they hoped for |
| Does "Now" or "Next" need a date? | No, but it can have one in the text |
| Can a date stay under "Later"? | Only with a reason, such as a law that starts on a day |
| Can a flagged item stay? | Yes. One reason closes everything found in that item |
| Does "nothing under now" matter? | No. A roadmap can start next month |
