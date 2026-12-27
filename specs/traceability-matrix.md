# Spec: Traceability matrix

Tool id: `traceability-matrix`
Status: approved 2026-12-22

## Purpose

Help someone show that everything asked for is being built and tested, and that nothing else is. The tool's point of view: a matrix is not ready until every requirement is covered or left out for a reason, every story is tested, and every story and test can say what it is for.

## What the visitor can do

1. Create, rename, duplicate and delete matrices. One matrix covers one project or release.
2. List the requirements, stories and tests, one at a time or by pasting several at once.
3. Link each story to its requirements, and each test to what it checks.
4. See the matrix those links make, with every gap named.
5. Say why a requirement is left out, so it stops counting as a gap.
6. Export one matrix or all of them.
7. Import matrices from a CSV file or pasted text.
8. Copy instructions, or download a skill, that lets their own AI agent trace requirements the same way.

## Data

Saved under the key `aw:traceability-matrix:v1`.

```
{
  "matrices": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "requirements": [
        {
          "id": "string, unique",
          "reference": "string, up to 20",
          "text": "string, up to 240",
          "leftOut": "string, up to 240"
        }
      ],
      "stories": [
        {
          "id": "string, unique",
          "reference": "string, up to 20",
          "text": "string, up to 240",
          "links": "string, up to 240"
        }
      ],
      "tests": "the same parts as stories",
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

"links" is what the visitor typed, such as "R1, R2". The matrix, the gaps and the status are worked out from it and never saved.

## Rules

### R1. Status of a matrix

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | No requirements | "No requirements yet" |
| 2 | Any requirement, story or test has no text | "Finish the rows" |
| 3 | Any link does not work (R4) | "Fix a link" |
| 4 | A requirement has no story and no test, and no reason for leaving it out | "Requirement not covered" |
| 5 | A story has no requirement | "Story with no requirement" |
| 6 | A story has no test | "Story with no test" |
| 7 | A test has no link | "Test that checks nothing" |
| 8 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

### R2. Title

New matrices are added at the top of the list, titled "Untitled matrix", and keep that title until the visitor changes it. Clearing the title brings it back. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. References

Every row has a short reference that links use, such as "R1".

- A new row gets the next one: R for a requirement, S for a story, T for a test, and one more than the highest number that letter has in the matrix. Numbers in links count too, so a new row never picks up links meant for a deleted one. While a deleted row can still be undone, its number counts as used.
- The visitor can change it to their own, such as "REQ-014". It can hold anything except a comma, a semicolon or a line break. Spaces around it are taken off.
- A reference is used once in a matrix. "r1" and "R1" are the same one.
- A changed reference takes effect when the visitor leaves the field or presses Enter. Every link that used the old one changes with it, also in a deleted row that can still be undone. Escape puts the old one back.
- If it is empty, already used, or has a comma or semicolon, the old one comes back and a message beside the lists says why.
- If the new reference would make a link field longer than 240 characters, the old one comes back and the message says so.

### R4. Links

- A story has a "For requirement" field. A test has a "Checks" field.
- The visitor types references, with a comma, semicolon or line break between them. Letter case and spaces around them don't matter. The same one twice counts once.
- A story can link to requirements. A test can link to stories, and straight to a requirement that needs no story, such as "Pages load in two seconds".
- A link that does not work is one to a reference that is not in the matrix, or to a row of the wrong kind. It stays as typed and is named as a gap of the row that has it, such as "S3 points to R9, which is not in this matrix." or "S3 points to S1, which is not a requirement."

### R5. The matrix

A table under the lists, worked out from the links. It cannot be typed in.

| Column | What it shows |
|---|---|
| Requirement | Its reference and text |
| Stories | The references of the stories for it |
| Tests | The references of the tests for those stories, and of the tests that check it directly |
| Gap | What is missing, in words, or "None" |

- One row for each requirement, in the order of the list.
- After them, a row for each story with no working link to a requirement, with its tests, and then a row for each test with no working link. Their Requirement cell says "No requirement".
- The Gap column names every gap in that row, such as "No story or test", "S2 has no test", "S4 has no requirement", "T6 checks nothing" or "S3 points to R9, which is not in this matrix". It also names rows with no text, such as "S2 has no text". A row whose only links do not work is named for those links, and not also for having none.
- A requirement checked by a test but with no story is covered. If it has a story too, that story still needs its own test.
- A requirement with a reason in "Left out because" shows "Left out: [the reason]" and no gap for having no story or test. Missing text is still named. Stories linked to it follow the usual rules.
- The table is shown once there is at least one requirement, story or test.

### R6. Adding rows

- "Add a requirement", "Add a story" and "Add a test" each add an empty row to the end of their list and put the cursor in its text.
- "Add several at once" beside each list opens a box to paste into, one row per line. The rows go to the end of that list.
- A line copied from a spreadsheet can have up to three cells: reference, text, and links (for a requirement, the reason it is left out), always in that order. A line with one cell is only text. A row without a reference gets the next one, after the references in the paste have been read.
- A copied cell with line breaks in it stays one cell. Empty lines are skipped. A dash, star or bullet at the start of a line is taken off when a space follows it.
- If any line can't be used, such as a reference that is already taken or text that is too long, nothing is added and a message names the line and the reason. What was pasted stays in the box.
- "Undo" removes all the added rows for 8 seconds. Undo goes away as soon as one of them is changed, so typed work is never lost.

### R7. The callout

The editor shows one callout, in the bottom bar, naming the single most important thing missing, in the order of R1, for the first row that has it: requirements first, then stories, then tests. When the matrix is Ready the callout is not shown.

| Status | Example | Button |
|---|---|---|
| No requirements yet | "Start with what was asked for." | "Add a requirement" |
| Finish the rows | "S2 has no text yet." | "Go to S2" |
| Fix a link | "S3 points to R9, which is not in this matrix." | "Go to the link" |
| Requirement not covered | "Nothing covers R4 yet." | "Add a story for R4" |
| Story with no requirement | "S4 has no requirement. Who asked for it?" | "Go to the link" |
| Story with no test | "S2 has no test." | "Add a test for S2" |
| Test that checks nothing | "T6 checks nothing yet." | "Go to the link" |

A button that adds a row fills in its link and puts the cursor in its text.

### R8. Counts

The bottom bar shows, for the open matrix: requirements, stories, tests, how many requirements are left out, and how many gaps. A gap is a row of the three lists with at least one of the problems in R1. A row with two problems counts once.

### R9. Deleting

Deleting a row or a matrix takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

- Links to a deleted row stay as typed and are named as gaps. Undo makes them work again.
- If the visitor has given its reference to another row in the meantime, the deleted row comes back with the next free one. Nothing it held is lost.

Only the latest delete, paste or import can be undone. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R10. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.
- A refresh ends any Undo. Loading the newer work from another tab ends the Undo of a paste or an import.

### R11. Sample matrices

- A "See it with sample matrices" button on the empty state opens `/tools/traceability-matrix/sample`: the same tool with 12 invented matrices, some ready and some with something missing. At least one has ten or more requirements.
- A line at the top of that page says "These are sample matrices. Change anything you like. Your own matrices are kept separately.", with a "Go to your own matrices" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's matrices.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample matrices" puts them all back.

## Import

### R12. Import

- An "Import matrices" button sits in the menu above the items and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a matrix already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each matrix found, its number of requirements, stories and tests, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 matrices" (the real number).
- The preview names any column it does not recognize. It also says so when there is text under a column with no heading.
- CSV: column names may be in any order and any letter case. Required columns: matrix, kind, text. Ignored, because the tool works it out: gap.
- Rows with the same matrix number become one matrix. The column is optional on import. Without it, neighboring rows with the same matrix title become one.
- Kind accepts "requirement", "story" and "test", in any letter case. A row with every column empty except the title and the matrix number is a matrix with no rows.
- A row without a reference gets the first free number for its kind. The references in the matrix are read first, so none is used twice.
- A link that does not work is imported as it is and shows as a gap.
- Text a spreadsheet could run as a formula has an apostrophe in front in the CSV. So has a reference or link that Excel would change. Those start with a number, such as 1.10, with an English month and a number, such as DEC-1, or with "(", "$" or ".". The words "true" and "false" on their own get one too. Import takes it off again, and keeps one the visitor typed.
- Pasted text: each heading starts a matrix. Each line starts with its kind and reference, in any order of kinds. The matrix table is skipped, because the tool works it out. A period after the last link is ignored. Code block marks around the text are ignored.
- Text over the length limits in "Data" is never cut without saying so. That matrix is listed as not imported, with the part that is too long.
- A matrix with any problem is left out as a whole, with the reason. Problems are an unknown kind, text after the last column, a reference used twice or with a comma or semicolon in it, links on a requirement, and a reason for leaving out a story or test. The others can still be added.
- Imported matrices get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. Undo goes away as soon as one of the imported matrices is changed, so typed work is never lost.
- Values that Excel changed before saving, such as "007" to 7, come in as Excel saved them.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R13. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to trace requirements the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a traceability matrix." | Downloads `trace-requirements.zip` |

- Both come from one file, `src/tools/traceability-matrix/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `trace-requirements/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.
- The agent never invents a requirement, story, test or link to close a gap. It leaves the gap and lists it. A link it worked out from the wording goes under "Please confirm".

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open matrix | Title as a level two heading (`##`), then one line per row, such as "- **Story S1.** Reset a password by email. For: R1, R2", then the matrix from R5 as a table |
| Copy table | Open matrix | The matrix from R5 as rows and columns, to paste into Excel or Google Sheets |
| Download CSV | All matrices | One row per requirement, story or test. Columns: matrix, kind, reference, text, links to, left out because, gap, matrix number |
| Download backup | All matrices | The saved JSON, as a file |
| Restore backup | All matrices | Reads a backup file. Asks before replacing existing work |

