# Spec: Prioritization scorer

Tool id: `prioritization-scorer`
Status: approved 2026-12-23

## Purpose

Help someone put a list of options in order, and show why the order is what it is. The tool's point of view: a score without a reason is only an opinion with a number on it, so a ranking is not ready until every option says why it got its scores.

## What the visitor can do

1. Create, rename, duplicate and delete rankings. One ranking is one list of options that compete with each other.
2. Choose how to score: RICE, WSJF or MoSCoW.
3. List the options, one at a time or by pasting several at once.
4. Score each option and say why.
5. See the options in order, with how each score was worked out.
6. Export one ranking or all of them.
7. Import rankings from a CSV file or pasted text.
8. Copy instructions, or download a skill, that lets their own AI agent rank options the same way.

## Data

Saved under the key `aw:prioritization-scorer:v1`.

```
{
  "rankings": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "method": "rice, wsjf or moscow",
      "reachUnit": "string, up to 60",
      "mustReason": "string, up to 240",
      "options": [
        {
          "id": "string, unique",
          "name": "string, up to 120",
          "reach": "string, up to 20",
          "impact": "3, 2, 1, 0.5, 0.25 or empty",
          "confidence": "100, 80, 50 or empty",
          "effort": "string, up to 20",
          "value": "1, 2, 3, 5, 8, 13, 20 or empty",
          "urgency": "the same as value",
          "risk": "the same as value",
          "size": "the same as value",
          "group": "must, should, could, wont or empty",
          "work": "string, up to 20",
          "why": "string, up to 240"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

"effort" is the RICE effort and "work" is the MoSCoW effort. They are kept apart, because one is in person-months and the other can be in any unit. "reach", "effort" and "work" are what the visitor typed. The scores, the order, the gaps and the status are worked out and never saved.

## Rules

### R1. Status of a ranking

Worked out in this order. The first rule that matches wins. Only the chosen method counts.

| Order | Condition | Status shown |
|---|---|---|
| 1 | No options | "No options yet" |
| 2 | An option has no name | "Finish the options" |
| 3 | Only one option | "Add another option" |
| 4 | A number was typed that can't be used (R4) | "Fix a number" |
| 5 | An option misses a score that the method needs | "Score every option" |
| 6 | RICE, and it does not say what reach counts | "Say what reach counts" |
| 7 | WSJF, and one of its four scores has no 1 anywhere in the list | "Start each score at 1" |
| 8 | MoSCoW, and every option is in "Won't this time" | "Everything is left out" |
| 9 | MoSCoW, and the Musts take more than 60% of the effort with no reason given (R7) | "Too many Musts" |
| 10 | An option has no reason | "Score with no reason" |
| 11 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

### R2. Title

New rankings are added at the top of the list, titled "Untitled ranking", and keep that title until the visitor changes it. Clearing the title brings it back. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The method

- "Method" is a choice above the options: RICE, WSJF or MoSCoW. A new ranking starts with the one used last, or RICE.
- A line under it says what the method is for:

| Method | Line |
|---|---|
| RICE | "Best when you can count who each option reaches." |
| WSJF | "Best when waiting costs you something, and jobs differ in size." |
| MoSCoW | "Best when a date is fixed and something has to give." |

- Changing the method never deletes a score. The scores of the other methods are kept, and are there again when the visitor changes back. Names and reasons are shared by all three.

### R4. RICE

| Score | What the visitor gives | Shown as |
|---|---|---|
| Reach | A number, from 0. How many people or events, in one period | Typed |
| Impact | How much it does for each of them | "3 Massive", "2 High", "1 Medium", "0.5 Low", "0.25 Minimal" |
| Confidence | How sure the visitor is of the other scores | "100% High", "80% Medium", "50% Low" |
| Effort | A number over 0, in person-months | Typed |

- Score = reach x impact x confidence / effort.
- "Reach counts" is a field above the options, such as "customers per quarter". It is one field for the whole list, because reach can only be compared if every option counts the same thing over the same time.
- Numbers can have up to two decimals after a period, and go up to 1000000000. Anything else stays as typed, gives no score, and is named: "Type numbers without commas, such as 1000 or 1.5.", "Effort has to be more than 0.", "Reach can't be less than 0.", "Use up to two decimal places.", "Numbers can go up to 1000000000." or `"lots" is not a number.`

### R5. WSJF

| Score | Question it answers |
|---|---|
| Value | How much is it worth to users and the business? |
| Urgency | How much is lost by waiting? |
| Risk | How much does it lower a risk, or open up something new? |
| Job size | How big is it? |

- Each is chosen from 1, 2, 3, 5, 8, 13 and 20.
- Score = (value + urgency + risk) / job size.
- The numbers only compare the options in the list with each other. So each of the four needs at least one option with a 1: the smallest one. The others are scored against it.
- A line above the options says so: "Score one column at a time. Give the smallest a 1, then compare the rest with it."

### R6. The order

For RICE and WSJF, a table under the options, worked out from the scores. It cannot be typed in, and the options themselves never move while the visitor types.

| Column | What it shows |
|---|---|
| Rank | 1 for the highest score |
| Option | Its name |
| Score | The score |
| How | The sum, such as "1200 x 2 x 80% / 3" or "(8 + 5 + 1) / 3" |

- Scores are shown with one decimal, or two if they are under 1. A score of 0 shows as "0". One above 0 that would show as 0.00 says "under 0.01".
- Scores are compared exactly, not as shown. Two options share a rank only if their scores are exactly equal. The next rank is then skipped: 1, 2, 2, 4. Options that share a rank are in the order of the list.
- An option without a score comes after the others. Its Rank is empty, and How says what is missing, such as "Effort is missing", or which number can't be used, such as "Effort can't be used".
- An option without a name is called by its place in the list, such as "Option 3".
- The table is shown once there is at least one option with a name.

### R7. MoSCoW

| Group | What it means |
|---|---|
| Must | Without it, the rest is not worth delivering |
| Should | Important, but there is a way around it for now |
| Could | Good to have, and the first to go if time runs out |
| Won't this time | Agreed to be left out for now |

- Each option gets a group and an effort. Effort is a number over 0, in any unit, as long as it is the same for every option. This effort is separate from the one in RICE. An option in "Won't this time" needs no effort, and one typed there is kept but never counted or checked.
- The table from R6 shows the options by group, in the order above. Its columns are Group, Option, Effort and Share. Share is the option's part of all effort, in whole percents. MoSCoW does not order the options inside a group, so they are in the order of the list and have no rank.
- An option without a group comes last, and its Group says "No group yet". A needed effort that is empty says "No effort yet". One that can't be used stays as typed.
- Share, the totals and the 60% limit are worked out only once every option has a group, and every option outside "Won't this time" has an effort that can be used. Until then Share is empty.
- A line above the table then gives the total of each group, such as "Must 55%, Should 25%, Could 20%." It is not shown if every option is in "Won't this time".
- Percentages are rounded to whole ones. The total of the Musts is rounded up when it is over 60%, wherever it is shown, so it never says 60% when it is more.
- The Musts can take 60% of the effort. Exactly 60% is allowed. This leaves something to give up if the work takes longer than expected.
- Some lists really are mostly Musts, such as work the law requires. Over 60%, a "Why more than 60%" field appears above the options. With a reason in it, the limit no longer keeps the ranking from being Ready. The reason is kept if the share drops again, but the field is then hidden.

### R8. Reasons

Each option has a "Why these scores" field, such as "40 of 200 survey answers asked for it". It is needed for every option, also one in "Won't this time". The tool does not judge the reason.

### R9. Adding options

- "Add an option" adds an empty row to the end of the list and puts the cursor in its name.
- "Add several at once" opens a box to paste into, one option on each line. They go to the end of the list.
- A line copied from a spreadsheet can have the cells of the chosen method, in the order of the columns on screen. A line with one cell is only a name.
- The cells accept what Import accepts (R15).
- A ranking holds 200 options at most. A paste that would make more is refused, and at 200 "Add an option" is not available, with a line that says why.
- If any line can't be used, nothing is added and a message names the line and the reason. What was pasted stays in the box.
- "Undo" removes all the added options for 8 seconds. Undo goes away as soon as one of them is changed, so typed work is never lost.

### R10. The callout

The editor shows one callout, in the bottom bar, naming the single most important thing missing, in the order of R1, for the first option that has it. When the ranking is Ready the callout is not shown.

| Status | Example | Button |
|---|---|---|
| No options yet | "What are you choosing between?" | "Add an option" |
| Finish the options | "Option 3 has no name yet." | "Go to option 3" |
| Add another option | "One option is not a choice yet. What else could you do?" | "Add an option" |
| Fix a number | "Dark mode: effort has to be more than 0." | "Go to the number" |
| Score every option | "Dark mode has no effort yet." | "Go to Dark mode" |
| Say what reach counts | "What does reach count, and over how long?" | "Go to reach" |
| Start each score at 1 | "Nothing has a 1 for urgency. Which option can wait longest?" | "Go to urgency" |
| Everything is left out | "Every option is left out this time. Which one will you do?" | "Go to the first option" |
| Too many Musts | "The Musts take 72% of the effort. If time runs short, which could you do without? If none, say why." | "Go to the reason" |
| Score with no reason | "Why does Dark mode get these scores?" | "Go to Dark mode" |

- The other three questions for "Start each score at 1" are "Which option is worth the least?", "Which option changes the least about your risks?" and "Which option is the smallest?"
- Each button puts the cursor in the field to change. "Go to [an option]" goes to its first empty score, or to its reason if only that is missing. "Go to reach" goes to "Reach counts". "Go to urgency" and the other three go to that score of the first option. "Go to the first option" goes to its group. "Go to the reason" goes to "Why more than 60%".

### R11. Counts

The bottom bar shows, for the open ranking: options, how many are scored, and gaps.

- An option is scored when it has every score its method needs and all of them can be used. For MoSCoW that is a group and an effort, or only the group for "Won't this time". A name is not needed for this.
- A gap is an option with at least one of the problems in rows 2, 4, 5 and 10 of R1, plus one for each of rows 3, 6, 7, 8 and 9 that applies to the ranking.

### R12. Deleting

Deleting an option or a ranking takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the latest delete, paste or import can be undone. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R13. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.
- A refresh ends any Undo. Loading the newer work from another tab ends the Undo of a paste or an import.

### R14. Sample rankings

- A "See it with sample rankings" button on the empty state opens `/tools/prioritization-scorer/sample`: the same tool with 12 invented rankings, some ready and some with something missing. Every status and every method is there, and at least one ranking has ten or more options.
- A line at the top of that page says "These are sample rankings. Change anything you like. Your own rankings are kept separately.", with a "Go to your own rankings" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's rankings.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample rankings" puts them all back.

## Import

### R15. Import

- An "Import rankings" button sits in the menu above the items and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a ranking already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each ranking found, its method, its number of options, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 rankings" (the real number).
- The preview names any column it does not recognize. It also says so when there is text under a column with no heading.
- CSV: column names may be in any order and any letter case. Required columns: ranking, method, option. Ignored, because the tool works them out: rank, score, missing.
- Rows with the same ranking number become one ranking. The column is optional on import. Without it, neighboring rows with the same ranking title become one.
- Method accepts "RICE", "WSJF" and "MoSCoW", and an empty one is RICE. Impact accepts its number or its word, such as "2", "High" or "2 High", and "0,5" and "0,25" too. Confidence accepts "80", "80%", "0.8", "0,8", "Medium" or "80% Medium", and "1" is 100%. Group accepts "must", "should", "could", "won't", "wont" and "won't this time". All in any letter case. An empty score is one that is not given yet.
- An option that says "(no name yet)" is one without a name. A row where the option and every score and reason are empty is a ranking with no options.
- A reach or an effort that can't be used is imported as it is and shows as a gap.
- Text a spreadsheet could run as a formula has an apostrophe in front in the CSV. So have titles, option names, "reach counts" and reasons that Excel would change, such as a date, or the words "true" and "false" on their own. So has a reach or an effort that can't be used, such as "1/2" or "1,000". One that can be used stays a number. Import takes it off again, and keeps one the visitor typed.
- Pasted text: each heading starts a ranking. The line under it names the method, what reach counts and why the Musts take more than 60%, and each line after that is an option. The table of the order is skipped, because the tool works it out. Code block marks around the text are ignored.
- Text over the length limits in "Data" is never cut without saying so. That ranking is listed as not imported, with the part that is too long.
- A ranking with any problem is left out as a whole, with the reason. Problems are an unknown method, impact, confidence, group or WSJF number, text after the last column, more than 200 options, and rows with the same ranking number that differ in title, method, "reach counts" or "why more than 60%". The others can still be added.
- Imported rankings get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. Undo goes away as soon as one of the imported rankings is changed, so typed work is never lost.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R16. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to rank options the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a ranking." | Downloads `rank-options.zip` |

- Both come from one file, `src/tools/prioritization-scorer/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `rank-options/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.
- The agent never invents an option, a score or a reason. It leaves the score out and asks. A score it worked out from the wording goes under "Please confirm".
- The agent never changes a score to get the order someone hopes for. If asked to, it says which score would have to change, and why that needs a reason.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open ranking | Title as a level two heading (`##`), then "Method: RICE. Reach counts: customers per quarter.", then one line per option, such as "- **Dark mode.** Reach: 1200. Impact: 2. Confidence: 80%. Effort: 3. Why: Asked for in 40 of 200 survey answers.", then the order from R6 or R7 as a table |
| Copy ranked list | Open ranking | The table from R6 or R7 with the reasons as a last column, to paste into Excel or Google Sheets |
| Download CSV | All rankings | One row per option. Columns: ranking, method, reach counts, option, reach, impact, confidence, effort, value, urgency, risk, job size, group, moscow effort, why more than 60%, why, rank, score, missing, ranking number |
| Download backup | All rankings | The saved JSON, as a file |
| Restore backup | All rankings | Reads a backup file. Asks before replacing existing work |

