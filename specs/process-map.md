# Spec: Process map

Tool id: `process-map`
Status: approved 2026-12-23

## Purpose

Help someone show how work gets done, who does each step, and what happens when it doesn't go to plan. The tool's point of view: a process where everything goes right is only half of it. So a map is not ready until it asks at least one question that can send the work another way, every answer leads somewhere, and every path gets to an end.

## What the visitor can do

1. Create, rename, duplicate and delete maps. One map is one process.
2. List the steps, one at a time or by pasting several at once, and say who does each one.
3. Say what comes next, and what happens if the answer to a question is no.
4. See the diagram draw itself while they type. Nothing is dragged.
5. Download the diagram as a picture, and export one map or all of them.
6. Import maps from a CSV file or pasted text.
7. Copy instructions, or download a skill, that lets their own AI agent map a process the same way.

## Data

Saved under the key `aw:process-map:v1`.

```
{
  "maps": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "noQuestionReason": "string, up to 240",
      "steps": [
        {
          "id": "string, unique",
          "name": "string, up to 120",
          "who": "string, up to 60",
          "next": "next, end, the id of a step, or empty",
          "ifNo": "next, end, the id of a step, or empty"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

"next" means the step below it in the list, whichever one that is. An empty value means nothing is chosen. The lanes, the diagram, the handoffs, the gaps and the status are worked out and never saved.

## Rules

### R1. Status of a map

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | No steps | "No steps yet" |
| 2 | A step has no name | "Finish the steps" |
| 3 | Only one step | "Add another step" |
| 4 | A step has nobody who does it | "Say who does it" |
| 5 | A step has nothing chosen for what comes next | "Say what comes next" |
| 6 | A question has no "If no", both its answers go to the same place, or a step that is not a question has an "If no" | "Finish the questions" |
| 7 | No path from the first step gets to a step | "Connect every step" |
| 8 | No path from a step gets to the end | "Give every path an end" |
| 9 | No step is a question, and no reason is given (R4) | "Ask what can go wrong" |
| 10 | Otherwise | "Ready" |

Text that is only spaces counts as empty. Ready means that the map holds together, not that it is true. The guide says to check it with the people who do the work.

### R2. Title

New maps are added at the top of the list, titled "Untitled map", and keep that title until the visitor changes it. Clearing the title brings it back. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The steps

| Column | What the visitor gives |
|---|---|
| Place | The step's number in the list. Choosing another number moves the step there |
| Step | What happens, such as "Pack the order", or a question, such as "Is it in stock?" |
| Who does it | A role or a team, such as "Warehouse". Each one gets a lane in the diagram |
| Next, or if yes | "The next step", "The end", or one of the other steps |
| If no | The same choices. Only for a question |

- Two lines above the table say: "End a step with a question mark to make it a question. Ask it so the answer is yes or no." and "Write a role, not a name."
- A step whose name ends with a question mark (?, ？ or ؟), apart from spaces after it, is a question. Every other step is not.
- The first step is where the process starts.
- A new step goes to "The next step", so a plain list is a diagram without choosing anything. For the last step, "The next step" is the end.
- The two answers of a question go to the same place if they lead to the same step or both lead to the end, however they were chosen.
- "If no" says "Choose" when empty on a question, and is not shown when empty on any other step. The visitor can choose that again to empty it. The tool never fills it in, and empties it only when the step it goes to is deleted.
- "Next, or if yes" says "Choose" when empty. The visitor can change it but not empty it. It is empty only after a delete (R9) or an import.
- The other steps are offered with their number and name, such as "4. Pack the order". A step is never offered to itself.
- An arrow to a chosen step stays with that step when it is moved. "The next step" follows the list, so it can lead somewhere else after a move.
- After a move, the cursor stays in the Place of the step that moved.
- Going back to an earlier step is allowed. That is how work gets redone.
- A question with three answers is written as two questions, one after the other. The guide shows how.
- The tool does not judge the words. It only sees if they are there, and if a step ends with a question mark.

### R4. Why nothing can go wrong

Nearly every process has a point where it can go another way. Once rows 1 to 8 of R1 are clear and no step is a question, a "Why nothing can go wrong" field appears above the steps. With a reason in it, the map can be Ready. The reason is kept if a question is added or something else goes missing, but the field is then hidden.

### R5. The diagram

Drawn under the steps, from the list alone.

- Each person or team in "Who does it" has a lane, side by side, in the order in which they first appear. Names that differ only in letter case, in spaces before or after, or in the number of spaces between words are one lane, written the way it was first. "Ware house" and "Warehouse" are two. Steps without anyone share a last lane, "Nobody yet".
- The process runs down the page. Each step has a row of its own, in the order of the list, inside its lane, and shows its number.
- A step is a box. A question is a box with pointed ends, so it differs in shape and not only in words. "Start" and "End" are round-ended.
- "Start" is above the first step, in its lane, and leads to it. There is one "End", at the bottom, in the lane of the last step in the list that leads to it. It is left out while no step leads there.
- Each step has an arrow to what comes next. A question has two, and each one says "Yes" or "No" beside the question.
- Arrows never run behind a box. Two arrows share a line only when they go to the same place. They can cross.
- Text wraps inside its box and is never cut. A box grows to fit it.
- An answer or a next step that is not chosen has no arrow. A step without a name says "Step 3". "If no" on a step that is not a question is not drawn.
- The diagram is shown once at least one step has a name. It changes with every letter, apart from its lanes, which change when the visitor leaves "Who does it". What is typed there is saved, and the status and counts follow it, with every letter.
- It scrolls inside its own box, also by keyboard. A screen reader hears its title and that the table above says the same in words.

### R6. Adding steps

- "Add a step" adds an empty row to the end of the list and puts the cursor in its name. "Place" then moves it.
- "Add several at once" opens a box to paste into, one step on each line. They go to the end of the list.
- A line copied from a spreadsheet can have four cells: Step, Who does it, Next, If no. A line with one cell is only a name.
- The cells accept what Import accepts (R12). A number means a line in what is pasted, so 2 is the second line. Blank lines are skipped and don't count. A line in the box says so.
- A map holds 60 steps at most. A paste that would make more is refused, and at 60 "Add a step" is not available, with a line that says why and to split the process into two maps.
- If any line can't be used, nothing is added and a message names the line and the reason. What was pasted stays in the box.
- "Undo" removes all the added steps for 8 seconds. Undo goes away as soon as one of them is changed or moved, or another step is sent to one of them, so typed work is never lost.

### R7. The callout

The editor shows one callout, in the bottom bar, naming the single most important thing missing, in the order of R1, for the first step that has it. Only "Give every path an end" picks its step another way, described below. When the map is Ready the callout is not shown.

| Status | Example | Button |
|---|---|---|
| No steps yet | "What happens first?" | "Add a step" |
| Finish the steps | "Step 3 has no name yet." | "Go to step 3" |
| Add another step | "One step is not a process yet. What happens after it?" | "Add a step" |
| Say who does it | "Who does step 2, Pack the order?" | "Go to step 2" |
| Say what comes next | "What comes after step 2, Pack the order?" or, for a question, "What happens after step 3, Is it in stock?, if the answer is yes?" | "Go to step 2" |
| Finish the questions | "What happens after step 3, Is it in stock?, if the answer is no?", "Both answers to step 3, Is it in stock?, go to the same place. What is different if the answer is no?" or "Step 2, Pack the order, has an 'If no' but is not a question. End it with a question mark, or empty its 'If no'." | "Go to step 3" |
| Connect every step | "Nothing leads to step 5, Cancel the order. Which step goes there? It can also be the 'If no' of a question further up." | "Go to step 4" |
| Give every path an end | "After step 3, Check the payment, the work goes around and never ends. Where does it stop?" | "Go to step 3" |
| Ask what can go wrong | "Where can this go another way? Add a question, such as 'Is the order complete?'. If nothing can go wrong, say why." | "Go to the reason" |

Each button puts the cursor in the field to change. For "Finish the questions" that is "If no". For "Connect every step" it is "Next, or if yes" of the step above, which is connected and goes somewhere else. "Give every path an end" names the step that the arrows from the first step reach last, of those that never get to the end, because ending there cuts nothing off. It goes to "If no" of a question, and to "Next, or if yes" of any other step.

### R8. Counts

The bottom bar shows, for the open map: steps, lanes, handoffs, and gaps.

- "Nobody yet" is not counted as a lane.
- A handoff is an arrow from a step in one lane to a step in another. Work tends to wait or go wrong there, and the guide says to look at those first. Arrows from "Start", to "End", and to or from "Nobody yet" are not handoffs, and neither is one that is not drawn. Two answers that go to the same step are one handoff.
- A gap is a step with at least one of the problems in rows 2, 4, 5 and 6 of R1, plus one if there is only one step, one if row 7 matches, one if row 8 matches, and one if the "Why nothing can go wrong" field is shown and empty. Rows 7 and 8 are looked at only when rows 1 to 6 are clear.

### R9. Deleting

Deleting a step or a map takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

- When a step is deleted, the arrows that were chosen to go to it are emptied. The tool asks where they go now. "The next step" is not emptied: it leads to whatever is below it now. Undo brings those arrows back too, except one that the visitor has chosen again since.
- Only the latest delete, paste or import can be undone. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing. Undo of a deleted step goes away if the map has filled up to 60 steps.

### R10. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.
- A refresh ends any Undo. Loading the newer work from another tab ends the Undo of a paste or an import.

### R11. Sample maps

- A "See it with sample maps" button on the empty state opens `/tools/process-map/sample`: the same tool with 12 invented maps, some ready and some with something missing. Every status is there, at least one map goes back to an earlier step, and at least one has 15 or more steps and four or more lanes.
- A line at the top of that page says "These are sample maps. Change anything you like. Your own maps are kept separately.", with a "Go to your own maps" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's maps.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample maps" puts them all back.

## Import

### R12. Import

- An "Import maps" button sits in the menu above the items and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files, a picture, or a file from a drawing program.
- Import only ever adds. It never changes or replaces a map already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each map found, its number of steps, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 maps" (the real number).
- The preview names any column it does not recognize. It also says so when there is text under a column with no heading.
- CSV: column names may be in any order and any letter case. Required columns: map, step. Ignored, because the tool works it out: missing.
- Rows with the same map number become one map. The column is optional on import. Without it, neighboring rows with the same map title become one.
- Steps keep the order of the file. "Next" and "if no" accept "The next step", "The end", "Step 4" or "4", in any letter case. An empty "next" is "The next step". An empty "if no" is one that is not given. "(not chosen yet)" is empty in either column.
- A number means the step with that step number in the same map. The step number column is optional. Without it, a number is the step's place in the map.
- A step that says "(no name yet)" is one without a name. A row where the step and everything about it are empty is a map with no steps.
- Text a spreadsheet could run as a formula, or change, such as a date or the words "true" and "false" on their own, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: each heading starts a map. A line under it can say why nothing can go wrong, and each numbered line after that is a step. The steps are numbered 1, 2, 3 and so on. Code block marks around the text are ignored. Any other text under a heading is named, never put into a field.
- Text over the length limits in "Data" is never cut without saying so. That map is listed as not imported, with the part that is too long.
- A map with any problem is left out as a whole, with the reason. Problems are a "next" or "if no" that is not one of the words above, a number that no step or more than one step has, a step that goes to itself, a map with only some of its step numbers, pasted steps that are not numbered 1, 2, 3 and so on, text after the last column, more than 60 steps, and rows with the same map number that differ in title or in "why nothing can go wrong". The others can still be added.
- Imported maps get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. Undo goes away as soon as one of the imported maps is changed, so typed work is never lost.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R13. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to map a process the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a process map." | Downloads `map-processes.zip` |

- Both come from one file, `src/tools/process-map/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `map-processes/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.
- The agent never invents a step, who does it, or what happens when the answer is no. If my notes don't say, it leaves it out and asks. In the format, a missing "If no" is left out and a missing "Next" says "(not chosen yet)".
- Anything it worked out from the wording, such as who does a step, goes under "Please confirm".
- It maps what happens now, as I described it, not how it should be. If my notes have both, it asks which one to map.
- It always asks where the process can go another way, if my notes have only the case where all goes well.
- It writes roles instead of names, and starts by asking for notes without names and private details, because what is pasted into an AI chat leaves the visitor's device. The guide says the same.

## Exports

| Export | Scope | Format |
|---|---|---|
| Download picture | Open map | The diagram as a PNG file, with the title above it, on white |
| Copy as Markdown | Open map | Title as a level two heading (`##`), then "Why nothing can go wrong:" if it is filled in, also when the field is hidden, then one numbered line per step, such as "3. **Is it in stock?** Who: Warehouse. If yes: Step 4. If no: Step 6." |
| Download CSV | All maps | One row per step. Columns: map, step number, step, who does it, next, if no, why nothing can go wrong, missing, map number |
| Download backup | All maps | The saved JSON, as a file |
| Restore backup | All maps | Reads a backup file. Asks before replacing existing work |