- Nothing is left out for being unfinished. A matrix is there to show its gaps, so the Matrix table and the CSV name them.
- In Markdown, a test's links follow "Checks:", and a requirement's reason follows "Left out because:". Each is left out when it is empty. A row with no text says "(no text yet)", which import reads as empty.
- Links are written with a comma and a space between them, however they were typed. The CSV keeps them as typed.
- If a row's own text contains one of the labels, such as "Checks:", Markdown marks it so that import does not take it for the real one. A period typed at the end of a part is marked too, and so is a | in the table.
- "Copy table" turns line breaks into spaces, and puts an apostrophe in front of text a spreadsheet could run as a formula and of references that Excel would change.
- A matrix without rows gets one row in the CSV, with every column empty except the title and the matrix number.

## Screens

Two parts as in `DESIGN.md`: a sidebar with the tool list and "Your matrices" with a New matrix button, and the editor.

- **Empty state:** what the tool does in two sentences, a "Start your first matrix" button, "See it with sample matrices", "Import matrices" and "Restore backup".
- **Editor:** title, with "Export" and a menu with "Duplicate matrix" and "Delete matrix" beside it, then the three lists with their headings, the matrix with "Copy table", then the agent instructions row. The callout and the counts are in the bottom bar.
- **Lists:** requirements have the columns Reference, Requirement and Left out because. Stories have Reference, Story and For requirement. Tests have Reference, Test and Checks. They use the shared table from the other tools. It learns three things that the other tools leave off: no "Kind" column, starting the cursor in a chosen column, and a field that changes only when the visitor leaves it.
- **Gaps:** always in words. The Gap column uses `--warn-ink`, and "None" uses `--ink-3`.
- **Under 700px:** the list is the first screen. Opening a matrix shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the matrix open, and a new visit starts at the list.

