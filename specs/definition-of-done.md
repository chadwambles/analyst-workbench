# Spec: Definition of done

Tool id: `definition-of-done`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Builds the checklist that every piece of work has to pass before a team calls it done. The tool's point of view: a check is something you can look at and say yes or no to, someone has the job of looking, and the list is short enough that people really use it. What is true for only one story belongs in that story.

## What the visitor can do

1. Create, rename, duplicate and delete checklists.
2. List what every piece of work has to pass, with who checks it.
3. Say how you can tell that a check has passed.
4. See a check that nobody can answer with yes or no, one that nobody has to look at, and one that belongs to a single story.
5. See when the list gets too long to use.
6. Keep something that was flagged, with a reason.
7. Copy the checklist for a ticket or a team page.
8. See at a glance which checklists are ready and what each unready one is missing.
9. Export one checklist or all of them.
10. Import checklists from a CSV file or pasted text.
11. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:definition-of-done:v1`.

```
{
  "lists": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "long": "string, up to 200 characters",
      "checks": [
        {
          "id": "string, unique within the checklist",
          "check": "string, up to 200 characters",
          "who": "string, up to 80 characters",
          "tell": "string, up to 200 characters",
          "keep": "string, up to 200 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the array is display order. A checklist holds up to 50 checks.

## Rules

### R1. Status of a checklist

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | There are no checks | "Add a check" |
| 2 | A check has no text | "Write every check" |
| 3 | A check has a word that everyone reads in their own way (R8), and there is no reason to keep it | "Make it a yes or no" |
| 4 | A check belongs to one story (R9), and there is no reason to keep it | "Move it to its story" |
| 5 | A check has nobody under "Who checks it" | "Say who checks it" |
| 6 | "Who checks it" is a word for nobody in particular (R10), and there is no reason to keep it | "Choose one role" |
| 7 | There are more than 10 checks, and there is no reason under "Why it's this long" | "Shorten the list" |
| 8 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, the first check with the problem counts.

### R2. Title

New checklists are added at the top of the list, titled "Untitled checklist". A title can't be empty: clearing it gives "Untitled checklist" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the status is "Ready" the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Add a check | What has to be true every time, before you call something done? Think about the last piece of work that came back to be fixed. | Add a check |
| Write every check | Check 2 has no text. What has to be true? | Go to check 2 |
| Make it a yes or no | Two people can disagree about "good quality". What would you both look at? Write it under "How you can tell". | Go to check 2 |
| Move it to its story | "SHOP-12" sounds like it's about one story. Does this check apply to every piece of work? If not, move it to that story. | Go to check 2 |
| Say who checks it | Who checks "Someone else read the code"? | Go to check 2 |
| Choose one role | If it's up to "Everyone", often nobody checks. Which one role should check it? | Go to check 2 |
| Shorten the list | You have 12 checks. A list of more than 10 tends to get skipped. Which ones can go? Which ones could a computer check? If you need them all, say why under "Why it's this long". | Go to "Why it's this long" |

### R4. Counts

The bottom bar shows, for the open checklist: the number of checks, how many roles there are ("3 roles"), and how many checks have something open ("2 to change"). Roles are the different texts under "Who checks it", apart from letter case and spaces, without those of R10. To change are the checks that would give the checklist one of the statuses 2 to 6, each counted once. One is written as "1 check" and "1 role". A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The parts of a checklist

"Why it's this long" (up to 200 characters) is a field above the table. It only shows when there are more than 10 checks, or when it has text.

Each check has:

| Column | What it is for |
|---|---|
| What has to be true | Such as "Someone else read the code" |
| Who checks it | A role, such as "Reviewer" |
| How you can tell | Optional. Where you look, such as "Approved in the pull request" |
| Keep it because | A reason, for something that was flagged |

In a callout, what is in quotes is cut at 60 characters, with "..." behind it.

### R8. A check with a yes or no

A check is flagged when it has one of these, as whole words, in any letter case:

- The words of R11 in specs/requirement-checker.md, such as "good", "clear", "enough" and "properly". "Small screens" and "large screens" are fine.
- "good quality", "well tested", "fully tested", "well documented", "fully documented", the same four with "-" between the words, "clean code", "is clean", "as expected", "bug free", "bug-free", "everyone is happy", "complete", "completely", "thorough", "thoroughly" and "best practices".
- "no bugs", "no issues" or "no problems" at the end of the check. "No issues in SonarQube" is fine.
- "It works" or "Everything works", when that is the whole check.

The first one in the text is named. When two start at the same place, the longest is named. Text under "How you can tell" settles it, unless that has such a word of the first two points too. Then the word in that field is named. "-", "?", "tbd", "n/a", "none" and "not sure" settle nothing. A reason under "Keep it because" also closes it. A word that is only under "How you can tell" is not flagged.

### R9. A check for one story

A check is flagged when it has one of these. The first one in the text is named, as it was typed:

1. A ticket number: two to ten capitals or digits, starting with a capital, then "-" and digits, such as "SHOP-12", or "#" and digits. UTF, ISO, SHA, WCAG, AES, HTTP, RFC, IE, TLS, SEV, SOC and PCI in front of the "-" don't count.
2. "this story", "this ticket", "this feature", "this bug", "this screen", "this page" or "this sprint", or "story", "ticket" or "bug" with a number behind it.
3. One part of a screen: "the", then one to three words, then "button", "field", "dropdown", "checkbox" or "tab", such as "the Save button". Not with "every", "each", "all", "any" or "with" in between.
4. "As a" or "As an" at the start, with "I want" or "I can" or "I need" after it.

A reason under "Keep it because" closes it.

### R10. Who checks it

"Who checks it" is nobody in particular when the whole text is one of these, in any letter case, with or without a "." at the end: "everyone", "everybody", "anyone", "anybody", "someone", "somebody", "whoever", "all", "all of us", "we", "us", "the team", "team", "the whole team", "whole team", "everyone on the team", "anyone on the team", "all team members", "all developers", "any developer", "nobody", "no one", "none", "n/a", "tbd", "?" and "-".

"Two developers" and "The team lead" are fine. A reason under "Keep it because" closes it.

### R11. A list that people use

More than 10 checks is too long. Checks without text count too. The number of 10 is a rule of thumb, and the page says so above the table: "Aim for 10 checks at most. That's a rule of thumb." A reason under "Why it's this long" closes it. When the list is short again, the reason stays, and does nothing.

### R12. What was found

Under the table, "What was found" shows each check with a finding of R8 to R10, in the order of the table: its number, its text, and a line for each finding, in the order of the rules.

| Finding | Line |
|---|---|
| R8 | ""good quality" means something different to everyone." |
| R9 | ""SHOP-12" sounds like it's about one story." |
| R10 | ""Everyone" doesn't name one role." |

- With a reason, one more line says "Kept: " and the reason. One reason closes all findings of a check.
- When nothing is found, it says "No wording was flagged. Try the list on the last thing you finished."
- Under it: that the check looks for certain words, isn't AI, can miss things and can be wrong, and that a reason goes under "Keep it because".
- While no check has text, the part is not shown.

### R13. The checklist

When a check has text, "The checklist" shows what to put in a ticket or on a team page:

1. The title.
2. "Every piece of work has to pass these checks."
3. A point for each check with text, in the order of the table: "Someone else read the code. Checked by: Reviewer. How you can tell: Approved in the pull request."

- What is empty is left out, with the words in front of it. A text without a ".", "?" or "!" at the end gets a ".".
- Reasons are not in it.
- "Copy checklist" copies it as Markdown, with "- [ ]" in front of each check, so that most ticket tools show boxes to check. "Copy as plain text" copies it without marks, with "- " in front of each check.

### R14. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-", "- [ ]" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R15. Sample checklists

- A "See it with sample checklists" button on the empty state opens `/tools/definition-of-done/sample`: the same tool with 16 invented checklists, some ready and some with something missing.
- A line at the top of that page says "These are sample checklists. Change anything you like. Your own checklists are kept separately.", with a "Go to your own checklists" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's checklists.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample checklists" puts them all back.

## Import

### R16. Import

- An "Import checklists" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a checklist already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each checklist found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 checklists" (the real number).
- CSV: column names may be in any order and any letter case. Required column: checklist. Ignored, because the tool works them out: found and missing.
- Rows with the same "checklist number" belong together. Without that column, neighboring rows with the same title become one checklist.
- Rows without any text for a check give an empty checklist. One with a number under "row" is an empty check.
- "why it's this long" is on each row of the checklist in the CSV. It can't differ from row to row.
- The column "found" is read past, because the tool works it out.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new checklist. Code block marks around the text are ignored. Text that is not part of a checklist is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That checklist is listed as not imported, with the part that is too long. So is one with more checks than fit.
- Imported checklists get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported checklist is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R17. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to write a definition of done the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a checklist." | Downloads `write-definition-of-done.zip` |

- Both come from one file, `src/tools/definition-of-done/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `write-definition-of-done/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open checklist | The layout below |
| Download CSV | All checklists | `checklists.csv`. One row for each check, and one for a checklist without any. Columns: checklist, why it's this long, row, what has to be true, who checks it, how you can tell, keep it because, found, missing, checklist number |
| Download backup | All checklists | The saved JSON, as a file |
| Restore backup | All checklists | Reads a backup file. Asks before replacing existing work |

"found" has "Not a yes or no", "For one story" and "Nobody in particular", with "; " between them. "missing" is the status of the checklist, or empty when it is Ready.

"Copy as Markdown" is for keeping the work, and can be imported. "Copy checklist" is for the team.

```
## Web shop team

| What has to be true | Who checks it | How you can tell | Keep it because | Found |
| --- | --- | --- | --- | --- |
| Someone else read the code | Reviewer | Approved in the pull request |  |  |
| All tests pass | Developer | The build is green |  |  |
| It works with the keyboard alone | Tester |  |  |  |
| The help page says what changed | Product owner |  |  |  |
```

An unfinished checklist exports too. The reason is left out when it is empty. Empty cells stay empty. An empty one says "No checks yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your checklists" with a New checklist button, and the editor.

- **Empty state:** "When is it really done?", then "Make one checklist that every piece of work has to pass, and say who checks each thing. The tool flags a check you can't answer with yes or no, a check with nobody named to do it, a check for a single story, and a list that's too long to use.", with "Start your first checklist", "See it with sample checklists", "Import checklists" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, "Why it's this long" when the list is long, the table of checks with "Add a check" and "Add several at once", then "What was found", then "The checklist", then "Duplicate checklist", "Delete checklist" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a checklist shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the checklist open, and a new visit starts at the list.

## Acceptance criteria

### Checklists

- **AC-1 (allows)** Given no checklists, when I choose "Start your first checklist", then a new checklist called "Untitled checklist" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a checklist, when I choose "New checklist", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a checklist, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a checklist, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled checklist" again.
- **AC-6 (allows)** Given a checklist, when I choose "Add a check", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a checklist with three checks, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a checklist with 50 checks, then no more can be added, and the tool says so.

### A check

- **AC-11 (refuses)** Given a check without text, then the status is "Write every check", also when the other fields are filled in.
- **AC-12 (refuses)** Given "The code is of good quality", then the status is "Make it a yes or no", and the callout names the word. Given "The linter has no warnings" under "How you can tell", then it is fine.
- **AC-13 (refuses)** Given a word of R8 in both fields, then it is still flagged, and the callout names the word under "How you can tell".
- **AC-14 (edge)** Given "Goodwill is booked", "The clearance is signed" or "Nobody found a new bug", then nothing is flagged, because only whole words count.
- **AC-15 (refuses)** Given "SHOP-12 is live", "Fixes #42", "This story is tested", "The Save button is green" or "As a customer, I can pay by card", then the status is "Move it to its story", and the callout names what it saw.
- **AC-16 (edge)** Given "Files are saved as UTF-8", "It meets WCAG-2" or "Every button has a label", then it isn't flagged as one story.
- **AC-17 (allows)** Given a reason under "Keep it because", then the findings of that check no longer count, and its lines stay with "Kept: ".

### Who checks it

- **AC-18 (refuses)** Given nobody under "Who checks it", then the status is "Say who checks it", and the callout names the check. A reason doesn't close it.
- **AC-19 (refuses)** Given "Everyone", "the team" or "TBD", then the status is "Choose one role". Given "The team lead", then it is fine.

### The length

- **AC-20 (refuses)** Given 10 good checks, then the status is "Ready". Given one more, then it is "Shorten the list", and the callout says that there are 11.
- **AC-21 (allows)** Given 11 checks, then "Why it's this long" shows, and a reason there closes it. Given 10 checks and no reason, then the field isn't there.
- **AC-22 (edge)** Given a reason and then 10 checks again, then the field stays with its text, until I empty it and change something else.

### What was found, and the checklist

- **AC-23 (allows)** Given a check with two findings, then "What was found" has both lines of R12, and one reason closes both.
- **AC-24 (allows)** Given text and nothing found, then the page says so, and says that the check isn't AI.
- **AC-25 (allows)** Given checks with text, then "The checklist" has a point for each, without what is empty and without reasons.
- **AC-26 (allows)** Given the checklist, when I choose "Copy checklist", then each check has "- [ ]" in front of it, and "Copy as plain text" gives it without marks.
- **AC-27 (allows)** Given everything is filled in, then the status is "Ready", no callout shows, and the bottom bar shows "0 to change".

### Saving

- **AC-28 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same checklist is open.
- **AC-29 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-30 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-31 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-32 (allows)** Given a Ready checklist, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-33 (allows)** Given checklists with and without checks, when I download CSV, then it has the columns in the listed order, one row for each check, and one row for a checklist without any.
- **AC-34 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-35 (refuses)** Given existing checklists, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-36 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-37 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two checklists with the same title.
- **AC-38 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that checklist, and adding it gives the same work.
- **AC-39 (refuses)** Given I have two checklists, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-40 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-41 (refuses)** Given a CSV with no "checklist" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-42 (edge)** Given a file with one good checklist and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-43 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-44 (refuses)** Given a CSV with text after the last column, then that checklist is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-45 (refuses)** Given pasted text with a note after the checks, when I preview it, then the note is named and is not in any field.
- **AC-46 (refuses)** Given I have just imported three checklists and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-47 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-48 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-49 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready checklist with no errors.
- **AC-50 (refuses)** Given `SKILL.md`, then it says to write checks that can be answered with yes or no, to ask who checks each one, to leave out what is true for one story only, to keep the list to 10 checks at most, and never to make up a check that I didn't agree to, and to ask for notes without names.
- **AC-51 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-52 (allows)** Given the row is open, when I choose "Download skill", then I get `write-definition-of-done.zip`, which holds only `write-definition-of-done/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-53 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-54 (allows)** Given only a keyboard, then I can make a checklist, copy it, delete it and bring it back.
- **AC-55 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a checklist, then the page does not scroll sideways.

### Sample checklists

- **AC-56 (allows)** Given no checklists, when I choose "See it with sample checklists", then the tool opens with 16 sample checklists, some "Ready" and some not, and every status is there.
- **AC-57 (refuses)** Given I have checklists of my own, when I change or delete a sample, then my own checklists are unchanged, and "Go to your own checklists" shows them.

## Out of scope

- Sending checklists to another tool, or importing another tool's files
- Any AI on the site
- Checking off the list for a piece of work. That happens in the ticket
- A list for one launch. The go or no-go checklist does that
- What one story has to do. The test case generator and the user story writer do that
- A list of its own for when work can start
- Ready-made checklists to pick from

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| How long is too long? | More than 10. It is a rule of thumb, and the page says so |
| Is a vague word always wrong? | No. When "How you can tell" says where to look, it is fine |
| Is "How you can tell" needed? | No. "All tests pass" needs nothing more |
| May a whole team check something? | Not without a reason. When everyone has to look, often nobody does |
| How does the tool see that a check is for one story? | By ticket numbers, words such as "this story", and one named button or field. It misses others, and says that it can |
| Does the tool suggest checks? | No. A list that a team didn't choose is not used. The guide has examples |
| Does the tool see two checks that say the same? | No. With 10 checks, people see that themselves |