- The picture is the whole diagram, not only the part in view. It is twice the size on screen so it stays sharp in a document. A very large one is made smaller, to at most 16 million pixels, because some browsers can't make more.
- The picture is drawn in the browser. It holds the title, the lanes, the steps and the arrows, and nothing about the visitor. The file is named after the map.
- "Download picture" is not available until a step has a name. If the browser can't make the picture, a message says so.
- In Markdown, a step that is not a question says "Next:", and a question says "If yes:" and "If no:". "The next step" is left out after "Next:" and written after "If yes:" and "If no:". A next step that is not chosen says "(not chosen yet)". "If no:" is written whenever it is filled in, also for a step that is not a question. Anything else that is empty is left out. Import reads "Next:" and "If yes:" as the same.
- In the CSV, "next" and "if no" say "The next step", "The end" or a step number such as "4". A next step that is not chosen says "(not chosen yet)".
- In Markdown and the CSV, a step without a name says "(no name yet)", which import reads as empty.
- If the visitor's own text contains one of the labels, such as "Who:", or ends with a period, Markdown marks it so that import reads it back as typed.
- Nothing is left out for being unfinished, also in the picture.
- A map without steps gets one row in the CSV.

## Screens

Two parts as in `DESIGN.md`: a sidebar with the tool list and "Your maps" with a New map button, and the editor.

