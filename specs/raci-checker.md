# Spec: RACI checker

Tool id: `raci-checker`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Says for each task who does it, who answers for it, who is asked first and who is told. The tool's point of view: exactly one role answers for a task, at least one does it, and a role that answers for nearly everything is a bottleneck nobody has named yet.

## What the visitor can do

1. Create, rename, duplicate and delete charts.
2. List the roles, and the tasks they share.
3. Say for each task who does it, who answers for it, who is asked and who is told.
4. See a task that nobody or two roles answer for, and one that nobody does.
5. See a role that answers for nearly everything, and one with nothing to do.
6. Keep something that was flagged, with a reason.
7. See the whole chart with a column for each role, and copy it.
8. See at a glance which charts are ready and what each unready one is missing.
9. Export one chart or all of them.
10. Import charts from a CSV file or pasted text.
11. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:raci-checker:v1`.

```
{
  "charts": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "roles": [
        {
          "id": "string, unique within the chart",
          "name": "string, up to 60 characters",
          "keep": "string, up to 200 characters"
        }
      ],
      "tasks": [
        {
          "id": "string, unique within the chart",
          "text": "string, up to 200 characters",
          "does": "string, up to 300 characters",
          "answers": "string, up to 300 characters",
          "asked": "string, up to 300 characters",
          "told": "string, up to 300 characters",
          "keep": "string, up to 200 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the array is display order. A chart holds up to 20 roles and 100 tasks. The roles of a task are saved as they were typed, by name.

## Rules

### R1. Status of a chart

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | There are no roles | "Add a role" |
| 2 | A role has no name, or a comma in its name | "Name every role" |
| 3 | Two roles have the same name, apart from letter case and spaces | "Remove the duplicate" |
| 4 | There are no tasks | "Add a task" |
| 5 | A task has no text | "Name every task" |
| 6 | Two tasks have the same text, apart from letter case and spaces | "Remove the duplicate" |
| 7 | A task names a role that is not in the list (R8) | "Add the missing role" |
| 8 | Nobody answers for a task | "Say who answers for it" |
| 9 | Two or more roles answer for a task, and there is no reason to keep it | "Choose one to answer for it" |
| 10 | Nobody does a task | "Say who does it" |
| 11 | A role has nothing in any task, and there is no reason to keep it | "Give every role a task" |
| 12 | A role answers for nearly everything (R10), and there is no reason to keep it | "Share the load" |
| 13 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, the first task or role with the problem counts.

### R2. Title

New charts are added at the top of the list, titled "Untitled chart". A title can't be empty: clearing it gives "Untitled chart" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the chart is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Add a role | Who is involved? Use roles, not names. | Add a role |
| Name every role | Role 2 has no name. What role is it? | Go to role 2 |
|  | Role 2 has a comma in it. Are those two roles? Give each a row of its own. | Go to role 2 |
| Remove the duplicate | Roles 1 and 3 are the same. Which one stays? | Go to role 3 |
|  | Tasks 1 and 3 are the same. Which one stays? | Go to task 3 |
| Add a task | What has to get done? | Add a task |
| Name every task | Task 2 has no text. What has to get done? | Go to task 2 |
| Add the missing role | "Editor" is in task 2, but not in your roles. Is it a new role, or a typo? | Add "Editor" |
| Say who answers for it | If "Write the report" goes wrong, who answers for it? | Go to task 2 |
| Choose one to answer for it | Two roles answer for "Write the report". Who has the final say? | Go to task 2 |
| Say who does it | Who does "Write the report"? | Go to task 2 |
| Give every role a task | "Editor" has nothing to do. Why are they on the chart? | Go to role 3 |
| Share the load | "Manager" answers for 8 of the 9 tasks. What happens when they are away? | Go to role 1 |

### R4. Counts

The bottom bar shows, for the open chart: the number of roles, of tasks, and how many tasks and roles have something to settle, such as "4 roles", "9 tasks" and "2 to settle". To settle are the roles and the tasks that would give the chart one of the statuses 2, 3 or 5 to 12, each counted once. One is written as "1 role" and "1 task". A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. Roles and tasks

Each role has "Role" and "Keep it because". Each task has "Task", "Does it", "Answers for it", "Asked first", "Told after" and "Keep it because".

| On the page | Letter | What it means |
|---|---|---|
| Does it | R | They do the work |
| Answers for it | A | They have the final say, and answer for it if it goes wrong |
| Asked first | C | They are asked before it happens |
| Told after | I | They hear about it when it is done |

A cell takes one role or more, with commas between them, such as "Editor, Designer". One role can both do a task and answer for it.

### R8. Roles by name

A role in a task is found by its name, apart from letter case and spaces. So a role can't have a comma in its own name. An empty part between two commas is skipped, and the same role twice in one cell counts once.

- A name that is not in the list of roles is asked about. The callout names the first one: the first task that has one, and in that task in the order does, answers, asked, told. Its button, such as `Add "Editor"`, adds that role at the end of the list. With 20 roles it says that there is no room, as the button for adding a role does.
- The same name can't be longer than 60 characters. A longer one is not a role: the callout then says "Task 2 has a role name that is too long. Is there a comma missing?" and goes to the task.
- Changing the name of a role changes nothing in the tasks. Then the tool asks about the old name.

### R9. One that answers

A task needs exactly one role under "Answers for it". None is always asked about. Two or more can be kept with a reason beside the task, such as "The law asks for two signatures".

A task needs at least one role under "Does it".

### R10. Nearly everything, and nothing

- A role answers for nearly everything when the chart has 5 tasks or more with a role that answers for them, and this role answers for more than 80 percent of those.
- A role has nothing to do when it is in none of the four columns of any task.
- Both can be kept with a reason beside the role, such as "A team of two".

### R11. The whole chart

Under the tasks, when there is a role and a task with names, "The whole chart" is a table with a row for each task and a column for each role, in their order.

- A cell holds the letters for that role and task, in the order R, A, C, I, such as "R, A", or nothing.
- A task without a role that answers, or without one that does it, has a warning in the first column: "Nobody answers for it" or "Nobody does it", or both.
- Roles that are not in the list have no column. The first column names them: "Not in your roles: "Editor"".
- Above it: "R: does it. A: answers for it. C: asked first. I: told after."
- "Copy table" copies it as Markdown.

### R12. What was found

Under the chart, "What was found" shows each problem of the statuses 7 to 12, with the tasks first and then the roles: its number, its name, and a line for each.

| Problem | Line |
|---|---|
| Roles that are not in the list | "Not in your roles: "Editor", "Writer"." |
| Nobody answers for it | "Nobody answers for it." |
| Two or more answer for it | "Two roles answer for it: Manager, Editor." With the number in words up to ten |
| Nobody does it | "Nobody does it." |
| Nothing to do | "Nothing to do." |
| Nearly everything | "Answers for 8 of the 9 tasks." |

- With a reason, for the three that can be kept, one more line says "Kept: " and the reason.
- When nothing is found, it says "No problems found. Now show the chart to everyone in it and ask if they agree."
- While there is no role or no task with a name, the part is not shown. Neither is it when nothing is found but one of the statuses 1 to 6 is still open.

### R13. Adding several at once

Under the tables, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R14. Sample charts

- A "See it with sample charts" button on the empty state opens `/tools/raci-checker/sample`: the same tool with 13 invented charts, some ready and some with something missing.
- A line at the top of that page says "These are sample charts. Change anything you like. Your own charts are kept separately.", with a "Go to your own charts" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's charts.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample charts" puts them all back.

## Import

### R15. Import

- An "Import charts" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a chart already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each chart found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 charts" (the real number).
- CSV: column names may be in any order and any letter case. Required column: chart. Ignored, because the tool works them out: found, missing.
- Rows with the same "chart number" belong together. Without that column, neighboring rows with the same title become one chart.
- Rows without a role or a task give an empty chart.
- A role in a task that is not in the list of roles is imported as it is, and the tool asks about it.
- "R", "A", "C" and "I" are not read as headings. The columns have the names from the page.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new chart. Code block marks around the text are ignored. Text that is not part of a chart is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That chart is listed as not imported, with the part that is too long. So is one with more tasks than fit.
- Imported charts get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported chart is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R16. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to check who does what the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a RACI chart." | Downloads `check-raci.zip` |

- Both come from one file, `src/tools/raci-checker/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `check-raci/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open chart | The layout below |
| Download CSV | All charts | `raci.csv`. One row for each role, then one for each task, and one for a chart without any. Columns: chart, row, role, keep it because, task, does it, answers for it, asked first, told after, found, missing, chart number |
| Download backup | All charts | The saved JSON, as a file |
| Restore backup | All charts | Reads a backup file. Asks before replacing existing work |

"found" holds the lines of R12 for that role or task, with a space between them. "missing" is the status of the chart, or empty when it is Ready. "row" is such as "role 1" and "task 1".

```
## Yearly report

### Roles

| Role | Keep it because | Found |
| --- | --- | --- |
| Manager |  |  |
| Editor |  |  |
| Designer |  |  |

### Tasks

| Task | Does it | Answers for it | Asked first | Told after | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- |
| Collect the numbers | Editor | Manager |  | Designer |  |  |
| Write the text | Editor | Editor | Manager |  |  |  |
| Lay out the pages | Designer | Editor |  | Manager |  |  |
```

An unfinished chart exports too. Empty cells stay empty. An empty one says "No tasks yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your charts" with a New chart button, and the editor.

- **Empty state:** "Who answers for it?", then "Make a RACI chart: list the roles and the tasks, then say who does each task and who answers for it. The tool finds tasks with nobody in charge or two people in charge, and roles with too much or nothing to do.", with "Start your first chart", "See it with sample charts", "Import charts" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, the roles with "Add a role" and "Add several at once", the tasks with "Add a task" and "Add several at once", then "The whole chart", then "What was found", then "Duplicate chart", "Delete chart" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a chart shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the chart open, and a new visit starts at the list.

## Acceptance criteria

### Charts

- **AC-1 (allows)** Given no charts, when I choose "Start your first chart", then a new chart called "Untitled chart" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a chart, when I choose "New chart", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a chart, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a chart, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled chart" again.
- **AC-6 (allows)** Given a chart, when I choose "Add a task", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a chart with three tasks, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a chart with 100 tasks, then no more can be added, and the tool says so.

### Roles

- **AC-11 (allows)** Given a chart, when I choose "Add a role", then a new row is at the end of the roles, ready to type in.
- **AC-12 (refuses)** Given two roles with the same name in other letter case, then the status is "Remove the duplicate".
- **AC-13 (refuses)** Given a role that is in no task, then the status is "Give every role a task". Given a reason beside it, then it is not.
- **AC-14 (refuses)** Given a role that answers for 5 of 6 tasks, then the status is "Share the load", and the callout says so with both numbers. Given 4 of 5, then it is not.
- **AC-15 (edge)** Given a role that answers for all of 4 tasks, then the status is not "Share the load".

### Tasks

- **AC-16 (refuses)** Given a task nobody answers for, then the status is "Say who answers for it", also with a reason beside it.
- **AC-17 (refuses)** Given a task that two roles answer for, then the status is "Choose one to answer for it". Given a reason beside it, then it is not.
- **AC-18 (refuses)** Given a task nobody does, then the status is "Say who does it".
- **AC-19 (allows)** Given "editor , DESIGNER,", then both roles are found, and the empty part is skipped.
- **AC-20 (refuses)** Given a role in a task that is not in the list, then the status is "Add the missing role". When I choose the button of the callout, then that role is added to the list.
- **AC-21 (edge)** Given a chart with 20 roles and a task with another one, when I choose the button of the callout, then the tool says that no more can be added.
- **AC-22 (allows)** Given one role that both does a task and answers for it, then nothing is found in that task.

### The whole chart

- **AC-23 (allows)** Given roles and tasks, then the table has a column for each role, with the letters of what it does in each task.
- **AC-24 (refuses)** Given a task nobody answers for, then its row says so as a warning.
- **AC-25 (allows)** Given the table, when I choose "Copy table", then the clipboard holds it as a Markdown table.

### What was found

- **AC-26 (allows)** Given tasks and roles with problems, then each shows with its number, its name and a line for each problem.
- **AC-27 (allows)** Given something kept with a reason, then it still shows with the reason, and no longer counts.
- **AC-28 (allows)** Given nothing is found, then the page says so, the status is "Ready", no callout shows, and the bottom bar shows "0 to settle".

### Saving

- **AC-29 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same chart is open.
- **AC-30 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-31 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-32 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-33 (allows)** Given a Ready chart, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-34 (allows)** Given charts with and without tasks, when I download CSV, then it has the columns in the listed order, one row for each task, and one row for a chart without any.
- **AC-35 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-36 (refuses)** Given existing charts, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-37 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-38 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two charts with the same title.
- **AC-39 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that chart, and adding it gives the same work.
- **AC-40 (refuses)** Given I have two charts, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-41 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-42 (refuses)** Given a CSV with no "chart" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-43 (edge)** Given a file with one good chart and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-44 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-45 (refuses)** Given a CSV with text after the last column, then that chart is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-46 (refuses)** Given pasted text with a note after the tasks, when I preview it, then the note is named and is not in any field.
- **AC-47 (refuses)** Given I have just imported three charts and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-48 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-49 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-50 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready chart with no errors.
- **AC-51 (refuses)** Given `SKILL.md`, then it says never to guess who answers for a task, to give each task exactly one role that answers for it, and to use roles and not the names of people, and to ask for notes without names.
- **AC-52 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-53 (allows)** Given the row is open, when I choose "Download skill", then I get `check-raci.zip`, which holds only `check-raci/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-54 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-55 (allows)** Given only a keyboard, then I can make a chart, copy it, delete it and bring it back.
- **AC-56 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a chart, then the page does not scroll sideways.

### Sample charts

- **AC-57 (allows)** Given no charts, when I choose "See it with sample charts", then the tool opens with 13 sample charts, some "Ready" and some not, and every status is there.
- **AC-58 (refuses)** Given I have charts of my own, when I change or delete a sample, then my own charts are unchanged, and "Go to your own charts" shows them.

## Out of scope

- Sending charts to another tool, or importing another tool's files
- Any AI on the site
- Names of people, email addresses and an org chart
- Letters other than R, A, C and I
- How much time a task takes
- Knowing whether the right role answers for a task

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| How are roles put in a task? | By typing their names, with commas. A table with a dropdown for each role would not fit on a phone |
| Does the page say "Responsible" and "Accountable"? | No. People mix those two up. It says "Does it" and "Answers for it", and shows the letters in the whole chart |
| What is "nearly everything"? | More than 80 percent, from 5 tasks on. With fewer tasks it says little |
| Can nobody answering for a task be kept with a reason? | No. Any role can be named, so there is always a way on. Two that answer can be kept |
| Can nobody doing a task be kept? | No. Name the role that has it done, such as "Supplier" |
| Does a role that is only told count as having something to do? | Yes. It has a part in the chart |
| What happens in the tasks when a role gets another name? | Nothing. The tool asks about the old name. Changing words by itself could change the wrong ones |
| Must someone be asked or told? | No |