- Markdown and "Copy ranked list" hold only the scores of the chosen method. The CSV and the backup hold the scores of all three, so nothing typed is lost.
- In Markdown, anything that is empty is left out, also "Reach counts" and "Why more than 60%". For MoSCoW, an option is "- **Dark mode.** Group: Must. Effort: 5. Why: Promised in the contract."
- In Markdown and the CSV, an option with no name says "(no name yet)", which import reads as empty.
- "Copy ranked list" gives ranks, scores, efforts and shares as numbers that a spreadsheet can sort and add up. Text it could run as a formula, or change, has an apostrophe in front.
- If the visitor's own text contains one of the labels, such as "Why:", or ends with a period, Markdown marks it so that import reads it back as typed. The same goes for a | in the table.
- Nothing is left out for being unfinished.
- The scores in the CSV have up to six decimals, not as shown on screen. For MoSCoW, rank and score are empty.
- A ranking without options gets one row in the CSV.

## Screens

Two parts as in `DESIGN.md`: a sidebar with the tool list and "Your rankings" with a New ranking button, and the editor.

- **Empty state:** what the tool does in two sentences, a "Start your first ranking" button, "See it with sample rankings", "Import rankings" and "Restore backup".
- **Editor:** title, with "Export" and a menu with "Duplicate ranking" and "Delete ranking" beside it, then the method and its line, "Reach counts" for RICE, "Why more than 60%" for MoSCoW when it is needed, the options, the order with "Copy ranked list", then the agent instructions row. The callout and the counts are in the bottom bar.
- **Options:** Option, the scores of the chosen method, and Why these scores. They use the shared table from the other tools. It learns one thing that the other tools leave off: a dropdown that can be empty, and then says "Choose".
- **The order:** ranks and scores in words and numbers, never in color alone.
- **Under 700px:** the list is the first screen. Opening a ranking shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the ranking open, and a new visit starts at the list.
- **Change to `DESIGN.md`:** it names this tool as one with only one thing to edit, without the middle column. That example is taken out.