- **Empty state:** the heading "Show how the work really gets done", then "List the steps and who does them, and the diagram draws itself. The tool asks what happens when the answer is no.", a "Start your first map" button, "See it with sample maps", "Import maps" and "Restore backup".
- **Editor:** title, with "Export" and a menu with "Duplicate map" and "Delete map" beside it, then "Why nothing can go wrong" when it is needed, the steps, the diagram with "Download picture", to the right of the steps when there is room and under them when there is not, then the agent instructions row. The callout and the counts are in the bottom bar.
- **Steps:** they use the shared table from the other tools. What has no room in a row waits until the row is unfolded.
- **Diagram:** white boxes with a `--line` border on lanes of `--ground` and `--panel` in turn, with text and arrows in `--ink`. No color tells anything apart. Text is at least 14px on screen.
- **Under 700px:** the diagram keeps its size and scrolls sideways in its own box. The list of maps is the first screen. Opening a map shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the map open, and a new visit starts at the list.
- **Additions to `DESIGN.md`:** the diagram, and in the shared table, dropdowns whose choices and empty words can differ from row to row.
- The part that turns a drawing into a picture goes in `src/lib/`, so the stakeholder map can use it later.

## Acceptance criteria

### Maps (step 9.3)

- **AC-1 (allows)** Given no maps, when I choose "Start your first map", then a map titled "Untitled map" is created, selected and open in the editor.
- **AC-2 (allows)** Given two maps, when I rename one, then only its title changes, in the list and in the editor.
- **AC-3 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted.
- **AC-4 (edge)** Given a renamed map, when I clear its title, then it is "Untitled map" again.

