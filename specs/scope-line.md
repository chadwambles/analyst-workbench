# Spec: Scope line

Tool id: `scope-line`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Says what is in a project, what is out and what is still undecided, with a reason and who agreed. The tool's point of view: a list of what is in says little until there is something under "out", people have to hear that what they asked for is out before they find out by themselves, and "undecided" is fine as long as there is a day on which someone decides.

## What the visitor can do

1. Create, rename, duplicate and delete scopes.
2. Say for each thing whether it is in, out, out for now or undecided.
3. Write down why, and who agreed.
4. See something left out that nobody was told about, and something undecided without a date.
5. See the same thing on both sides of the line.
6. Copy the scope as a page to send.
7. See at a glance which scopes are ready and what each unready one is missing.
8. Export one scope or all of them.
9. Import scopes from a CSV file or pasted text.
10. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:scope-line:v1`.

```
{
  "scopes": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "all": "string, up to 200 characters",
      "items": [
        {
          "id": "string, unique within the scope",
          "thing": "string, up to 200 characters",
          "side": "empty, in, out, later or open",
          "why": "string, up to 200 characters",
          "who": "string, up to 80 characters",
          "told": "string, up to 80 characters",
          "by": "string, up to 40 characters",
          "keep": "string, up to 200 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the array is display order. A scope holds up to 100 items.

## Rules

### R1. Status of a scope

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | There are no items | "Add an item" |
| 2 | An item has no text | "Name every item" |
| 3 | An item has nothing chosen under "In or out" | "Say if it's in or out" |
| 4 | The same thing is on two sides (R8), and there is no reason to keep it | "Choose one side" |
| 5 | An item that is out, or out for now, has nothing under "Why" | "Say why it's out" |
| 6 | An item that is in, out, or out for now has nobody under "Who agreed" | "Say who agreed" |
| 7 | An undecided item has nobody under "Who agreed" | "Say who decides" |
| 8 | An undecided item has no day (R9) | "Say when you'll decide" |
| 9 | An item that is out, or out for now, has nobody under "Who was told" (R10) | "Tell someone it's out" |
| 10 | Something is in, nothing is out or out for now, and there is no reason under "Why nothing is out" | "Say what is out" |
| 11 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, the first item with the problem counts.

### R2. Title

New scopes are added at the top of the list, titled "Untitled scope". A title can't be empty: clearing it gives "Untitled scope" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the status is "Ready" the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Add an item | What will this project do? Start with one thing that is in, and one that people might expect but won't get. | Add an item |
| Name every item | Item 2 has no text. What is it about? | Go to item 2 |
| Say if it's in or out | Is "Refunds in the app" in or out? If you don't know yet, choose "Undecided". | Go to item 2 |
| Choose one side | "Refunds in the app" is out here, but in under item 1. Which one is right? Change the other. If both are right, say why under "Keep it because". | Go to item 2 |
| Say why it's out | Why is "Refunds in the app" out? Someone will ask. | Go to item 2 |
| Say who agreed | Who agreed that "Refunds in the app" is out? | Go to item 2 |
| Say who decides | Who decides on "Refunds in the app"? | Go to item 2 |
| Say when you'll decide | When do you need a decision on "Refunds in the app"? Write a date, such as June 12. | Go to item 2 |
| Tell someone it's out | Who expects "Refunds in the app"? Tell them it's out, and write down who you told. If nobody expects it, write "Nobody expects it". | Go to item 2 |
| Say what is out | Nothing is out so far. What might people expect that they won't get? If nothing is out, say why under "Why nothing is out". | Add an item |

### R4. Counts

The bottom bar shows, for the open scope: how many items are in ("4 in"), how many are out or out for now ("2 out"), how many are undecided ("1 undecided"), and how many have something open ("2 to change"). To change are the items that would give the scope one of the statuses 2 to 9, each counted once. A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The parts of a scope

"Why nothing is out" (up to 200 characters) is a field above the table. It only shows when something is in and nothing is out or out for now, or when it has text.

Each item has:

| Column | What it is for |
|---|---|
| What it is | Such as "Refunds in the app" |
| In or out | A dropdown with "In", "Out", "Out for now" and "Undecided". A new item has "Choose", and it can go back to that |
| Why | Needed for "Out" and "Out for now" |
| Who agreed | A role or a group, such as "Head of sales". For "Undecided", who decides |
| Who was told | For "Out" and "Out for now", such as "Store managers" |
| Decide by | For "Undecided", such as "June 12" |
| Keep it because | A reason, for the same thing on two sides |

Every column can be filled in for every item. What a side doesn't need is never asked for, and "The scope" leaves it out. In a callout, a name is cut at 60 characters, with "..." behind it. The callouts use the words of the side in small letters, such as "out for now". Under "Who agreed", the words of R10 count as empty too.

### R8. The same thing on two sides

Two items are the same when their text is the same apart from letter case, spaces, "the", "a" or "an" at the start, and a "." or "!" at the end. An accent counts the same however it is stored. When the sides that were chosen differ, the lower one is flagged, against the first one above it on another side. "Out" and "Out for now" are different sides too. An item without a side is not compared.

A reason under "Keep it because" of the lower one closes it. The same thing twice on one side is not flagged.

### R9. A day to decide

"Decide by" is any text, such as "June 12", "next Friday" or "before the board meets". It counts as empty when the whole text is one of these, in any letter case, with or without a "." at the end: "soon", "later", "asap", "as soon as possible", "tbd", "to be decided", "to be determined", "unknown", "not sure", "sometime", "someday", "eventually", "when we know", "n/a", "none", "no date", "?" and "-". Then the callout is the same.

### R10. Who was told

"Who was told" is any text. "Nobody expects it" is fine as an answer, so nothing else is needed to close it. It counts as empty when the whole text is one of these: "nobody", "no one", "no-one", "noone", "none", "not yet", "nobody yet", "no one yet", "no-one yet", "tbd", "to be decided", "to be determined", "unknown", "not sure", "n/a", "?" and "-", in any letter case, with or without a "." at the end.

### R11. Something has to be out

When something is in, and nothing is out or out for now, the tool asks what is out. Undecided items don't count as out. A reason under "Why nothing is out" closes it. With only undecided items, nothing is asked.

### R12. What was found

Under the table, "What was found" shows each item that is on two sides, also with a reason: its number, its text, and the line "It's out here, but in under item 1."

- With a reason, one more line says "Kept: " and the reason.
- When there is none, it says "Nothing is listed as both in and out."
- Under it: "This only compares the text. "Refunds" and "Money back" look like two different things to it."
- While fewer than two items have text and a side, the part is not shown.

### R13. The scope

When an item has text and a side, "The scope" shows what to send:

1. The title.
2. "In", "Out", "Out for now" and "Undecided", each as a heading with a point for each item, in the order of the table. A side without items is left out.
3. When nothing is out and there is a reason, "Why nothing is out" with that reason, after "In". It is not there when something is out for now.

| Side | Point |
|---|---|
| In | "Pay by card. Why: Most customers ask for it. Agreed by: Head of sales." |
| Out, and Out for now | "Refunds in the app. Why: The stores do them. Agreed by: Head of sales. Told: Store managers." |
| Undecided | "Gift cards. Why: We don't know the cost. Who decides: Head of sales. Decide by: June 12." |

- What is empty, or counts as empty in R9 and R10, is left out, with the words in front of it. A text without a ".", "?" or "!" at the end gets a ".".
- Items with text and without a side are not in it, and a line under it says so: "1 item isn't marked in or out yet, so it isn't shown here." or "2 items aren't marked in or out yet, so they aren't shown here." The line is not copied.
- "Copy scope" copies it as Markdown. "Copy as plain text" copies it without marks.

### R14. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-", "- [ ]" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R15. Sample scopes

- A "See it with sample scopes" button on the empty state opens `/tools/scope-line/sample`: the same tool with 17 invented scopes, some ready and some with something missing.
- A line at the top of that page says "These are sample scopes. Change anything you like. Your own scopes are kept separately.", with a "Go to your own scopes" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's scopes.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample scopes" puts them all back.

## Import

### R16. Import

- An "Import scopes" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a scope already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each scope found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 scopes" (the real number).
- CSV: column names may be in any order and any letter case. Required column: scope. Ignored, because the tool works them out: found and missing.
- Rows with the same "scope number" belong together. Without that column, neighboring rows with the same title become one scope.
- Rows without any text for an item give an empty scope. One with a number under "row" is an empty item.
- "in or out" is In, Out, Out for now or Undecided in any letter case, or also later and open. Empty is not chosen yet. Anything else is a problem, and the message says what it can be.
- "why nothing is out" is on each row of the scope in the CSV. It can't differ from row to row.
- The column "found" is read past, because the tool works it out.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new scope. Code block marks around the text are ignored. Text that is not part of a scope is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That scope is listed as not imported, with the part that is too long. So is one with more items than fit.
- Imported scopes get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported scope is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R17. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to write down what is in and out the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a scope." | Downloads `draw-the-scope-line.zip` |

- Both come from one file, `src/tools/scope-line/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `draw-the-scope-line/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open scope | The layout below |
| Download CSV | All scopes | `scopes.csv`. One row for each item, and one for a scope without any. Columns: scope, why nothing is out, row, what it is, in or out, why, who agreed, who was told, decide by, keep it because, found, missing, scope number |
| Download backup | All scopes | The saved JSON, as a file |
| Restore backup | All scopes | Reads a backup file. Asks before replacing existing work |

"found" has "On two sides". "missing" is the status of the scope, or empty when it is Ready.

"Copy as Markdown" is for keeping the work, and can be imported. "Copy scope" is for the people who need to know.

```
## Online ordering

| What it is | In or out | Why | Who agreed | Who was told | Decide by | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Order and pay on the website | In | Most customers ask for it | Head of sales |  |  |  |  |
| Refunds in the app | Out | The stores do them | Head of sales | Store managers |  |  |  |
| Delivery on Sundays | Out for now | No drivers until fall | Head of delivery | Customer service |  |  |  |
| Gift cards | Undecided | We don't know the cost yet | Head of sales |  | June 12 |  |  |
```

An unfinished scope exports too. The reason is left out when it is empty. Empty cells stay empty. An empty one says "No items yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your scopes" with a New scope button, and the editor.

- **Empty state:** "What will this project not do?", then "Say what is in, what is out and what is undecided, with a reason and who agreed. The tool points out what is out without anyone being told, what is undecided with no date, what is listed as both in and out, and a list where nothing is out.", with "Start your first scope", "See it with sample scopes", "Import scopes" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, "Why nothing is out" when nothing is, the table of items with "Add an item" and "Add several at once", then "What was found", then "The scope", then "Duplicate scope", "Delete scope" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a scope shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the scope open, and a new visit starts at the list.

## Acceptance criteria

### Scopes

- **AC-1 (allows)** Given no scopes, when I choose "Start your first scope", then a new scope called "Untitled scope" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a scope, when I choose "New scope", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a scope, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a scope, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled scope" again.
- **AC-6 (allows)** Given a scope, when I choose "Add an item", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a scope with three items, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a scope with 100 items, then no more can be added, and the tool says so.

### In or out

- **AC-11 (refuses)** Given an item without text, then the status is "Name every item". Given text and no side, then it is "Say if it's in or out".
- **AC-12 (refuses)** Given "Refunds" in and "the refunds." out, then the status is "Choose one side", and the callout names the other item and its side.
- **AC-13 (allows)** Given a reason under "Keep it because" of the lower one, then it no longer counts, and its line stays with "Kept: ".
- **AC-14 (edge)** Given the same thing twice on one side, or one of them without a side, then nothing is found.

### Why, who and when

- **AC-15 (refuses)** Given something out or out for now without a reason, then the status is "Say why it's out". Given something in or undecided without a reason, then nothing is asked.
- **AC-16 (refuses)** Given nobody under "Who agreed", then the status is "Say who agreed", and for something undecided it is "Say who decides".
- **AC-17 (refuses)** Given something undecided and nothing, "soon" or "TBD" under "Decide by", then the status is "Say when you'll decide". Given "next Friday", then it is fine.
- **AC-18 (refuses)** Given something out and nothing, "not yet" or "Nobody" under "Who was told", then the status is "Tell someone it's out". Given "Nobody expects it", then it is fine.
- **AC-19 (edge)** Given something in, then nothing is asked about who was told or about a day.

### Something has to be out

- **AC-20 (refuses)** Given only items that are in, then the status is "Say what is out", and the button adds an item that is out.
- **AC-21 (allows)** Given a reason under "Why nothing is out", then the status is "Ready". Given something out for now and no reason, then the field isn't there.
- **AC-22 (edge)** Given only undecided items, then nothing is asked about what is out.

### What was found, and the scope

- **AC-23 (allows)** Given two items on two sides, then "What was found" has the line of R12. Given none, then it says so, and says that it only compares the text.
- **AC-24 (allows)** Given items on all four sides, then "The scope" has the four headings in the order of R13, each with its points.
- **AC-25 (refuses)** Given empty parts, or "soon" as a day, then "The scope" leaves them out, also the words in front. An item without a side is counted under it.
- **AC-26 (allows)** Given the scope, when I choose "Copy scope", then the clipboard holds it as Markdown, and "Copy as plain text" gives it without marks.
- **AC-27 (allows)** Given everything is filled in, then the status is "Ready", no callout shows, and the bottom bar shows "0 to change".

### Saving

- **AC-28 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same scope is open.
- **AC-29 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-30 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-31 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-32 (allows)** Given a Ready scope, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-33 (allows)** Given scopes with and without items, when I download CSV, then it has the columns in the listed order, one row for each item, and one row for a scope without any.
- **AC-34 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-35 (refuses)** Given existing scopes, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-36 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-37 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two scopes with the same title.
- **AC-38 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that scope, and adding it gives the same work.
- **AC-39 (refuses)** Given I have two scopes, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-40 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-41 (refuses)** Given a CSV with no "scope" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-42 (edge)** Given a file with one good scope and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-43 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-44 (refuses)** Given a CSV with text after the last column, then that scope is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-45 (refuses)** Given pasted text with a note after the items, when I preview it, then the note is named and is not in any field.
- **AC-46 (refuses)** Given I have just imported three scopes and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-47 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-48 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-49 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready scope with no errors.
- **AC-50 (refuses)** Given `SKILL.md`, then it says never to decide what is in or out for me, to ask what people might expect that they won't get, to ask who agreed and who was told, and to ask for a date for everything that is undecided, and to ask for notes without names.
- **AC-51 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-52 (allows)** Given the row is open, when I choose "Download skill", then I get `draw-the-scope-line.zip`, which holds only `draw-the-scope-line/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-53 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-54 (allows)** Given only a keyboard, then I can make a scope, copy it, delete it and bring it back.
- **AC-55 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a scope, then the page does not scroll sideways.

### Sample scopes

- **AC-56 (allows)** Given no scopes, when I choose "See it with sample scopes", then the tool opens with 17 sample scopes, some "Ready" and some not, and every status is there.
- **AC-57 (refuses)** Given I have scopes of my own, when I change or delete a sample, then my own scopes are unchanged, and "Go to your own scopes" shows them.

## Out of scope

- Sending scopes to another tool, or importing another tool's files
- Any AI on the site
- The order of the work, or dates for it. The outcome roadmap does that
- What a change costs
- Requirements in detail. The requirement checker and the user story writer are for those
- Sending the scope, or keeping track of who read it
- Two versions next to each other

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| Is "later" a side of its own? | Yes, as "Out for now". It is out, and the page says so. No date, because the outcome roadmap does that |
| Does something that is in need a reason? | No, only who agreed. What is out needs one, because someone will ask |
| Is "Decide by" a real date? | No, any text except words such as "soon". "Before the board meets" is a good answer |
| Why ask who was told, and not only who agreed? | The one who agreed knows. The one who expected it doesn't |
| Can the tool see that two different texts mean the same? | No, and the page says so |
| Must something be out? | Yes, or a reason. A project where nothing is out has a line that nobody has drawn yet |
| Is "scope" clear enough as a word? | Yes. Analysts and product owners use it, and the first screen says it in plain words too |
