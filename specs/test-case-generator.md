# Spec: Test case generator

Tool id: `test-case-generator`
Status: approved 2026-12-22. Sample test sets added the same day

## Purpose

Help someone turn one check into the test cases it needs. The tool's point of view: a test set is not ready until it has a positive, a negative and a boundary case, and every case says what should happen.

## What the visitor can do

1. Create, rename, duplicate and delete test sets. One set covers one rule.
2. Write a check once (set up, steps, expected result), with a limit if it has one, and draft the cases from it.
3. Edit, add and delete cases by hand.
4. See at a glance which sets are ready and what each unready one is missing.
5. Export one set or all of them.
6. Import test sets from a CSV file or pasted text.
7. Copy instructions, or download a skill, that lets their own AI agent write test cases the same way.

## Data

Saved under the key `aw:test-case-generator:v1`.

```
{
  "sets": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "renamed": "true or false, true once the visitor has chosen the title",
      "rule": "string, up to 240",
      "check": {
        "setup": "string, up to 240",
        "steps": "string, up to 240",
        "expected": "string, up to 240",
        "limitName": "string, up to 80",
        "lowest": "string, up to 20",
        "highest": "string, up to 20",
        "step": "string, up to 20"
      },
      "drafted": "null, or the check as it was at the last draft",
      "cases": [
        {
          "id": "string, unique",
          "kind": "positive" | "negative" | "boundary",
          "setup": "string, up to 240",
          "steps": "string, up to 240",
          "data": "string, up to 120",
          "expected": "string, up to 240"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

"check" is what the visitor has typed in the drafting form, so a refresh keeps it. "drafted" is a copy of it from the last draft, so the tool can tell when the limit has changed.

## Rules

### R1. Status of a test set

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | The rule being tested is empty | "Say what you are testing" |
| 2 | No cases | "No cases yet" |
| 3 | No case of kind negative | "No negative case yet" |
| 4 | No case of kind positive | "No positive case yet" |
| 5 | No case of kind boundary | "No boundary case yet" |
| 6 | Any case is not complete | "Finish the cases" |
| 7 | Otherwise | "Ready" |

A case is complete when set up, steps and expected result are filled in. Test data is optional. Text that is only spaces counts as empty.

An unfinished case counts toward rules 3 to 5, because drafting makes cases on purpose that the visitor still has to finish. Rule 6 then holds the set back until they are done.

### R2. Title

New test sets are added at the top of the list, titled "Untitled test set". Until the visitor renames it, the title follows the first six words of the rule, cut at 80 characters. Clearing the title makes it follow the rule again. A duplicate is titled "Copy of [title]", cut at 80 characters, counts as renamed, and goes at the top of the list.

### R3. Drafting cases

The form asks for a check: set up, steps and expected result. Under it, "This check has a limit" opens four more fields: what is limited, lowest allowed, highest allowed, and smallest step. "Draft the cases" is available once set up, steps and expected result are filled in.

It adds these cases to the end of the table, in this order:

| Case | Kind | Set up | Steps | Test data | Expected result |
|---|---|---|---|---|---|
| The check as written | positive | As written | As written | Empty | As written |
| The refusal | negative | Empty | As written | Empty | Empty |
| At the lowest | boundary | As written | As written | The lowest | As written |
| Just below the lowest | boundary | As written | As written | The lowest, less one step | Empty |
| At the highest | boundary | As written | As written | The highest | As written |
| Just above the highest | boundary | As written | As written | The highest, plus one step | Empty |

- The last four are made only for a limit that was given. A limit may have a lowest, a highest, or both.
- **What the tool leaves empty is the point.** It does not guess what should happen when something is refused. An empty expected result shows the prompt "what should happen instead?", and an empty set up in the refusal shows "what should make it fail?".
- Without a limit, no boundary case is drafted. The status then asks for one.
- Test data reads "[what is limited]: [value]", such as "number of books: 6".
- A case is not added when one with the same kind, set up, steps and test data is already in the set. The message says how many were added, such as "Added 4 cases. 2 were already there."
- The refusal is not drafted again when the set already has a negative case with the same steps. It counts as already there.
- Drafting never changes or removes a case. "Undo" takes back the whole draft for 8 seconds. Undo goes away as soon as one of the drafted cases is changed, so typed work is never lost.
- The form keeps its text afterward, so the visitor can change the limit and draft again.
- After drafting, the tool names any case for the same check and limit whose filled-in expected result may no longer fit, such as "Check this case. It may not fit the new limit: number of books: 6." A case inside the limit may not fit when its expected result differs from the check's, and a case outside it when the two are the same. It says so only when the limit is not the one from the last draft. If the expected result was reworded since then, the old wording still counts as the same result. The message stays beside the form until the visitor drafts again, undoes the draft or changes that case.
- Unticking "This check has a limit" empties its fields and puts the smallest step back to 1. "Undo" brings them back.

### R4. Limits

- Lowest, highest and smallest step are numbers. A minus sign, a decimal point and spaces around the number are accepted. A number with commas is refused with "Type the number without commas, such as 1000", because a comma means a decimal in some countries.
- Smallest step starts as 1. It has to be more than 0.
- Values keep the decimals they need and nothing more: 0.1 less than 5 is 4.9, not 4.8999999.
- If what is typed is not a number, or the lowest is more than the highest, nothing is drafted and a message beside the field says why.
- If the lowest and highest are the same, that value is drafted once.
- A limit needs a name and at least a lowest or a highest.

### R5. The callout

The editor shows one callout, in the bottom bar, naming the single most important thing missing, in the order of R1. When the set is Ready the callout is not shown.

- "Say what you are testing" puts the cursor in the rule.
- "No cases yet" puts the cursor in the first empty field of the drafting form. If none is empty, it goes to "Draft the cases".
- A missing kind: the button adds an empty case of that kind and goes to its set up.
- "Finish the cases" goes to the first empty cell that is needed.

### R6. Counts

The bottom bar shows, for the open set: total cases, how many positive, how many negative, how many boundary, and how many still to finish.

### R7. Adding a case by hand

"Add a case" under the table adds an empty case at the end. Its kind is the first one the set does not have yet, in the order positive, negative, boundary. Once the set has all three, a new case is positive.

### R8. Deleting

Deleting a set or a case takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Unticking the limit can be undone too. Only the latest delete, draft or unticked limit can be undone. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R9. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.
- A refresh ends any Undo, and clears the message about cases that may not fit a new limit.
- Loading the newer work from another tab clears that message too, and ends the Undo of a draft, an unticked limit or an import.

### R12. Sample test sets

- A "See it with sample test sets" button on the empty state opens `/tools/test-case-generator/sample`: the same tool with 12 invented test sets, some ready and some with something missing.
- A line at the top of that page says "These are sample test sets. Change anything you like. Your own test sets are kept separately.", with a "Go to your own test sets" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's test sets.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample test sets" puts them all back.

## Import

### R10. Import

- An "Import test sets" button sits in the menu above the items and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a test set already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each test set found, its number of cases, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 test sets" (the real number).
- The preview names any column it does not recognize. It also says so when there is text under a column with no heading.
- CSV: column names may be in any order and any letter case. Required columns: test set, kind. Ignored, because the tool works it out: status.
- Rows with the same set number become one test set. The column is optional on import. Without it, neighboring rows with the same test set and rule become one.
- Kind accepts "positive", "negative" and "boundary", in any letter case. A row with every case column empty is a set with no cases.
- Text a spreadsheet could run as a formula has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: each heading starts a test set. Code block marks around the text are ignored. A missing "Test data" part is accepted.
- Text over the length limits in "Data" is never cut without saying so. That test set is listed as not imported, with the part that is too long.
- A set with any problem, such as an unknown kind or text after the last column, is left out as a whole, with the reason. The others can still be added.
- An imported title counts as renamed. "Untitled test set" still follows the rule.
- Imported sets get new ids, go to the end of the list in file order, and the first one opens. Their drafting form is empty.
- "Undo" removes the whole import for 8 seconds. Undo goes away as soon as one of the imported sets is changed, so typed work is never lost.
- Values that Excel changed before saving, such as "007" to 7, come in as Excel saved them.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R11. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to write test cases the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for test cases." | Downloads `write-test-cases.zip` |

- Both come from one file, `src/tools/test-case-generator/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `write-test-cases/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.
- The agent may suggest an expected result for a refusal, but lists it under "Please confirm".

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open test set | Title as a level two heading (`##`), "Rule: ..." on its own line, then one line per case: "- **Boundary.** Set up: ... Steps: ... Test data: ... Expected: ..." |
| Download CSV | All test sets | One row per case. Columns: test set, rule, kind, set up, steps, test data, expected result, status, set number |
| Download backup | All test sets | The saved JSON, as a file |
| Restore backup | All test sets | Reads a backup file. Asks before replacing existing work |