### Steps (step 9.4)

- **AC-5 (allows)** Given an open map, when I choose "Add a step", then an empty row is added at the end, the cursor is in its name, and what comes next is "The next step".
- **AC-6 (allows)** Given a step, when I end its name with a question mark, then its "If no" says "Choose". When I take the question mark away, then it is not shown.
- **AC-7 (edge)** Given a question with an "If no", when I take its question mark away, then what I chose for "If no" is still there.
- **AC-8 (allows)** Given four steps, when I set the place of the fourth to 2, then it is second, the others keep their order, and the cursor is still in its place.
- **AC-9 (edge)** Given a step that goes to "4. Pack the order", when I move that step to place 2, then the arrow still goes to it, now as "2. Pack the order".
- **AC-10 (edge)** Given a step that goes to "The next step", when I move another step to the place below it, then it goes to that one.
- **AC-11 (refuses)** Given a step, when I open its "Next, or if yes", then the step itself is not offered.
- **AC-12 (allows)** Given rows copied from a spreadsheet with Step, Who does it, Next and If no, when I paste them into "Add several at once", then each step has all four.
- **AC-13 (edge)** Given a map with three steps, when I paste two lines and the first one goes to 2, then it goes to the fifth step of the map.
- **AC-14 (edge)** Given a paste with a blank line between two steps, when the first goes to 2, then it goes to the second step pasted.
- **AC-15 (refuses)** Given a paste where line 2 goes to a line that is not there, when I add it, then nothing is added, the message names line 2, and the paste is still in the box.
- **AC-16 (edge)** Given a map with 60 steps, when I paste one more, then it is refused with the reason.
- **AC-17 (refuses)** Given a map with 60 steps, then "Add a step" is not available and a line says why.
- **AC-18 (allows)** Given I have just pasted three steps, when I choose Undo, then all three are removed and nothing else changes.
- **AC-19 (refuses)** Given I have just pasted three steps, when I change one, move one, or send another step to one, then Undo is no longer offered.

