# Spec: UAT planner

Tool id: `uat-planner`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Plans user acceptance testing (UAT): who tries what, when, with which data, and who says yes. The tool's point of view: the people who will use it have to try it, nobody signs off on their own work, everybody knows beforehand when it is good enough, and a plan that doesn't fit in the days is not a plan.

## What the visitor can do

1. Create, rename, duplicate and delete test plans.
2. List what gets tested, each with who tests it, when and with which data.
3. Say how many tests there are and how long one takes, and see whether that fits in the time.
4. Say when you are done, and who signs off.
5. See an area that no real user will test, and a tester who helped build it.
6. Keep something that was flagged, with a reason.
7. Copy the plan, with a list for each tester.
8. See at a glance which test plans are ready and what each unready one is missing.
9. Export one test plan or all of them.
10. Import test plans from a CSV file or pasted text.
11. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:uat-planner:v1`.

```
{
  "plans": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "days": "string, up to 6 characters",
      "hours": "string, up to 6 characters",
      "done": "string, up to 200 characters",
      "signer": "string, up to 80 characters",
      "tight": "string, up to 200 characters",
      "areas": [
        {
          "id": "string, unique within the test plan",
          "area": "string, up to 80 characters",
          "who": "string, up to 80 characters",
          "link": "empty, user, built or other",
          "day": "string, up to 80 characters",
          "data": "string, up to 200 characters",
          "tests": "string, up to 6 characters",
          "minutes": "string, up to 6 characters",
          "keep": "string, up to 200 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the array is display order. A test plan holds up to 100 areas.

## Rules

### R1. Status of a test plan

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | There are no areas | "Add an area" |
| 2 | An area has nothing under "What gets tested" | "Name every area" |
| 3 | An area has nobody under "Who tests it" | "Say who tests it" |
| 4 | An area has nothing chosen under "Who the tester is" | "Say who the tester is" |
| 5 | The tester helped build it, and there is no reason to keep it | "Find another tester" |
| 6 | No real user tests the area (R8), and there is no reason to keep it | "Find a real user" |
| 7 | An area has nothing under "When" | "Say when" |
| 8 | An area has nothing under "Test data" | "Say which data" |
| 9 | "Tests" is not a whole number from 1 to 500 | "Say how many tests" |
| 10 | "Minutes for one test" is not a whole number from 1 to 480 | "Say how long a test takes" |
| 11 | "Test days" is not a whole number from 1 to 60 | "Say how many days" |
| 12 | "Hours a day" is not a number from 0.5 to 12 | "Say how many hours" |
| 13 | A tester has more to do than there is time for (R9), and there is no reason under "Why it still fits" | "Make it fit" |
| 14 | There is nothing under "When we are done" | "Say when you are done" |
| 15 | There is nobody under "Who signs off" | "Say who signs off" |
| 16 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, the first area with the problem counts.

### R2. Title

New test plans are added at the top of the list, titled "Untitled test plan". A title can't be empty: clearing it gives "Untitled test plan" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the test plan is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Add an area | What do people need to be able to do when this goes live? Start with the most important thing. | Add an area |
| Name every area | Area 2 has no name. What gets tested? | Go to area 2 |
| Say who tests it | Who tests "Refund an order"? | Go to area 2 |
| Say who the tester is | Will "Cashier" use this at work, or did they help build it? | Go to area 2 |
| Find another tester | "Developer" helped build "Refund an order". Who else can test it? | Go to area 2 |
| Find a real user | Nobody who will do "Refund an order" at work is testing it. Who can? | Go to area 2 |
| Say when | When does "Cashier" test "Refund an order"? | Go to area 2 |
| Say which data | What does "Cashier" need to test "Refund an order"? Think of accounts, orders and dates. | Go to area 2 |
| Say how many tests | How many tests are there for "Refund an order"? Use a whole number from 1 to 500. | Go to area 2 |
| Say how long a test takes | How many minutes does one test of "Refund an order" take? Use a whole number from 1 to 480. | Go to area 2 |
| Say how many days | How many days do you have for testing? Use a whole number from 1 to 60. | Go to "Test days" |
| Say how many hours | How many hours a day can one person test? Use a number from 0.5 to 12, such as 2. | Go to "Hours a day" |
| Make it fit | "Cashier" has 12 hours of tests, and 8 hours to do them. Cut some tests, add a tester or add days. If it does fit, say why under "Why it still fits". | Go to "Test days" |
| Say when you are done | What has to be true before this can go live? Decide that before you start testing. | Go to "When we are done" |
| Say who signs off | Who makes the final call to go live? Name one person or role. | Go to "Who signs off" |

### R4. Counts

The bottom bar shows, for the open test plan: the number of areas, how many testers there are ("3 testers"), and how many areas have something open ("2 to change"). Testers are the different texts under "Who tests it", apart from letter case and spaces. To change are the areas that would give the test plan one of the statuses 2 to 10, each counted once. One is written as "1 area" and "1 tester". A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The parts of a test plan

"About this test plan" has:

| Field | What it is for |
|---|---|
| Test days | How many days there are for testing. A whole number from 1 to 60 |
| Hours a day | How long one person can test on one of those days. From 0.5 to 12, with at most one digit after the point |
| When we are done | Such as "Every test is done, and no open problem stops a sale" |
| Who signs off | One person or role, such as "Store manager" |
| Why it still fits | Optional. For a plan that is too full |

Each area has:

| Column | What it is for |
|---|---|
| What gets tested | Something people do, such as "Refund an order" |
| Who tests it | A role, such as "Cashier" |
| Who the tester is | A dropdown with "Will use it at work", "Helped build it" and "Someone else". A new area has "Choose", and it can go back to that |
| When | Such as "Tuesday morning" or "Day 2". Any text |
| Test data | Such as "Ten orders from last week, two of them paid in cash" |
| Tests | How many there are |
| Minutes for one test | On average |
| Keep it because | A reason, for something that was flagged |

In a callout, a name is cut at 60 characters, with "..." behind it. Spaces around a number don't count.

### R8. Who tests it

An area is flagged when nobody who "Will use it at work" tests it, in that row or in another row with the same area. Names are the same apart from letter case and spaces. "Keep it because" closes it. There are two kinds:

1. The tester "Helped build it". They know how it should work, so they don't see what goes wrong.
2. The tester is "Someone else".

So a consultant or a developer can test an area when a cashier tests it too.

### R9. The time

For each tester, the tool adds up tests times minutes for one test, for all of their areas. The time they have is test days times hours a day. The same name in another letter case is one tester. When a role stands for more people, each one needs a name of its own, such as "Cashier 1", and the page says so.

- An area without a tester, or without good numbers, is left out of the sum.
- Each test counts once. Testing again after a fix comes on top, and the page says so.
- Hours are shown with at most one digit after the point, rounded up, so the time is never shown as less than it is. The check itself uses the exact minutes. When a tester has exactly the time they need, it fits.
- A reason under "Why it still fits" closes it, for all testers.
- The callout names the first tester who has too much, in the order of the table.

### R10. What was found

Under the table, "What was found" shows each area with a finding of R8, in the order of the table: its number, its name, and a line.

| Kind | Line |
|---|---|
| Helped build it | "Developer helped build it. Who else can test it?" |
| No real user | "No one who will use it at work is testing this." |

- With a reason, one more line says "Kept: " and the reason.
- When nothing is found, it says "Someone who will use it tests every area." While an area has nothing chosen under "Who the tester is", it says "Nothing found so far. Some areas don't say who the tester is."
- While no area has a name, or no area has something chosen under "Who the tester is", the part is not shown.
- There is no note about word lists under it, because this check goes by what is chosen.

### R11. The time for each tester

When there is a tester with good numbers, "The time" shows a table with a row for each tester, in the order of the table: "Tester", "Tests", "Time they need" and "Time they have", such as "Cashier", "24", "12 hours", "8 hours". The time they have is empty while "Test days" or "Hours a day" is not good. A tester with too much has the word "Too much" next to the time they need. Under it: "This counts each test once. Leave extra time to test again after a fix. If several people share a role, give each one a row and a name of their own, such as Cashier 1 and Cashier 2."

One hour is "1 hour".

### R12. The plan

When an area has a name, "The plan" shows what to send:

1. The title, then "When we are done" and "Who signs off", each on its own line.
2. For each tester, in the order of the table, their name as a heading and a point for each area: "Tuesday morning: Refund an order. 12 tests, about 15 minutes each. What you need: Ten orders from last week."
3. Areas without a tester come last, under "No tester yet".

- What is empty, or not a good number, is left out. One test is "1 test", and one minute "1 minute". A text without a ".", "?" or "!" at the end gets a ".".
- "Copy plan" copies it as Markdown. "Copy as plain text" copies it without marks.

### R13. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R14. Sample test plans

- A "See it with sample test plans" button on the empty state opens `/tools/uat-planner/sample`: the same tool with 19 invented test plans, some ready and some with something missing.
- A line at the top of that page says "These are sample test plans. Change anything you like. Your own test plans are kept separately.", with a "Go to your own test plans" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's test plans.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample test plans" puts them all back.

## Import

### R15. Import

- An "Import test plans" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a test plan already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each test plan found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 test plans" (the real number).
- CSV: column names may be in any order and any letter case. Required column: test plan. Ignored, because the tool works them out: found, missing.
- Rows with the same "test plan number" belong together. Without that column, neighboring rows with the same title become one test plan.
- Rows without any text for an area give an empty test plan. One with a number under "row" is an empty area.
- "who the tester is" is Will use it at work, Helped build it or Someone else in any letter case, or also user, built and other. Empty is not chosen yet. Anything else is a problem, and the message says what it can be.
- A number that is not good is imported as it is, and the tool then asks for it.
- The parts above the areas are on each row of the test plan in the CSV. They can't differ from row to row.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new test plan. Code block marks around the text are ignored. Text that is not part of a test plan is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That test plan is listed as not imported, with the part that is too long. So is one with more areas than fit.
- Imported test plans get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported test plan is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R16. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to plan user acceptance testing the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a test plan." | Downloads `plan-uat.zip` |

- Both come from one file, `src/tools/uat-planner/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `plan-uat/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open test plan | The layout below |
| Download CSV | All test plans | `test-plans.csv`. One row for each area, and one for a test plan without any. Columns: test plan, test days, hours a day, when we are done, who signs off, why it still fits, row, what gets tested, who tests it, who the tester is, when, test data, tests, minutes for one test, keep it because, found, missing, test plan number |
| Download backup | All test plans | The saved JSON, as a file |
| Restore backup | All test plans | Reads a backup file. Asks before replacing existing work |

"found" has `Helped build it` or `No real user`. "missing" is the status of the test plan, or empty when it is Ready.

"Copy as Markdown" is for keeping the work, and can be imported. "Copy plan" is for the testers.

```
## New checkout in the stores

- **Test days:** 4
- **Hours a day:** 2
- **When we are done:** Every test is done, and no open problem stops a sale
- **Who signs off:** Store manager

| What gets tested | Who tests it | Who the tester is | When | Test data | Tests | Minutes for one test | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Sell with cash and card | Cashier | Will use it at work | Monday and Tuesday | A test card, and $100 in coins and bills | 20 | 10 |  |  |
| Refund an order | Cashier | Will use it at work | Wednesday | Ten orders from last week | 12 | 15 |  |  |
| Close the day | Shift lead | Will use it at work | Thursday evening | A full day of test sales | 2 | 45 |  |  |
```

An unfinished test plan exports too. Fields without text are left out. Empty cells stay empty. An empty one says "No areas yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your test plans" with a New test plan button, and the editor.

- **Empty state:** "Who will try it before everyone has to use it?", then "Plan your user acceptance testing (UAT): what gets tested, by whom, when and with what data. The tool adds up the time. It flags areas no real user tests, testers who helped build it, and plans that need more time than you have.", with "Start your first test plan", "See it with sample test plans", "Import test plans" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, "About this test plan" with its fields, the table of areas with "Add an area" and "Add several at once", then "What was found", then "The time", then "The plan", then "Duplicate test plan", "Delete test plan" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a test plan shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the test plan open, and a new visit starts at the list.

## Acceptance criteria

### Test plans

- **AC-1 (allows)** Given no test plans, when I choose "Start your first test plan", then a new test plan called "Untitled test plan" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a test plan, when I choose "New test plan", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a test plan, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a test plan, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled test plan" again.
- **AC-6 (allows)** Given a test plan, when I choose "Add an area", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a test plan with three areas, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a test plan with 100 areas, then no more can be added, and the tool says so.

### Areas

- **AC-11 (refuses)** Given an area without a name, then the status is "Name every area". Given a name and no tester, then it is "Say who tests it".
- **AC-12 (refuses)** Given a tester and nothing chosen, then the status is "Say who the tester is", and the callout names the tester.
- **AC-13 (refuses)** Given a tester who helped build it, then the status is "Find another tester". Given a reason, then it no longer counts.
- **AC-14 (refuses)** Given an area that only someone else tests, then the status is "Find a real user".
- **AC-15 (edge)** Given the same area twice, once with someone else and once with someone who will use it at work, then neither is flagged.
- **AC-16 (refuses)** Given an area without a day, then the status is "Say when". Given a day and no data, then it is "Say which data".
- **AC-17 (refuses)** Given 0, 501, "ten" or 2.5 tests, then the status is "Say how many tests". Given good tests and 0 or 481 minutes, then it is "Say how long a test takes".

### The time

- **AC-18 (refuses)** Given 0 or 61 test days, then the status is "Say how many days". Given 13 hours a day, then it is "Say how many hours". Given 2.5, then it is fine.
- **AC-19 (refuses)** Given a tester with 12 hours of tests in two areas and 8 hours, then the status is "Make it fit" and the callout says both.
- **AC-20 (edge)** Given exactly as many hours as there are, then it fits. Given one test of 1 minute more, then it doesn't, and the page never shows the two as the same.
- **AC-21 (allows)** Given too much, when I say why it still fits, then the status goes on, and "The time" still says "Too much".
- **AC-22 (allows)** Given two testers, then "The time" has a row for each, with their tests, what they need and what they have.

### Done, and the plan

- **AC-23 (refuses)** Given no text under "When we are done", then the status is "Say when you are done". Given that and nobody who signs off, then it is "Say who signs off".
- **AC-24 (allows)** Given an area with a finding, then "What was found" has its number, its name and the line of R10, also with a reason.
- **AC-25 (allows)** Given every area has a real user, then the page says so.
- **AC-26 (allows)** Given areas for two testers, then the plan has each tester once, with their areas under it.
- **AC-27 (refuses)** Given empty parts, then the plan leaves them out, also the words around them. An area without a tester is under "No tester yet".
- **AC-28 (allows)** Given the plan, when I choose "Copy plan", then the clipboard holds it as Markdown, and "Copy as plain text" gives it without marks.
- **AC-29 (allows)** Given everything is filled in, then the status is "Ready", no callout shows, and the bottom bar shows "0 to change".

### Saving

- **AC-30 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same test plan is open.
- **AC-31 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-32 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-33 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-34 (allows)** Given a Ready test plan, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-35 (allows)** Given test plans with and without areas, when I download CSV, then it has the columns in the listed order, one row for each area, and one row for a test plan without any.
- **AC-36 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-37 (refuses)** Given existing test plans, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-38 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-39 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two test plans with the same title.
- **AC-40 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that test plan, and adding it gives the same work.
- **AC-41 (refuses)** Given I have two test plans, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-42 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-43 (refuses)** Given a CSV with no "test plan" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-44 (edge)** Given a file with one good test plan and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-45 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-46 (refuses)** Given a CSV with text after the last column, then that test plan is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-47 (refuses)** Given pasted text with a note after the areas, when I preview it, then the note is named and is not in any field.
- **AC-48 (refuses)** Given I have just imported three test plans and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-49 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-50 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-51 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready test plan with no errors.
- **AC-52 (refuses)** Given `SKILL.md`, then it says never to make up a tester, a number of tests or how long one takes, to ask who will use it at work, to use roles and not names of people, and to add up the time for each tester, and to ask for notes without names.
- **AC-53 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-54 (allows)** Given the row is open, when I choose "Download skill", then I get `plan-uat.zip`, which holds only `plan-uat/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-55 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-56 (allows)** Given only a keyboard, then I can make a test plan, copy it, delete it and bring it back.
- **AC-57 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a test plan, then the page does not scroll sideways.

### Sample test plans

- **AC-58 (allows)** Given no test plans, when I choose "See it with sample test plans", then the tool opens with 19 sample test plans, some "Ready" and some not, and every status is there.
- **AC-59 (refuses)** Given I have test plans of my own, when I change or delete a sample, then my own test plans are unchanged, and "Go to your own test plans" shows them.

## Out of scope

- Sending test plans to another tool, or importing another tool's files
- Any AI on the site
- Writing the tests. The test case generator does that
- Keeping track of which tests passed
- A calendar, dates that are checked, or invitations
- Bugs that are found. The bug report writer is for those

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| How does the tool know who built it? | The visitor says so for each area. It can't be read from a role |
| Must every area have a real user? | Yes, or a reason. Others can test it too |
| Is "When" a date? | No, any text. The number of days is what the sum needs |
| Is time for testing again in the sum? | No. Nobody knows how much it will be. The page says to leave room for it |
| Several people with one role? | Each one gets a row, such as "Cashier 1". A column with a number of people would be harder to explain |
| Why "test plan", and not "UAT plan"? | Shorter, and it reads better in a sentence. The name of the tool says UAT |
| May the person who signs off also test? | Yes. The tool says nothing about it |
