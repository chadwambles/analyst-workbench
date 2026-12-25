# Spec: Gap analysis

Tool id: `gap-analysis`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Puts how the work goes now next to how it should go, one part at a time, and names what is missing between the two. The tool's point of view: "now" is something someone has seen and not a guess, a gap is a problem and not a product to buy, somebody owns closing it, and deciding to leave a gap is a real answer.

## What the visitor can do

1. Create, rename, duplicate and delete gap analyses.
2. List the parts of the work, each with how it works now and how it should work.
3. Say how you know what happens now.
4. Name the gap, and decide: close it, leave it, or there is none.
5. See a gap that is only a solution, and a "now" and "should" that say the same.
6. Keep something that was flagged, with a reason.
7. Copy a summary, sorted by what was decided.
8. See at a glance which gap analyses are ready and what each unready one is missing.
9. Export one gap analysis or all of them.
10. Import gap analyses from a CSV file or pasted text.
11. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:gap-analysis:v1`.

```
{
  "analyses": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "parts": [
        {
          "id": "string, unique within the gap analysis",
          "area": "string, up to 80 characters",
          "now": "string, up to 300 characters",
          "source": "string, up to 80 characters",
          "wanted": "string, up to 300 characters",
          "gap": "string, up to 200 characters",
          "plan": "empty, close, leave or none",
          "fix": "string, up to 200 characters",
          "owner": "string, up to 80 characters",
          "reason": "string, up to 200 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the array is display order. A gap analysis holds up to 100 parts.

## Rules

### R1. Status of a gap analysis

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | There are no parts | "Add a part" |
| 2 | A part has nothing under "Part of the work" | "Name every part" |
| 3 | A part has nothing under "How it works now" | "Say how it works now" |
| 4 | A part has nothing under "How you know" | "Say how you know" |
| 5 | A part has nothing under "How it should work" | "Say how it should work" |
| 6 | "Now" and "should" say the same (R8), without "There is no gap" and without a reason | "Find the difference" |
| 7 | A part has nothing under "The gap", without "There is no gap" | "Name the gap" |
| 8 | A gap is only a solution (R9), without "There is no gap" and without a reason | "Name the problem" |
| 9 | A part has nothing chosen under "What to do" | "Decide what to do" |
| 10 | A gap to close has nothing under "What closes it" | "Say what closes it" |
| 11 | A gap to close has nobody under "Who owns it" | "Say who owns it" |
| 12 | A gap to leave has no reason | "Say why you leave it" |
| 13 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, the first part with the problem counts.

### R2. Title

New gap analyses are added at the top of the list, titled "Untitled gap analysis". A title can't be empty: clearing it gives "Untitled gap analysis" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the gap analysis is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Add a part | Which part of the work do you want to look at first? | Add a part |
| Name every part | Part 2 has no name. Which part of the work is it? | Go to part 2 |
| Say how it works now | How does "Signing in" work now? | Go to part 2 |
| Say how you know | How do you know that "Signing in" works like this now? Did you see it, or did someone tell you? | Go to part 2 |
| Say how it should work | How should "Signing in" work? | Go to part 2 |
| Find the difference | "Signing in" has the same text for now and for should. What's the difference? If there isn't one, choose "There is no gap". | Go to part 2 |
| Name the gap | What goes wrong with "Signing in" because of the difference? | Go to part 2 |
| Name the problem | The gap in "Signing in" sounds like a solution: "Buy". What goes wrong today without it? | Go to part 2 |
| Decide what to do | Will you close the gap in "Signing in", or leave it? | Go to part 2 |
| Say what closes it | What will close the gap in "Signing in"? | Go to part 2 |
| Say who owns it | Who will make sure the gap in "Signing in" gets closed? | Go to part 2 |
| Say why you leave it | Why are you leaving the gap in "Signing in"? | Go to part 2 |

### R4. Counts

The bottom bar shows, for the open gap analysis: the number of parts, how many gaps will be closed ("3 to close"), and how many parts have something open ("2 to change"). To change are the parts that would give the gap analysis one of the statuses 2 to 12, each counted once. One is written as "1 part". A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. A part of the work

Each part has:

| Column | What it is for |
|---|---|
| Part of the work | A short name, such as "Signing in" |
| How it works now | What people really do, such as "Visitors write their name in a book" |
| How it should work | What people do when it is right |
| How you know | Where "now" comes from, such as "Two mornings at the desk" |
| The gap | What goes wrong because of the difference, such as "In a fire, nobody knows who is inside" |
| What to do | A dropdown with "Close it", "Leave it" and "There is no gap". A new part has "Choose", and it can go back to that |
| What closes it | Such as "Visitors sign in on a tablet, and the guard has the list" |
| Who owns it | A role or a team, such as "Front desk" |
| Reason | Why the gap can stay, or why something flagged is right |

With "Leave it" or "There is no gap", "What closes it" and "Who owns it" are not asked for. What was typed there stays. In a callout, the name of a part is cut at 60 characters, with "..." behind it.

### R8. Now and should say the same

The two say the same when their words that matter are the same. To compare them, the tool takes off letter case, punctuation, accents and double spaces, but keeps the minus and the point of a number and the signs <, >, =, + and #, and leaves out these words: a, an, the, is, are, be, will, should, must, now, today, still, then. The order counts. When nothing is left after that, the whole text is compared.

"There is no gap" closes it. So does a reason.

### R9. A gap that is only a solution

"The gap" is only a solution when one of these is true, in any letter case and as whole words:

1. It starts with one of these, also after a quote or a dash, or after "we", "they", "to", "please" or "need to": buy, build, install, implement, introduce, develop, create, add, hire, replace, automate, set up, roll out, switch to, move to, upgrade, migrate.
2. It has "need to buy", "needs to buy", "need to build", "needs to build", "should buy" or "should build".
3. It asks for a product: no, without, without a, without an, there is no, have no, has no, don't have a, don't have an, doesn't have a, doesn't have an, do not have a, do not have an, does not have a, does not have an, there isn't a, there isn't an, there is not a, there is not an, lack a, lacks a, lack of a, lack of an, missing, need, need a, need an, need new, need more, needs, needs a, needs an, needs new, needs more, should have a or should have an, and then, right after it or with one or two words between, one of: app, application, system, tool, software, platform, dashboard, database, portal, chatbot, AI, CRM, ERP, module, integration, API, also with an "s". Not when "one" comes right after the first words, and not when from, in, into, on, at, for, to, of, with, by or between is in the middle, as in "missing from the system".

The callout names the words of 1 or 2, or the whole of 3, such as "no booking app". "Two people book the same room" is a problem. The tool never writes a gap for you. A reason closes it. With "There is no gap", nothing is flagged.

### R10. A reason

"Reason" does two things. It says why a gap is left, and it closes what was found by R8 and R9. What was found still shows, with the reason. It doesn't stand in for a part that is empty.

### R11. What was found

Under the table, "What was found" shows each part with a finding of R8 or R9, in the order of the table: its number, its name, and a line.

| Kind | Line |
|---|---|
| The same | ""Now" and "should" say the same. What's the difference?" |
| A solution | "Sounds like a solution: "Buy". What goes wrong today without it?" |

- With a reason, one more line says "Kept: " and the reason.
- When nothing is found, it says "Nothing was flagged. Now show "How it works now" to someone who does the work, and ask if it's right."
- While no part has a name, the part is not shown.
- Under it, always: "This check compares words. It isn't AI. It can miss things, and it can be wrong. If it flags something that's right as it is, write why under "Reason"."

### R12. The summary

When a part has a name, "The summary" shows the parts by what was decided, each group under its own heading and only when it has parts:

1. "Gaps to close": "Signing in: In a fire, nobody knows who is inside. What closes it: Visitors sign in on a tablet. Owner: Front desk."
2. "Gaps to leave": "Badges: Visitors have no badge. Why: Someone always walks with them."
3. "Not decided yet": the name and the gap.
4. "No gap": the names.

- What is empty is left out, with its words in front. A text without a ".", "?" or "!" at the end gets a ".". A part without a name is left out.
- "Copy summary" copies it as Markdown. "Copy as plain text" copies it without marks.

### R13. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R14. Sample gap analyses

- A "See it with sample gap analyses" button on the empty state opens `/tools/gap-analysis/sample`: the same tool with 15 invented gap analyses, some ready and some with something missing.
- A line at the top of that page says "These are sample gap analyses. Change anything you like. Your own gap analyses are kept separately.", with a "Go to your own gap analyses" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's gap analyses.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample gap analyses" puts them all back.

## Import

### R15. Import

- An "Import gap analyses" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a gap analysis already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each gap analysis found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 gap analyses" (the real number).
- CSV: column names may be in any order and any letter case. Required column: gap analysis. Ignored, because the tool works them out: found, missing.
- Rows with the same "gap analysis number" belong together. Without that column, neighboring rows with the same title become one gap analysis.
- Rows without any text for a part give an empty gap analysis. One with a number under "row" is an empty part.
- "what to do" is Close it, Leave it or There is no gap in any letter case, or also close, leave, none and no gap. Empty is not decided yet. Anything else is a problem, and the message says what it can be.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new gap analysis. Code block marks around the text are ignored. Text that is not part of a gap analysis is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That gap analysis is listed as not imported, with the part that is too long. So is one with more parts than fit.
- Imported gap analyses get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported gap analysis is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R16. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to write a gap analysis the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a gap analysis." | Downloads `write-gap-analysis.zip` |

- Both come from one file, `src/tools/gap-analysis/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `write-gap-analysis/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open gap analysis | The layout below |
| Download CSV | All gap analyses | `gap-analyses.csv`. One row for each part, and one for a gap analysis without any. Columns: gap analysis, row, part of the work, how it works now, how it should work, how you know, the gap, what to do, what closes it, who owns it, reason, found, missing, gap analysis number |
| Download backup | All gap analyses | The saved JSON, as a file |
| Restore backup | All gap analyses | Reads a backup file. Asks before replacing existing work |

"found" has `Now and should say the same` or `Sounds like a solution: "Buy"`, with "; " between them. "missing" is the status of the gap analysis, or empty when it is Ready.

"Copy as Markdown" is for keeping the work, and can be imported. "Copy summary" is for the readers.

```
## Visitors at the front desk

| Part of the work | How it works now | How it should work | How you know | The gap | What to do | What closes it | Who owns it | Reason | Found |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Signing in | Visitors write their name in a book | The guard can see who is inside | Two mornings at the desk | In a fire, nobody knows who is inside | Close it | Visitors sign in on a tablet, and the guard has the list | Front desk |  |  |
| Badges | Visitors have no badge | Everyone can see who is a visitor | Two mornings at the desk | Staff can't tell visitors from new people | Leave it |  |  | Someone always walks with a visitor |  |
```

An unfinished gap analysis exports too. Empty cells stay empty. An empty one says "No parts yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your gap analyses" with a New gap analysis button, and the editor.

- **Empty state:** "How does it work now, and how should it?", then "Take the work one part at a time. Write what happens now and what should happen, then name what goes wrong because of the difference. The tool flags a "now" with no source, a gap that's really a solution, and a gap with no owner.", with "Start your first gap analysis", "See it with sample gap analyses", "Import gap analyses" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, the table of parts with "Add a part" and "Add several at once", then "What was found", then "The summary", then "Duplicate gap analysis", "Delete gap analysis" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a gap analysis shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the gap analysis open, and a new visit starts at the list.

## Acceptance criteria

### Gap analyses

- **AC-1 (allows)** Given no gap analyses, when I choose "Start your first gap analysis", then a new gap analysis called "Untitled gap analysis" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a gap analysis, when I choose "New gap analysis", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a gap analysis, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a gap analysis, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled gap analysis" again.
- **AC-6 (allows)** Given a gap analysis, when I choose "Add a part", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a gap analysis with three parts, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a gap analysis with 100 parts, then no more can be added, and the tool says so.

### Parts

- **AC-11 (refuses)** Given a part without a name, then the status is "Name every part" and the callout goes to it.
- **AC-12 (refuses)** Given a part with only a name, then the status is "Say how it works now". Given that and no source, then it is "Say how you know".
- **AC-13 (refuses)** Given "now" and no "should", then the status is "Say how it should work".
- **AC-14 (refuses)** Given "Visitors sign a book" and "The visitors should sign a book.", then the status is "Find the difference".
- **AC-15 (edge)** Given the same two and "There is no gap", then nothing is flagged, and the gap isn't asked for.
- **AC-16 (refuses)** Given a part without a gap and without a decision, then the status is "Name the gap".
- **AC-17 (refuses)** Given "Buy a booking app" or "There is no booking app" as the gap, then the status is "Name the problem" and the callout names the words.
- **AC-18 (edge)** Given "Two people book the same room", then it is a gap.
- **AC-19 (refuses)** Given a gap and no decision, then the status is "Decide what to do".
- **AC-20 (refuses)** Given "Close it" and nothing that closes it, then the status is "Say what closes it". Given that and no owner, then it is "Say who owns it".
- **AC-21 (refuses)** Given "Leave it" without a reason, then the status is "Say why you leave it". Given a reason, then it is "Ready".
- **AC-22 (allows)** Given a part with a finding, when I give a reason, then it no longer counts, and it still shows with the reason.

### What was found and the summary

- **AC-23 (allows)** Given a part with a finding, then "What was found" has its number, its name and the line of R11.
- **AC-24 (allows)** Given nothing is found, then the page says so. The line that it is not AI always shows.
- **AC-25 (allows)** Given parts to close, to leave, without a gap and not decided, then the summary has each under its own heading, in the order of R12.
- **AC-26 (refuses)** Given parts with empty cells, then the summary leaves those out, also their words in front.
- **AC-27 (allows)** Given the summary, when I choose "Copy summary", then the clipboard holds it as Markdown, and "Copy as plain text" gives it without marks.
- **AC-28 (allows)** Given everything is filled in, then the status is "Ready", no callout shows, and the bottom bar shows "0 to change".

### Saving

- **AC-29 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same gap analysis is open.
- **AC-30 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-31 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-32 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-33 (allows)** Given a Ready gap analysis, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-34 (allows)** Given gap analyses with and without parts, when I download CSV, then it has the columns in the listed order, one row for each part, and one row for a gap analysis without any.
- **AC-35 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-36 (refuses)** Given existing gap analyses, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-37 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-38 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two gap analyses with the same title.
- **AC-39 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that gap analysis, and adding it gives the same work.
- **AC-40 (refuses)** Given I have two gap analyses, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-41 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-42 (refuses)** Given a CSV with no "gap analysis" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-43 (edge)** Given a file with one good gap analysis and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-44 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-45 (refuses)** Given a CSV with text after the last column, then that gap analysis is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-46 (refuses)** Given pasted text with a note after the parts, when I preview it, then the note is named and is not in any field.
- **AC-47 (refuses)** Given I have just imported three gap analyses and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-48 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-49 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-50 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready gap analysis with no errors.
- **AC-51 (refuses)** Given `SKILL.md`, then it says never to make up how the work goes now, to ask how I know it, to write a gap as a problem and not as a product, and that leaving a gap is a real answer, and to ask for notes without names.
- **AC-52 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-53 (allows)** Given the row is open, when I choose "Download skill", then I get `write-gap-analysis.zip`, which holds only `write-gap-analysis/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-54 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-55 (allows)** Given only a keyboard, then I can make a gap analysis, copy it, delete it and bring it back.
- **AC-56 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a gap analysis, then the page does not scroll sideways.

### Sample gap analyses

- **AC-57 (allows)** Given no gap analyses, when I choose "See it with sample gap analyses", then the tool opens with 15 sample gap analyses, some "Ready" and some not, and every status is there.
- **AC-58 (refuses)** Given I have gap analyses of my own, when I change or delete a sample, then my own gap analyses are unchanged, and "Go to your own gap analyses" shows them.

## Out of scope

- Sending gap analyses to another tool, or importing another tool's files
- Any AI on the site
- Comparing fields of two systems. The field mapping does that
- Putting the gaps in order of importance. The prioritization scorer does that
- Dates, costs and plans for closing a gap
- A diagram of the work. The process map does that

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| What is a gap: the difference, or what goes wrong? | What goes wrong because of the difference. That tells you whether it is worth closing |
| Must "now" have a source? | Yes. "Someone told me" is a source too |
| Can a gap stay? | Yes, with a reason. "Leave it" is a choice of its own |
| Can a part have no gap? | Yes. It shows that somebody looked |
| Is there a size or a priority for each gap? | No. That would be a second tool in this one |
| One owner for each gap, or several? | One field. The tool doesn't check how many names are in it |