### Status and counts (step 9.5)

- **AC-20 (refuses)** Given no steps, then the status is "No steps yet". Given one named step, then it is "Add another step".
- **AC-21 (refuses)** Given a step without a name, then the status is "Finish the steps" and the callout names its number.
- **AC-22 (refuses)** Given a step without anyone who does it, then the status is "Say who does it" and the callout goes to that field.
- **AC-23 (refuses)** Given a question without an "If no", then the status is "Finish the questions" and the callout goes to that field.
- **AC-24 (refuses)** Given a question whose answers both go to the same step, one as "The next step" and one by its name, then the status is "Finish the questions".
- **AC-25 (edge)** Given a question as the last step, with "The next step" for yes and "The end" for no, then the status is "Finish the questions".
- **AC-26 (refuses)** Given a step that is not a question and has an "If no", then the status is "Finish the questions".
- **AC-27 (refuses)** Given a step that goes to "The end" and nothing that goes to the step below it, then the status is "Connect every step", and the callout names the step below, says that it can also be an "If no" further up, and goes to what comes after the one above.
- **AC-28 (refuses)** Given two steps that only go to each other, then the status is "Give every path an end".
- **AC-29 (edge)** Given step 1 goes to 2, 2 to 3, and 3 back to 2, then the callout names step 3, and when I choose "The end" there, nothing else is cut off and the status moves on.
- **AC-30 (edge)** Given work that never ends and the step named is a question, then the callout goes to its "If no".
- **AC-31 (allows)** Given a question whose no goes back to an earlier step and whose yes gets to the end, then going back is not a gap.
- **AC-32 (refuses)** Given nothing else is missing and no step is a question, then the status is "Ask what can go wrong" and the field for the reason is shown.
- **AC-33 (allows)** Given that field, when I fill in why, then the status is "Ready".
- **AC-34 (edge)** Given a reason why nothing can go wrong, when I add a question and take it out again, then the reason is still there.
- **AC-35 (allows)** Given a map with nothing missing, then the status is "Ready" and no callout is shown.
- **AC-36 (edge)** Given a name that is only spaces, then it counts as empty. Given a question mark with a space after it, then the step is still a question.
- **AC-37 (allows)** Given three steps by Sales, Warehouse and Sales, one after the other, then there are two lanes and two handoffs.
- **AC-38 (edge)** Given "Sales" and "sales " as who does two steps, then there is one lane and no handoff between them. Given "Ware house" and "Warehouse", then there are two lanes.
- **AC-39 (edge)** Given a question whose answers both go to the same step in another lane, then that is one handoff. Given an "If no" on a step that is not a question, then it is none.
- **AC-40 (allows)** Given a map with two steps that have gaps, when I complete one of them, then the count of gaps goes down by one.
- **AC-41 (edge)** Given several steps that nothing leads to, then they are one gap together.

