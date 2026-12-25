# Spec: Bug report writer

Tool id: `bug-report`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Writes what you did, what you expected and what happened, so that someone else can see the same thing. The tool's point of view: "it doesn't work" tells nobody where to look, a report without steps can't be tried, what you expected is as important as what you saw, and one report is about one bug.

## What the visitor can do

1. Create, rename, duplicate and delete reports.
2. Write the steps, one on each row.
3. Say what you expected, what happened, where, in which version, and how often.
4. See steps nobody could follow, "it doesn't work", two bugs in one, and private details that should not be in it.
5. Keep something that was flagged, with a reason.
6. Copy the finished report, to paste into a ticket.
7. See at a glance which reports are ready and what each unready one is missing.
8. Export one report or all of them.
9. Import reports from a CSV file or pasted text.
10. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:bug-report:v1`.

```
{
  "reports": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "happened": "string, up to 300 characters",
      "expected": "string, up to 300 characters",
      "place": "string, up to 200 characters",
      "version": "string, up to 200 characters",
      "often": "empty, always, sometimes or once",
      "extra": "string, up to 300 characters",
      "reason": "string, up to 200 characters",
      "steps": [
        {
          "id": "string, unique within the report",
          "text": "string, up to 200 characters",
          "keep": "string, up to 200 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the array is display order. A report holds up to 50 steps.

## Rules

### R1. Status of a report

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | A text has a private detail in it (R8), and there is no reason to keep it | "Take out private details" |
| 2 | There are no steps | "Add a step" |
| 3 | A step has no text | "Write every step" |
| 4 | There is nothing under "What happened" | "Say what happened" |
| 5 | "What happened" says only that it failed (R9), and there is no reason to keep it | "Say what you saw" |
| 6 | "What happened" sounds like two bugs (R10), and there is no reason to keep it | "Split the report" |
| 7 | There is nothing under "What you expected", or it has the same text as "What happened", apart from letter case and spaces | "Say what you expected" |
| 8 | A step nobody could follow (R11), and there is no reason to keep it | "Make every step clear" |
| 9 | There is nothing under "Where" | "Say where" |
| 10 | There is nothing under "Version and device" | "Say which version" |
| 11 | There is nothing under "How often" | "Say how often" |
| 12 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, the fields above the table come first, in the order of R7, and then the first step with the problem.

### R2. Title

New reports are added at the top of the list, titled "Untitled report". A title can't be empty: clearing it gives "Untitled report" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the report is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Take out private details | "What happened" has an email address in it. Take it out before you send this to anyone. | Go to "What happened" |
|  | Step 2 has a password in it. Take it out before you send this to anyone. | Go to step 2 |
| Add a step | What did you do first? | Add a step |
| Write every step | Step 2 has no text. What did you do? | Go to step 2 |
| Say what happened | What did you see? | Go to "What happened" |
| Say what you saw | "Doesn't work" can mean many things. What did you see on the screen? | Go to "What happened" |
| Split the report | "What happened" says "also". If that is another bug, write a report for each. | Go to "What happened" |
| Say what you expected | What did you expect to see? | Go to "What you expected" |
|  | What you expected is the same as what happened. What should have been different? | Go to "What you expected" |
| Make every step clear | Step 2 says "as usual". What exactly did you do? | Go to step 2 |
| Say where | Which page or screen were you on? | Go to "Where" |
| Say which version | Which version were you using, and on which device or browser? | Go to "Version and device" |
| Say how often | Does it happen every time? | Go to "How often" |

### R4. Counts

The bottom bar shows, for the open report: the number of steps, and how many of them have something open ("1 to change"). To change are the steps that would give the report "Take out private details", "Write every step" or "Make every step clear", each counted once. One is written as "1 step". A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The parts of a report

Above the steps is "About this bug":

| Field | What it is for |
|---|---|
| What happened | What you saw, such as "The page shows "Error 500", and the order is not in my list" |
| What you expected | Such as "The order shows at the top of my list" |
| Where | The page or screen, such as "Checkout, step 2" |
| Version and device | Such as "Version 4.2, iPhone 13, Safari" |
| How often | A dropdown with "Every time", "Sometimes" and "Only once". A new report has "Choose", and it can go back to that |
| Anything else | Optional, such as "It worked last week" |
| Why it can stay as it is | Optional. A reason for what was found in the fields above |

Each step has "Step" and "Keep it because".

A hint above the steps says: "Write each thing you did on its own row, so that someone who has never seen this page can do the same." A hint above the fields says: "Leave out passwords, and real people's names and email addresses. Everyone who can open the ticket will see them."

### R8. Private details

A text has a private detail in it when it has one of these. It is looked for in every field and step, and in the title.

| Kind | What counts |
|---|---|
| an email address | Letters, an "@" and a domain with a dot and an ending of letters. Not when the domain is example.com, example.org or example.net, or ends in ".example", ".test" or ".invalid", and not for a file such as "logo@2x.png" |
| a card number | 13, 14, 15, 16 or 19 digits, also with single spaces or dashes between them, that start the way cards of that length do and pass the check that card numbers have (the Luhn check). Other digits can be behind it, such as the date it ends |
| a password | One of these: (1) "password", "passcode", "pwd", "PIN", "pass" or "pw", with or without "code", "is" or "was" behind it, then ":" or "=", and then a word. Not when that word has no letters or digits, such as "****", or is one of: wrong, incorrect, correct, right, invalid, valid, empty, blank, missing, required, needed, too, not, never, always, still, accepted, refused, rejected, saved, hidden, visible, shown, reset, changed, expired, the, a, an, in, on, sent, gone, there, longer, shorter. (2) "password", "passcode", "pwd" or "PIN", with or without "code", "is" or "was", and then a word with a digit in it. "The password is cut off" has none |

- The callout names the kinds, such as "an email address and a password", and never repeats the detail. The other rules don't look at the detail, and a reason with a private detail in it shows as "Text with a private detail".
- A reason closes it: "Keep it because" for a step, and "Why it can stay as it is" for the title and the fields. The page says that the check can miss some.

### R9. Saying only that it failed

"What happened" says only that it failed when all of these are true, in any letter case:

- It has ten words or fewer.
- It has one of these: doesn't work, does not work, didn't work, did not work, not working, isn't working, is not working, stopped working, won't work, will not work, is broken, broken, it broke, it fails, it failed, fails, failed, it crashed, crashes, crashed, is wrong, goes wrong, went wrong, an error, error, errors, an issue, a problem, is buggy, a bug, bug, nothing works.
- It has no digit, and no text in quotes, single or double.

So "The button doesn't work" and "I get an error" are flagged. "It shows "Error 500"" is not, and neither is a longer text. The callout names the first one in the text.

### R10. Two bugs in one

"What happened" sounds like two bugs when it has one of these, as whole words and in any letter case: also, another bug, another problem, another issue, another thing, second problem, second bug, second issue, by the way, besides that, in addition, on top of that, while you're at it, unrelated, separately, two bugs, two problems, two issues.

Words in quotes don't count here or in R11, because they are what the screen says. Two sentences are fine. "It shows an error. The order is gone." is one bug.

### R11. A step nobody could follow

A step is not clear when it has one of these, as whole words and in any letter case: as usual, as normal, as always, the usual, like normal, normally, somehow, something, some stuff, stuff, etc, and so on, and so forth, play around, click around, clicked around, mess around, try a few things, tried a few things, do some things, did some things, a few times, whatever, random, randomly, use the app, use the site, use it, used the app, used the site, the normal way, you know.

The callout names the first one in the text.

### R12. A reason to keep it

"Keep it because" beside a step closes what was found in it by R8 and R11, such as "It happens with any product". "Why it can stay as it is" closes what was found in the fields and the title by R8 to R10. Both still show under "What was found", with the reason. A reason doesn't stand in for a part that is empty.

### R13. What was found

Under the steps, "What was found" shows what was found by R8 to R11: first the title and the fields, each with its name in place of a number, in the order of R7, and then the steps, each with its number.

| Kind | Line |
|---|---|
| Private detail | "Private detail: an email address. Take it out before you send this." |
| Only that it failed | "Says only that it failed: "doesn't work". What did you see?" |
| Two bugs | "This may be two bugs: "also". If it is, write a report for each." |
| Not clear | "Someone else can't follow this: "as usual". What exactly did you do?" |

- A text with a private detail is not repeated here. In its place it says "Text with a private detail".
- With a reason, one more line says "Kept: " and the reason.
- When nothing is found, it says "Nothing flagged in what you wrote. Follow your own steps once more, from the start."
- While there is no step with text and nothing under "What happened", the part is not shown.
- Under it, always: "This check looks for certain words. It isn't AI. It can miss things, including private details, and it can be wrong. If a finding is wrong, write why under "Keep it because" for a step, or under "Why it can stay as it is" for the rest."

### R14. The report to send

When a step has text or there is something under "What happened", "The report" shows what to send, in this order: the title, "Steps" as a numbered list, "What I expected", "What happened", "Where", "Version and device", "How often" and "Anything else".

- What is empty is left out, also its name. Reasons are not in it.
- "Copy report" copies it as Markdown, because most ticket systems read that. "Copy as plain text" copies it without marks.
- While a private detail is found (R8), a line above it says: "There may be a private detail in this report. Check it before you send it." It stays with a reason too, because one reason can stand beside several texts. The buttons still work.

### R15. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R16. Sample reports

- A "See it with sample reports" button on the empty state opens `/tools/bug-report/sample`: the same tool with 14 invented reports, some ready and some with something missing.
- A line at the top of that page says "These are sample reports. Change anything you like. Your own reports are kept separately.", with a "Go to your own reports" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's reports.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample reports" puts them all back.

## Import

### R17. Import

- An "Import reports" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a report already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each report found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 reports" (the real number).
- CSV: column names may be in any order and any letter case. Required column: report. Ignored, because the tool works them out: found, missing.
- Rows with the same "report number" belong together. Without that column, neighboring rows with the same title become one report.
- Rows without any text for a step give a report without steps. One with a number under "row" is an empty step.
- "how often" is Every time, Sometimes or Only once in any letter case, or also always and once. Empty is not chosen yet. Anything else is a problem, and the message says what it can be.
- The parts above the steps are on each row of the report in the CSV. They can't differ from row to row.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new report. Code block marks around the text are ignored. Text that is not part of a report is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That report is listed as not imported, with the part that is too long. So is one with more steps than fit.
- Imported reports get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported report is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R18. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to write a bug report the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a bug report." | Downloads `write-bug-report.zip` |

- Both come from one file, `src/tools/bug-report/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `write-bug-report/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open report | The layout below |
| Download CSV | All reports | `bug-reports.csv`. One row for each step, and one for a report without any. Columns: report, what happened, what you expected, where, version and device, how often, anything else, why it can stay as it is, row, step, keep it because, found, missing, report number |
| Download backup | All reports | The saved JSON, as a file |
| Restore backup | All reports | Reads a backup file. Asks before replacing existing work |

"found" is about the step: `Private detail: a password` and `Not clear: "as usual"`, with "; " between them. "missing" is the status of the report, or empty when it is Ready.

"Copy as Markdown" is for keeping the work, and can be imported. "Copy report" is for the ticket.

```
## Order disappears after paying

- **What happened:** The page shows "Error 500", and the order is not in my list
- **What you expected:** The order shows at the top of my list
- **Where:** Checkout, step 2
- **Version and device:** Version 4.2, iPhone 13, Safari
- **How often:** Every time

| Step | Keep it because | Found |
| --- | --- | --- |
| Put one mug in the cart |  |  |
| Choose "Pay later" |  |  |
| Press "Place order" |  |  |
```

An unfinished report exports too. Fields without text are left out. Empty cells stay empty. An empty one says "No steps yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your reports" with a New report button, and the editor.

- **Empty state:** "Can someone else see the same bug?", then "Write what you did, what you expected and what happened. The tool flags "it doesn't work", steps nobody could follow, two bugs in one, and private details that should not be in a ticket.", with "Start your first report", "See it with sample reports", "Import reports" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, "About this bug" with its fields, the table of steps with "Add a step" and "Add several at once", then "What was found", then "The report", then "Duplicate report", "Delete report" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a report shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the report open, and a new visit starts at the list.

## Acceptance criteria

### Reports

- **AC-1 (allows)** Given no reports, when I choose "Start your first report", then a new report called "Untitled report" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a report, when I choose "New report", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a report, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a report, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled report" again.
- **AC-6 (allows)** Given a report, when I choose "Add a step", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a report with three steps, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a report with 50 steps, then no more can be added, and the tool says so.

### Steps

- **AC-11 (refuses)** Given a step without text, then the status is "Write every step" and the callout goes to it.
- **AC-12 (refuses)** Given a step "Log in as usual", then the status is "Make every step clear" and the callout names "as usual".
- **AC-13 (edge)** Given a step "Choose usual delivery", then it is clear.
- **AC-14 (allows)** Given an unclear step, when I give a reason under "Keep it because", then it no longer counts, and it still shows with the reason.

### What happened

- **AC-15 (refuses)** Given nothing under "What happened", then the status is "Say what happened".
- **AC-16 (refuses)** Given "The button doesn't work", then the status is "Say what you saw" and the callout names "doesn't work".
- **AC-17 (edge)** Given "It shows an error: \"Card refused\"" then it is not flagged, because the words are in quotes. Given "It shows an error", then it is.
- **AC-18 (refuses)** Given "The page is blank for a minute. The logo is also gone.", then the status is "Split the report" and the callout names "also".
- **AC-19 (allows)** Given a finding in "What happened", when I give a reason under "Why it can stay as it is", then it no longer counts.
- **AC-20 (refuses)** Given nothing under "What you expected", or the same text as "What happened", then the status is "Say what you expected".
- **AC-21 (refuses)** Given no place, no version and nothing under "How often", then each is asked for, in that order.

### Private details

- **AC-22 (refuses)** Given an email address under "Anything else", then the status is "Take out private details", and neither the callout nor "What was found" repeats it.
- **AC-23 (edge)** Given "sam@example.com", then it is not a private detail. Given "The password is wrong", then it is not one either.
- **AC-24 (refuses)** Given "password: blue42" in a step, then the status is "Take out private details" and the callout goes to that step.
- **AC-25 (edge)** Given 16 digits that pass the check for card numbers, then they are a private detail. Given 16 that don't, then they are not.

### What was found

- **AC-26 (allows)** Given findings in a field and in a step, then the field comes first with its name, and the step has its number.
- **AC-27 (allows)** Given nothing is found, then the page says so. The line that it is not AI always shows.

### The report

- **AC-28 (allows)** Given a finished report, then "The report" shows its parts in the order of R14, "Copy report" copies it as Markdown, and "Copy as plain text" copies it without marks.
- **AC-29 (refuses)** Given parts that are empty, then neither they nor their names are in it.
- **AC-30 (allows)** Given everything is filled in, then the status is "Ready", no callout shows, and the bottom bar shows "0 to change".

### Saving

- **AC-31 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same report is open.
- **AC-32 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-33 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-34 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-35 (allows)** Given a Ready report, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-36 (allows)** Given reports with and without steps, when I download CSV, then it has the columns in the listed order, one row for each step, and one row for a report without any.
- **AC-37 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-38 (refuses)** Given existing reports, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-39 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-40 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two reports with the same title.
- **AC-41 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that report, and adding it gives the same work.
- **AC-42 (refuses)** Given I have two reports, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-43 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-44 (refuses)** Given a CSV with no "report" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-45 (edge)** Given a file with one good report and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-46 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-47 (refuses)** Given a CSV with text after the last column, then that report is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-48 (refuses)** Given pasted text with a note after the steps, when I preview it, then the note is named and is not in any field.
- **AC-49 (refuses)** Given I have just imported three reports and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-50 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-51 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-52 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready report with no errors.
- **AC-53 (refuses)** Given `SKILL.md`, then it says never to make up a step, a version or a result, to ask what I saw when I say that it doesn't work, and to leave out passwords and email addresses, and to ask for notes without names.
- **AC-54 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-55 (allows)** Given the row is open, when I choose "Download skill", then I get `write-bug-report.zip`, which holds only `write-bug-report/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-56 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-57 (allows)** Given only a keyboard, then I can make a report, copy it, delete it and bring it back.
- **AC-58 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a report, then the page does not scroll sideways.

### Sample reports

- **AC-59 (allows)** Given no reports, when I choose "See it with sample reports", then the tool opens with 14 sample reports, some "Ready" and some not, and every status is there.
- **AC-60 (refuses)** Given I have reports of my own, when I change or delete a sample, then my own reports are unchanged, and "Go to your own reports" shows them.

## Out of scope

- Sending reports to another tool, or importing another tool's files
- Any AI on the site
- Sending the report to a ticket system
- Screenshots, recordings and other files
- How bad the bug is, or who fixes it. That differs in every team
- Finding every private detail. The tool says that it can miss some

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| Is one report one bug? | Yes. The steps are the rows |
| Does the tool ask how bad the bug is? | No. Teams have their own words for it, and the person who reports it often can't know |
| What about private details? | Email addresses, card numbers and passwords are flagged and never repeated on the page as a finding. A reason closes it, because a made-up address is fine |
| Can a report with a private detail be copied? | Yes, with a warning above it. The tool can be wrong, and blocking would be a dead end |
| Is a version always needed? | Yes. Someone who doesn't know it can write "I don't know" |
| What does "Copy report" give? | Markdown, with plain text beside it |
