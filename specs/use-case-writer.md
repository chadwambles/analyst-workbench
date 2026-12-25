# Spec: Use case writer

Tool id: `use-case-writer`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Writes how one person reaches one goal with a system: the main path in steps, and then what else can happen at each step. The tool's point of view: a main path with nothing that can go another way is half a use case, every other path ends or comes back, every step has somebody or something that does it, and a step says what is reached and not which button is pressed.

## What the visitor can do

1. Create, rename, duplicate and delete use cases.
2. Say who wants what, what has to be true before, and what is true after.
3. Write the main path in steps, each with who does it.
4. Write what else can happen at a step, what happens then, and where it goes next.
5. See steps that don't say who does them, screen details, other paths that go nowhere, and a main path without any.
6. Keep something that was flagged, with a reason.
7. Copy the finished use case.
8. See at a glance which use cases are ready and what each unready one is missing.
9. Export one use case or all of them.
10. Import use cases from a CSV file or pasted text.
11. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:use-case-writer:v1`.

```
{
  "cases": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "who": "string, up to 80 characters",
      "goal": "string, up to 200 characters",
      "before": "string, up to 200 characters",
      "after": "string, up to 200 characters",
      "only": "string, up to 200 characters",
      "steps": [
        {
          "id": "string, unique within the use case",
          "text": "string, up to 200 characters",
          "who": "string, up to 80 characters",
          "keep": "string, up to 200 characters"
        }
      ],
      "paths": [
        {
          "id": "string, unique within the use case",
          "when": "string, up to 200 characters",
          "step": "the id of a step, or empty",
          "then": "string, up to 200 characters",
          "ends": "empty, back or end",
          "back": "the id of a step, or empty"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the arrays is display order. A use case holds up to 50 steps and 50 other paths. When a step is deleted, the paths that pointed to it point to nothing.

## Rules

### R1. Status of a use case

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | There is nobody under "Who" | "Say who it is for" |
| 2 | There is nothing under "What they want" | "Name the goal" |
| 3 | There are no steps | "Add a step" |
| 4 | A step has no text | "Write every step" |
| 5 | A step has nobody under "Who does it" | "Say who does it" |
| 6 | A step has a screen detail in it (R8), and there is no reason to keep it | "Leave the screen out" |
| 7 | There are no other paths, and there is no reason under "Why nothing else can happen" | "Add a path" |
| 8 | An other path has nothing under "What else can happen" | "Say what else can happen" |
| 9 | An other path has no step under "At step" | "Say at which step" |
| 10 | An other path has nothing under "What happens then" | "Say what happens then" |
| 11 | An other path has nothing under "After that", or it goes back and no step is chosen | "Say where it goes" |
| 12 | There is nothing under "What is true after" | "Say what is true after" |
| 13 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, the first step or path with the problem counts.

### R2. Title

New use cases are added at the top of the list, titled "Untitled use case". A title can't be empty: clearing it gives "Untitled use case" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the use case is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Say who it is for | Who wants to get something done? | Go to who |
| Name the goal | What does this person want to get done? | Go to the goal |
| Add a step | What happens first? | Add a step |
| Write every step | Step 2 has no text. What happens? | Go to step 2 |
| Say who does it | Who does step 2: a person, or the system? | Go to step 2 |
| Leave the screen out | Step 2 says "button". What does this step get done, no matter what the screen looks like? | Go to step 2 |
| Add a path | What else can happen along the way? Go through the steps and ask of each: what could happen instead? | Add a path |
| Say what else can happen | Path 2 doesn't say what else can happen. | Go to path 2 |
| Say at which step | At which step does this happen: "The card is declined"? | Go to path 2 |
| Say what happens then | What happens after this: "The card is declined"? | Go to path 2 |
| Say where it goes | Where does path 2 go after that? Back to a step, or does it end there? | Go to path 2 |
|  | Path 2 goes back. To which step? | Go to path 2 |
| Say what is true after | What is true once it has worked? | Go to "What is true after" |

### R4. Counts

The bottom bar shows, for the open use case: the number of steps, the number of other paths ("3 other paths"), and how many of both have something open ("2 to change"). To change are the steps and paths that would give the use case one of the statuses 4 to 6 or 8 to 11, each counted once. One is written as "1 step" and "1 other path". A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The parts of a use case

"About this use case" has:

| Field | What it is for |
|---|---|
| Who | A role, such as "Customer" |
| What they want | The goal, such as "Send a gift to a friend" |
| What has to be true first | Optional, such as "The customer has an account" |
| What is true after | Such as "The gift is paid for, and the friend gets a message" |
| Why nothing else can happen | Optional. For a use case without other paths |

"Main path" is a table with "What happens", "Who does it" and "Keep it because". The first one says how it goes when all goes well. "Place" in front of a step puts it somewhere else in the path. The other paths stay with their steps.

"What else can happen" is a table with:

- "What else can happen", such as "The card is declined".
- "At step": a dropdown with the steps of the main path.
- "What happens then", such as "The shop asks for another card".
- "After that": "Goes back to a step" or "It ends there".
- "Back to step": a dropdown with the steps. It only counts with "Goes back to a step", and shows "only if it goes back" as its empty choice.

What else can happen is cut at 60 characters in a callout, with "..." behind it.

### R8. A screen detail

A step has a screen detail in it when it has one of these, as whole words and in any letter case: click, clicks, clicked, clicking, double-click, button, buttons, dropdown, drop-down, checkbox, check box, radio button, menu, menus, icon, icons, tab, tabs, scroll, scrolls, scrolling, hover, hovers, swipe, swipes, popup, pop-up, pops up, dialog, modal, text box, textbox, text field, input field, screen, screens, page, pages, left corner, right corner, top left, top right, top of the, bottom of the, blue, green, red, gray, types in, tap, taps, tapping, press, presses, pressing.

The callout names the first one in the text. "Chooses a gift" and "Pays" are not screen details. A reason closes it, such as "The scanner has only this one button".

Only the main path is looked at. The tool never writes a step for you.

### R9. Why nothing else can happen

A main path without other paths is flagged, because something can almost always go another way. A reason under "Why nothing else can happen" closes it. With other paths, a reason there changes nothing.

### R10. A reason to keep it

"Keep it because" beside a step closes what was found in it by R8. It still shows under "What was found", with the reason. It doesn't stand in for a part that is empty.

### R11. What was found

Under the two tables, "What was found" shows each step with a finding of R8, in the order of the table: its number, its text, and the line "Screen detail: "button". What does this step get done?"

- With a reason, one more line says "Kept: " and the reason.
- Then come the steps where nothing else can happen yet, in one line under the list: "You haven't said what else can happen at these steps: 1, 3 and 4." It is a question and no finding, and doesn't count. With one step it says "at this step: 3". A path counts when it says what else can happen, and a step without text is not listed. The line is left out when each step has a path, when there are no other paths at all, or when there is one step.
- When nothing is found, it says "No screen details found." and then that line.
- While no step has text, the part is not shown.
- Under it, always: "This check looks for certain words. It isn't AI. It can miss things, and it can be wrong. If a finding is wrong, write why under "Keep it because"."

### R12. The use case to read

When a step has text, "The use case" shows it as people will read it:

1. The title, then "Who", "What they want", "What has to be true first" and "What is true after", each on its own line.
2. "Main path": the steps as a numbered list, such as "Customer: Chooses a gift". Without somebody who does it, only the text.
3. "What else can happen": a point for each other path, such as "At step 3: The card is declined. The shop asks for another card. Back to step 3." The last part can also be "It ends there."

- The numbers are those of the table. A step without text says "No text yet", so that the numbers stay right.
- What is empty is left out. Without a step it starts with what else can happen. A path that doesn't say what else can happen is left out. So is "Why nothing else can happen", unless there are no other paths. Then the third part says "Nothing." and the reason.
- What else can happen and what happens then each get a "." at the end when they have no ".", "?" or "!".
- "Copy use case" copies it as Markdown. "Copy as plain text" copies it without marks.

### R13. Adding several at once

Under the tables, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R14. Sample use cases

- A "See it with sample use cases" button on the empty state opens `/tools/use-case-writer/sample`: the same tool with 16 invented use cases, some ready and some with something missing.
- A line at the top of that page says "These are sample use cases. Change anything you like. Your own use cases are kept separately.", with a "Go to your own use cases" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's use cases.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample use cases" puts them all back.

## Import

### R15. Import

- An "Import use cases" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a use case already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each use case found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 use cases" (the real number).
- CSV: column names may be in any order and any letter case. Required column: use case. Ignored, because the tool works them out: found, missing.
- Rows with the same "use case number" belong together. Without that column, neighboring rows with the same title become one use case.
- The CSV has a row for each step, and then one for each other path. "row" says which: "step 1" or "path 2". Steps go in the order of those numbers, also when a spreadsheet has sorted the file. Without that column, a row with something under "what happens" is a step, and one with something under "what else can happen" is a path.
- "at step" and "back to step" have the number and the text of a step, such as "3. Pays". The number alone is enough, also as "step 3". One that is not a step of this use case is a problem.
- "after that" is Goes back to a step or It ends there in any letter case, or also back and end. Empty is not chosen yet. Anything else is a problem, and the message says what it can be.
- The parts above the tables are on each row of the use case in the CSV. They can't differ from row to row.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new use case. Code block marks around the text are ignored. Text that is not part of a use case is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That use case is listed as not imported, with the part that is too long. So is one with more steps than fit.
- Imported use cases get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported use case is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R16. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to write a use case the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a use case." | Downloads `write-use-case.zip` |

- Both come from one file, `src/tools/use-case-writer/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `write-use-case/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open use case | The layout below |
| Download CSV | All use cases | `use-cases.csv`. One row for each step, then one for each other path, and one for a use case without any. Columns: use case, who, what they want, what has to be true first, what is true after, why nothing else can happen, row, what happens, who does it, keep it because, what else can happen, at step, what happens then, after that, back to step, found, missing, use case number |
| Download backup | All use cases | The saved JSON, as a file |
| Restore backup | All use cases | Reads a backup file. Asks before replacing existing work |

"found" is about the step: `Screen detail: "button"`. "missing" is the status of the use case, or empty when it is Ready.

"Copy as Markdown" is for keeping the work, and can be imported. "Copy use case" is for the readers.

```
## Send a gift

- **Who:** Customer
- **What they want:** Send a gift to a friend
- **What is true after:** The gift is paid for, and the friend gets a message

### Steps

| What happens | Who does it | Keep it because | Found |
| --- | --- | --- | --- |
| Chooses a gift | Customer |  |  |
| Gives the friend's address | Customer |  |  |
| Pays | Customer |  |  |
| Sends the friend a message | Shop |  |  |

### Paths

| What else can happen | At step | What happens then | After that | Back to step |
| --- | --- | --- | --- | --- |
| The card is declined | 3. Pays | The shop asks for another card | Goes back to a step | 3. Pays |
| We don't deliver to that country | 2. Gives the friend's address | The shop says so, and keeps the gift in the cart | It ends there |  |
```

An unfinished use case exports too. Fields without text are left out. Empty cells stay empty. An empty one says "No steps yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your use cases" with a New use case button, and the editor.

- **Empty state:** "How does someone get it done, and what else can happen?", then "Write how one person gets one thing done, step by step. Then go back over the steps and write what else can happen. The tool flags steps that don't say who does them, screen details, and paths that go nowhere.", with "Start your first use case", "See it with sample use cases", "Import use cases" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, "About this use case" with its fields, "Main path" with "Add a step", "What else can happen" with "Add a path", each with "Add several at once", then "What was found", then "The use case", then "Duplicate use case", "Delete use case" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a use case shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the use case open, and a new visit starts at the list.

## Acceptance criteria

### Use cases

- **AC-1 (allows)** Given no use cases, when I choose "Start your first use case", then a new use case called "Untitled use case" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a use case, when I choose "New use case", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a use case, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a use case, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled use case" again.
- **AC-6 (allows)** Given a use case, when I choose "Add a step", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a use case with three steps, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a use case with 50 steps, then no more can be added, and the tool says so.

### The main path

- **AC-11 (refuses)** Given nobody under "Who", then the status is "Say who it is for". Given somebody and nothing under "What they want", then it is "Name the goal".
- **AC-12 (refuses)** Given a step without text, then the status is "Write every step" and the callout goes to it. Given text and nobody who does it, then it is "Say who does it".
- **AC-13 (refuses)** Given "Clicks the blue button", then the status is "Leave the screen out" and the callout names "Clicks".
- **AC-14 (edge)** Given "Chooses a gift", then it has no screen detail. Given "Reads the homepage", then it has none either, because only whole words count.
- **AC-15 (allows)** Given a screen detail, when I give a reason under "Keep it because", then it no longer counts, and it still shows with the reason.

### What else can happen

- **AC-16 (refuses)** Given a finished main path and no other paths, then the status is "Add a path", and the callout adds one.
- **AC-17 (allows)** Given no other paths and a reason under "Why nothing else can happen", then the status is "Ready".
- **AC-18 (refuses)** Given a path without a step, then the status is "Say at which step". Given a step and nothing that happens then, then it is "Say what happens then".
- **AC-19 (refuses)** Given a path that goes back and no step to go back to, then the status is "Say where it goes". Given "It ends there", then it is not.
- **AC-20 (edge)** Given a path at step 2, when I delete step 2, then the path asks at which step. When I choose Undo, then it is back at step 2.

### What was found

- **AC-21 (allows)** Given a screen detail, then the step shows with its number and a line.
- **AC-22 (allows)** Given steps where nothing else can happen yet, then one line names them, and it doesn't count as something to change.
- **AC-23 (allows)** Given nothing is found, then the page says so. The line that it is not AI always shows.

### The use case

- **AC-24 (allows)** Given a finished use case, then "The use case" shows the main path as a numbered list, and each other path with its step and where it goes.
- **AC-25 (allows)** Given "The use case", when I choose "Copy use case", then the clipboard holds it as Markdown. When I choose "Copy as plain text", then it holds it without marks.
- **AC-26 (allows)** Given everything is filled in, then the status is "Ready", no callout shows, and the bottom bar shows "0 to change".

### Saving

- **AC-27 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same use case is open.
- **AC-28 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-29 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-30 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-31 (allows)** Given a Ready use case, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-32 (allows)** Given use cases with and without steps, when I download CSV, then it has the columns in the listed order, one row for each step, and one row for a use case without any.
- **AC-33 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-34 (refuses)** Given existing use cases, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-35 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-36 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two use cases with the same title.
- **AC-37 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that use case, and adding it gives the same work.
- **AC-38 (refuses)** Given I have two use cases, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-39 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-40 (refuses)** Given a CSV with no "use case" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-41 (edge)** Given a file with one good use case and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-42 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-43 (refuses)** Given a CSV with text after the last column, then that use case is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-44 (refuses)** Given pasted text with a note after the steps, when I preview it, then the note is named and is not in any field.
- **AC-45 (refuses)** Given I have just imported three use cases and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-46 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-47 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-48 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready use case with no errors.
- **AC-49 (refuses)** Given `SKILL.md`, then it says never to make up a step or a rule, to ask of each step what else can happen, and to leave out buttons and screens, and to ask for notes without names.
- **AC-50 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-51 (allows)** Given the row is open, when I choose "Download skill", then I get `write-use-case.zip`, which holds only `write-use-case/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-52 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-53 (allows)** Given only a keyboard, then I can make a use case, copy it, delete it and bring it back.
- **AC-54 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a use case, then the page does not scroll sideways.

### Sample use cases

- **AC-55 (allows)** Given no use cases, when I choose "See it with sample use cases", then the tool opens with 16 sample use cases, some "Ready" and some not, and every status is there.
- **AC-56 (refuses)** Given I have use cases of my own, when I change or delete a sample, then my own use cases are unchanged, and "Go to your own use cases" shows them.

## Out of scope

- Sending use cases to another tool, or importing another tool's files
- Any AI on the site
- A diagram. The process map does that, for work that crosses teams
- A use case with several goals
- Other paths that branch again. Each has one line for what happens then
- Turning a use case into stories or tests

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| How much can an other path hold? | One line for what happens then, and where it goes. Longer paths are a use case of their own |
| Must there be another path? | Yes, or a reason why nothing else can happen |
| Are screen words always wrong? | No. A reason closes them |
| Must every step have something else that can happen? | No. The tool only lists the steps without one |
| Is "What has to be true first" required? | No. Often nothing has to be |
| Why "Who", and not "Actor"? | Plain words. The guide says that some people call this the actor |