- Cases that are not complete are left out of Markdown and marked "incomplete" in the CSV status column. Complete cases show their set's status.
- When the copy leaves cases out, the confirmation says how many, such as "Copied. 2 unfinished cases were left out."
- A set without cases gets one row in the CSV, with the case columns empty.
- An empty rule shows in Markdown as "Rule: (what are you testing?)". Import reads that as empty.
- "Test data" is left out of a Markdown line when it is empty.
- If a case's own text contains one of the labels, such as "Steps:", Markdown marks it so that import does not take it for the real one.
- A period typed at the end of a part is marked too, so that import can tell it from the one Markdown adds.
- The drafting form is in the backup, but not in Markdown or CSV.

## Screens

Two parts as in `DESIGN.md`: a sidebar with the tool list and "Your test sets" with a New test set button, and the editor.

- **Empty state:** what the tool does in two sentences, a "Write your first test set" button, "See it with sample test sets", "Import test sets" and "Restore backup".
- **Editor:** title, with "Export" and a menu with "Duplicate test set" and "Delete test set" beside it, then the rule, the drafting form, the cases table, then the agent instructions row. The callout and the counts are in the bottom bar. Once a set has cases, the drafting form is a closed row that says "Draft more cases".
- **Kinds:** positive, negative and boundary each have their word, all in the same color.
- **Under 700px:** the list is the first screen. Opening a test set shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the set open, and a new visit starts at the list.

