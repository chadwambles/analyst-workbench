# Spec: Decision table

Tool id: `decision-table`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Shows every combination a business rule has to decide, and which ones nobody has decided yet. The tool's point of view: a rule is ready only when each combination has one outcome. It finds the combination that nobody thought of, before a developer has to guess.

## What the visitor can do

1. Create, rename, duplicate and delete rules.
2. Name up to four conditions, and the answers each can have.
3. Write the outcome for a combination, or for several at once with "Any".
4. See every combination, with the ones that have no outcome or two different ones.
5. Copy the whole table for a ticket or a document.
6. See at a glance which rules are ready and what each unready one is missing.
7. Export one rule or all of them.
8. Import rules from a CSV file or pasted text.
9. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:decision-table:v1`.

```
{
  "rules": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "condition1": "string, up to 60 characters, such as Member",
      "answers1": "string, up to 300 characters, such as Yes, No",
      "condition2": "the same, and so on up to 4",
      "answers2": "",
      "condition3": "",
      "answers3": "",
      "condition4": "",
      "answers4": "",
      "rows": [
        {
          "id": "string, unique within the rule",
          "outcome": "string, up to 200 characters",
          "when1": "string, up to 60 characters: an answer of condition 1, or empty for any",
          "when2": "the same for condition 2",
          "when3": "",
          "when4": ""
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the array is display order. A rule holds up to 200 rows. The conditions are fields and not rows, so that a condition keeps its place when another one is emptied.

## Rules

### R1. Status of a rule

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | No condition has a name or answers | "Add a condition" |
| 2 | A condition that is in use has no name, fewer than two answers, more than 10, or an answer over 60 characters | "Finish the conditions" |
| 3 | Two conditions have the same name, or a condition has the same answer twice, apart from letter case and spaces | "Say it once" |
| 4 | There are more than 200 combinations (R8) | "Split the rule" |
| 5 | There are no rows | "Add a row" |
| 6 | A row has an answer that is not one of its condition, or an answer for a condition that is not in use | "Fix a row" |
| 7 | A row has no outcome | "Write every outcome" |
| 8 | A combination has two different outcomes (R9) | "Rows disagree" |
| 9 | A combination has no outcome | "Cover every combination" |
| 10 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

A condition is in use when its name or its answers have text.

### R2. Title

New rules are added at the top of the list, titled "Untitled rule". A title can't be empty: clearing it gives "Untitled rule" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the rule is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Add a condition | What does the outcome depend on? | Go to condition 1 |
| Finish the conditions | Condition 2 has no name. What does the outcome depend on? | Go to condition 2 |
|  | "Member" needs at least two answers, such as Yes, No. | Go to the answers |
|  | "Member" has more than 10 answers. Which ones have the same outcome? | Go to the answers |
|  | An answer of "Member" is over 60 characters. Can you say it shorter? | Go to the answers |
| Say it once | Two conditions are called "Member". What is the difference? | Go to condition 2 |
|  | "Member" has the answer "Yes" twice. | Go to the answers |
| Split the rule | There are 240 combinations, and 200 is the most. Which condition can have a rule of its own? | Go to condition 1 |
| Add a row | When Member is Yes and Order is Under 50, what happens? | Add this combination |
| Fix a row | Row 2 has "Maybe", which is not an answer of "Member" now. | Go to row 2 |
|  | Row 2 has "Yes" for condition 3, which has no name or answers. | Go to row 2 |
| Write every outcome | Row 2 has no outcome. What happens then? | Go to row 2 |
| Rows disagree | Rows 1 and 3 disagree when Member is Yes and Order is Under 50. Which one is right? | Go to row 3 |
| Cover every combination | When Member is No and Order is Under 50, what happens? | Add this combination |

### R4. Counts

The bottom bar shows, for the open rule: the number of conditions in use, of combinations, of combinations without an outcome ("1 without an outcome"), and of combinations where rows disagree ("0 with two outcomes"). A count of zero is still shown. While the first four statuses of R1 apply, only the first count shows, because the others can't be known yet.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. Conditions and their answers

There are four pairs of fields: "Condition 1" and "Answers of condition 1", and so on. The first two pairs always show. The third shows when the second is in use, and the fourth when the third is. A pair that is in use always shows. A pair that somebody is typing in stays until they go to another field under "Conditions".

- Answers are separated by commas: "Yes, No". When there is a semicolon in the field, only semicolons separate them, so that an answer can hold a comma: "Under 1,000; 1,000 or more".
- Spaces around an answer are left out. Empty ones are skipped.

### R8. Every combination

The number of combinations is the number of answers of each condition in use, multiplied. Two conditions with 2 and 3 answers give 6.

They are listed with the last condition changing first: Yes and Under 50, Yes and 50 or more, No and Under 50, No and 50 or more. The answers keep the order in which they were typed.

A row covers a combination when each of its answers is the same as the one in the combination, apart from letter case and spaces, or is "Any". "Any" is an empty text in the data. A row with only "Any" covers them all.

### R9. Outcomes that disagree

Two rows disagree when they cover the same combination and their outcomes are different, apart from letter case and spaces. Two rows with the same outcome don't disagree. A row without an outcome covers nothing.

The callout names the first combination with two outcomes, and the first two rows there that differ.

### R10. The rows

Each row has a dropdown for each condition in use, with its name on top, and the outcome. The dropdown offers "Any" and the answers of the condition.

- Rows show the conditions first and the outcome last.
- A row can hold an answer that has been changed or taken out since. The dropdown shows it with "Not an answer now:" in front of it, so nothing is lost.
- When a row has an answer for a condition that is not in use, its column shows too, called "Condition 3".
- A new row from "Add a row" has "Any" everywhere. One from the callout has the answers of the combination it names.

### R11. Every combination, shown

Under the rows, "Every combination" is a table with a column for each condition, then "Outcome" and "Rows".

| Combination | Outcome | Rows |
|---|---|---|
| Covered | The outcome | The numbers of the rows that cover it, such as "1, 3" |
| Not covered | "No outcome yet" | Empty |
| Two outcomes or more | "Two outcomes: ", or "3 outcomes: " and so on, and the different ones in quotes, such as "Free" and "5 dollars" | The numbers of all rows that cover it |

- It shows once each condition is finished and there are 200 combinations at most.
- "Add the missing ones" adds a row for each combination without an outcome, with its answers and no outcome. It is there while something is missing. It adds only as many as the 200 rows allow, and Undo takes them away.
- A combination that has a row without an outcome is not added again.
- "Copy table" copies it as a Markdown table, for a ticket or a document.
- Under it: "The tool can't see if an outcome is right. Ask the person who owns the rule."

### R12. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line: the outcome first, then an answer for each condition that has a column in the rows, in order. Marks in front, such as "-" or "1.", are taken off. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R13. Sample rules

- A "See it with sample rules" button on the empty state opens `/tools/decision-table/sample`: the same tool with 13 invented rules, some ready and some with something missing.
- A line at the top of that page says "These are sample rules. Change anything you like. Your own rules are kept separately.", with a "Go to your own rules" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's rules.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample rules" puts them all back.

## Import

### R14. Import

- An "Import rules" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a rule already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each rule found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 rules" (the real number).
- CSV: column names may be in any order and any letter case. Required column: rule. Ignored, because the tool works them out: in words, missing.
- Rows with the same "rule number" belong together. Without that column, neighboring rows with the same title become one rule.
- Rows without an outcome or an answer give a rule without rows.
- Import takes any text as an answer. One that is not in the list of its condition gives the status "Fix a row".
- The answers of a row are in the columns when 1 to when 4. Empty means "Any", and so does the word "Any", unless that is an answer of the condition.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new rule. Code block marks around the text are ignored. Text that is not part of a rule is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That rule is listed as not imported, with the part that is too long. So is one with more rows than fit.
- Imported rules get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported rule is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R15. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to build decision tables the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a decision table." | Downloads `build-decision-tables.zip` |

- Both come from one file, `src/tools/decision-table/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `build-decision-tables/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open rule | The layout below |
| Download CSV | All rules | `rules.csv`. One row for each row, and one for a rule without any. Columns: rule, condition 1, answers 1, condition 2, answers 2, condition 3, answers 3, condition 4, answers 4, row, outcome, when 1, when 2, when 3, when 4, in words, missing, rule number |
| Download backup | All rules | The saved JSON, as a file |
| Restore backup | All rules | Reads a backup file. Asks before replacing existing work |

"in words" has what a row says, such as "Member is Yes, Order is Any". "missing" is the status of the rule, or empty when it is Ready.

```
## Shipping price

- **Condition 1:** Member
- **Answers 1:** Yes, No
- **Condition 2:** Order
- **Answers 2:** Under 50 dollars, 50 dollars or more

| Outcome | When 1 | When 2 | When 3 | When 4 | In words |
| --- | --- | --- | --- | --- | --- |
| Free | Yes |  |  |  | Member is Yes, Order is Any |
| 5 dollars | No | Under 50 dollars |  |  | Member is No, Order is Under 50 dollars |
| Free | No | 50 dollars or more |  |  | Member is No, Order is 50 dollars or more |
```

An unfinished rule exports too. Fields without text are left out. An empty one says "No rows yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your rules" with a New rule button, and the editor.

- **Empty state:** "Find the case nobody decided", then "List what a rule depends on, and get every combination. The tool shows which ones have no outcome, and where two rows disagree.", with "Start your first rule", "See it with sample rules", "Import rules" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, "Conditions" with their answers, "Rows" with "Add a row" and "Add several at once", then "Every combination", then "Duplicate rule", "Delete rule" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a rule shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the rule open, and a new visit starts at the list.

## Acceptance criteria

### Rules

- **AC-1 (allows)** Given no rules, when I choose "Start your first rule", then a new rule called "Untitled rule" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a rule, when I choose "New rule", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a rule, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a rule, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled rule" again.
- **AC-6 (allows)** Given a rule, when I choose "Add a row", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a rule with three rows, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a rule with 200 rows, then no more can be added, and the tool says so.

### Conditions

- **AC-11 (allows)** Given a new rule, then two pairs of condition fields show. Given I fill in the second, then the third shows, and after that the fourth.
- **AC-12 (refuses)** Given a condition with a name and one answer, then the status is "Finish the conditions" and the callout asks for a second one.
- **AC-13 (refuses)** Given two conditions with the same name, or an answer that is there twice, then the status is "Say it once".
- **AC-14 (edge)** Given the answers "Under 1,000; 1,000 or more", then there are two answers and not four.
- **AC-15 (edge)** Given conditions with 200 combinations, then they all show. Given more than 200, then the status is "Split the rule" and the message says how many there are.

### Rows and outcomes

- **AC-16 (allows)** Given two conditions with two answers each, when I choose the button in the callout, then a row is added with the answers of the first combination without an outcome, ready for its outcome.
- **AC-17 (allows)** Given a row with "Any" for a condition, then it covers every answer of that condition.
- **AC-18 (refuses)** Given a combination without an outcome, then the status is "Cover every combination" and the callout names it.
- **AC-19 (refuses)** Given two rows that cover the same combination with different outcomes, then the status is "Rows disagree" and the callout names both rows and the combination.
- **AC-20 (edge)** Given two rows with the same outcome for a combination, then they do not disagree.
- **AC-21 (refuses)** Given I take out an answer that a row uses, then the row keeps it, the dropdown says that it is not an answer now, and the status is "Fix a row".
- **AC-22 (refuses)** Given a row without an outcome, then the status is "Write every outcome".
- **AC-23 (allows)** Given one outcome for each combination, then the status is "Ready", no callout shows, and the bottom bar shows "0 without an outcome" and "0 with two outcomes".

### Every combination

- **AC-24 (allows)** Given conditions with 2 and 3 answers, then the table shows 6 combinations, in the order of R8, with the outcome and the numbers of the rows.
- **AC-25 (allows)** Given combinations without an outcome, when I choose "Add the missing ones", then each gets a row, and Undo takes them all away.
- **AC-26 (refuses)** Given a combination with two outcomes, then its line shows both and is not shown as decided.
- **AC-27 (allows)** Given a table of combinations, when I choose "Copy table", then the clipboard holds it as a Markdown table.

### Saving

- **AC-28 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same rule is open.
- **AC-29 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-30 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-31 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-32 (allows)** Given a Ready rule, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-33 (allows)** Given rules with and without rows, when I download CSV, then it has the columns in the listed order, one row for each row, and one row for a rule without any.
- **AC-34 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-35 (refuses)** Given existing rules, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-36 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-37 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two rules with the same title.
- **AC-38 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that rule, and adding it gives the same work.
- **AC-39 (refuses)** Given I have two rules, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-40 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-41 (refuses)** Given a CSV with no "rule" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-42 (edge)** Given a file with one good rule and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-43 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-44 (refuses)** Given a CSV with text after the last column, then that rule is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-45 (refuses)** Given pasted text with a note after the rows, when I preview it, then the note is named and is not in any field.
- **AC-46 (refuses)** Given I have just imported three rules and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-47 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-48 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-49 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready rule with no errors.
- **AC-50 (refuses)** Given `SKILL.md`, then it says never to invent an outcome, to ask about each combination that my notes leave open, and never to choose between two outcomes that disagree, and to ask for notes without names.
- **AC-51 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-52 (allows)** Given the row is open, when I choose "Download skill", then I get `build-decision-tables.zip`, which holds only `build-decision-tables/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-53 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-54 (allows)** Given only a keyboard, then I can make a rule, copy it, delete it and bring it back.
- **AC-55 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a rule, then the page does not scroll sideways.

### Sample rules

- **AC-56 (allows)** Given no rules, when I choose "See it with sample rules", then the tool opens with 13 sample rules, some "Ready" and some not, and every status is there.
- **AC-57 (refuses)** Given I have rules of my own, when I change or delete a sample, then my own rules are unchanged, and "Go to your own rules" shows them.

## Out of scope

- Sending rules to another tool, or importing another tool's files
- Any AI on the site
- More than four conditions, or more than 200 combinations
- Working out an outcome, or running the rule
- Numbers that are compared, such as "over 50". An answer is a piece of text
- Rows that count only when no other row does

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| How many conditions? | Four. With two answers each that is 16 combinations. A rule with more is easier to read as two rules |
| What if two rows cover the same combination with the same outcome? | That is fine. It happens with "Any", and nobody has to guess |
| Does the first row win when two rows disagree? | No. Someone has to choose. A table that depends on the order of its rows is easy to break |
| Does the tool check that "under 50" and "50 or more" leave no gap? | No. It compares words, not numbers. The guide says to look at the limits |
| What does a combination with three different outcomes say? | "3 outcomes: " and all of them |
| Is a combination missing when a row for it waits for its outcome, also a row with "Any"? | It has no outcome yet, but "Add the missing ones" adds no second row. The button goes away when there is nothing to add |
| Does an answer count when its condition is not in use any more? | It is a row to fix. It can be set back to "Any" |
| What does import do with the word "Any"? | It becomes an empty answer, unless "Any" is an answer of that condition |
| Is there an "otherwise" row? | No. "Any" does part of it, and "otherwise" hides the cases nobody thought of |
| Why is the outcome the first column in the files, and the last on the screen? | On the screen a rule reads as "when this, then that". In the files the text comes first, so that a list of outcomes can be pasted |
| What if a condition had an answer called "Any", and it was taken out while a row still has it? | The row says so. After an export and an import it covers every answer, because the word "Any" means that. Rare enough to leave |
| Does a row with an answer for a condition that is not in use still cover combinations? | Yes, for the conditions that are in use. The status says "Fix a row" first |
