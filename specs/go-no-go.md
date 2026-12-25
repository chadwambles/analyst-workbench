# Spec: Go or no-go checklist

Tool id: `go-no-go`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Lists what has to be true before a launch, with evidence and an owner for each. The tool's point of view: "done" without evidence is not done, one open must-have is enough to wait, and a launch without a way back is not ready. The tool never decides. It says what is open, and people say go or no-go.

## What the visitor can do

1. Create, rename, duplicate and delete checklists.
2. List the conditions for a launch, as must-haves and nice-to-haves, each with an owner.
3. Say what is done, with the evidence for it.
4. Waive a must-have, with a name and a reason.
5. Write down the way back, for when the launch goes wrong.
6. See whether people are ready to decide, and what is still open.
7. Record the decision, who made it and when.
8. See at a glance which checklists are ready and what each unready one is missing.
9. Export one checklist or all of them.
10. Import checklists from a CSV file or pasted text.
11. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:go-no-go:v1`.

```
{
  "checklists": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "back": "string, up to 300 characters",
      "trigger": "string, up to 200 characters",
      "decision": "empty, go or no",
      "by": "string, up to 80 characters",
      "day": "string, up to 40 characters",
      "why": "string, up to 300 characters",
      "conditions": [
        {
          "id": "string, unique within the checklist",
          "text": "string, up to 200 characters",
          "kind": "must or nice",
          "state": "open, done or waived",
          "evidence": "string, up to 300 characters",
          "owner": "string, up to 80 characters",
          "waivedBy": "string, up to 80 characters",
          "reason": "string, up to 300 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the array is display order. A checklist holds up to 100 conditions.

## Rules

### R1. Status of a checklist

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | There are no conditions | "Add a condition" |
| 2 | A condition has no text | "Write every condition" |
| 3 | There is no must-have | "Name a must-have" |
| 4 | A condition has no owner | "Give every condition an owner" |
| 5 | A must-have is "Waived" without a name or without a reason (R9) | "Say who waived it, and why" |
| 6 | A must-have is "Done" without evidence (R8) | "Show the evidence" |
| 7 | "The way back" is empty | "Plan the way back" |
| 8 | A must-have is "Open" | "Not ready" |
| 9 | There is a decision without a name or a day (R11) | "Finish the decision" |
| 10 | Otherwise, without a decision | "Ready to decide" |
| 11 | Otherwise | "Decided" |

Text that is only spaces counts as empty.

The first eight all mean "Not ready" in the result (R10). Within a status, the first condition with the problem counts. With "No-go" as the decision, rows 3 to 8 are skipped (R11).

"Ready to decide" and "Decided" both count as ready, in the list of checklists and in the color of the status. "Decided" also when the decision was no-go.

### R2. Title

New checklists are added at the top of the list, titled "Untitled checklist". A title can't be empty: clearing it gives "Untitled checklist" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the checklist is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Add a condition | What has to be true before you launch? | Add a condition |
| Write every condition | Condition 2 has no text. What has to be true? | Go to condition 2 |
| Name a must-have | Nothing here is a must-have. Which one would stop the launch? | Go to condition 1 |
| Give every condition an owner | Who owns "Backups are tested"? | Go to condition 2 |
| Say who waived it, and why | Who decided to launch without "Backups are tested"? | Go to condition 2 |
|  | Why is it OK to launch without "Backups are tested"? | Go to condition 2 |
| Show the evidence | "Backups are tested" is marked as done. How do you know? | Go to condition 2 |
| Plan the way back | If the launch goes wrong, how will you undo it? | Go to "The way back" |
| Not ready | "Backups are tested" is still open. What's left to do? | Go to condition 2 |
| Finish the decision | Who made the decision? | Go to the decision |
|  | What day was it decided? | Go to the decision |

### R4. Counts

The bottom bar shows, for the open checklist: the number of conditions, the number of must-haves that are open ("2 must-haves open"), and the number that are waived ("1 waived"). One is written as "1 condition" and "1 must-have open". A must-have that is "Done" without evidence, or "Waived" without a name or a reason, counts as open. Nice-to-haves are only in the first number. A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. Conditions

Each condition has "Condition", "Kind", "State", "Owner", "Evidence", "Waived by" and "Reason".

- "Kind" is "Must-have" or "Nice-to-have". A new row is a "Must-have".
- "State" is "Open", "Done" or "Waived". A new row is "Open".
- "Evidence" is how you know, such as a test report or a name and a day. A link is only text here.
- "Waived by" and "Reason" are for a condition that is waived. Text in them in another state is kept, and changes nothing.

### R8. Evidence

A must-have that is "Done" with nothing under "Evidence" counts as open, everywhere: in the status, the result, the counts and the exports. A nice-to-have needs no evidence.

The tool can't check the evidence. It only sees that there is some.

### R9. Waiving a must-have

People can decide to launch without a must-have. Then its state is "Waived", with the name of the person who decided under "Waived by", and why under "Reason". Without both, it counts as open. The result names every must-have that was waived, so nobody can miss it.

A nice-to-have can be waived without a name or a reason.

### R10. The result

Under the table, "The result" shows one of these:

| Result | When |
|---|---|
| Not ready | The status is one of the first eight of R1. With "No-go", one of the first two |
| Ready to decide | No must-have is open, there is a way back, and there is no decision yet |
| Decided: go | The decision is "Go", and none of the first eight statuses fits. With the name and the day, when they are there |
| Decided: no-go | The decision is "No-go". With the name and the day, when they are there |

Under it is a list for each of these that has something in it, with the numbers and the words of the conditions:

- "Still open": every must-have that counts as open, with "(no evidence)", "(no name)" or "(no reason)" behind it when that is why. Without a name and a reason, it is "(no name)".
- "Waived must-haves": every must-have that is waived with a name and a reason, such as "2. Backups are tested. Waived by the operations lead: The old system keeps its own backups until June".
- "Nice-to-haves not done": every nice-to-have that is not "Done".

A condition without text is left out of the lists. Without conditions, the part is not shown. "Copy result" copies it as text, with the title above it. The parts have an empty line between them, and a list has "- " in front of each line:

```
New online store
Decided: go. The head of sales, May 3, 2027
Why: The old contract ends in June

The way back: Turn the old store back on. It takes 10 minutes
When to go back: More than 5 failed payments in 10 minutes

Waived must-haves:
- 2. Backups are tested. Waived by the operations lead: The old system keeps its own backups until June

Nice-to-haves not done:
- 3. The store works in Spanish
```

When it is "Not ready" with nothing under "Still open", a line under it says what to do first, in the words of the status: "To do first: Plan the way back".

A line without anything to say is left out. "Still open" comes before "Waived must-haves", such as "- 1. The store is tested (no evidence)". On the page the same words show, the title aside.

Under it, always: "The tool shows what is open. You and your team decide."

### R11. The decision

"The decision" has "Go or no-go", "Decided by", "Day" and "Why".

- "Go or no-go" is a dropdown with "Go" and "No-go". It starts with "Not decided yet", and can go back to that.
- "Go" can only count when nothing is open. With a must-have open, the status stays as it is, the result says "Not ready", and a line in it says "The decision is go, but this checklist isn't ready yet." The choice is kept. When the last must-have closes, the decision counts.
- "No-go" counts also while something is open. Rows 3 to 8 of R1 are skipped, so the tool asks only for a name and a day, and then the status is "Decided". The result says "Decided: no-go", and still lists what is open.
- "Day" is free text, such as "May 3, 2027". The tool doesn't work with it.
- "Why" is optional.

### R12. The way back

"The way back" is what you do when the launch goes wrong, such as "Turn the old store back on. It takes 10 minutes". It is always asked for. When there is none, the visitor writes why, such as "None. The old contract ends that day": any text counts.

"When to go back" is what you see when it goes wrong, such as "More than 5 failed payments in 10 minutes". It is optional, and shows in the result when it is there.

### R13. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R14. Sample checklists

- A "See it with sample checklists" button on the empty state opens `/tools/go-no-go/sample`: the same tool with 13 invented checklists, some ready and some with something missing.
- A line at the top of that page says "These are sample checklists. Change anything you like. Your own checklists are kept separately.", with a "Go to your own checklists" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's checklists.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample checklists" puts them all back.

## Import

### R15. Import

- An "Import checklists" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a checklist already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each checklist found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 checklists" (the real number).
- CSV: column names may be in any order and any letter case. Required column: checklist. Ignored, because the tool works them out: counts as, result, missing.
- Rows with the same "checklist number" belong together. Without that column, neighboring rows with the same title become one checklist.
- Rows without any text for a condition give an empty checklist. One with a number under "row" is a condition without words.
- "kind", "state" and "go or no-go" are read in any letter case. "must" and "must have" are a must-have, "nice" and "nice to have" are a nice-to-have, "no go" is a no-go, and "Not decided yet" is no decision. Empty means what a new row has. Anything else is a problem, and the message says what it can be.
- The way back, the decision and what belongs to it are on each row of the checklist in the CSV. They can't differ from row to row.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new checklist. Code block marks around the text are ignored. Text that is not part of a checklist is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That checklist is listed as not imported, with the part that is too long. So is one with more conditions than fit.
- Imported checklists get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported checklist is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R16. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to prepare a go or no-go decision the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a go or no-go checklist." | Downloads `check-go-no-go.zip` |

- Both come from one file, `src/tools/go-no-go/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `check-go-no-go/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open checklist | The layout below |
| Download CSV | All checklists | `go-no-go.csv`. One row for each condition, and one for a checklist without any. Columns: checklist, the way back, when to go back, go or no-go, decided by, day, why, row, condition, kind, state, owner, evidence, waived by, reason, result, counts as, missing, checklist number |
| Download backup | All checklists | The saved JSON, as a file |
| Restore backup | All checklists | Reads a backup file. Asks before replacing existing work |

"counts as" is "Open", "Done" or "Waived" for that condition, after R8 and R9. "result" is the first line of the result (R10). "missing" is the status of the checklist, or empty when it is "Ready to decide" or "Decided".

```
## New online store

- **The way back:** Turn the old store back on. It takes 10 minutes
- **When to go back:** More than 5 failed payments in 10 minutes
- **Result:** Ready to decide

| Condition | Kind | State | Owner | Evidence | Waived by | Reason | Counts as |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A test order arrives at the warehouse | Must-have | Done | Warehouse lead | Three test orders on April 28 |  |  | Done |
| Backups are tested | Must-have | Waived | Operations lead |  | Head of sales | The old system keeps its own backups until June | Waived |
| The store works in Spanish | Nice-to-have | Open | Content lead |  |  |  | Open |
```

An unfinished checklist exports too. Fields without text are left out. Empty cells stay empty. An empty one says "No conditions yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your checklists" with a New checklist button, and the editor.

- **Empty state:** "Are you ready to launch?", then "List what has to be true, who makes sure of it, and how you know. The tool shows what is still open. Go or no-go is up to you and your team.", with "Start your first checklist", "See it with sample checklists", "Import checklists" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, the table of conditions with "Add a condition" and "Add several at once", then "If it goes wrong" with the way back and when to go back, then "The result", then "The decision", then "Duplicate checklist", "Delete checklist" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a checklist shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the checklist open, and a new visit starts at the list.

## Acceptance criteria

### Checklists

- **AC-1 (allows)** Given no checklists, when I choose "Start your first checklist", then a new checklist called "Untitled checklist" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a checklist, when I choose "New checklist", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a checklist, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a checklist, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled checklist" again.
- **AC-6 (allows)** Given a checklist, when I choose "Add a condition", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a checklist with three conditions, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a checklist with 100 conditions, then no more can be added, and the tool says so.

### Conditions

- **AC-11 (allows)** Given a new condition, then it is an open must-have.
- **AC-12 (refuses)** Given only nice-to-haves, then the status is "Name a must-have".
- **AC-13 (refuses)** Given a condition without an owner, then the status is "Give every condition an owner" and the callout goes to it.
- **AC-14 (refuses)** Given a must-have that is done without evidence, then it counts as open, the status is "Show the evidence", and the callout asks how you know.
- **AC-15 (edge)** Given a nice-to-have that is done without evidence, or open, then neither keeps the checklist from being ready.

### Waiving

- **AC-16 (refuses)** Given a must-have that is waived without a name, or without a reason, then it counts as open and the callout asks for the part that is missing.
- **AC-17 (allows)** Given a must-have that is waived with a name and a reason, then it doesn't count as open, and the result says "Waived must-haves" with the name and the reason.

### The way back

- **AC-18 (refuses)** Given nothing under "The way back", then the status is "Plan the way back", and the callout goes to it.
- **AC-19 (allows)** Given "None. The old contract ends that day", then the way back is no longer asked for.

### The result

- **AC-20 (refuses)** Given one open must-have, then the result says "Not ready" and names it under "Still open".
- **AC-21 (allows)** Given no open must-have, an owner for each condition and a way back, then the status and the result say "Ready to decide", and no callout shows.
- **AC-22 (allows)** Given the result, when I choose "Copy result", then the clipboard holds it as text with the title above it.
- **AC-23 (refuses)** Given any checklist, then the tool never says that you should launch.

### The decision

- **AC-24 (refuses)** Given an open must-have, when I choose "Go", then the status doesn't change, the result says "Not ready", and a line says that someone said go.
- **AC-25 (refuses)** Given a decision without a name, then the status is "Finish the decision" and the callout asks who. Given a name and no day, then it asks for the day.
- **AC-26 (allows)** Given everything ready, "Go", a name and a day, then the status is "Decided" and the result says "Decided: go" with both.
- **AC-27 (allows)** Given an open must-have, "No-go", a name and a day, then the status is "Decided" and the result says "Decided: no-go".
- **AC-28 (allows)** Given a decision, when I choose "Not decided yet", then the status is what it was before.

### Saving

- **AC-29 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same checklist is open.
- **AC-30 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-31 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-32 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-33 (allows)** Given a Ready checklist, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-34 (allows)** Given checklists with and without conditions, when I download CSV, then it has the columns in the listed order, one row for each condition, and one row for a checklist without any.
- **AC-35 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-36 (refuses)** Given existing checklists, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-37 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-38 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two checklists with the same title.
- **AC-39 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that checklist, and adding it gives the same work.
- **AC-40 (refuses)** Given I have two checklists, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-41 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-42 (refuses)** Given a CSV with no "checklist" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-43 (edge)** Given a file with one good checklist and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-44 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-45 (refuses)** Given a CSV with text after the last column, then that checklist is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-46 (refuses)** Given pasted text with a note after the conditions, when I preview it, then the note is named and is not in any field.
- **AC-47 (refuses)** Given I have just imported three checklists and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-48 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-49 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-50 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready checklist with no errors.
- **AC-51 (refuses)** Given `SKILL.md`, then it says never to say go or no-go, never to call something done without evidence, and never to waive a must-have without the name of a person and a reason, and to ask for notes without names.
- **AC-52 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-53 (allows)** Given the row is open, when I choose "Download skill", then I get `check-go-no-go.zip`, which holds only `check-go-no-go/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-54 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-55 (allows)** Given only a keyboard, then I can make a checklist, copy it, delete it and bring it back.
- **AC-56 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a checklist, then the page does not scroll sideways.

### Sample checklists

- **AC-57 (allows)** Given no checklists, when I choose "See it with sample checklists", then the tool opens with 13 sample checklists, some "Ready" and some not, and every status is there.
- **AC-58 (refuses)** Given I have checklists of my own, when I change or delete a sample, then my own checklists are unchanged, and "Go to your own checklists" shows them.

## Out of scope

- Sending checklists to another tool, or importing another tool's files
- Any AI on the site
- Saying go or no-go for people
- Checking the evidence, or opening a link in it
- Reminders, dates that count down, and votes
- A list of conditions to start from. Every launch differs, and the sample checklists show some

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| Can "Done" without evidence be kept with a reason? | No. Any text under "Evidence" is enough, such as "I saw it myself on Monday". So there is always a way on |
| Does a no-go need everything filled in? | Only a name and a day. A no-go often comes because things are open |
| What if someone says "Go" too early? | The choice is kept, but doesn't count. The result says so. Refusing the choice would hide what happened |
| Does a nice-to-have need evidence or an owner? | An owner, yes. Evidence, no |
| Must there be a way back? | Yes, or a line that says why there is none |
| Is "Day" a real date? | No, free text. The tool does nothing with it |
| Is "Ready to decide" the end? | It counts as ready. "Decided" comes after it, with the name and the day |