## Acceptance criteria

### Test sets (step 4.3)

- **AC-1 (allows)** Given no test sets, when I choose "Write your first test set", then a set titled "Untitled test set" is created, selected and open in the editor.
- **AC-2 (allows)** Given a set I have not renamed, when I change the rule, then the title becomes its first six words.
- **AC-3 (refuses)** Given a set I have renamed, when I change the rule, then the title does not change.
- **AC-4 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted.

### Drafting cases (step 4.4)

- **AC-5 (allows)** Given a check with set up, steps and expected result, and no limit, when I choose "Draft the cases", then I get one positive case as written and one negative case with an empty set up and expected result.
- **AC-6 (allows)** Given the same check with "number of books" from 1 to 5, when I draft the cases, then I also get boundary cases for 1, 0, 5 and 6, in that order.
- **AC-7 (refuses)** Given those cases, when I look at 0 and 6, then their expected result is empty and asks "what should happen instead?".
- **AC-8 (refuses)** Given a check with no expected result, when I look at the form, then "Draft the cases" is not available.
- **AC-9 (refuses)** Given a lowest of 5 and a highest of 1, when I draft the cases, then nothing is added and a message says the lowest is more than the highest.
- **AC-10 (refuses)** Given a limit of "five", when I draft the cases, then nothing is added and a message says it has to be a number.
- **AC-11 (edge)** Given a highest of 5 and a smallest step of 0.1, and no lowest, when I draft the cases, then the boundary cases are 5 and 5.1 only.
- **AC-12 (edge)** Given a lowest and a highest of 3, when I draft the cases, then the boundary cases are 3, 2 and 4.
- **AC-13 (edge)** Given I have already drafted a check, when I draft it again without changes, then nothing is added twice and a message says so.
- **AC-14 (allows)** Given I have just drafted cases, when I choose Undo within 8 seconds, then all of them are removed and the cases I had before are unchanged.
- **AC-52 (edge)** Given the case for 6 books says the loan is refused, when I raise the highest from 5 to 6 and draft again, then a message names that case as one that may not fit the new limit, and the case is not changed.

### Cases and status (step 4.5)

- **AC-15 (refuses)** Given a rule and one positive case, when I look at the list, then the status is "No negative case yet".
- **AC-16 (refuses)** Given a rule, a positive and a negative case, then the status is "No boundary case yet".
- **AC-17 (refuses)** Given one case of each kind, and one with no expected result, then the status is "Finish the cases" and not "Ready".
- **AC-18 (allows)** Given a rule and one complete case of each kind, then the status is "Ready" and no callout is shown.
- **AC-19 (edge)** Given a complete case with no test data, then it counts as complete.
- **AC-20 (allows)** Given the callout says a boundary case is missing, when I press its button, then an empty boundary case is added and its set up has focus.
- **AC-21 (allows)** Given a case, when I change its kind, then the status and counts update at once.