## Acceptance criteria

### Rankings (step 7.3)

- **AC-1 (allows)** Given no rankings, when I choose "Start your first ranking", then a ranking titled "Untitled ranking" is created with the method RICE, selected and open in the editor.
- **AC-2 (allows)** Given two rankings, when I rename one, then only its title changes, in the list and in the editor.
- **AC-3 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted.
- **AC-4 (edge)** Given a renamed ranking, when I clear its title, then it is "Untitled ranking" again.
- **AC-5 (allows)** Given I last chose WSJF, when I choose "New ranking", then it starts with WSJF.

### Options (step 7.4)

- **AC-6 (allows)** Given options scored with RICE, when I change to WSJF and back, then every RICE score is still there.
- **AC-7 (refuses)** Given a RICE effort of 3, when I change to MoSCoW, type an effort of 15 and change back, then the RICE effort is still 3.
- **AC-8 (allows)** Given an open ranking, when I choose "Add an option", then an empty row is added at the end and the cursor is in its name.
- **AC-9 (allows)** Given each of the three methods, when I look at the options, then I see the scores of that method and no others.
- **AC-10 (allows)** Given rows copied from a spreadsheet in the order on screen, when I paste them into "Add several at once", then each option has its scores and its reason.
- **AC-11 (refuses)** Given a paste where line 2 has the impact "Huge", when I add it, then nothing is added, the message names line 2, and the paste is still in the box.
- **AC-12 (edge)** Given a ranking with 200 options, when I paste one more, then it is refused with the reason.
- **AC-13 (refuses)** Given a ranking with 200 options, then "Add an option" is not available and a line says why.
- **AC-14 (allows)** Given I have just pasted three options, when I choose Undo, then all three are removed and nothing else changes.
- **AC-15 (refuses)** Given I have just pasted three options and changed one, then Undo is no longer offered.

