# Spec: Access matrix

Tool id: `access-matrix`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Sets who can see, create, change, approve and delete each thing in a system. The tool's point of view: a matrix is ready only when every role has an answer for every thing, nobody approves their own work without a reason, and every action has somebody who can do it. An empty cell is a question that a developer will answer for you.

## What the visitor can do

1. Create, rename, duplicate and delete matrices.
2. Say for each role and each thing which of five actions are allowed.
3. See which role and thing nobody has talked about.
4. Find a role that approves its own work, a delete without a reason, and an action nobody can do.
5. See the whole matrix, with a column for each role, and copy it for a ticket or a document.
6. See at a glance which matrices are ready and what each unready one is missing.
7. Export one matrix or all of them.
8. Import matrices from a CSV file or pasted text.
9. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:access-matrix:v1`.

```
{
  "matrices": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "rows": [
        {
          "id": "string, unique within the matrix",
          "role": "string, up to 60 characters",
          "thing": "string, up to 60 characters",
          "see": "empty, yes, no or none",
          "create": "the same",
          "change": "the same",
          "approve": "the same",
          "delete": "the same",
          "why": "string, up to 200 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the array is display order. A matrix holds up to 200 rows. A row is about one role and one thing. Roles and things are not lists of their own: the same name, apart from letter case and spaces, is the same role or thing.

## Rules

### R1. Status of a matrix

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | There are no rows | "Add a row" |
| 2 | A row has no role or no thing | "Name the role and the thing" |
| 3 | Two rows have the same role and the same thing | "Say it once" |
| 4 | A role and a thing that are both in the matrix have no row together (R8) | "Cover every role" |
| 5 | An action has no answer | "Decide every action" |
| 6 | A role can create, change, approve or delete a thing that it can't see | "Let them see it" |
| 7 | A role can approve a thing that it can create or change, and there is no reason (R9) | "Check who approves" |
| 8 | A role can delete a thing, and there is no reason | "Say why they may delete" |
| 9 | Nobody can do an action with a thing, and it is not "N/A" either (R10) | "Find who can do it" |
| 10 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, the first row with the problem counts, and in that row the first action, in the order see, create, change, approve, delete. When a role can both create and change a thing that it approves, the callout says "create".

### R2. Title

New matrices are added at the top of the list, titled "Untitled matrix". A title can't be empty: clearing it gives "Untitled matrix" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the matrix is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Add a row | Who uses it, and what is in it? | Add a row |
| Name the role and the thing | Row 2 has no role. Who is it about? | Go to row 2 |
|  | Row 2 has no thing. What is it that they may see or change? | Go to row 2 |
| Say it once | Rows 1 and 3 are both about "Clerk" and "Invoice". Which one is right? | Go to row 3 |
| Cover every role | What may "Guest" do with "Invoice"? Nobody has said. | Add this row |
| Decide every action | May "Clerk" delete "Invoice"? | Go to row 1 |
| Let them see it | "Clerk" may change "Invoice", but not see it. Is that right? | Go to row 1 |
| Check who approves | "Clerk" may create "Invoice" and approve it too. Who checks their work? | Go to row 1 |
| Say why they may delete | Why may "Clerk" delete "Invoice"? What if it is a mistake? | Go to row 1 |
| Find who can do it | Nobody may approve "Invoice". Who can, or does it never happen? | Go to row 1 |

### R4. Counts

The bottom bar shows, for the open matrix: the number of roles, of things, and of actions without an answer. One is written as "1 role", "1 thing" and "1 not decided", more as "3 roles", "2 things" and "4 not decided". A role and a thing without a row together count as five actions without an answer. Rows without a role or a thing are not counted. A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. Rows and answers

Each row has "Role", "Thing", the five actions "See", "Create", "Change", "Approve" and "Delete", and "Why".

- An action is a dropdown with "Yes", "No" and "N/A". A new row has no answers, and shows "?" for each.
- "N/A" means that this never happens with that thing, for anybody. A setting is never approved, and a log is never changed.
- An answer can be taken back to "?".
- "Why" is optional. It is asked for in two cases (R1).
- On a screen without room for all columns, "Why" is on a second line of the row.

### R8. Every role and every thing

Each role in the matrix needs a row for each thing in it. A matrix with 3 roles and 4 things has 12 rows.

- The callout names the first one that is missing: the first role in the order of the rows, and for that role the first thing.
- "Add this row" adds it at the end, with the role and the thing filled in, ready for its answers.
- "Add the missing rows", above the matrix in R11, adds all of them at once, with as many as the 200 rows allow. Undo takes them away.

### R9. Approving your own work

A role that can create or change a thing, and can approve it, can approve its own work. That is sometimes right, such as in a team of two. A text under "Why" in that row closes it.

### R10. An action nobody can do

For each thing, each action needs at least one role with "Yes", or at least one with "N/A". Things are looked at in the order in which they first come up, and actions in the order see, create, change, approve, delete. The callout goes to the first row about that thing.

### R11. The matrix

Under the rows, "The whole matrix" is a table with a row for each thing and a column for each role, in the order in which they first come up.

| Cell | Words |
|---|---|
| Actions with "Yes" | "See, create, change" |
| None with "Yes", and every action has an answer | "Nothing" |
| One or more without an answer | "Not decided", also when others have a "Yes" |
| No row for this role and thing | "Not decided" |

- It shows once a row has a role and a thing. Rows without one of the two are left out. When two rows are about the same role and thing, the first one counts.
- "Copy table" copies it as a Markdown table.
- With more than 1,000 cells, such as 40 roles and 30 things, it says "40 roles and 30 things are too many to show in one table. Can you put some of them together?" and there is nothing to copy. The rows, the callout and the exports work as always.
- Under it: "The tool can't see if an answer is right. Ask the person who owns the data."

### R12. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R13. Sample matrices

- A "See it with sample matrices" button on the empty state opens `/tools/access-matrix/sample`: the same tool with 13 invented matrices, some ready and some with something missing.
- A line at the top of that page says "These are sample matrices. Change anything you like. Your own matrices are kept separately.", with a "Go to your own matrices" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's matrices.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample matrices" puts them all back.

## Import

### R14. Import

- An "Import matrices" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a matrix already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each matrix found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 matrices" (the real number).
- CSV: column names may be in any order and any letter case. Required column: matrix. Ignored, because the tool works them out: missing.
- Rows with the same "matrix number" belong together. Without that column, neighboring rows with the same title become one matrix.
- Rows without a role, a thing, an answer or a reason give a matrix without rows.
- An action may be Yes, No or N/A in any letter case, or also y, n, NA and "not applicable". An empty one, or "?", has no answer.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new matrix. Code block marks around the text are ignored. Text that is not part of a matrix is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That matrix is listed as not imported, with the part that is too long. So is one with more rows than fit.
- Imported matrices get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported matrix is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R15. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to build access matrices the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for an access matrix." | Downloads `build-access-matrix.zip` |

- Both come from one file, `src/tools/access-matrix/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `build-access-matrix/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open matrix | The layout below |
| Download CSV | All matrices | `access-matrices.csv`. One row for each row, and one for a matrix without any. Columns: matrix, row, role, thing, see, create, change, approve, delete, why, missing, matrix number |
| Download backup | All matrices | The saved JSON, as a file |
| Restore backup | All matrices | Reads a backup file. Asks before replacing existing work |

"missing" is the status of the matrix, or empty when it is Ready.

```
## Invoices

| Role | Thing | See | Create | Change | Approve | Delete | Why |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Clerk | Invoice | Yes | Yes | Yes | No | No |  |
| Manager | Invoice | Yes | No | No | Yes | Yes | Only one that was never sent |
```

An unfinished matrix exports too. Empty cells stay empty. An empty one says "No rows yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your matrices" with a New matrix button, and the editor.

- **Empty state:** "Who may do what?", then "List each role and each thing, and say who can see, create, change, approve and delete it. The tool finds what nobody decided, and who approves their own work.", with "Start your first matrix", "See it with sample matrices", "Import matrices" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, the rows with "Add a row" and "Add several at once", then "The whole matrix", then "Duplicate matrix", "Delete matrix" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a matrix shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the matrix open, and a new visit starts at the list.

## Acceptance criteria

### Matrices

- **AC-1 (allows)** Given no matrices, when I choose "Start your first matrix", then a new matrix called "Untitled matrix" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a matrix, when I choose "New matrix", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a matrix, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a matrix, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled matrix" again.
- **AC-6 (allows)** Given a matrix, when I choose "Add a row", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a matrix with three rows, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a matrix with 200 rows, then no more can be added, and the tool says so.

### Rows and answers

- **AC-11 (allows)** Given a new row, then each action shows "?" and offers "Yes", "No" and "N/A".
- **AC-12 (refuses)** Given a row without a role or without a thing, then the status is "Name the role and the thing" and the callout goes to the empty cell.
- **AC-13 (refuses)** Given two rows with the same role and thing, in other letter case, then the status is "Say it once" and the callout names both rows.
- **AC-14 (refuses)** Given a row with an action without an answer, then the status is "Decide every action" and the callout asks about that action.
- **AC-15 (allows)** Given a list of roles and things copied from a spreadsheet, when I paste them under "Add several at once", then each row has them, with no answers yet.

### What does not fit

- **AC-16 (refuses)** Given two roles and two things with three rows, then the status is "Cover every role", the callout names the role and the thing, and its button adds that row.
- **AC-17 (allows)** Given role and thing pairs without a row, when I choose "Add the missing rows", then all of them are added, and Undo takes them away.
- **AC-18 (refuses)** Given a role that can change a thing but not see it, then the status is "Let them see it".
- **AC-19 (refuses)** Given a role that can create and approve the same thing without a reason, then the status is "Check who approves". Given a reason, then it is not.
- **AC-20 (refuses)** Given a role that can delete without a reason, then the status is "Say why they may delete". Given a reason, then it is not.
- **AC-21 (refuses)** Given a thing that nobody can approve, then the status is "Find who can do it".
- **AC-22 (edge)** Given a thing with "N/A" for approve in one row and "No" in the others, then nobody has to be found.
- **AC-23 (allows)** Given a matrix where all of this is right, then the status is "Ready", no callout shows, and the bottom bar shows "0 not decided".

### The whole matrix

- **AC-24 (allows)** Given rows for two roles and two things, then the matrix shows a column for each role and a row for each thing, with what is allowed in words.
- **AC-25 (refuses)** Given a role and a thing without a row, or with an action without an answer, then that cell says "Not decided".
- **AC-26 (allows)** Given the matrix, when I choose "Copy table", then the clipboard holds it as a Markdown table.
- **AC-27 (edge)** Given 20 roles and 10 things, then the matrix scrolls in its own box and the page does not scroll sideways.

### Saving

- **AC-28 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same matrix is open.
- **AC-29 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-30 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-31 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-32 (allows)** Given a Ready matrix, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-33 (allows)** Given matrices with and without rows, when I download CSV, then it has the columns in the listed order, one row for each row, and one row for a matrix without any.
- **AC-34 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-35 (refuses)** Given existing matrices, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-36 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-37 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two matrices with the same title.
- **AC-38 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that matrix, and adding it gives the same work.
- **AC-39 (refuses)** Given I have two matrices, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-40 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-41 (refuses)** Given a CSV with no "matrix" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-42 (edge)** Given a file with one good matrix and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-43 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-44 (refuses)** Given a CSV with text after the last column, then that matrix is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-45 (refuses)** Given pasted text with a note after the rows, when I preview it, then the note is named and is not in any field.
- **AC-46 (refuses)** Given I have just imported three matrices and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-47 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-48 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-49 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready matrix with no errors.
- **AC-50 (refuses)** Given `SKILL.md`, then it says never to guess an answer, to ask about each role and thing that my notes leave open, and to say who can approve their own work, and to ask for notes without names.
- **AC-51 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-52 (allows)** Given the row is open, when I choose "Download skill", then I get `build-access-matrix.zip`, which holds only `build-access-matrix/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-53 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-54 (allows)** Given only a keyboard, then I can make a matrix, copy it, delete it and bring it back.
- **AC-55 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a matrix, then the page does not scroll sideways.

### Sample matrices

- **AC-56 (allows)** Given no matrices, when I choose "See it with sample matrices", then the tool opens with 13 sample matrices, some "Ready" and some not, and every status is there.
- **AC-57 (refuses)** Given I have matrices of my own, when I change or delete a sample, then my own matrices are unchanged, and "Go to your own matrices" shows them.

## Out of scope

- Sending matrices to another tool, or importing another tool's files
- Any AI on the site
- Roles that get what another role has
- Actions other than the five, such as "print" or "share"
- Rules inside a cell, such as "only their own". Write it under "Why"
- Checking a real system

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| Which actions? | The five in the plan: see, create, change, approve and delete. More make the table too wide to read |
| Is "only their own" an answer of its own? | No. It goes under "Why". Yes and No keep the matrix easy to check |
| What about an action that never happens, such as approving a log? | "N/A". Without it, the tool would ask for somebody who does not exist |
| Does every role need a row for every thing? | Yes. What nobody wrote down is what goes wrong. "Add the missing rows" does the typing |
| Is approving your own work refused? | No. A reason closes it, because in a small team it can be right |
| Do all deletes need a reason? | Yes. It is the one action that can't be taken back |
| Why is there one list with roles and things, and no list of roles? | It is quicker to fill in and to paste from a spreadsheet |
| Can somebody change a thing when "See" is "N/A" for them? | No. They have to see it, the same as with "No" |
| What does "None" mean in an imported cell? | "N/A". It is the word the tool saves |
| What if a matrix with 200 rows still misses one? | "Add this row" says that no more can be added. Such a matrix needs to be two |
| Where does the focus go in a row that the callout added? | To "See", the first answer it still needs |
| How large can the matrix be? | 1,000 cells. Larger ones make each key slow, and nobody reads them |
| What if one role has "Yes" for an action and another has "N/A"? | Nothing is said about it. The "Yes" counts |
| Does a double click on "Add this row" count once? | No. It adds the next missing row too, and both can be deleted. In every tool of this kind |