### Saving and deleting (step 4.6)

- **AC-22 (allows)** Given I have typed in the rule, the form and a case, when I refresh the page after one second, then all of it is still there and the same set is selected.
- **AC-23 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-24 (allows)** Given a test set, when I delete it and choose Undo within 8 seconds, then it returns in its original position with all its cases.

### Exports (step 4.7)

- **AC-25 (allows)** Given a Ready set, when I choose "Copy as Markdown", then the clipboard holds the title, the rule and one line per case, and a confirmation appears.
- **AC-26 (refuses)** Given a set with one case that is not complete, when I copy as Markdown, then that case is left out.
- **AC-27 (allows)** Given three sets, when I download CSV, then it has one row per case and opens in Excel with the columns in the listed order.
- **AC-28 (edge)** Given text containing a comma, a double quote and a line break, when I download CSV, then that cell is intact when opened in Excel.
- **AC-29 (refuses)** Given existing sets, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-30 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import (step 4.8)

- **AC-31 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then every set and case matches the original, including commas, quotes, line breaks, text that starts with "=", and two sets with the same words.
- **AC-32 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that set with its cases.
- **AC-33 (edge)** Given a case whose steps contain "Expected:", when I copy it as Markdown and import it, then the steps come back unchanged.
- **AC-34 (refuses)** Given I have two sets, when I import three more, then I have five and the first two are unchanged.
- **AC-35 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-36 (refuses)** Given a CSV with no "kind" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-37 (edge)** Given a file with one good set and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-38 (edge)** Given a CSV saved by Excel, with columns in a different order, then it imports correctly.
- **AC-39 (allows)** Given I have just imported three sets, when I choose Undo within 8 seconds, then all three are removed and nothing else changes.
- **AC-53 (refuses)** Given a CSV row with text after its last column, when I import it, then that test set is left out, with the row number and the reason, and the others can be added.

### Agent instructions and skill (step 4.9)

- **AC-40 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears.
- **AC-41 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-42 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one test set with the status "Ready" and no errors.
- **AC-43 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-44 (allows)** Given the row is open, when I choose "Download skill", then I get `write-test-cases.zip`, and unzipping it on Windows and Mac gives `write-test-cases/SKILL.md`.
- **AC-45 (refuses)** Given a `SKILL.md` whose name is over 64 characters or not lowercase letters, numbers and hyphens, or whose description is empty or over 200 characters, when the tests run, then they fail.
- **AC-46 (edge)** Given the copied instructions and the downloaded skill, when I compare them, then the only difference is the settings block.

### Use (step 4.10)

- **AC-47 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-48 (allows)** Given a screen 390px wide, when I open a test set, then the page and the cases table do not scroll sideways.

### Sample test sets (step 4.12)

- **AC-49 (allows)** Given no test sets, when I choose "See it with sample test sets", then the tool opens with 12 sample test sets, some "Ready" and some not.
- **AC-50 (refuses)** Given I have test sets of my own, when I change or delete a sample, then my own test sets are unchanged.
- **AC-51 (allows)** Given the page with samples is open, when I choose "Go to your own test sets", then I see my own test sets as I left them.

## Out of scope

- Sending test sets to another tool, or importing another tool's files, including the user story writer's
- Any AI on the site
- Running tests, or recording whether they passed
- Test case numbers, priorities, owners or links to requirements
- Combining several limits into every possible mix

## Decisions by the product owner

| Question | Decision |
|---|---|
| Does the tool leave the expected result empty for a refusal, or guess one? | It leaves it empty, because that answer is the visitor's to give. Decided 2026-12-22 |
| Are "just below" and "just above" boundary cases, or negative ones? | Boundary, as testers usually call them. The negative case then has to be a different reason to refuse. Decided 2026-12-22 |
| Can visitors try it with sample test sets? | Yes, on a page of its own, so samples never mix with their work. Decided 2026-12-22 |
| Can limits be dates? | Not yet. Numbers only at first. Cases for a date limit can be written by hand. Decided 2026-12-22 |
| Can someone paste a "Given, when, then" line into the form? | Not yet, because tools don't pass work to each other in version one. Decided 2026-12-22 |
| Does an unfinished case hold back "Ready"? | Yes. In the story writer it doesn't, but here the tool makes the empty ones itself. Decided 2026-12-22 |