### Scores, order and status (step 7.5)

- **AC-16 (allows)** Given reach 1200, impact 2, confidence 80% and effort 3, then the score is 640.0 and How says "1200 x 2 x 80% / 3".
- **AC-17 (allows)** Given value 8, urgency 5, risk 1 and job size 3, then the score is 4.7 and How says "(8 + 5 + 1) / 3".
- **AC-18 (allows)** Given three scored options, when I change a score so that the last one is now the highest, then it has rank 1, and the options above keep the order I typed them in.
- **AC-19 (edge)** Given four options where the second and third have exactly equal scores, then the ranks are 1, 2, 2 and 4.
- **AC-20 (edge)** Given two options whose scores look the same when rounded but are not equal, then they have different ranks.
- **AC-21 (edge)** Given reach 0.1 x impact 3 for one option and reach 0.3 x impact 1 for another, with everything else the same, then they share a rank.
- **AC-22 (edge)** Given an option with no effort, then it comes last without a rank, and How says "Effort is missing".
- **AC-23 (refuses)** Given an effort of 0, then there is no score, the status is "Fix a number", and the callout says the effort has to be more than 0.
- **AC-24 (refuses)** Given a reach of "1,000", then the callout says to type numbers without commas, and what I typed stays.
- **AC-25 (refuses)** Given an effort of "lots", "-1", "1.234" or 1000000001, then there is no score and the status is "Fix a number". Given 1000000000 or 1.25, then there is a score.
- **AC-26 (edge)** Given a reach of 0, then it is accepted and the score is 0.
- **AC-27 (edge)** Given a score above 0 that is less than 0.005, then it shows as "under 0.01".
- **AC-28 (refuses)** Given no options, then the status is "No options yet". Given one named option, then it is "Add another option".
- **AC-29 (refuses)** Given an option without a name, then the status is "Finish the options" and the callout names its number.
- **AC-30 (refuses)** Given two options and one of them misses a score, then the status is "Score every option" and the callout goes to that field.
- **AC-31 (refuses)** Given every RICE score is filled but not what reach counts, then the status is "Say what reach counts".
- **AC-32 (refuses)** Given WSJF where no option has a 1 for urgency, then the status is "Start each score at 1" and the callout asks about urgency.
- **AC-33 (allows)** Given Must, Should and Could with efforts 6, 2 and 2, then the line says "Must 60%, Should 20%, Could 20%." and the status is not "Too many Musts".
- **AC-34 (edge)** Given the Musts take 60.1% of the effort, then the status is "Too many Musts" and the callout and the line above the table both say 61%.
- **AC-35 (allows)** Given the Musts take more than 60% and every option has a reason, when I fill in "Why more than 60%", then the status is "Ready".
- **AC-36 (edge)** Given an option in "Won't this time" with no effort, then no score is missing. Given one with an effort of 5 or "lots", then the shares do not change and no number has to be fixed.
- **AC-37 (refuses)** Given every option is in "Won't this time", then the status is "Everything is left out" and no totals are shown.
- **AC-38 (edge)** Given a Must with effort 6 and a Should with none, then the status is "Score every option" and no shares are shown.
- **AC-39 (allows)** Given MoSCoW, when I look at the order, then the options are by group, Must first, and in the order of the list inside each group.
- **AC-40 (edge)** Given a MoSCoW option without a group, then it comes last and says "No group yet".
- **AC-41 (refuses)** Given everything is scored but one option has no reason, then the status is "Score with no reason" and the callout names that option.
- **AC-42 (allows)** Given a ranking with nothing missing, then the status is "Ready" and no callout is shown, for each of the three methods.
- **AC-43 (allows)** Given a ranking with two options, when I add one without scores, then the counts for options and gaps go up by one and the count of scored options stays the same.