### Diagram (step 9.6)

- **AC-42 (allows)** Given three steps by two teams, then the diagram has two lanes in the order they first appear, each step is in its own lane, and each one is lower than the one before.
- **AC-43 (allows)** Given a question, then it has two arrows that say "Yes" and "No", each to the step I chose, and its shape is not that of a step.
- **AC-44 (allows)** Given a step that goes to "The end" and one that goes back to step 1, then the arrows go to "End" and to step 1.
- **AC-45 (edge)** Given two steps that go to "The end", then there is one "End", in the lane of the later one. Given no step leads to the end, then there is no "End".
- **AC-46 (edge)** Given an "If no" on a step that is not a question, then it has no arrow.
- **AC-47 (edge)** Given no step has a name, then there is no diagram. When I name one, then it appears.
- **AC-48 (refuses)** Given maps of 2 to 60 steps with arrows forward and back, when each is drawn, then no arrow runs behind a box, no boxes overlap, and arrows share a line only when they go to the same place.
- **AC-49 (edge)** Given a name of 120 characters without a space, then all of it is inside its box.
- **AC-50 (edge)** Given a step without a name, one without anyone who does it, and one with nothing chosen for what comes next, then the diagram shows "Step" with its number, a lane "Nobody yet", and no arrow.
- **AC-51 (allows)** Given a diagram, when I change what comes next, then the diagram follows without another click.
- **AC-52 (edge)** Given I am typing in "Who does it", then the lanes stay as they are until I leave the field.
- **AC-53 (edge)** Given a diagram with a screen reader, then it has a name with the title of the map and says that the table has the same in words.

### Saving and deleting (step 9.7)

- **AC-54 (allows)** Given I have typed steps, when I refresh the page after one second, then they are still there and the same map is open.
- **AC-55 (edge)** Given I am still typing in "Who does it", when I refresh the page after one second, then what I typed is still there.
- **AC-56 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-57 (allows)** Given a map, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-58 (refuses)** Given a map with four steps and nothing missing, where a step goes to another by name, when I delete that other step, then what comes after the first is empty and the status is "Say what comes next".
- **AC-59 (refuses)** Given a question whose "If no" goes to a step by name, when I delete that step, then the "If no" is empty and the status is "Finish the questions". When I choose Undo, then it goes there again.
- **AC-60 (edge)** Given a step that goes to "The next step", when I delete the step below it, then it goes to the one after that.
- **AC-61 (allows)** Given a step that another step goes to by name is deleted, when I choose Undo, then it is back in its place and the arrow goes to it again.
- **AC-62 (edge)** Given that step is deleted and I have chosen another next step, when I choose Undo, then the step is back and my new choice is unchanged.
- **AC-63 (edge)** Given I have just deleted a step from a map of 60, when I add another, then Undo is no longer offered.
- **AC-64 (allows)** Given a map, when I duplicate it, then "Copy of" it is at the top with the same steps and arrows, and changing the copy leaves the first as it was.
- **AC-65 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-66 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports (step 9.8)

