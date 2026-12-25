# Spec: Status map

Tool id: `status-map`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Lists the statuses one thing can have, such as an order or a request, and the moves allowed between them, and draws them. The tool's point of view: a map is ready only when everything that starts can reach an end, and someone can make every move. A move that isn't on the map must be refused, so it lists those too.

## What the visitor can do

1. Create, rename, duplicate and delete maps.
2. List the statuses, and say where it starts and where it ends.
3. List the moves between them, with who may make each one and when.
4. See the diagram change with every edit.
5. See the moves that must be refused, and copy them for a ticket or a test plan.
6. Save the diagram as a picture.
7. See at a glance which maps are ready and what each unready one is missing.
8. Export one map or all of them.
9. Import maps from a CSV file or pasted text.
10. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:status-map:v1`.

```
{
  "maps": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "statuses": [
        {
          "id": "string, unique within the map",
          "name": "string, up to 40 characters",
          "kind": "middle, start or end. A new one is middle"
        }
      ],
      "moves": [
        {
          "id": "string, unique within the map",
          "from": "the id of a status, or empty",
          "to": "the id of a status, or empty",
          "who": "string, up to 60 characters",
          "when": "string, up to 120 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the array is display order. A map holds up to 30 statuses and 100 moves. A move points to a status by its id, so changing a name changes it everywhere. Deleting a status empties the moves that point to it, and Undo puts them back.

## Rules

### R1. Status of a map

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | There are no statuses | "Add a status" |
| 2 | A status has no name | "Name every status" |
| 3 | Two statuses have the same name, apart from letter case and spaces | "Say it once" |
| 4 | No status is a start | "Choose where it starts" |
| 5 | No status is an end | "Choose where it ends" |
| 6 | There are no moves | "Add a move" |
| 7 | A move has no "from" or no "to" | "Finish the moves" |
| 8 | A move goes to the status it leaves, leaves an end, or is there twice (R8) | "Fix a move" |
| 9 | A status can't be reached from a start (R9) | "Reach every status" |
| 10 | A status has no way to an end (R9) | "Find a way out" |
| 11 | A move has nobody who may make it | "Say who" |
| 12 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

The kind of a status shows as "Start", "In between" or "End".

### R2. Title

New maps are added at the top of the list, titled "Untitled map". A title can't be empty: clearing it gives "Untitled map" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the map is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Add a status | What is the first status it gets? | Add a status |
| Name every status | Status 2 has no name. What do people call it? | Go to status 2 |
| Say it once | Statuses 1 and 3 are both called "Draft". What is the difference? | Go to status 3 |
| Choose where it starts | Which status does a new one get? | Go to status 1 |
| Choose where it ends | Which status means it is finished? | Go to the last status |
| Add a move | What can happen after "Draft"? | Add a move |
| Finish the moves | Move 2 has no status to leave. | Go to move 2 |
|  | Move 2 leaves "Draft". Where does it go? | Go to move 2 |
| Fix a move | Move 2 goes from "Draft" to "Draft". Where should it go? | Go to move 2 |
|  | "Paid" is an end, but move 2 leaves it. Is it really the end? | Go to move 2 |
|  | Moves 1 and 3 are the same. Is one of them meant to be something else? | Go to move 3 |
| Reach every status | Nothing leads to "Paid". How does it get there? | Add a move |
|  | You can never reach "Checked" from a start. How does it get there? | Add a move |
| Find a way out | "On hold" is a dead end. What can happen after it? | Add a move |
|  | You can never reach an end from "On hold". What is the way out? | Add a move |
| Say who | Who can move it from "Draft" to "Sent"? | Go to move 1 |

### R4. Counts

The bottom bar shows, for the open map: the number of statuses, of moves, and of moves to refuse (R10). One is written as "1 status", "1 move" and "1 move to refuse". A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. Statuses and moves

There are two tables. "Statuses" has "Status" and "Kind". "Moves" has "From", "To", "Who can do it" and "When".

- "From" and "To" are dropdowns with every status and its number, such as "1. Draft".
- "When" is optional. It holds what must be true first, such as "The total is over 0".
- "Add a move" in the callout adds one with "From" or "To" filled in: from the first start for "Add a move", to the status that nothing leads to for "Reach every status", and from the status without a way out for "Find a way out".
- More than one status can be a start, and more than one can be an end.

### R8. Moves to fix

The first move with one of these gives the status "Fix a move", and they are looked for in this order for each move:

- It goes to the status it leaves.
- It leaves a status that is an end.
- An earlier move has the same "from" and "to", and the same "who", apart from letter case and spaces. Two people who may make the same move can be two moves.

### R9. The way in and the way out

A status can be reached when it is a start, or when a move leads to it from one that can be reached.

A status has a way out when it is an end, or when a move leads from it to one that has a way out.

- The callout names the first status in the list with the problem.
- Of the statuses that can't be reached, the first one without any move to it comes first. When each has one, they only lead to each other, and the callout says that you never reach the first one from a start.
- A status without any move out is "a dead end". One that has moves, but only in a circle, is one from which you never reach an end.

### R10. Moves to refuse

Under the diagram, "What to refuse" has a row for each status with a name, in the order of the list.

| Column | What it holds |
|---|---|
| From | The name of the status |
| Can go to | The statuses that a move leads to, in the order of the list, or "Nothing, it is an end", or "Nothing yet" for one that is not an end |
| Must be refused | Every other status, in the order of the list, or "Nothing" |

- A move to the same status is in neither column.
- It shows once there are two statuses with a name and at least one move with a "from" and a "to". Two statuses with the same name show twice.
- "Copy table" copies it as a Markdown table.
- Under it: "Test the ones to refuse too. They are the moves nobody tries until a customer does."
- The number of moves to refuse is the number of statuses in the third column, counted for all rows.

### R11. The diagram

Between the moves and "What to refuse", the diagram draws the statuses as boxes in one column, in the order of the list, with an arrow for each move.

- A start has a filled dot above it with an arrow. An end has a double border.
- A move to the next status in the list is a straight arrow down. Others run beside the boxes: on the right when they go down the list, and on the left when they go up.
- Arrows to the same status share a line. Two moves with the same "from" and "to" are one arrow.
- "Who can do it" is not in the diagram, because the words would cover the arrows. The table has it.
- It shows once a status has a name. A status without one shows as "Status 2". A move without a "from" or a "to", or to the same status, is not drawn.
- It has a name for screen readers that says the tables hold the same in words. It scrolls in its own box when it is wider than the screen.
- "Download picture" downloads it as a PNG file with the title of the map on top. The name of the file comes from the title, as in the process map.

### R12. Adding several at once

Under the tables, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R13. Sample maps

- A "See it with sample maps" button on the empty state opens `/tools/status-map/sample`: the same tool with 14 invented maps, some ready and some with something missing.
- A line at the top of that page says "These are sample maps. Change anything you like. Your own maps are kept separately.", with a "Go to your own maps" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's maps.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample maps" puts them all back.

## Import

### R14. Import

- An "Import maps" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a map already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each map found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 maps" (the real number).
- CSV: column names may be in any order and any letter case. Required column: map. Ignored, because the tool works them out: missing.
- Rows with the same "map number" belong together. Without that column, neighboring rows with the same title become one map.
- The "row" column says what a row is, such as "status 1" or "move 2".
- "from" and "to" hold the name of a status in the same map, or its number, or both, such as "1. Draft". One that is not in the map is refused by name.
- Import takes a map that has something to fix. It gets the status that says so.
- An empty "kind" is "In between".
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new map. Code block marks around the text are ignored. Text that is not part of a map is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That map is listed as not imported, with the part that is too long. So is one with more statuses than fit.
- Imported maps get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported map is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R15. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to map statuses the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a status map." | Downloads `map-statuses.zip` |

- Both come from one file, `src/tools/status-map/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `map-statuses/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open map | The layout below |
| Download CSV | All maps | `status-maps.csv`. One row for each status, then one for each move, and one for a map without any. Columns: map, row, status, kind, from, to, who, when, missing, map number |
| Download backup | All maps | The saved JSON, as a file |
| Restore backup | All maps | Reads a backup file. Asks before replacing existing work |
| Download picture | Open map | A PNG file of the diagram |

"missing" is the status of the map, or empty when it is Ready.

```
## Order

### Statuses

| Status | Kind |
| --- | --- |
| Draft | Start |
| Sent | In between |
| Paid | End |
| Canceled | End |

### Moves

| From | To | Who | When |
| --- | --- | --- | --- |
| 1. Draft | 2. Sent | Customer | The cart has something in it |
| 1. Draft | 4. Canceled | Customer |  |
| 2. Sent | 3. Paid | Payment service | The full amount was paid |
| 2. Sent | 4. Canceled | Shop owner |  |
```

An unfinished map exports too. Empty cells stay empty. An empty one says "No statuses yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your maps" with a New map button, and the editor.

- **Empty state:** "Which moves must be refused?", then "List the statuses of an order, a request or anything else, and the moves between them. The tool draws them, and finds the dead ends and the statuses nothing leads to.", with "Start your first map", "See it with sample maps", "Import maps" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, "Statuses" and "Moves", each with a button to add one and "Add several at once", then the diagram, then "What to refuse", then "Duplicate map", "Delete map" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a map shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the map open, and a new visit starts at the list.

## Acceptance criteria

### Maps

- **AC-1 (allows)** Given no maps, when I choose "Start your first map", then a new map called "Untitled map" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a map, when I choose "New map", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a map, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a map, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled map" again.
- **AC-6 (allows)** Given a map, when I choose "Add a status", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a map with three statuses, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a map with 30 statuses, then no more can be added, and the tool says so.

### Statuses and moves

- **AC-11 (allows)** Given statuses, when I add a move, then "From" and "To" offer every status with its number, and changing a name changes it there too.
- **AC-12 (allows)** Given a status that moves point to, when I delete it and choose Undo, then the moves point to it again.
- **AC-13 (refuses)** Given no status is a start, or none is an end, then the status is "Choose where it starts" or "Choose where it ends".
- **AC-14 (refuses)** Given two statuses with the same name, then the status is "Say it once" and the callout names both numbers.
- **AC-15 (refuses)** Given a move that goes to the status it leaves, leaves an end, or is there twice, then the status is "Fix a move" and the callout says which one it is.
- **AC-16 (edge)** Given two moves with the same "from" and "to" and another person each, then neither has to be fixed.

### The way in and the way out

- **AC-17 (refuses)** Given a status that nothing leads to, then the status is "Reach every status", the callout names it, and its button adds a move that goes to it.
- **AC-18 (refuses)** Given a status that is not an end and has no move out, then the status is "Find a way out", the callout calls it a dead end, and its button adds a move that leaves it.
- **AC-19 (edge)** Given two statuses that only lead to each other, then the callout says that you never reach an end from there.
- **AC-20 (refuses)** Given a move with nobody who may make it, then the status is "Say who".
- **AC-21 (allows)** Given a map where everything can be reached, has a way out and has someone for each move, then the status is "Ready" and no callout shows.

### The diagram and the moves to refuse

- **AC-22 (allows)** Given a map, then the diagram has a box for each status, a dot for each start and an arrow for each move, and it changes when I change the tables.
- **AC-23 (edge)** Given a move without a "to", then it is not drawn and nothing else breaks.
- **AC-24 (allows)** Given a map with four statuses and four moves, then "What to refuse" lists for each status where it may go and what must be refused, and the bottom bar shows the number to refuse.
- **AC-25 (allows)** Given that table, when I choose "Copy table", then the clipboard holds it as a Markdown table.
- **AC-26 (allows)** Given a map, when I choose "Download picture", then I get a PNG file named after the map, without my name or other details of my device in it.
- **AC-27 (edge)** Given 30 statuses and 100 moves, then the diagram is there within a second and the page does not scroll sideways.

### Saving

- **AC-28 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same map is open.
- **AC-29 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-30 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-31 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-32 (allows)** Given a Ready map, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-33 (allows)** Given maps with and without statuses, when I download CSV, then it has the columns in the listed order, one row for each status, and one row for a map without any.
- **AC-34 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-35 (refuses)** Given existing maps, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-36 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-37 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two maps with the same title.
- **AC-38 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that map, and adding it gives the same work.
- **AC-39 (refuses)** Given I have two maps, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-40 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-41 (refuses)** Given a CSV with no "map" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-42 (edge)** Given a file with one good map and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-43 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-44 (refuses)** Given a CSV with text after the last column, then that map is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-45 (refuses)** Given pasted text with a note after the statuses, when I preview it, then the note is named and is not in any field.
- **AC-46 (refuses)** Given I have just imported three maps and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-47 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-48 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-49 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready map with no errors.
- **AC-50 (refuses)** Given `SKILL.md`, then it says never to invent a status or a move, to ask who may make each move that my notes leave open, and to list what must be refused, and to ask for notes without names.
- **AC-51 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-52 (allows)** Given the row is open, when I choose "Download skill", then I get `map-statuses.zip`, which holds only `map-statuses/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-53 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-54 (allows)** Given only a keyboard, then I can make a map, copy it, delete it and bring it back.
- **AC-55 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a map, then the page does not scroll sideways.

### Sample maps

- **AC-56 (allows)** Given no maps, when I choose "See it with sample maps", then the tool opens with 14 sample maps, some "Ready" and some not, and every status is there.
- **AC-57 (refuses)** Given I have maps of my own, when I change or delete a sample, then my own maps are unchanged, and "Go to your own maps" shows them.

## Out of scope

- Sending maps to another tool, or importing another tool's files
- Any AI on the site
- A status inside another status, or two at the same time
- Moving the boxes by hand
- Words on the arrows
- Steps that people do between two statuses. The process map is for that

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| How does it differ from the process map? | The process map has steps that people do. This one has the states of one thing, and what must be refused |
| Can a move leave an end? | No. "Closed" that can be opened again is not an end. The callout asks |
| Can there be more than one start? | Yes. A request can come in by mail or by phone and start in another status |
| Are the names of people who may make a move on the arrows? | No. With more than a few moves the words cover the arrows |
| Is "When" required? | No. Many moves have no condition, and then people would type "always" |
| How many statuses and moves? | 30 and 100. A diagram with more can't be read |
| Why are the boxes in one column? | It always fits on a phone and never has crossing boxes. The visitor chooses the order |
| What is the number of moves to refuse while the table is not there yet? | 0 |
| Are statuses without a name in "What to refuse"? | No. The callout asks for their name first |
| Does a new move take the focus, also one from the callout? | Yes, at the first thing it still needs |
| What if someone types the wrong number with the right name, such as "2. Draft" for status 1? | The name counts, because rows can have been moved since |