### Saving and deleting (step 7.6)

- **AC-44 (allows)** Given I have typed options and scores, when I refresh the page after one second, then they are still there and the same ranking is open.
- **AC-45 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-46 (allows)** Given a ranking, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-47 (allows)** Given an option between two others, when I delete it and choose Undo, then it returns between them with its scores.
- **AC-48 (allows)** Given a ranking, when I duplicate it, then "Copy of" it is at the top with the same options, and changing the copy leaves the first as it was.
- **AC-49 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-50 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports (step 7.7)

- **AC-51 (allows)** Given a RICE ranking, when I choose "Copy as Markdown", then the clipboard holds the title, the method, what reach counts, every option and the order, and a confirmation appears.
- **AC-52 (allows)** Given a ranking, when I choose "Copy ranked list" and paste into Excel, then every row and column is in its own cell, in the order on screen, and the scores are numbers.
- **AC-53 (allows)** Given three rankings, one for each method, when I download CSV, then it has one row per option and opens in Excel with the columns in the listed order.
- **AC-54 (edge)** Given text containing a comma, a double quote and a line break, when I download CSV, then that cell is intact when opened in Excel.
- **AC-55 (refuses)** Given existing rankings, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-56 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import (step 7.8)

- **AC-57 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then every ranking matches the original, including the scores of all three methods, commas, quotes, line breaks, text that starts with "=", and two rankings with the same words.
- **AC-58 (edge)** Given an option called "mar2", a reason "DEC-1", an effort "1/2" and a reach "1,000", when I download CSV, save it in Excel and import it, then they are unchanged and every score is the same.
- **AC-59 (edge)** Given a ranking with no options, and one with an empty option between two others, when I download CSV and import it, then both come back the same.
- **AC-60 (allows)** Given text made by "Copy as Markdown" for each method, when I paste it into Import, then the preview shows that ranking, and adding it gives the same order.
- **AC-61 (edge)** Given a reason that contains "Effort:" and ends with a period, when I copy it as Markdown and import it, then it comes back unchanged.
- **AC-62 (refuses)** Given I have two rankings, when I import three more, then I have five and the first two are unchanged.
- **AC-63 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-64 (refuses)** Given a CSV with no "method" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-65 (edge)** Given a file with one good ranking and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-66 (refuses)** Given a CSV with a job size of 4, then that ranking is left out, with the row number and the numbers it can be.
- **AC-67 (refuses)** Given two rows with the same ranking number but another title or method, then that ranking is left out with the reason.
- **AC-68 (edge)** Given a CSV saved by Excel, with columns in a different order and the confidence as "80%", then it imports correctly.
- **AC-69 (refuses)** Given a CSV with text under a column with no heading, when I choose it, then the preview says that text will not be imported.
- **AC-70 (allows)** Given I have just imported three rankings, when I choose Undo within 8 seconds, then all three are removed and nothing else changes.
- **AC-71 (refuses)** Given I have just imported three rankings and changed one, then Undo is no longer offered.