- **AC-67 (allows)** Given a map, when I choose "Download picture", then I get a PNG file named after the map that shows the title and the whole diagram, also the part that was out of view.
- **AC-68 (edge)** Given a map of 60 steps with 10 lanes, when I choose "Download picture", then the picture is whole and at most 16 million pixels.
- **AC-69 (refuses)** Given no step has a name, then "Download picture" is not available. Given the browser can't make the picture, then a message says so and nothing is lost.
- **AC-70 (refuses)** Given a downloaded picture, then the file holds no text beside the image, such as an author or a program.
- **AC-71 (allows)** Given a map, when I choose "Copy as Markdown", then the clipboard holds the title and every step with who does it and where it goes, and a confirmation appears.
- **AC-72 (allows)** Given three maps, when I download CSV, then it has one row per step and opens in Excel with the columns in the listed order.
- **AC-73 (edge)** Given text containing a comma, a double quote and a line break, when I download CSV, then that cell is intact when opened in Excel.
- **AC-74 (refuses)** Given existing maps, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-75 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import (step 9.9)

- **AC-76 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then every map matches the original, including its arrows, commas, quotes, line breaks, text that starts with "=", and two steps with the same words.
- **AC-77 (edge)** Given a step called "mar2" and a team called "DEC-1", when I download CSV, save it in Excel and import it, then they are unchanged.
- **AC-78 (edge)** Given a map with no steps, and one with an empty step between two others and one with nothing chosen for what comes next, when I download CSV and import it, then all come back the same.
- **AC-79 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that map, and adding it gives the same steps and arrows, and the reason why nothing can go wrong, also when that field was hidden.
- **AC-80 (edge)** Given a step that contains "Who:" and ends with a period, when I copy it as Markdown and import it, then it comes back unchanged.
- **AC-81 (edge)** Given a step that is not a question and still has an "If no", when I export it as CSV or Markdown and import it, then its "If no" comes back.
- **AC-82 (allows)** Given a CSV with only the columns map and step, when I import it, then each step goes to the next one.
- **AC-83 (edge)** Given a CSV with step numbers 10, 20 and 30 and a step that goes to 30, when I import it, then it goes to the third step.
- **AC-84 (refuses)** Given a step that goes to a number no step has, to a number two steps have, or to itself, then that map is left out, with the row number and the reason.
- **AC-85 (refuses)** Given a CSV with the next step "Later", then that map is left out, with the row number and the words it can be.
- **AC-86 (refuses)** Given pasted steps numbered 1, 2 and 4, then that map is left out with the reason.
- **AC-87 (refuses)** Given I have two maps, when I import three more, then I have five and the first two are unchanged.
- **AC-88 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-89 (refuses)** Given a CSV with no "step" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-90 (edge)** Given a file with one good map and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-91 (refuses)** Given two rows with the same map number but another title, or another reason why nothing can go wrong, then that map is left out with the reason.
- **AC-92 (refuses)** Given a CSV with a map of 61 steps, or with text after the last column, then that map is left out with the reason.
- **AC-93 (edge)** Given a CSV saved by Excel, with columns in a different order, then it imports correctly.
- **AC-94 (refuses)** Given a CSV with text under a column with no heading, when I choose it, then the preview says that text will not be imported.
- **AC-95 (refuses)** Given pasted text with a note after the steps, when I preview it, then the note is named and is not in any field.
- **AC-96 (allows)** Given I have just imported three maps, when I choose Undo within 8 seconds, then all three are removed and nothing else changes.
- **AC-97 (refuses)** Given I have just imported three maps and changed one, then Undo is no longer offered.

### Agent instructions and skill (step 9.10)

- **AC-98 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears.
- **AC-99 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-100 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one map with no errors and at least one question.
- **AC-101 (refuses)** Given `SKILL.md`, then it says to use roles, never to invent a step, who does it or what happens after a no, to map what happens now, to ask where the process can go another way, and to ask for notes without names.
- **AC-102 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-103 (allows)** Given the row is open, when I choose "Download skill", then I get `map-processes.zip`, and unzipping it on Windows and Mac gives `map-processes/SKILL.md`.
- **AC-104 (refuses)** Given a `SKILL.md` whose name is over 64 characters or not lowercase letters, numbers and hyphens, or whose description is empty or over 200 characters, when the tests run, then they fail.
- **AC-105 (edge)** Given the copied instructions and the downloaded skill, when I compare them, then the only difference is the settings block.