## Acceptance criteria

### Matrices (step 5.3)

- **AC-1 (allows)** Given no matrices, when I choose "Start your first matrix", then a matrix titled "Untitled matrix" is created, selected and open in the editor.
- **AC-2 (allows)** Given two matrices, when I rename one, then only its title changes, in the list and in the editor.
- **AC-3 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted.

### Lists and links (step 5.4)

- **AC-4 (allows)** Given an empty matrix, when I add two requirements, a story and a test, then their references are R1, R2, S1 and T1.
- **AC-5 (allows)** Given S1 and T1 link to R1, when I change R1 to "REQ-014", then both links say "REQ-014" and still work.
- **AC-6 (refuses)** Given R1 and R2, when I change R2 to "r1", then it stays R2 and a message says R1 is already used.
- **AC-7 (refuses)** Given R1, when I empty its reference or type "R1, R2", then it stays R1 and a message says why.
- **AC-8 (edge)** Given R3 is the last requirement and S1 links to it, when I delete R3 and add a requirement, then the new one is R4 and S1 does not link to it.
- **AC-9 (allows)** Given I paste three lines into "Add several at once" for requirements, when I add them, then I get three requirements in that order with the next references.
- **AC-10 (allows)** Given rows copied from Excel with a reference, text and links, when I paste them into "Add several at once" for stories, then each story has all three.
- **AC-11 (refuses)** Given one of the pasted lines has a reference that is already used, when I add them, then nothing is added, the message names that line, and my text is still in the box.
- **AC-12 (allows)** Given I have just added several rows, when I choose Undo within 8 seconds, then all of them are removed and the rows I had before are unchanged.
- **AC-13 (edge)** Given I have just added several rows, when I change one of them, then Undo goes away and all the rows stay.