### Agent instructions and skill (step 7.9)

- **AC-72 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears.
- **AC-73 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-74 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one ranking with no errors, and its order is the one the example shows.
- **AC-75 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-76 (allows)** Given the row is open, when I choose "Download skill", then I get `rank-options.zip`, and unzipping it on Windows and Mac gives `rank-options/SKILL.md`.
- **AC-77 (refuses)** Given a `SKILL.md` whose name is over 64 characters or not lowercase letters, numbers and hyphens, or whose description is empty or over 200 characters, when the tests run, then they fail.
- **AC-78 (edge)** Given the copied instructions and the downloaded skill, when I compare them, then the only difference is the settings block.

### Use (step 7.10)

- **AC-79 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-80 (allows)** Given a screen 390px wide, when I open a ranking, then the page and the options do not scroll sideways, and the order scrolls inside its own box.

### Sample rankings (step 7.12)

- **AC-81 (allows)** Given no rankings, when I choose "See it with sample rankings", then the tool opens with 12 sample rankings, some "Ready" and some not.
- **AC-82 (refuses)** Given I have rankings of my own, when I change or delete a sample, then my own rankings are unchanged.
- **AC-83 (allows)** Given the page with samples is open, when I choose "Go to your own rankings", then I see my own rankings as I left them.

