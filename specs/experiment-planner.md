# Spec: Experiment planner

Tool id: `experiment-planner`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Works out how many people and how many days a test needs, before it starts. The tool's point of view: a test is worth it only when the result can change what you do. So it asks for the smallest change worth acting on, and what you will do for each result. It says so when a test would never finish.

It is for a test that compares two groups of the same size, and counts how many people in each do something.

## What the visitor can do

1. Create, rename, duplicate and delete plans.
2. Say what is tested, what is counted, and how many people do it now.
3. Say the smallest change worth acting on, how many people come, and how long the wait may be.
4. See how many people and days the test needs, and what other changes would need.
5. Write down what happens for each result, before anyone has seen one.
6. See at a glance which plans are ready and what each unready one is missing.
7. Export one plan or all of them.
8. Import plans from a CSV file or pasted text.
9. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:experiment-planner:v1`.

```
{
  "plans": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "idea": "string, up to 200 characters",
      "count": "string, up to 200 characters",
      "now": "string, up to 10 characters",
      "way": "up or down",
      "change": "string, up to 10 characters",
      "power": "80 or 90",
      "people": "string, up to 10 characters",
      "days": "string, up to 10 characters",
      "better": "string, up to 200 characters",
      "same": "string, up to 200 characters",
      "worse": "string, up to 200 characters",
      "watches": [
        {
          "id": "string, unique within the plan",
          "name": "string, up to 80 characters",
          "stop": "string, up to 200 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the array is display order. A plan holds up to 20 numbers to watch. Numbers are saved as they were typed, so a mistake can be seen and put right.

## Rules

### R1. Status of a plan

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | "What to test" is empty | "Say what to test" |
| 2 | "What you count" is empty | "Say what you count" |
| 3 | A number is filled in, but is not right (R7) | "Fix a number" |
| 4 | "Now" is empty | "Say where you are now" |
| 5 | "Smallest change worth acting on" is empty | "Say what change is worth it" |
| 6 | "People a day" is empty | "Say how many people come" |
| 7 | "Days you can wait" is empty | "Say how long you can wait" |
| 8 | The test needs more days than that (R8) | "It would never finish" |
| 9 | One of the three results has nothing to do | "Say what you will do" |
| 10 | All three results say the same | "Skip the test" |
| 11 | A number to watch has no name, or no "Stop when" | "Say when to stop" |
| 12 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within "Fix a number" the order is: now, the change, the people, the days. Within "Say what you will do" it is: better, no clear difference, worse. "Skip the test" goes to "If there is no clear difference". Two texts are the same apart from letter case, spaces and a period at the end.

### R2. Title

New plans are added at the top of the list, titled "Untitled plan". A title can't be empty: clearing it gives "Untitled plan" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the plan is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Say what to test | What will one group see that the other does not? | Go to what to test |
| Say what you count | What will people do when it works? Choose one thing. | Go to what you count |
| Fix a number | "about 10" isn't a percentage. Write it like 10 or 2.5. | Go to now |
|  | 0 percent won't work. It has to be more than 0 and less than 100. | Go to now |
|  | "a lot" isn't a percentage. Write it like 10 or 2.5. | Go to the change |
|  | A change of 0 isn't a change. | Go to the change |
|  | From 95 it can't go up by 10. It has to stay under 100. | Go to the change |
|  | From 5 it can't go down by 10. It has to stay above 0. | Go to the change |
|  | "many" isn't a number of people. Write it like 500 or 1500. | Go to the people |
|  | That is more than 100,000,000 people a day. | Go to the people |
|  | "a month" isn't a number of days. Write it like 28. | Go to the days |
|  | That is more than 1,000 days. Nobody waits that long. | Go to the days |
| Say where you are now | How many people out of 100 do it now? | Go to now |
| Say what change is worth it | What is the smallest change that you would act on? | Go to the change |
| Say how many people come | How many people a day can be in the test? | Go to the people |
| Say how long you can wait | How many days can you wait for an answer? | Go to the days |
| It would never finish | This takes 154 days, but you can only wait 28. In that time, you can only see a change of 5 or more. | Go to the change |
|  | This takes 154 days, but you can only wait 5. A test takes at least one full week. | Go to the days |
|  | This takes 7,686 days, but you can only wait 7. No change is large enough to see in that time. | Go to the people |
| Say what you will do | What will you do if it is better? | Go to that result |
|  | What will you do if there is no clear difference? | Go to that result |
|  | What will you do if it is worse? | Go to that result |
| Skip the test | You would do the same thing no matter what. Do it now, or change what you will do. | Go to that result |
| Say when to stop | Number to watch 1 has no name. What must not get worse? | Go to number to watch 1 |
|  | When is "Returns" so bad that you stop? | Go to number to watch 1 |

### R4. Counts

The bottom bar shows, for the open plan: the people in each group and the days that the test needs, and the number of numbers to watch, such as "3,841 in each group", "28 days" and "1 to watch". Before they can be worked out, the first two are left out.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The numbers

| Field | Meaning |
|---|---|
| Now | How many people out of 100 do it now. More than 0 and less than 100 |
| It should go | "Up" or "Down". A new plan has "Up" |
| Smallest change worth acting on | In points: from 10 to 12 percent is a change of 2. More than 0, and the result has to stay above 0 and under 100 |
| How sure you want to be | "80 percent" or "90 percent": the chance that the test finds that change when it is really there. A new plan has "80 percent" |
| People a day | New people who can be in the test on one day, both groups together. Someone who comes back counts once. A whole number from 1 to 100,000,000 |
| Days you can wait | A whole number from 1 to 1,000 |

- A percentage is written with digits, and at most two after a period, such as 2.5. "2,5" is no percentage. One "%" or "percent" at the end is fine, and so are spaces around it. With more digits it says: "2.555" has too many digits. Use two after the period, such as 2.55.
- A whole number has no comma: 1500, and not 1,500.
- A problem with a field shows under it once the visitor leaves the field, in the words of the callout.
- The hint under the change says: "In percentage points. From 10 to 12 percent is 2."

### R8. How many people

The number of people in each group, for a test that looks both ways (up and down), with a chance of 5 percent of seeing a difference that is not there:

n = ( z1 × √(2 × m × (1 − m)) + z2 × √(a × (1 − a) + b × (1 − b)) )² ÷ (a − b)²

- a is "Now" and b is what it becomes, both as a part of 1. m is the middle of the two. z1 is 1.959964. z2 is 0.841621 for 80 percent and 1.281552 for 90 percent.
- n is rounded up to a whole person.
- The test needs 2 × n people. The days are that number divided by "People a day", rounded up, and then rounded up to whole weeks, because Mondays differ from Sundays. So it is 7 days at least.

This is the usual formula for comparing two shares (Fleiss, Tytun and Ury, 1980, without a correction for continuity). It gives the published values:

| Now | Becomes | How sure | In each group | Source |
|---|---|---|---|---|
| 50 | 75 | 90 percent | 77 | The manual of R, power.prop.test: n = 76.7 |
| 30 | 15 | 80 percent | 121 | UCLA, Two Independent Proportions Power Analysis: 242 in all |

Worked out with the same formula, and there for the tests: from 10 to 12 with 80 percent is 3,841, from 10 to 15 is 686, and from 20 to 25 is 1,094.

### R9. What it takes

When the numbers are right, "What it takes" is a table with a row for the change that was chosen, and rows for others, from small to large: "Change", "From and to", "In each group" and "Days".

- The others are half the change, twice the change and three times the change, as long as the result stays above 0 and under 100. They are rounded to two digits after the period.
- The chosen one has ", yours" after it.
- When the days are more than the visitor can wait, "Days" says "154, too long", as a warning.
- Under it: "Two groups of the same size. Full weeks, so that every day of the week counts the same. There is a 5 percent chance of seeing a difference that isn't there."
- When the test needs more than 56 days, a line says: "Over more than 8 weeks, many people come back on another device and see both versions. Trust the result less."
- When the chosen change needs fewer than 30 people in each group, a line says: "These are very few people. With fewer than 30 in each group, one person more or less can change the result."
- "Copy table" copies it as Markdown.

### R10. When it would never finish

When the days are more than "Days you can wait", the callout names the smallest change that can be seen in time. It is worked out in the same direction, in steps of 0.1 point, and is the smallest one whose days fit. When 0.1 fits already, or no step of 0.1 does, it is worked out in steps of 0.01.

- When less than a week can be waited, it says that a test takes at least a whole week.
- When no change fits, it says so.

### R11. What you will do

Three fields: "If it is better", "If there is no clear difference" and "If it is worse". The hint says: "Write it down now. Once the result is in, everyone finds a reason for what they already wanted."

- "No clear difference" is how most tests end, so it can't be left out.
- Better means a change in the direction that was chosen.

### R12. Numbers to watch

Each one has "Number to watch" and "Stop when", such as "Returns" and "More than 8 out of 100 orders". None is needed. The hint says: "What could get worse while the other number gets better?"

### R13. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R14. Sample plans

- A "See it with sample plans" button on the empty state opens `/tools/experiment-planner/sample`: the same tool with 13 invented plans, some ready and some with something missing.
- A line at the top of that page says "These are sample plans. Change anything you like. Your own plans are kept separately.", with a "Go to your own plans" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's plans.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample plans" puts them all back.

## Import

### R15. Import

- An "Import plans" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a plan already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each plan found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 plans" (the real number).
- CSV: column names may be in any order and any letter case. Required column: plan. Ignored, because the tool works them out: in each group, days it takes and missing.
- Rows with the same "plan number" belong together. Without that column, neighboring rows with the same title become one plan.
- Rows without a number to watch give a plan without them.
- "It should go" may be Up or Down in any letter case. An empty one is Up. "How sure" may be "80 percent", "80%" or 80, and an empty one is 80 percent.
- A number with a mistake in it is taken over as it is, and the status names it.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new plan. Code block marks around the text are ignored. Text that is not part of a plan is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That plan is listed as not imported, with the part that is too long. So is one with more numbers to watch than fit.
- Imported plans get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported plan is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R16. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to plan a test with two groups the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a test plan." | Downloads `plan-experiment.zip` |

- Both come from one file, `src/tools/experiment-planner/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `plan-experiment/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open plan | The layout below |
| Download CSV | All plans | `test-plans.csv`. One row for each number to watch, and one for a plan without any. Columns: plan, what to test, what you count, now, it should go, change, how sure, people a day, days you can wait, if better, if no difference, if worse, row, number to watch, stop when, in each group, days it takes, missing, plan number |
| Download backup | All plans | The saved JSON, as a file |
| Restore backup | All plans | Reads a backup file. Asks before replacing existing work |

"in each group" and "days it takes" are whole numbers without commas, or empty when they can't be worked out. "missing" is the status of the plan, or empty when it is Ready.

```
## Shorter order form

- **What to test:** An order form without the phone number
- **What you count:** Visitors who finish their order
- **Now:** 10
- **It should go:** Up
- **Change:** 2
- **How sure:** 80 percent
- **People a day:** 600
- **Days you can wait:** 28
- **If better:** Everyone gets the short form
- **If no difference:** We keep the long form, and look at the delivery costs
- **If worse:** We keep the long form, and ask five people why
- **In each group:** 3841
- **Days it takes:** 14

| Number to watch | Stop when |
| --- | --- |
| Failed deliveries | More than 3 out of 100 orders |
```

An unfinished plan exports too. Fields without text are left out. An empty one says "No numbers to watch yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your plans" with a New plan button, and the editor.

- **Empty state:** "Is this test worth it?", then "Say what you want to try, and the smallest change you would act on. The tool works out how many people and days it takes, and tells you if it would never finish.", with "Start your first plan", "See it with sample plans", "Import plans" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, the fields under "The test", those under "The numbers", then "What it takes", the fields under "What you will do", the numbers to watch with "Add a number to watch" and "Add several at once", then "Duplicate plan", "Delete plan" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a plan shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the plan open, and a new visit starts at the list.

## Acceptance criteria

### Plans

- **AC-1 (allows)** Given no plans, when I choose "Start your first plan", then a new plan called "Untitled plan" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a plan, when I choose "New plan", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a plan, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a plan, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled plan" again.
- **AC-6 (allows)** Given a plan, when I choose "Add a number to watch", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a plan with three numbers to watch, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a plan with 20 numbers to watch, then no more can be added, and the tool says so.

### The numbers

- **AC-11 (refuses)** Given "about 10", 0 or 100 under "Now", then the status is "Fix a number" and the callout says why.
- **AC-12 (refuses)** Given now 95 and a change of 10 up, then the status is "Fix a number". Given "Down", then it is not.
- **AC-13 (allows)** Given "2.5%" under the change, then it is read as 2.5.
- **AC-14 (refuses)** Given a mistake in a field, when I leave the field, then the problem shows under it.

### What it takes

- **AC-15 (allows)** Given now 50, up by 25 and 90 percent sure, then it takes 77 people in each group, as in the manual of R.
- **AC-16 (allows)** Given now 30, down by 15 and 80 percent sure, then it takes 121 people in each group, as in the example of UCLA.
- **AC-17 (allows)** Given now 10, up by 2 and 600 people a day, then it takes 3,841 people in each group and 14 days.
- **AC-18 (allows)** Given those numbers, then the table shows what a change of 1, 2, 4 and 6 takes, and marks mine.
- **AC-19 (edge)** Given a test that needs 9 weeks, then a line says to trust it less.
- **AC-20 (allows)** Given the table, when I choose "Copy table", then the clipboard holds it as a Markdown table.

### When it would never finish

- **AC-21 (refuses)** Given a test that needs more days than I can wait, then the status is "It would never finish", and the callout names the smallest change that fits.
- **AC-22 (allows)** Given that change instead of mine, then the status is no longer "It would never finish".
- **AC-23 (edge)** Given 5 days to wait, then the callout says that a test takes at least a whole week.
- **AC-24 (edge)** Given 1 person a day and 7 days, then the callout says that no change is large enough.

### What you will do

- **AC-25 (refuses)** Given nothing under "If there is no clear difference", then the status is "Say what you will do" and the callout goes there.
- **AC-26 (refuses)** Given the same text for all three results, then the status is "Skip the test".
- **AC-27 (refuses)** Given a number to watch without "Stop when", then the status is "Say when to stop".
- **AC-28 (allows)** Given everything is filled in and the test fits, then the status is "Ready" and no callout shows.

### Saving

- **AC-29 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same plan is open.
- **AC-30 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-31 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-32 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-33 (allows)** Given a Ready plan, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-34 (allows)** Given plans with and without numbers to watch, when I download CSV, then it has the columns in the listed order, one row for each number to watch, and one row for a plan without any.
- **AC-35 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-36 (refuses)** Given existing plans, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-37 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-38 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two plans with the same title.
- **AC-39 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that plan, and adding it gives the same work.
- **AC-40 (refuses)** Given I have two plans, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-41 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-42 (refuses)** Given a CSV with no "plan" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-43 (edge)** Given a file with one good plan and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-44 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-45 (refuses)** Given a CSV with text after the last column, then that plan is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-46 (refuses)** Given pasted text with a note after the numbers to watch, when I preview it, then the note is named and is not in any field.
- **AC-47 (refuses)** Given I have just imported three plans and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-48 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-49 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-50 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready plan with no errors.
- **AC-51 (refuses)** Given `SKILL.md`, then it says never to guess how many people do it now, to work the sample size out with the formula and say so when it can't, and to ask what happens for each result before the test starts, and to ask for notes without names.
- **AC-52 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-53 (allows)** Given the row is open, when I choose "Download skill", then I get `plan-experiment.zip`, which holds only `plan-experiment/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-54 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-55 (allows)** Given only a keyboard, then I can make a plan, copy it, delete it and bring it back.
- **AC-56 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a plan, then the page does not scroll sideways.

### Sample plans

- **AC-57 (allows)** Given no plans, when I choose "See it with sample plans", then the tool opens with 13 sample plans, some "Ready" and some not, and every status is there.
- **AC-58 (refuses)** Given I have plans of my own, when I change or delete a sample, then my own plans are unchanged, and "Go to your own plans" shows them.

## Out of scope

- Sending plans to another tool, or importing another tool's files
- Any AI on the site
- More than two groups, or groups of different sizes
- Averages, such as the amount of an order. Count how many people do something
- Working out if a finished test has a winner
- Looking at the result every day and stopping early. The numbers don't allow it
- Dividing people into groups

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| Which formula? | The usual one for two shares, checked against the manual of R and an example of UCLA. Other calculators differ by a few percent, because some round or correct differently |
| Is the change in points or in percent of now? | In points. "10 percent better" is read in two ways, and points in only one |
| How sure? | 80 percent, or 90 for a decision that is hard to undo. The chance of a difference that is not there is 5 percent, and can't be changed |
| Why whole weeks? | People on a Monday differ from people on a Sunday |
| When is a test too long? | When the visitor says so. Above 8 weeks there is also a warning |
| What if every result leads to the same? | Then the status is "Skip the test". When only "worse" differs, the test can be worth it, to see that nothing gets worse |
| Must there be a number to watch? | No. But one that is there needs a point to stop at |
| Does it say if a test has a winner? | No. The plan is about before the test |