### The matrix, gaps and status (step 5.5)

- **AC-14 (allows)** Given S1 is for R1 and T1 checks S1, when I look at the matrix, then the row for R1 shows S1, T1 and the gap "None".
- **AC-15 (refuses)** Given a requirement with no story and no test, then its gap is "No story or test" and the status is "Requirement not covered".
- **AC-16 (refuses)** Given a story with a requirement and no test, then the status is "Story with no test" and not "Ready".
- **AC-17 (refuses)** Given a story with no requirement, then it has a row of its own after the requirements, and the status is "Story with no requirement".
- **AC-18 (refuses)** Given a test with no link, then it has a row of its own at the end, and the status is "Test that checks nothing".
- **AC-19 (refuses)** Given a story that links to "R9", which is not in the matrix, then the status is "Fix a link" and the gap names S1 and R9.
- **AC-20 (refuses)** Given S3 links to S1, then the status is "Fix a link" and the gap says S1 is not a requirement.
- **AC-21 (refuses)** Given a story with no text, then the status is "Finish the rows" and the gap names that story.
- **AC-22 (edge)** Given a test that checks a requirement directly, and no story for it, then the requirement has no gap.
- **AC-23 (edge)** Given a requirement with two stories, and only one of them tested, then the gap names the other story.
- **AC-24 (edge)** Given a requirement with nothing for it and a reason in "Left out because", then it has no gap, the matrix shows the reason, and the counts show one left out.
- **AC-25 (edge)** Given one story for two requirements, typed as "r1; R2 ,R1", then it shows once in the rows for R1 and R2.
- **AC-26 (allows)** Given every requirement is covered, every story has a requirement and a test, every test checks something and no text is empty, then the status is "Ready" and no callout is shown.
- **AC-27 (allows)** Given the callout says nothing covers R4, when I press "Add a story for R4", then a story linked to R4 is added and its text has focus.
- **AC-28 (edge)** Given a story with no requirement and no test, then the counts show one gap for it and not two.

### Saving and deleting (step 5.6)

- **AC-29 (allows)** Given I have typed in all three lists, when I refresh the page after one second, then all of it is still there and the same matrix is selected.
- **AC-30 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-31 (allows)** Given a matrix, when I delete it and choose Undo within 8 seconds, then it returns in its original position with all its rows.
- **AC-32 (allows)** Given a requirement with a story, when I delete it, then the story's link is named as a gap, and Undo within 8 seconds brings the requirement back and the gap is gone.
- **AC-33 (edge)** Given I have just deleted R3, when I add a requirement, then it is R4, and Undo still brings R3 back.
- **AC-34 (edge)** Given S1 links to R1 and I have just deleted S1, when I change R1 to "REQ-014" and choose Undo, then S1 comes back linked to "REQ-014".

### Exports (step 5.7)

- **AC-35 (allows)** Given a matrix, when I choose "Copy as Markdown", then the clipboard holds the title, a line for each row and the matrix table, and a confirmation appears.
- **AC-36 (allows)** Given a matrix with a gap, when I choose "Copy table" and paste into Excel, then every row and column of the matrix is in its own cell, with the gap in words.
- **AC-37 (allows)** Given three matrices, when I download CSV, then it has one row per requirement, story and test, and opens in Excel with the columns in the listed order.
- **AC-38 (edge)** Given text containing a comma, a double quote and a line break, when I download CSV, then that cell is intact when opened in Excel.
- **AC-39 (edge)** Given references 1.1 and 1.10, when I download CSV, save it in Excel and import it, then both references and their links are unchanged.
- **AC-65 (edge)** Given references DEC-1 and MAR2, when I download CSV, save it in Excel and import it, then both references and their links are unchanged.
- **AC-40 (refuses)** Given existing matrices, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-41 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import (step 5.8)