## Out of scope

- Sending rankings to another tool, or importing another tool's files
- Any AI on the site, including suggesting scores
- Scales or formulas of the visitor's own, and methods other than these three
- Several people scoring the same list, and votes
- Moving options by hand to change the order
- Dates, owners, and which options depend on each other
- Charts

## Where the methods come from

| Method | Source |
|---|---|
| RICE | The scales and the formula are those of [Intercom](https://www.intercom.com/blog/rice-simple-prioritization-for-product-managers/), where it started |
| WSJF | The scale, and at least one 1 for each score, as described by [Product School](https://productschool.com/blog/product-fundamentals/wsjf-agile). It comes from the Scaled Agile Framework, whose own page could not be opened while writing this |
| MoSCoW | The groups, the 60% limit, and leaving out "Won't" are from the [Agile Business Consortium](https://www.agilebusiness.org/?p=1907). They call 60% a recommendation, not a fixed rule |

## Decisions by the product owner

| Question | Decision |
|---|---|
| One list, or several? | Several, like the other tools. People rank more than one backlog, and trying the same list with other scores needs a copy. `DESIGN.md` now assumes one list, so that line changes. Decided 2026-12-23 |
| Can one ranking use two methods at once? | No. One method at a time, but changing it keeps the scores of the others. Decided 2026-12-23 |
| Does every option need a reason? | Yes. It is the tool's point of view, and it is what people ask about when they see the order. Decided 2026-12-23 |
| Do more than 60% Musts stop a ranking from being Ready? | Yes, until the visitor says why. If nearly everything is a Must, nothing has been given a priority. But some lists really are like that, and nobody should have to give a false score to finish. Decided 2026-12-23 |
| Does WSJF need a 1 in each score? | Yes. Without it the numbers have nothing to be compared with. Decided 2026-12-23 |
| Can options be moved by hand? | No. The order comes from the scores. To change it, change a score and say why. Decided 2026-12-23 |