### Use (step 9.11)

- **AC-106 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button, move a step, and scroll the diagram.
- **AC-107 (allows)** Given a screen 390px wide, when I open a map, then the page and the steps do not scroll sideways, and the diagram scrolls inside its own box.

### Sample maps (step 9.13)

- **AC-108 (allows)** Given no maps, when I choose "See it with sample maps", then the tool opens with 12 sample maps, some "Ready" and some not. Every status is there, everyone who does a step is a role or a team, and each diagram is drawn without an arrow behind a box.
- **AC-109 (refuses)** Given I have maps of my own, when I change or delete a sample, then my own maps are unchanged.
- **AC-110 (allows)** Given the page with samples is open, when I choose "Go to your own maps", then I see my own maps as I left them.

## Out of scope

- Sending maps to another tool, or importing another tool's files
- Any AI on the site, including suggesting steps
- Dragging boxes or arrows, and choosing colors or shapes
- Full BPMN: messages, timers, work done at the same time, and maps inside maps
- Answers other than yes and no
- How long a step takes or what it costs
- Opening files from Visio, Lucidchart or draw.io, or saving in their formats
- A picture for the stakeholder map. That is a change to that tool, with its own approval
- Working on a map together

## Where the method comes from

| Part | Source |
|---|---|
| Lanes for who does what | Named "swim lanes" by Geary Rummler and Alan Brache in "Improving Performance" (1990). Older charts did much the same. Lanes can run across or down. Described on [Wikipedia](https://en.wikipedia.org/wiki/Swimlane). The book was not read while writing this |
| Boxes, questions with two ways out, and round-ended Start and End | Flowchart symbols, standard ISO 5807, as described on [Wikipedia](https://en.wikipedia.org/wiki/Flowchart). The standard itself was not read, and draws a question as a diamond |
| Looking at handoffs first | Common advice about these diagrams, such as from [Umbrex](https://umbrex.com/resources/frameworks/process-improvement-frameworks/swimlane-process-map/), a consulting firm. No study behind it was checked |
| Not Ready until something can go another way | This tool's own point of view. No source for it was found |

## Decisions by the product owner

| Question | Decision |
|---|---|
| Can a question have only yes and no as answers? | Yes. It keeps the steps to one plain table that also works in Excel. The cost: "approved, rejected or sent back" takes two questions, and an arrow can't say "Over 500 dollars". The step asks that instead. Decided 2026-12-23 |
| How does the tool know that a step is a question? | It ends with a question mark. There is no extra column to fill in, and no way to mark a question and forget to ask it. Decided 2026-12-23 |
| Does the diagram run down the page or across? | Down. It fits a document page and a phone, and a long process gets longer instead of wider. Many people are used to lanes that run across, so this one is a matter of taste. Decided 2026-12-23 |
| Is a question a diamond? | No, a box with pointed ends. A diamond has little room for words, so it gets very large or the text very small. Decided 2026-12-23 |
| Does a map without any question stop short of Ready? | Yes, until the visitor says why nothing can go wrong. It is the same idea as "Ask who has no say" in the stakeholder map. Decided 2026-12-23 |
| What happens to arrows that go to a deleted step? | Arrows that were set to go to that step are emptied, and the tool asks where they go now. Joining those up by itself would be a guess that nobody sees. "The next step" goes on to whatever is below it now, because that is what it says. Decided 2026-12-23 |
| Which picture format? | PNG only. It opens everywhere and looks the same everywhere. SVG stays sharp at any size, but would show other fonts on devices without this site's fonts. Decided 2026-12-23 |
| How many steps at most? | 60. A longer process is easier to read as two maps. Decided 2026-12-23 |