- **AC-42 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then every matrix, row and link matches the original, including commas, quotes, line breaks, text that starts with "=", and two matrices with the same words.
- **AC-43 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that matrix with its rows, and adding it gives the same gaps.
- **AC-44 (edge)** Given a matrix with a row with no text, a requirement left out for a reason, and links typed on separate lines, when I copy it as Markdown and import it, then its rows, links and gaps are the same.
- **AC-45 (edge)** Given a story whose text contains "For:", when I copy it as Markdown and import it, then the text comes back unchanged.
- **AC-46 (refuses)** Given I have two matrices, when I import three more, then I have five and the first two are unchanged.
- **AC-47 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-48 (refuses)** Given a CSV with no "kind" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-49 (edge)** Given a file with one good matrix and one that uses R1 twice, then the preview offers the good one and says why the other cannot be imported.
- **AC-50 (edge)** Given a file with one good matrix and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-51 (edge)** Given a CSV saved by Excel, with columns in a different order and no references, then it imports correctly and every row gets a reference.
- **AC-52 (allows)** Given I have just imported three matrices, when I choose Undo within 8 seconds, then all three are removed and nothing else changes.

### Agent instructions and skill (step 5.9)

- **AC-53 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears.
- **AC-54 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-55 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one matrix with no errors, and its gaps are the ones the example names.
- **AC-56 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-57 (allows)** Given the row is open, when I choose "Download skill", then I get `trace-requirements.zip`, and unzipping it on Windows and Mac gives `trace-requirements/SKILL.md`.
- **AC-58 (refuses)** Given a `SKILL.md` whose name is over 64 characters or not lowercase letters, numbers and hyphens, or whose description is empty or over 200 characters, when the tests run, then they fail.
- **AC-59 (edge)** Given the copied instructions and the downloaded skill, when I compare them, then the only difference is the settings block.

### Use (step 5.10)

- **AC-60 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-61 (allows)** Given a screen 390px wide, when I open a matrix, then the page and the lists do not scroll sideways, and the matrix scrolls inside its own box.

### Sample matrices (step 5.12)

- **AC-62 (allows)** Given no matrices, when I choose "See it with sample matrices", then the tool opens with 12 sample matrices, some "Ready" and some not.
- **AC-63 (refuses)** Given I have matrices of my own, when I change or delete a sample, then my own matrices are unchanged.
- **AC-64 (allows)** Given the page with samples is open, when I choose "Go to your own matrices", then I see my own matrices as I left them.

## Out of scope

- Sending matrices to another tool, or importing another tool's files, including the user story writer's and the test case generator's
- Any AI on the site, including guessing links
- Recording whether tests passed, or how much of a requirement is done
- Reading from Jira, Azure DevOps or any other system
- More levels, such as business goals above requirements or defects below tests
- Owners, priorities and dates

## Decisions by the product owner

| Question | Decision |
|---|---|
| How do requirements, stories and tests get in? | Typed one at a time, pasted several at once (straight from a spreadsheet column too), or imported from this tool's own CSV or text. Not from the other tools' files, because tools don't pass work to each other. Decided 2026-12-22 |
| How are they linked? | By typing references, such as "R1, R2". It is quick, works by keyboard, and is the same in the CSV. Decided 2026-12-22 |
| Can a test check a requirement directly, with no story? | Yes. Requirements about speed or security often have no story, and would otherwise always show a gap. Decided 2026-12-22 |
| Can a requirement be left out on purpose? | Yes, with a reason. Otherwise a requirement moved to a later release keeps the matrix from ever being Ready. Decided 2026-12-22 |
| Do unfinished rows and gaps go in the exports? | Yes. In the other tools unfinished checks are left out of the copy, but here the gaps are what people need to show. Decided 2026-12-22 |
| Does the matrix need an export of its own? | Yes, "Copy table", to paste into Excel or Google Sheets. The CSV has one row per item so that it can be imported again. Decided 2026-12-22 |
