# Spec: Business case

Tool id: `business-case`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Puts a low, a likely and a high number on what a plan costs and brings, and shows when it pays back. The tool's point of view: every number is a guess with a source, and one guess usually decides the answer. It names that one. It always compares with doing nothing, because that has a price too.

## What the visitor can do

1. Create, rename, duplicate and delete cases.
2. List what it costs and what it brings, each with a low, a likely and a high number and its source.
3. Say what happens if nobody does anything, and what that costs.
4. See the worst, the likely and the best result, and when each pays back.
5. See which single guess changes the answer most.
6. See at a glance which cases are ready and what each unready one is missing.
7. Export one case or all of them.
8. Import cases from a CSV file or pasted text.
9. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:business-case:v1`.

```
{
  "cases": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "what": "string, up to 200 characters",
      "nothing": "string, up to 200 characters",
      "years": "1, 2, 3 or 5",
      "months": "string, up to 10 characters",
      "reason": "string, up to 200 characters",
      "amounts": [
        {
          "id": "string, unique within the case",
          "name": "string, up to 80 characters",
          "kind": "cost, gain or nothing",
          "when": "once, month or year",
          "low": "string, up to 15 characters",
          "likely": "string, up to 15 characters",
          "high": "string, up to 15 characters",
          "source": "string, up to 200 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the array is display order. A case holds up to 50 amounts. Numbers are saved as they were typed, so a mistake can be seen and put right.

## Rules

### R1. Status of a case

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | "What you want to do" is empty | "Say what you want to do" |
| 2 | "If you do nothing" is empty | "Say what doing nothing means" |
| 3 | There are no amounts | "Add an amount" |
| 4 | An amount has no name | "Name every amount" |
| 5 | There is no amount of the kind Cost | "Add a cost" |
| 6 | There is no amount of the kind Benefit or Cost of doing nothing | "Add a benefit" |
| 7 | "Months until it works", or a low, likely or high number, is empty or not right (R7, R8) | "Fix a number" |
| 8 | Low is more than likely, or likely is more than high | "Put them in order" |
| 9 | Low and high are the same in every amount | "Give a range" |
| 10 | An amount has no source | "Say where it comes from" |
| 11 | The likely result does not pay back (R9), and "Another reason to do it" is empty | "It does not pay back" |
| 12 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status the first amount counts, and within an amount low comes before likely and likely before high. "Fix a number" starts with the months. "Add a cost" adds an amount with the kind Cost, and "Add a benefit" one with the kind Benefit.

### R2. Title

New cases are added at the top of the list, titled "Untitled case". A title can't be empty: clearing it gives "Untitled case" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the case is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Say what you want to do | What do you want to do? One line is enough. | Go to what you want |
| Say what doing nothing means | What happens if nobody does anything? | Go to doing nothing |
| Add an amount | What will it cost? | Add an amount |
| Name every amount | Amount 2 has no name. What is it for? | Go to amount 2 |
| Add a cost | Nothing costs money yet. What will it cost? | Add an amount |
| Add a benefit | What does it bring in, or what does doing nothing cost? | Add an amount |
| Fix a number | How many months until it works? Write 0 if it works right away. | Go to the months |
|  | "soon" isn't a number of months. Write it like 6. | Go to the months |
|  | It works after 36 months, but you only look 3 years ahead. You would get nothing back. | Go to the months |
|  | "License" has no low number. What is the least it could be? | Go to amount 2 |
|  | "License" has no likely number. What do you expect? | Go to amount 2 |
|  | "License" has no high number. What is the most it could be? | Go to amount 2 |
|  | "18,00" isn't an amount. Write it like 1500 or 12.50. | Go to amount 2 |
| | "1000000000" is too large. Leave out three zeros in every amount. | Go to amount 2 |
| | "12.555" has too many digits. Use up to two after the decimal point, such as 12.50. | Go to amount 2 |
| Put them in order | In "License", the low number is higher than the likely one. | Go to amount 2 |
|  | In "License", the likely number is higher than the high one. | Go to amount 2 |
| Give a range | Every amount is exact. Which one are you least sure of? | Go to amount 1 |
| Say where it comes from | Where does "License" come from? A guess is fine, as long as you say whose it is. | Go to amount 2 |
| It does not pay back | In the likely case, it doesn't pay back in 3 years. Is there another reason to do it? | Go to the reason |

### R4. Counts

The bottom bar shows, for the open case: the number of costs, of benefits, and of costs of doing nothing, such as "3 costs", "2 benefits" and "1 of doing nothing". One is written as "1 cost" and "1 benefit".

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The plan

| Field | Meaning |
|---|---|
| What you want to do | One line |
| If you do nothing | What happens then, in words. "Nothing changes" is an answer |
| Look ahead | "1 year", "2 years", "3 years" or "5 years". A new case has "3 years" |
| Months until it works | A whole number from 0, and fewer than the months looked ahead |
| Another reason to do it | Optional, such as a law. Under "Does it pay back?" |

- A problem with the months shows under the field once the visitor leaves it, in the words of the callout.

### R8. Amounts

Each amount has "Amount", "Kind", "When", "Low", "Likely", "High" and "Source".

- "Kind" is "Cost", "Benefit" or "Cost of doing nothing". A new row has "Cost". The last one is what you pay as long as nobody does anything, such as a fine or an old contract.
- "When" is "Once", "Each month" or "Each year". A new row has "Once".
- A number is 0 or more, with at most two digits after a period, and at most 999999999.99. Commas can stand between groups of three, such as 18,000 and 1,250,000. "18,00" is no number. An amount stays as it was typed, also in every export. Spaces around it don't matter.
- "Source" is where the numbers come from, such as "Quote from May 3" or "The front desk's guess".
- The hint under the heading says: "Use one currency. Low and high are the numbers you would be surprised to go below or above."

### R9. Working it out

Months are numbered from 1 to the last one looked ahead. "It works" from the month after "Months until it works".

| Kind and when | When it counts |
|---|---|
| Cost, once | At the start, before month 1 |
| Cost, each month or each year | From the month in which it works. A twelfth of a year each month |
| Benefit, once | In the first month in which it works |
| Benefit, each month or each year | From the month in which it works. A twelfth of a year each month |
| Cost of doing nothing, once | If you do nothing: in the first month in which the plan would work. If you do it: never |
| Cost of doing nothing, each month or each year | If you do nothing: every month. If you do it: every month until it works |

- **If you do it** is all benefits, less all costs, less the cost of doing nothing until it works.
- **If you do nothing** is only the cost of doing nothing, below zero.
- **Difference** is the first less the second.
- **It pays back** after the first month from which the difference so far is zero or more, and stays so until the end. When that is so from the start, it is "Right away". When it is never so, it is "Not in 3 years".
- Money later counts the same as money now. Taxes are left out.

### R10. The result

When every number is right and in order, "Does it pay back?" is a table with three rows: "Case", "If you do it", "If you do nothing", "Difference" and "Pays back after".

| Case | Costs | Benefits and the cost of doing nothing |
|---|---|---|
| Worst | High | Low |
| Likely | Likely | Likely |
| Best | Low | High |

- Amounts are rounded to whole numbers, and halves away from zero, with commas, such as 12,500 and -3,000. "Pays back after" is such as "1 month" or "14 months".
- A difference below zero shows as a warning.
- "Copy table" copies it as Markdown.
- Under it: "Compared with doing nothing, over 3 years. Money later counts the same as money now."
- It shows as soon as there is one amount and all numbers are right, also when a cost, a benefit or a source is still missing.

### R11. Which guess matters most

Under it, "Which guess matters most?" lists the amounts whose low and high differ, with the one that changes the likely difference most on top, and at most 5: "Amount", "If it is low", "If it is high" and "Difference". The first two are the difference when only that amount changes and all others stay likely. "Difference" is how far they are apart.

- A guess decides when its low and its high make the difference go from below zero to zero or more, or back. With one of them a line says: "\"New customers\" alone decides if this pays back. Look into that one first." With more it says: "Each of these can decide if this pays back: \"Building it\", \"New customers\". Look into those first.", also for one that is not in the table. With none it says: "Look into \"New customers\" first. It changes the answer most."
- Two amounts that change it as much stay in the order of the case.
- Without an amount that has a range it does not show.

### R12. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R13. Sample cases

- A "See it with sample cases" button on the empty state opens `/tools/business-case/sample`: the same tool with 14 invented cases, some ready and some with something missing.
- A line at the top of that page says "These are sample cases. Change anything you like. Your own cases are kept separately.", with a "Go to your own cases" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's cases.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample cases" puts them all back.

## Import

### R14. Import

- An "Import cases" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a case already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each case found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 cases" (the real number).
- CSV: column names may be in any order and any letter case. Required column: case. Ignored, because the tool works them out: worst difference, likely difference, best difference, pays back after and missing.
- Rows with the same "case number" belong together. Without that column, neighboring rows with the same title become one case.
- Rows without an amount give a case without amounts.
- "Look ahead" may be "3 years" or 3, and an empty one is 3 years. "Kind" may be Cost, Benefit or Cost of doing nothing, and an empty one is Cost. "When" may be Once, Each month or Each year, also "monthly", "yearly", "per month" and "per year", and an empty one is Once.
- A number with a mistake in it is taken over as it is, and the status names it.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new case. Code block marks around the text are ignored. Text that is not part of a case is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That case is listed as not imported, with the part that is too long. So is one with more amounts than fit.
- Imported cases get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported case is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R15. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to write a business case the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a business case." | Downloads `write-business-case.zip` |

- Both come from one file, `src/tools/business-case/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `write-business-case/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open case | The layout below |
| Download CSV | All cases | `business-cases.csv`. One row for each amount, and one for a case without any. Columns: case, what you want, if you do nothing, look ahead, months until it works, another reason, row, amount, kind, when, low, likely, high, source, worst difference, likely difference, best difference, pays back after, missing, case number |
| Download backup | All cases | The saved JSON, as a file |
| Restore backup | All cases | Reads a backup file. Asks before replacing existing work |

The three differences are whole numbers without commas, or empty when they can't be worked out. "pays back after" is for the likely case, such as "14 months". "missing" is the status of the case, or empty when it is Ready.

```
## Online booking for the clinic

- **What you want:** Patients book their own appointment online
- **If you do nothing:** The front desk keeps answering 90 calls a day
- **Look ahead:** 3 years
- **Months until it works:** 4
- **Worst difference:** -400
- **Likely difference:** 25200
- **Best difference:** 45200
- **Pays back after:** 18 months

| Amount | Kind | When | Low | Likely | High | Source |
| --- | --- | --- | --- | --- | --- | --- |
| Building it | Cost | Once | 14000 | 18000 | 26000 | Quote from May 3 |
| License | Cost | Each month | 150 | 150 | 200 | Price list |
| Hours at the front desk | Benefit | Each month | 700 | 1100 | 1500 | Counted for two weeks in April |
| Phone contract | Cost of doing nothing | Each month | 300 | 400 | 500 | March invoice |
```

An unfinished case exports too. Fields without text are left out. An empty one says "No amounts yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your cases" with a New case button, and the editor.

- **Empty state:** "What does doing nothing cost?", then "Give a low, a likely and a high number for what a plan costs and what it brings in. The tool shows when it pays back, and which guess changes the answer most.", with "Start your first case", "See it with sample cases", "Import cases" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, the fields under "The plan", the amounts with "Add an amount" and "Add several at once", then "Does it pay back?", "Which guess matters most?" and "Another reason to do it", then "Duplicate case", "Delete case" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a case shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the case open, and a new visit starts at the list.

## Acceptance criteria

### Cases

- **AC-1 (allows)** Given no cases, when I choose "Start your first case", then a new case called "Untitled case" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a case, when I choose "New case", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a case, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a case, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled case" again.
- **AC-6 (allows)** Given a case, when I choose "Add an amount", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a case with three amounts, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a case with 50 amounts, then no more can be added, and the tool says so.

### The plan

- **AC-11 (refuses)** Given nothing under "If you do nothing", then the status is "Say what doing nothing means".
- **AC-12 (refuses)** Given "soon" under "Months until it works", when I leave the field, then the problem shows under it.
- **AC-13 (refuses)** Given 12 months until it works and 1 year ahead, then the status is "Fix a number".

### Amounts

- **AC-14 (refuses)** Given an amount without a likely number, then the status is "Fix a number" and the callout goes to that number.
- **AC-58 (allows)** Given the amounts 18,000 and 1,250,000, then they count as 18000 and 1250000, and come back from a CSV as they were typed. Given 18,00, then the status is "Fix a number".
- **AC-15 (refuses)** Given a low number above the likely one, then the status is "Put them in order".
- **AC-16 (refuses)** Given amounts of which low and high are all the same, then the status is "Give a range".
- **AC-17 (refuses)** Given an amount without a source, then the status is "Say where it comes from".
- **AC-18 (refuses)** Given only costs, then the status is "Add a benefit", and its button adds an amount with the kind Benefit.

### The result

- **AC-19 (allows)** Given a cost of 1000 once and a benefit of 100 each month that works at once, then the likely case over 1 year is 200, and pays back after 10 months.
- **AC-20 (allows)** Given the same plan that works after 2 months, then the likely difference is 0, and it pays back after 12 months.
- **AC-21 (allows)** Given a cost of doing nothing of 50 each month, then "If you do nothing" is -600 over 1 year, and the difference counts it as money that is saved.
- **AC-22 (allows)** Given low and high numbers, then the worst case takes the high costs and the low benefits, and the best case the other way around.
- **AC-23 (refuses)** Given a likely case that never pays back, then the status is "It does not pay back". Given another reason, then it is "Ready".
- **AC-24 (allows)** Given the table, when I choose "Copy table", then the clipboard holds it as a Markdown table.

### Which guess matters most

- **AC-25 (allows)** Given two amounts with a range, then the one that changes the difference most is on top, and a line names it.
- **AC-26 (allows)** Given one amount that turns the result from below zero to above it, then the line says that it alone decides.
- **AC-27 (edge)** Given an amount for each month with a small range and one for once with a large range, then what they change over the whole time counts, and not the range that was typed.

### Saving

- **AC-28 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same case is open.
- **AC-29 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-30 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-31 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-32 (allows)** Given a Ready case, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-33 (allows)** Given cases with and without amounts, when I download CSV, then it has the columns in the listed order, one row for each amount, and one row for a case without any.
- **AC-34 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-35 (refuses)** Given existing cases, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-36 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-37 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two cases with the same title.
- **AC-38 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that case, and adding it gives the same work.
- **AC-39 (refuses)** Given I have two cases, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-40 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-41 (refuses)** Given a CSV with no "case" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-42 (edge)** Given a file with one good case and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-43 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-44 (refuses)** Given a CSV with text after the last column, then that case is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-45 (refuses)** Given pasted text with a note after the amounts, when I preview it, then the note is named and is not in any field.
- **AC-46 (refuses)** Given I have just imported three cases and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-47 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-48 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-49 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready case with no errors.
- **AC-50 (refuses)** Given `SKILL.md`, then it says never to make up a number, to ask for a low, a likely and a high one with its source, and to ask what doing nothing costs, and to ask for notes without names.
- **AC-51 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-52 (allows)** Given the row is open, when I choose "Download skill", then I get `write-business-case.zip`, which holds only `write-business-case/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-53 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-54 (allows)** Given only a keyboard, then I can make a case, copy it, delete it and bring it back.
- **AC-55 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a case, then the page does not scroll sideways.

### Sample cases

- **AC-56 (allows)** Given no cases, when I choose "See it with sample cases", then the tool opens with 14 sample cases, some "Ready" and some not, and every status is there.
- **AC-57 (refuses)** Given I have cases of my own, when I change or delete a sample, then my own cases are unchanged, and "Go to your own cases" shows them.

## Out of scope

- Sending cases to another tool, or importing another tool's files
- Any AI on the site
- Interest, inflation and taxes
- Amounts that grow or shrink over time. Use two cases
- Comparing two plans. Make a case for each
- Working out how likely the worst and the best case are
- More than one currency

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| What are the worst and the best case? | All costs high and all benefits low, and the other way around. Real life is mostly in between, but nobody can say afterwards that it was not in there |
| Does money later count less? | No. For a few years it changes little, and a rate is one more guess that nobody can explain |
| How does it compare with doing nothing? | Doing nothing has its own column, always. Its cost is a kind of amount |
| When do costs for each month start? | When it works. What is paid while it is being built goes in as "Once" |
| Must every amount have a range? | No. A price can be fixed. But a case in which nothing is a guess is hard to believe, so at least one has to have it |
| Is a plan that does not pay back refused? | No. A law can be reason enough. The tool asks for that reason |
| Which guess matters most? | The one that changes the likely difference most when only that one goes from low to high |
| Is there a field for the currency? | No. The title or the plan can say it |
| Can an amount have commas? | Yes, between groups of three, such as 18,000. "18,00" is refused, because it can mean 18 or 1800 |
