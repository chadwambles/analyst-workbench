# Spec: Data lineage map

Tool id: `data-lineage`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Shows where a report's numbers come from, step by step, as a diagram. The tool's point of view: when a number looks wrong, you want to know in one minute what is behind it and who to call. The weak spots are the steps that nobody owns, the files that someone updates by hand, and the one step that everything hangs on.

## What the visitor can do

1. Create, rename, duplicate and delete maps.
2. List the sources, the steps and the reports, and what each one gets its numbers from.
3. See them as a diagram, from left to right, and save it as a picture.
4. Read for each report what is behind it, and who owns that.
5. See a step with no owner, a file someone updates by hand, a source nobody can name, a loop, and a step that every report depends on.
6. Keep something that was flagged, with a reason.
7. See at a glance which maps are ready and what each unready one is missing.
8. Export one map or all of them.
9. Import maps from a CSV file or pasted text.
10. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:data-lineage:v1`.

```
{
  "maps": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "steps": [
        {
          "id": "string, unique within the map",
          "name": "string, up to 80 characters",
          "kind": "empty, source, step or report",
          "from": "string, up to 300 characters",
          "does": "string, up to 200 characters",
          "who": "string, up to 80 characters",
          "way": "empty, auto or hand",
          "keep": "string, up to 200 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the array is display order. A map holds up to 60 steps.

## Rules

### R1. Status of a map

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | There are no steps | "Add a step" |
| 2 | A step has no name | "Name every step" |
| 3 | A step has the same name as one above it | "Rename a duplicate step" |
| 4 | There are more than 30 boxes (R11) | "Make it smaller" |
| 5 | A step has nothing chosen under "What it is" | "Say what each step is" |
| 6 | No step is a report | "Add a report" |
| 7 | A step in between or a report has nothing under "Gets its numbers from" | "Say where the numbers come from" |
| 8 | "Gets its numbers from" has a name that isn't in the table, and there is no reason to keep it | "Add the missing step" |
| 9 | Nobody can name a source (R9), and there is no reason to keep it | "Find the source" |
| 10 | A step gets its numbers from itself, around a loop (R10), and there is no reason to keep it | "Break the loop" |
| 11 | A step has nobody under "Who owns it" (R9), and there is no reason to keep it | "Say who owns it" |
| 12 | A step has nothing chosen under "How it's updated" | "Say how it's updated" |
| 13 | A step is updated by hand, and there is no reason to keep it | "Check what is done by hand" |
| 14 | Every report depends on one step (R10), and there is no reason to keep it | "Plan for the step every report needs" |
| 15 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, the first step with the problem counts.

### R2. Title

New maps are added at the top of the list, titled "Untitled map". A title can't be empty: clearing it gives "Untitled map" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the status is "Ready" the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Add a step | Which report do you want to trace? Add it first, then add what it gets its numbers from. | Add a step |
| Name every step | Step 2 has no name. What do people call it? | Go to step 2 |
| Rename a duplicate step | Step 4 has the same name as step 2, "Store list". Rename one of them, or delete it. | Go to step 4 |
| Make it smaller | This map has 34 boxes. More than 30 is hard to read in one picture. Split it into smaller maps, such as one for each report. | Go to step 31 |
| Say what each step is | Is "Store list" where the numbers start, a report, or something in between? | Go to step 2 |
| Add a report | Which report do these numbers end up in? If it's already in the table, choose "Report" under "What it is". | Add a report |
| Say where the numbers come from | What does "Sales by store" get its numbers from? If nobody knows, write "Unknown". | Go to step 2 |
| Add the missing step | "Sales by store" gets its numbers from "Cash register", but that isn't in the table. Add it, or say why it's fine under "Keep it because". | Add "Cash register" |
| Find the source, for a source | Nobody can say what the source "A file" is. Who uses it, or who would notice if it were gone? If you can't find out, say why that's OK under "Keep it because". | Go to step 2 |
| Find the source | Nobody can say where some of the numbers in "Sales by store" come from. Who built it, or who would notice if it stopped? If you can't find out, say why that's OK under "Keep it because". | Go to step 2 |
| Break the loop | "Sales by store" and "Store list" get their numbers from each other. Which one comes first? Take the other one out of its "Gets its numbers from", or say why the loop is fine under "Keep it because". | Go to step 2 |
| Say who owns it | Who do you call when "Sales by store" is wrong? | Go to step 2 |
| Say how it's updated | Does "Store list" update by itself, or does someone do it by hand? | Go to step 2 |
| Check what is done by hand | Someone updates "Store list" by hand. Who does it when they're on vacation, and who would notice a typo? Write the answer under "Keep it because", or find a way to automate it. | Go to step 2 |
| Plan for the step every report needs | All 3 reports depend on "Data warehouse". What happens when it's down for a day? Write your plan under "Keep it because". | Go to step 2 |

### R4. Counts

The bottom bar shows, for the open map: the number of steps, how many are reports ("2 reports"), and how many have something open ("2 to change"). To change are the steps that would give the map one of the statuses 2, 3, 5 and 7 to 14, each counted once. One is written as "1 step" and "1 report". A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The parts of a step

Each row has:

| Column | What it is for |
|---|---|
| Name | Such as "Sales by store" or "Cash register" |
| What it is | A dropdown with "Source" (where numbers start), "In between" and "Report". A new step has "Choose" |
| Gets its numbers from | The names of one or more other steps, with commas between them. Not needed for a source |
| What happens here | Optional, such as "Adds up each day's sales" |
| Who owns it | A role or a team, such as "Finance" |
| How it's updated | A dropdown with "By itself" and "By hand". A new step has "Choose" |
| Keep it because | A reason, for something that was flagged |

In a callout, a name is cut at 60 characters, with "..." behind it. One reason closes everything that was flagged at a step.

### R8. Names and links

The names under "Gets its numbers from" are split at commas, and at ";". When the whole text is the name of a step, it is not split, so a name can have a comma in it when it stands alone. Two names are the same apart from letter case and extra spaces. A name that is there twice counts once. Empty parts between commas are left out.

A source can have something there too. Then it counts as a link, like any other.

A name that is not in the table is "missing". The button of the callout adds it, as a step without anything else. A missing name of more than 80 characters can't be added, and the button goes to the field.

### R9. A source or an owner nobody can name

Nobody can name a source when the name of a step that is a source, or a part of "Gets its numbers from" that isn't the name of a step, is one of these as a whole, in any letter case, with or without a "." or "?" at the end: "unknown", "not known", "unknown source", "not sure", "no idea", "don't know", "nobody knows", "someone", "somewhere", "a file", "a spreadsheet", "an old file", "tbd", "n/a" and "?". Such a part isn't a missing name.

"Who owns it" counts as empty when the whole text is one of "nobody", "no one", "none", "unknown", "not sure", "everyone", "tbd", "n/a", "?" and "-".

### R10. A loop, and a step that every report depends on

A step is behind a report when the report gets its numbers from it, directly or through other steps.

- **A loop** is there when a step is behind itself. The first step in the table that is in a loop is named, with the next one on the shortest way around. For a step that has its own name there, the callout says: ""Sales by store" gets its numbers from itself. Take its own name out." A reason at any step in the loop closes that loop.
- **A step that every report depends on** is looked for when there are two or more reports, and only when no loop is open. With two reports, the callout says "Both reports depend on", and for a step that is a report itself "The other report depends on". A report doesn't count as such a step for itself, but it can be one for the others: then it is behind every other report. When there are more such steps, only the first one in the table is flagged. A reason at any of them closes it for all of them, because it is one weak spot. Steps with another finding, such as an update by hand, are only looked at when all of them have one, because their reason may be about that.

### R11. The diagram

"The diagram" shows a box for each step with a name, with arrows from where the numbers come from to where they go.

- Sources are on the left. Each other box is one column to the right of the last thing it gets its numbers from. In a loop, the first step in the table goes first, after everything that comes before the loop.
- A box has the name in bold, and under it the owner, and "by hand" when that is so. Texts are cut at 30 characters, with "..." behind them.
- A report has a thicker look: its box is filled. A name that isn't in the table has a box with "not in the table". One that nobody can name has a box with "?" and "nobody knows", one for each step, because two of them may not be the same.
- More than 30 boxes, those last two included, are not drawn. A line says how many there are.
- When there are fewer than 31 steps, the button of "Make it smaller" goes to the last one.
- "Download picture" saves it as a PNG. The box scrolls when it is wider than the page.
- While no step has a name, the part is not shown.

### R12. What was found

Under the table, "What was found" shows each step with something flagged, in the order of the table: its number, its name, and a line for each finding:

| Finding | Line |
|---|---|
| A missing name | ""Cash register" isn't in the table." |
| A source nobody can name | "Nobody can say where some of its numbers come from." or, for a source, "Nobody can say what this source is." |
| A loop | "It gets its numbers from itself." |
| No owner | "Nobody owns it." |
| By hand | "Someone updates it by hand." |
| Every report depends on it | "Every report depends on it." |

- With a reason, one more line says "Kept: " and the reason.
- When nothing is found, it says "No weak spots found so far."
- Under it: "This only looks at what you filled in. It doesn't look at your files or systems."
- While no step has a name, the part is not shown. A loop that is closed by a reason at another step has no line. No owner is a finding only when "What it is" is chosen, so that a new row isn't flagged right away.

### R13. What's behind each report

When a report has a name, "What's behind each report" shows a heading for each report, in the order of the table, with a point for everything behind it, the nearest first: "Sales by store. Adds up each day's sales. Gets its numbers from: Cash register, Store list. Owner: Finance. Updated by hand."

- A name that isn't in the table is a point too: "Cash register. Not in the table."
- The report itself is the first point.
- What nobody can name is only said behind "Gets its numbers from: ", as it was typed. An owner that counts as empty is left out.
- What is empty is left out. "Updated by itself" is not said. A text without a ".", "?" or "!" at the end gets a ".".
- "Copy list" copies it as Markdown. "Copy as plain text" copies it without marks. For people who can't see the diagram, this says the same.

### R14. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-", "- [ ]" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R15. Sample maps

- A "See it with sample maps" button on the empty state opens `/tools/data-lineage/sample`: the same tool with 20 invented maps, some ready and some with something missing.
- A line at the top of that page says "These are sample maps. Change anything you like. Your own maps are kept separately.", with a "Go to your own maps" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's maps.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample maps" puts them all back.

## Import

### R16. Import

- An "Import maps" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a map already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each map found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 maps" (the real number).
- CSV: column names may be in any order and any letter case. Required column: map. Ignored, because the tool works them out: found and missing.
- Rows with the same "map number" belong together. Without that column, neighboring rows with the same title become one map.
- Rows without any text for a step give an empty map. One with a number under "row" is an empty step.
- "what it is" is Source, In between or Report in any letter case, or also step. "how it's updated" is By itself or By hand, or also auto, automatic, hand and manual. Empty is not chosen yet. Anything else is a problem, and the message says what it can be.
- The column "found" is read past, because the tool works it out.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new map. Code block marks around the text are ignored. Text that is not part of a map is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That map is listed as not imported, with the part that is too long. So is one with more steps than fit.
- Imported maps get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported map is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R17. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to map where numbers come from the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a data lineage map." | Downloads `map-data-lineage.zip` |

- Both come from one file, `src/tools/data-lineage/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `map-data-lineage/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open map | The layout below |
| Download CSV | All maps | `data-lineage-maps.csv`. One row for each step, and one for a map without any. Columns: map, row, name, what it is, gets its numbers from, what happens here, who owns it, how it's updated, keep it because, found, missing, map number |
| Download backup | All maps | The saved JSON, as a file |
| Restore backup | All maps | Reads a backup file. Asks before replacing existing work |

"found" has "Missing step", "Unknown source", "Loop", "No owner", "By hand" and "Every report depends on it", with "; " between them. "missing" is the status of the map, or empty when it is Ready.

"Copy as Markdown" is for keeping the work, and can be imported. "Copy list" is for people who want to know what is behind a report.

```
## Monthly sales report

| Name | What it is | Gets its numbers from | What happens here | Who owns it | How it's updated | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Cash register | Source |  |  | Store managers | By itself |  |  |
| Store list | Source |  | Says which region a store is in | Sales team | By hand | Two people check it on the first of the month | By hand |
| Sales by store | In between | Cash register, Store list | Adds up each day's sales | Data team | By itself |  |  |
| Monthly sales report | Report | Sales by store | One page for each region | Finance | By itself |  |  |
```

An unfinished map exports too. Empty cells stay empty. An empty one says "No steps yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your maps" with a New map button, and the editor.

- **Empty state:** "Where does that number come from?", then "List a report, the steps behind it, and the sources where its numbers start. The tool draws a diagram and points out weak spots: steps nobody owns, files updated by hand, sources nobody can name, loops, and a step that every report depends on.", with "Start your first map", "See it with sample maps", "Import maps" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, the table of steps with "Add a step" and "Add several at once", then "The diagram", then "What was found", then "What's behind each report", then "Duplicate map", "Delete map" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a map shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the map open, and a new visit starts at the list.

## Acceptance criteria

### Maps

- **AC-1 (allows)** Given no maps, when I choose "Start your first map", then a new map called "Untitled map" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a map, when I choose "New map", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a map, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a map, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled map" again.
- **AC-6 (allows)** Given a map, when I choose "Add a step", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a map with three steps, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a map with 60 steps, then no more can be added, and the tool says so.

### The steps

- **AC-11 (refuses)** Given a step without a name, then the status is "Name every step". Given two steps with the same name, then it is "Rename a duplicate step", and the callout names both numbers.
- **AC-12 (refuses)** Given a name and nothing chosen, then the status is "Say what each step is". Given only sources, then it is "Add a report", and the button adds one.
- **AC-13 (refuses)** Given a report with nothing under "Gets its numbers from", then the status is "Say where the numbers come from". Given a source, then nothing is asked.
- **AC-14 (refuses)** Given a name that isn't in the table, then the status is "Add the missing step", and the button adds a step with that name.
- **AC-15 (edge)** Given a step called "Sales, returns and fees" as the only text, then it is one link. Given "Cash register, store list", then it is two.

### Weak spots

- **AC-16 (refuses)** Given "Unknown" or "?" under "Gets its numbers from", then the status is "Find the source", and nothing is called missing.
- **AC-17 (refuses)** Given two steps that get their numbers from each other, then the status is "Break the loop", and the callout names both. Given a step with its own name there, then the callout says to take it out.
- **AC-18 (refuses)** Given nobody, "nobody" or "?" under "Who owns it", then the status is "Say who owns it".
- **AC-19 (refuses)** Given nothing chosen under "How it's updated", then the status is "Say how it's updated". Given "By hand", then it is "Check what is done by hand".
- **AC-20 (refuses)** Given two reports that both depend on one step, then the status is "Plan for the step every report needs". Given one report, then nothing is flagged.
- **AC-21 (allows)** Given a reason under "Keep it because", then what was flagged there no longer counts, and its lines stay with "Kept: ".
- **AC-22 (edge)** Given two steps that both reports depend on, when one of them has a reason, then neither is asked about.

### The diagram

- **AC-23 (allows)** Given the example under "Exports", then the diagram has four boxes and three arrows, with the sources on the left and the report on the right.
- **AC-24 (allows)** Given a missing name and an unknown source, then each has a box that says so.
- **AC-25 (edge)** Given a loop, then the diagram is still drawn. Given 31 boxes, then a line says how many there are, and the status is "Make it smaller".
- **AC-26 (allows)** Given the diagram, when I choose "Download picture", then I get a PNG of it.

### What's behind each report

- **AC-27 (allows)** Given two reports, then each has a heading, with everything behind it, the nearest first, and nothing that isn't.
- **AC-28 (allows)** Given weak spots, then "What was found" has a line of R12 for each. Given none, then it says so.
- **AC-29 (allows)** Given the list, when I choose "Copy list", then the clipboard holds it as Markdown, and "Copy as plain text" gives it without marks.
- **AC-30 (allows)** Given everything is filled in, then the status is "Ready", no callout shows, and the bottom bar shows "0 to change".

### Saving

- **AC-31 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same map is open.
- **AC-32 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-33 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-34 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-35 (allows)** Given a Ready map, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-36 (allows)** Given maps with and without steps, when I download CSV, then it has the columns in the listed order, one row for each step, and one row for a map without any.
- **AC-37 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-38 (refuses)** Given existing maps, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-39 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-40 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two maps with the same title.
- **AC-41 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that map, and adding it gives the same work.
- **AC-42 (refuses)** Given I have two maps, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-43 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-44 (refuses)** Given a CSV with no "map" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-45 (edge)** Given a file with one good map and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-46 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-47 (refuses)** Given a CSV with text after the last column, then that map is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-48 (refuses)** Given pasted text with a note after the steps, when I preview it, then the note is named and is not in any field.
- **AC-49 (refuses)** Given I have just imported three maps and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-50 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-51 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-52 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready map with no errors.
- **AC-53 (refuses)** Given `SKILL.md`, then it says never to make up a source or an owner, to write "Unknown" when nobody knows, to start at the report and ask what is behind it, to ask what is updated by hand, and not to ask for the data itself, and to ask for notes without names.
- **AC-54 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-55 (allows)** Given the row is open, when I choose "Download skill", then I get `map-data-lineage.zip`, which holds only `map-data-lineage/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-56 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-57 (allows)** Given only a keyboard, then I can make a map, copy it, delete it and bring it back.
- **AC-58 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a map, then the page does not scroll sideways.

### Sample maps

- **AC-59 (allows)** Given no maps, when I choose "See it with sample maps", then the tool opens with 20 sample maps, some "Ready" and some not, and every status is there.
- **AC-60 (refuses)** Given I have maps of my own, when I change or delete a sample, then my own maps are unchanged, and "Go to your own maps" shows them.

## Out of scope

- Sending maps to another tool, or importing another tool's files
- Any AI on the site
- Reading files, databases or queries to find the steps
- Each column of a table. This is about whole files, tables and reports
- How tables link to each other. The table diagram does that
- Moving boxes by hand
- Watching whether a step ran

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| Rows with names, or two tables with boxes and arrows? | One table. A step says what it gets its numbers from, by name, as people talk about it |
| How many boxes at most? | 30, the same as in the table diagram |
| Is a file updated by hand always wrong? | No. It is flagged, and a reason such as "two people check it" closes it |
| When does a step count as one that everything depends on? | When there are two or more reports, and each one needs it. One reason is enough for all such steps |
| May someone not know a source? | Yes. They write "Unknown", and the diagram shows it. The status asks for it until there is a reason |
| Can a report feed another report? | Yes. That happens a lot |
| Must "What happens here" be filled in? | No. The names often say enough |
