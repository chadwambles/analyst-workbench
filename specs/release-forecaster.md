# Spec: Release forecaster

Tool id: `release-forecaster`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Turns what a team finished each week, and how much is left, into dates. The tool's point of view: a forecast is a range and never one date. It says how sure each date is, how it was worked out, and when there is too little history to say anything.

## What the visitor can do

1. Create, rename, duplicate and delete forecasts.
2. Type or paste how much was finished in each week.
3. Say how much is left, and when the next week starts.
4. See four dates, from an even chance to nearly sure.
5. See how likely a date is that someone has asked for.
6. See at a glance which forecasts are ready and what each unready one is missing.
7. Export one forecast or all of them.
8. Import forecasts from a CSV file or pasted text.
9. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:release-forecaster:v1`.

```
{
  "forecasts": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "left": "string, up to 20 characters",
      "period": "week, two, three or four",
      "start": "string, up to 20 characters",
      "target": "string, up to 20 characters",
      "periods": [
        {
          "id": "string, unique within the forecast",
          "when": "string, up to 40 characters",
          "done": "string, up to 10 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the array is display order. A forecast holds up to 100 periods. Numbers and dates are saved as they were typed, so a mistake can be seen and put right.

## Rules

### R1. Status of a forecast

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | "How much is left" is empty, not a number (R7), or 0 | "Say how much is left" |
| 2 | "The next one starts on" is empty or not a date (R7) | "Say when it starts" |
| 3 | A period has no number under "Finished", or something that is not a number | "Fix a period" |
| 4 | There are fewer than 5 periods | "Add more history" |
| 5 | Nothing was finished in any period | "Nothing was finished" |
| 6 | "Asked for" is filled, but is not a date or is before the start | "Fix the date" |
| 7 | Even 260 periods are not enough for the last date in R10 | "Cut the work" |
| 8 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within "Fix a period", the first period with the problem counts. "Add 1 more" when one is missing. Without any period, the callout says "What was finished in each of the last few weeks? You need 5 for a forecast."

### R2. Title

New forecasts are added at the top of the list, titled "Untitled forecast". A title can't be empty: clearing it gives "Untitled forecast" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the forecast is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Say how much is left | How much is left to do? Count it the same way as what was finished. | Go to what is left |
|  | "about 40" is not a number. Write it like 40 or 7.5. | Go to what is left |
|  | 0 is left. There is nothing to forecast. | Go to what is left |
| Say when it starts | When does the next period start? | Go to the start |
|  | "May" is not a date. Write it like 2027-05-03. | Go to the start |
| Fix a period | How much was finished in period 2? Write 0 if it was nothing. | Go to period 2 |
|  | Period 2 has "ten". Write it like 10 or 7.5. | Go to period 2 |
| Add more history | 3 periods are not enough. Add 2 more to get a forecast. | Add a period |
| Nothing was finished | Nothing was finished in any period, so no date can be worked out. | Go to period 1 |
| Fix the date | "June" is not a date. Write it like 2027-06-30. | Go to the date |
|  | 2027-04-01 is before the next period starts. | Go to the date |
| Cut the work | This takes more than 260 periods. Forecast a smaller part first. | Go to what is left |

### R4. Counts

The bottom bar shows, for the open forecast: the number of periods with a number, and the least and the most that was finished in one, such as "8 periods", "3 at least" and "9 at most". One period is written as "1 period". Without a number there is only "0 periods".

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. What is left, and when

| Field | Meaning |
|---|---|
| How much is left | A number of stories, points or tasks, counted the same way as what was finished |
| How long is a period? | "1 week", "2 weeks", "3 weeks" or "4 weeks". A new forecast has "1 week" |
| The next one starts on | The first day of the next period, as year, month and day: 2027-05-03 |
| Asked for | Optional. A date that someone asked for, written the same way |

- A number is 0 or more, with at most two digits after a period, and at most 99999.99. "1,5" and "1 000" are not numbers.
- A date has to exist. 2027-02-30 is not a date. Spaces around a number or a date don't matter.
- A problem with a field shows under it once the visitor leaves the field, in the words of the callout.
- The hint under "How much is left" says: "Work that gets added pushes every date back. Count what you already expect."

### R8. History

One row for each period: "When", which is optional, and "Finished". The order makes no difference.

- A period in which nothing was finished is written as 0, and counts.
- Between 5 and 9 periods, the forecast says: "That is not much history. With 10 or more periods, the dates are safer to use."
- A pasted list with one column goes under "Finished". With two columns, the first one is "When".

### R9. The runs

The tool plays out the future 10,000 times. In each run, it draws one of the periods from the history at random, takes off what was finished in it, and goes on until nothing is left. The number of periods it took is the result of that run. Every period has the same chance, each time.

- The random numbers come from a fixed start that depends only on what is left and on the finished numbers. So the same forecast always gives the same dates, also on another computer.
- A run stops after 260 periods.
- Typing stays quick with 100 periods and 260 of them to go.

### R10. The dates

"Forecast" shows a table once there is a forecast.

| At least this sure | Meaning |
|---|---|
| 50 percent, an even chance | The smallest number of periods in which at least half of the runs were done |
| 70 percent | The same, for 70 of each 100 runs |
| 85 percent, a date you can promise | The same, for 85 of each 100 runs |
| 95 percent, almost certain | The same, for 95 of each 100 runs |

- Columns: "At least this sure", "Done by" and "Periods". "Done by" is the last day of that period, such as "May 30, 2027".
- The tool never shows one date alone. When all four dates are the same, a line says: "All four dates are the same, because there is little left or your periods are almost the same. Real life varies more."
- "Copy table" copies the table as Markdown.
- Under it: "Based on 10,000 random draws from your own history. Only full periods count, so a date can be more certain than its row says. It only holds if the next periods look like the last ones."

### R11. A date that was asked for

With a date under "Asked for", a line says how likely it is: "Done by June 30, 2027: 62 percent, or 6,214 of 10,000 runs."

- Only whole periods count. A period that ends after the date is not done by then.
- The number is rounded down. Below 1 it says "less than 1 percent", and above 99 "more than 99 percent" when not all runs made it. When all runs made it, it also says "more than 99 percent", because nothing is certain.

### R12. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. In two columns, a number in front of "When" stays, such as in "29. March", unless the lines are numbered 1, 2, 3. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R13. Sample forecasts

- A "See it with sample forecasts" button on the empty state opens `/tools/release-forecaster/sample`: the same tool with 13 invented forecasts, some ready and some with something missing.
- A line at the top of that page says "These are sample forecasts. Change anything you like. Your own forecasts are kept separately.", with a "Go to your own forecasts" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's forecasts.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample forecasts" puts them all back.

## Import

### R14. Import

- An "Import forecasts" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a forecast already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each forecast found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 forecasts" (the real number).
- CSV: column names may be in any order and any letter case. Required column: forecast. Ignored, because the tool works them out: 50 percent, 85 percent and missing.
- Rows with the same "forecast number" belong together. Without that column, neighboring rows with the same title become one forecast.
- Rows without "when" and "finished" give a forecast without periods.
- A period may be written as "2 weeks" or "2". Without one it is "1 week".
- A number or a date with a mistake in it is taken over as it is, and the status names it.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new forecast. Code block marks around the text are ignored. Text that is not part of a forecast is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That forecast is listed as not imported, with the part that is too long. So is one with more periods than fit.
- Imported forecasts get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported forecast is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R15. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to forecast when work will be done the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a release forecast." | Downloads `forecast-release.zip` |

- Both come from one file, `src/tools/release-forecaster/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `forecast-release/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open forecast | The layout below |
| Download CSV | All forecasts | `forecasts.csv`. One row for each period, and one for a forecast without any. Columns: forecast, left, length, start, asked for, row, when, finished, 50 percent, 85 percent, missing, forecast number |
| Download backup | All forecasts | The saved JSON, as a file |
| Restore backup | All forecasts | Reads a backup file. Asks before replacing existing work |

"50 percent" and "85 percent" are the dates from R10, such as "May 30, 2027", or empty without a forecast. "missing" is the status of the forecast, or empty when it is Ready.

```
## Online store, first release

- **Left:** 40
- **Length:** 1 week
- **Start:** 2027-05-03
- **Asked for:** 2027-06-30
- **50 percent:** June 13, 2027
- **85 percent:** June 20, 2027

| When | Finished |
| --- | --- |
| March 29 | 6 |
| April 5 | 9 |
```

An unfinished forecast exports too. Fields without text are left out. (The dates above are only there to show the layout.) An empty one says "No periods yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your forecasts" with a New forecast button, and the editor.

- **Empty state:** "Give a range, not a date", then "Type what the team finished each week and how much is left. The tool plays out the future 10,000 times, and shows how sure each date is.", with "Start your first forecast", "See it with sample forecasts", "Import forecasts" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, the four fields under "What is left", the periods under "History" with "Add a period" and "Add several at once", then "Forecast", then "Duplicate forecast", "Delete forecast" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a forecast shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the forecast open, and a new visit starts at the list.

## Acceptance criteria

### Forecasts

- **AC-1 (allows)** Given no forecasts, when I choose "Start your first forecast", then a new forecast called "Untitled forecast" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a forecast, when I choose "New forecast", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a forecast, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a forecast, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled forecast" again.
- **AC-6 (allows)** Given a forecast, when I choose "Add a period", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a forecast with three periods, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a forecast with 100 periods, then no more can be added, and the tool says so.

### What is left

- **AC-11 (refuses)** Given "How much is left" is empty, "about 40" or 0, then the status is "Say how much is left" and the callout says which.
- **AC-12 (refuses)** Given a start that is empty, "May" or 2027-02-30, then the status is "Say when it starts" and no forecast shows.
- **AC-13 (refuses)** Given a mistake in a field, when I leave the field, then the problem shows under it.

### History

- **AC-14 (refuses)** Given a period with nothing or with "ten" under "Finished", then the status is "Fix a period" and the callout goes to it.
- **AC-15 (refuses)** Given 4 periods, then the status is "Add more history", the callout says that one more is needed, and no date shows. Given 5, then there is a forecast, with the line about little history.
- **AC-16 (refuses)** Given 5 periods with 0, then the status is "Nothing was finished" and no date shows.
- **AC-17 (allows)** Given a list with one number on each line, when I paste it under "Add several at once", then the numbers are under "Finished".

### The forecast

- **AC-18 (allows)** Given 40 left and ten weeks of history that differ, then the table shows four dates, each the same as or later than the one before, and how sure each is.
- **AC-19 (allows)** Given the same forecast, when I refresh the page or duplicate it, then the dates are the same.
- **AC-20 (edge)** Given 10 left and 10 finished in every week, then all four dates are the last day of the first week, and a line says why they are the same.
- **AC-21 (edge)** Given periods of 2 weeks, then "Done by" is 14 days later for each period.
- **AC-22 (refuses)** Given so much left that 260 periods are not enough, then the status is "Cut the work" and no date shows.
- **AC-23 (allows)** Given a forecast, when I choose "Copy table", then the clipboard holds the four dates as a Markdown table.

### A date that was asked for

- **AC-24 (allows)** Given a date under "Asked for", then a line says how many percent of the runs were done by then.
- **AC-25 (refuses)** Given a date before the first period ends, then the line says "less than 1 percent". Given one long after the last date, then it says "more than 99 percent" and never 100.
- **AC-26 (refuses)** Given "June" or a date before the start, then the status is "Fix the date".

### Saving

- **AC-27 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same forecast is open.
- **AC-28 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-29 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-30 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-31 (allows)** Given a Ready forecast, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-32 (allows)** Given forecasts with and without periods, when I download CSV, then it has the columns in the listed order, one row for each period, and one row for a forecast without any.
- **AC-33 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-34 (refuses)** Given existing forecasts, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-35 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-36 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two forecasts with the same title.
- **AC-37 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that forecast, and adding it gives the same work.
- **AC-38 (refuses)** Given I have two forecasts, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-39 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-40 (refuses)** Given a CSV with no "forecast" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-41 (edge)** Given a file with one good forecast and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-42 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-43 (refuses)** Given a CSV with text after the last column, then that forecast is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-44 (refuses)** Given pasted text with a note after the periods, when I preview it, then the note is named and is not in any field.
- **AC-45 (refuses)** Given I have just imported three forecasts and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-46 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-47 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-48 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready forecast with no errors.
- **AC-49 (refuses)** Given `SKILL.md`, then it says never to give one date alone, never to make up history, and to say so when there is too little of it, and to ask for notes without names.
- **AC-50 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-51 (allows)** Given the row is open, when I choose "Download skill", then I get `forecast-release.zip`, which holds only `forecast-release/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-52 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-53 (allows)** Given only a keyboard, then I can make a forecast, copy it, delete it and bring it back.
- **AC-54 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a forecast, then the page does not scroll sideways.

### Sample forecasts

- **AC-55 (allows)** Given no forecasts, when I choose "See it with sample forecasts", then the tool opens with 13 sample forecasts, some "Ready" and some not, and every status is there.
- **AC-56 (refuses)** Given I have forecasts of my own, when I change or delete a sample, then my own forecasts are unchanged, and "Go to your own forecasts" shows them.

## Out of scope

- Sending forecasts to another tool, or importing another tool's files
- Any AI on the site
- Dates for each story or feature
- Holidays, sick days and a team that grows or shrinks. Choose a history that fits
- Work that is added on the way, other than counting it under what is left
- Reading a list of tickets

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| How is the forecast worked out? | By drawing from the team's own history, 10,000 times. It needs no estimates and no knowledge of statistics |
| How much history is enough? | 5 periods at least, and a warning below 10. Fewer say more about luck than about the team |
| Which dates? | 50, 70, 85 and 95 percent. The plan asks for 50 and 85. The other two show how the dates spread |
| Do the dates change when I look again? | No. A forecast that changes by itself is not trusted. The random numbers start the same way each time |
| Why is there no date for 100 percent? | Because nobody can promise that |
| How is a date typed? | As 2027-05-03, the same everywhere. A date such as 3/5 means another day in another country |
| What about work that is added later? | The visitor counts it in. A second number for growth would need a guess that few people can make |
| Is a date that was asked for a reason not to be Ready? | No. The tool says how likely it is. What to do about it is a conversation |
| What if the work has 100 or more forecasts with long histories? | The page takes a second or two to open. Typing stays quick |
| May a date be surer than its row says? | Yes, because only whole periods count. The heading says "At least this sure", and a line under the table says why |
| What does "When" start with? | Any text, also a number such as "29. March". It is only a label |
