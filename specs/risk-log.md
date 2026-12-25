# Spec: Risk log

Tool id: `risk-log`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Writes each risk as a cause, what could happen, and what that would do. The tool's point of view: a worry nobody can act on is not a risk yet, a high risk needs a next step and someone to take it, every risk needs a sign to watch for, and something that has already happened is an issue.

## What the visitor can do

1. Create, rename, duplicate and delete logs.
2. Write each risk as a cause, what could happen, and what it would do.
3. Give it a chance and an impact, and see which risks are high.
4. Name the sign to watch for, the owner and the next step.
5. See worries nobody can act on, and things that have already happened.
6. Keep something that was flagged, with a reason.
7. See at a glance which logs are ready and what each unready one is missing.
8. Export one log or all of them.
9. Import logs from a CSV file or pasted text.
10. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:risk-log:v1`.

```
{
  "logs": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "risks": [
        {
          "id": "string, unique within the log",
          "cause": "string, up to 200 characters",
          "event": "string, up to 200 characters",
          "effect": "string, up to 200 characters",
          "chance": "empty, low, medium or high",
          "impact": "empty, low, medium or high",
          "trigger": "string, up to 200 characters",
          "owner": "string, up to 80 characters",
          "next": "string, up to 200 characters",
          "keep": "string, up to 200 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the array is display order. A log holds up to 100 risks.

## Rules

### R1. Status of a log

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | There are no risks | "Add a risk" |
| 2 | A risk has nothing under "This could happen" | "Say what could happen" |
| 3 | A risk sounds like something that has already happened (R9), and there is no reason to keep it | "Take out the issue" |
| 4 | A risk has no cause | "Name the cause" |
| 5 | A risk has no effect | "Say what it would lead to" |
| 6 | A risk is too vague to act on (R10), and there is no reason to keep it | "Be more specific" |
| 7 | A risk has no chance or no impact | "Rate every risk" |
| 8 | A high risk (R8) has no next step | "Plan the next step" |
| 9 | A risk has no sign to watch for | "Name the sign to watch for" |
| 10 | A risk has no owner | "Give every risk an owner" |
| 11 | Two risks have the same words under "This could happen", apart from letter case and spaces, and there is no reason to keep the second one | "Remove the duplicate" |
| 12 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, the first risk with the problem counts.

### R2. Title

New logs are added at the top of the list, titled "Untitled log". A title can't be empty: clearing it gives "Untitled log" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the log is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Add a risk | What could go wrong? | Add a risk |
| Say what could happen | Risk 2 doesn't say what could happen. What are you afraid of? | Go to risk 2 |
| Take out the issue | Risk 2 says "already". If it has happened, it's an issue. Take it out of this log and give it to someone who can work on it now. | Go to risk 2 |
| Name the cause | Why could risk 2 happen? | Go to risk 2 |
| Say what it would lead to | If risk 2 happens, what would it lead to? | Go to risk 2 |
| Be more specific | Risk 2 says "problems". What exactly would go wrong? | Go to risk 2 |
| Rate every risk | How likely is risk 2? | Go to risk 2 |
|  | How bad would risk 2 be? | Go to risk 2 |
| Plan the next step | Risk 2 is high. What will you do about it, and when? | Go to risk 2 |
| Name the sign to watch for | How will you see risk 2 coming? | Go to risk 2 |
| Give every risk an owner | Who keeps an eye on risk 2? | Go to risk 2 |
| Remove the duplicate | Risks 1 and 4 say the same thing. Which one stays? | Go to risk 4 |

### R4. Counts

The bottom bar shows, for the open log: the number of risks, how many are high ("2 high"), and how many have something open ("3 to change"). To change are the risks that would give the log one of the statuses 2 to 11, each counted once. One is written as "1 risk". A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. A risk in parts

Each risk has "Because", "This could happen", "And then", "Chance", "Impact", "Sign to watch for", "Owner", "Next step" and "Keep it because".

- "Because" is the cause, such as "Only one person knows the old system".
- "This could happen" is the event, such as "They leave before we've switched over".
- "And then" is the effect, such as "Nobody can fix the invoices in June".
- "Sign to watch for" is what you would see first, such as "They stop planning past May".
- "Next step" is what someone does now, such as "Spend two days in March writing it all down".

### R8. How high a risk is

"Chance" and "Impact" are "Low", "Medium" or "High". A new risk has neither, and both can go back to "Choose".

| Chance and impact | Risk |
|---|---|
| High with high, or high with medium | High |
| High with low, or medium with medium | Medium |
| Medium with low, or low with low | Low |

It is the same whichever of the two is the higher one. Without both, a risk has no level. A next step is asked for only when the risk is high.

### R9. Something that has already happened

A risk sounds like an issue when "This could happen" has one of these, as whole words and in any letter case: already, happened, has failed, have failed, has stopped, have stopped, has left, have left, has broken, have broken, was late, were late, yesterday, last week, last month, last year.

Not when "could", "may", "might", "would" or "if" comes somewhere before it in the text. "May" with a capital counts only as the first word. Otherwise it is the month. "The delivery is late" is fine too, because a risk is often written that way. "Someone finds it already sold" is flagged, and can be kept with a reason.

### R10. A worry nobody can act on

A risk is too vague when all of these are true of "This could happen":

- It has six words or fewer.
- It has one of these words, or its plural, such as "delays" or "difficulties": problem, issue, trouble, delay, difficulty, complication, challenge, uncertainty, resistance, failure, quality, communication, capacity, budget, scope, time, wrong, bad.
- Every other word in it is one of: a, an, and, any, are, be, bad, big, can, could, delayed, few, get, go, goes, have, in, is, it, lack, late, many, may, might, more, no, not, of, on, or, our, out, poor, project, run, serious, some, something, team, technical, the, there, things, too, unexpected, we, will, with.

So "There could be problems", "Budget" and "Lack of capacity" are too vague. "The payment provider changes its prices" is not. The callout names the first word from the first list.

### R11. A reason to keep it

"Keep it because" beside a risk takes a reason in the visitor's own words. With a reason, that risk is no longer flagged by R9 and R10, and it can be there twice, such as one event with two causes. It still shows under "What was found", with the reason. It doesn't stand in for a part that is empty, such as the owner.

The field is there for every risk. A reason on a risk without findings changes nothing.

### R12. What was found

Under the table, "What was found" shows each risk with a finding of R9 or R10, in the order of the table: its number, what could happen, and a line.

| Kind | Line |
|---|---|
| Already happened | "Sounds like it already happened: "already". If so, it's an issue, not a risk." |
| Too vague | "Too vague: "problems". What exactly would go wrong?" |

- With a reason, one more line says "Kept: " and the reason.
- When nothing is found, it says "Nothing vague, and nothing that has already happened. Now ask the person who would have to fix it what you missed."
- While no risk says what could happen, the part is not shown.
- Under it, always: "This check looks for certain words. It isn't AI. It can miss things, and it can be wrong. If a finding is wrong, write why under "Keep it because"."

### R13. Highest risks first

When a risk has a chance and an impact, "Highest risks first" is a table with a row for each of those risks: "Risk" (its number and what could happen), "Level", "Sign to watch for", "Owner" and "Next step".

- High comes first, then medium, then low. Within a level, the one with the higher two together comes first, so high with high is above high with medium. Then the higher impact, and then the order of the table.
- A risk that doesn't say what could happen shows "None yet" for it. An empty cell for the sign or the owner shows "None yet" as a warning. So does the next step of a high risk. For another risk an empty next step stays empty.
- Under it, when there are such risks, it says which ones are not in it: "Not rated yet: 2, 6."
- "Copy table" copies it as Markdown.

### R14. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R15. Sample logs

- A "See it with sample logs" button on the empty state opens `/tools/risk-log/sample`: the same tool with 13 invented logs, some ready and some with something missing.
- A line at the top of that page says "These are sample logs. Change anything you like. Your own logs are kept separately.", with a "Go to your own logs" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's logs.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample logs" puts them all back.

## Import

### R16. Import

- An "Import logs" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a log already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each log found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 logs" (the real number).
- CSV: column names may be in any order and any letter case. Required column: log. Ignored, because the tool works them out: level, found, missing.
- Rows with the same "log number" belong together. Without that column, neighboring rows with the same title become one log.
- Rows without any text for a risk give an empty log. One with a number under "row" is an empty risk.
- "chance" and "impact" are Low, Medium or High in any letter case. "med" is medium. Empty is not rated yet. Anything else is a problem, and the message says what it can be.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new log. Code block marks around the text are ignored. Text that is not part of a log is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That log is listed as not imported, with the part that is too long. So is one with more risks than fit.
- Imported logs get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported log is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R17. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to write a risk log the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a risk log." | Downloads `write-risk-log.zip` |

- Both come from one file, `src/tools/risk-log/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `write-risk-log/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open log | The layout below |
| Download CSV | All logs | `risks.csv`. One row for each risk, and one for a log without any. Columns: log, row, because, this could happen, and then, chance, impact, sign to watch for, owner, next step, keep it because, level, found, missing, log number |
| Download backup | All logs | The saved JSON, as a file |
| Restore backup | All logs | Reads a backup file. Asks before replacing existing work |

"level" is "High", "Medium" or "Low", or empty. "found" is `Already happened: "already"` or `Too vague: "problems"`. One that is both counts as already happened. "missing" is the status of the log, or empty when it is Ready.

```
## Move to the new invoice system

| Because | This could happen | And then | Chance | Impact | Sign to watch for | Owner | Next step | Keep it because | Level | Found |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Only one person knows the old system | They leave before we've switched over | Nobody can fix the invoices in June | Medium | High | They stop planning past May | Finance lead | Spend two days in March writing it all down |  | High |  |
| The new system reads dates differently | Some invoices go out with the wrong date | Customers pay late | Low | Medium | A test invoice shows the wrong date | Tester |  |  | Low |  |
```

An unfinished log exports too. Empty cells stay empty. An empty one says "No risks yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your logs" with a New log button, and the editor.

- **Empty state:** "What could go wrong?", then "For each risk, write the cause, what could happen, and what that would lead to. The tool points out worries too vague to act on, high risks with no next step, and things that have already happened.", with "Start your first log", "See it with sample logs", "Import logs" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, the table of risks with "Add a risk" and "Add several at once", then "What was found", then "Highest risks first", then "Duplicate log", "Delete log" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a log shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the log open, and a new visit starts at the list.

## Acceptance criteria

### Logs

- **AC-1 (allows)** Given no logs, when I choose "Start your first log", then a new log called "Untitled log" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a log, when I choose "New log", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a log, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a log, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled log" again.
- **AC-6 (allows)** Given a log, when I choose "Add a risk", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a log with three risks, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a log with 100 risks, then no more can be added, and the tool says so.

### Risks

- **AC-11 (refuses)** Given a risk with nothing under "This could happen", then the status is "Say what could happen" and the callout goes to it.
- **AC-12 (refuses)** Given a risk without a cause, then the status is "Name the cause". Given a cause and no effect, then it is "Say what it would lead to".
- **AC-13 (refuses)** Given a risk without a sign to watch for, then the status is "Name the sign to watch for". Given a sign and no owner, then it is "Give every risk an owner".
- **AC-14 (refuses)** Given two risks with the same words in other letter case, then the status is "Remove the duplicate".

### Chance and impact

- **AC-15 (refuses)** Given a risk without a chance or without an impact, then the status is "Rate every risk" and the callout asks for the one that is missing.
- **AC-16 (allows)** Given each of the nine pairs of chance and impact, then the level is the one in R8.
- **AC-17 (refuses)** Given a high risk without a next step, then the status is "Plan the next step". Given a medium one, then it is not.

### Worries and issues

- **AC-18 (refuses)** Given "The supplier has already stopped", then the status is "Take out the issue" and the callout names "already".
- **AC-19 (edge)** Given "The key could already be gone", then it is not an issue. Given "The key has left", then it is.
- **AC-20 (refuses)** Given "There could be problems", then the status is "Be more specific" and the callout names "problems".
- **AC-21 (edge)** Given "The payment provider changes its prices", then it is not too vague. Given "Budget", then it is.
- **AC-22 (allows)** Given a risk with a finding, when I give a reason under "Keep it because", then it no longer counts, and it still shows with the reason.
- **AC-23 (refuses)** Given a reason and no owner, then the owner is still asked for.

### What was found

- **AC-24 (allows)** Given a risk that is too vague, then its number and words show with a line that asks what exactly would go wrong.
- **AC-25 (allows)** Given nothing is found, then the page says so. The line that it is not AI always shows.

### Highest risks first

- **AC-26 (allows)** Given risks of each level, then the table shows high, then medium, then low, and within a level the two together, and then the higher impact, first.
- **AC-27 (allows)** Given a risk that has not been rated, then it is not in the table, and a line says so with its number.
- **AC-28 (allows)** Given the table, when I choose "Copy table", then the clipboard holds it as a Markdown table.
- **AC-29 (allows)** Given every risk is complete, then the status is "Ready", no callout shows, and the bottom bar shows "0 to change".

### Saving

- **AC-30 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same log is open.
- **AC-31 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-32 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-33 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-34 (allows)** Given a Ready log, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-35 (allows)** Given logs with and without risks, when I download CSV, then it has the columns in the listed order, one row for each risk, and one row for a log without any.
- **AC-36 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-37 (refuses)** Given existing logs, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-38 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-39 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two logs with the same title.
- **AC-40 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that log, and adding it gives the same work.
- **AC-41 (refuses)** Given I have two logs, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-42 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-43 (refuses)** Given a CSV with no "log" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-44 (edge)** Given a file with one good log and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-45 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-46 (refuses)** Given a CSV with text after the last column, then that log is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-47 (refuses)** Given pasted text with a note after the risks, when I preview it, then the note is named and is not in any field.
- **AC-48 (refuses)** Given I have just imported three logs and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-49 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-50 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-51 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready log with no errors.
- **AC-52 (refuses)** Given `SKILL.md`, then it says never to make up a risk, a chance or an owner, to put something that has already happened on a list of issues, and to ask what exactly could happen when a risk is only a worry, and to ask for notes without names.
- **AC-53 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-54 (allows)** Given the row is open, when I choose "Download skill", then I get `write-risk-log.zip`, which holds only `write-risk-log/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-55 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-56 (allows)** Given only a keyboard, then I can make a log, copy it, delete it and bring it back.
- **AC-57 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a log, then the page does not scroll sideways.

### Sample logs

- **AC-58 (allows)** Given no logs, when I choose "See it with sample logs", then the tool opens with 13 sample logs, some "Ready" and some not, and every status is there.
- **AC-59 (refuses)** Given I have logs of my own, when I change or delete a sample, then my own logs are unchanged, and "Go to your own logs" shows them.

## Out of scope

- Sending logs to another tool, or importing another tool's files
- Any AI on the site
- A score in numbers, or an amount of money
- A log of issues. The tool only says that something is one
- Dates, reminders and a history of what changed
- Knowing whether a chance or an impact is right

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| How many steps for chance and impact? | Three: low, medium and high. Five steps ask for a precision nobody has |
| Is a low chance with a high impact a low risk? | No, medium. It is rare, but worth a look now and then |
| Must every risk have a next step? | Only a high one. For the others, watching is enough |
| Can a flagged risk stay? | Yes, with a reason. A list of words is sometimes wrong |
| Does a reason also replace an owner or a sign? | No. Those are empty parts, and not something the tool may have wrong |
| Can risks be sorted? | The table stays in the order it was typed in. "Highest risks first" shows them sorted |
| What happens with something that has already happened? | The tool says that it is an issue. The visitor deletes it, or says why it stays |
