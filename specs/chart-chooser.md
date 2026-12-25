# Spec: Chart chooser

Tool id: `chart-chooser`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Says which chart fits what you want to show and the data you have, with the reason. The tool's point of view: one good choice helps more than a list of ten, knowing what not to use saves an argument, and an axis that is cut off, too many slices, two scales or color alone will mislead someone.

## What the visitor can do

1. Create, rename, duplicate and delete charts.
2. Say in one sentence what people should see, and what kind of message it is.
3. List the columns of your data.
4. Get one chart type, with the reason and a small example.
5. See what not to use, and why.
6. See a warning for a cut axis, too many slices, two scales and color as the only signal.
7. Use another chart on purpose, with a reason.
8. See at a glance which charts are ready and what each unready one is missing.
9. Export one chart or all of them.
10. Import charts from a CSV file or pasted text.
11. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:chart-chooser:v1`.

```
{
  "charts": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "say": "string, up to 200 characters",
      "show": "empty, compare, time, parts, spread, relate or target",
      "own": "empty, or the chart you want to use (R12)",
      "zero": "yes or no",
      "scales": "no or yes",
      "color": "no or yes",
      "keep": "string, up to 200 characters",
      "columns": [
        {
          "id": "string, unique within the chart",
          "name": "string, up to 80 characters",
          "kind": "empty, group, date or number",
          "many": "string, up to 10 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the array is display order. A chart holds up to 12 columns.

## Rules

### R1. Status of a chart

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | "What people should see" is empty | "Say what to show" |
| 2 | "What kind of message" is not chosen | "Choose the message" |
| 3 | There are no columns | "Add a column" |
| 4 | A column has no name or no kind | "Finish the columns" |
| 5 | A group or a date has no number under "How many different" | "Say how many" |
| 6 | The columns don't fit the message (R9) | "The data doesn't fit" |
| 7 | There is a warning (R11), and there is no reason to keep it | "Fix the warning" |
| 8 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, the first column with the problem counts, and the first warning in the order of R11.

### R2. Title

New charts are added at the top of the list, titled "Untitled chart". A title can't be empty: clearing it gives "Untitled chart" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the chart is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Say what to show | What should people see at a glance? | Go to what people should see |
| Choose the message | Are you comparing things, showing change over time, or something else? | Go to the message |
| Add a column | What is in your data? Start with the number you want to show. | Add a column |
| Finish the columns | Column 2 has no name. What is in it? | Go to column 2 |
|  | What kind of data is "Region"? | Go to column 2 |
| Say how many | How many different values does "Region" have? | Go to column 2 |
|  | "many" isn't a whole number from 1 to 1,000,000. How many different values does "Region" have? | Go to column 2 |
| The data doesn't fit | To show change over time, you need a date. Which column has it? | Add a column |
| Fix the warning | The axis doesn't start at zero, so a small difference looks big. Can it start at zero? | Go to the axis |

### R4. Counts

The bottom bar shows, for the open chart: the number of columns, and how many warnings are open and kept, such as "3 columns", "1 warning" and "0 kept". One is written as "1 column" and "1 warning", more as "2 warnings". A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. What you want to show

"What people should see" is one line, such as "The north sells twice as much as any other region". "What kind of message" is a dropdown:

| Choice | Such as |
|---|---|
| Compare things | Sales for each region |
| Change over time | Visits for each month |
| Parts of a whole | Where the budget goes |
| How values are spread | How long calls take |
| How two numbers relate | Price and number sold |
| A number against a target | 82 percent on time, and the target is 90 |

These follow the message types of the FT Visual Vocabulary, without maps and flows.

### R8. The columns

Each column has "Column", "Kind" and "How many different".

- "Kind" is "Group" (a name, such as a region), "Date" or "Number". A new column has "Choose".
- "How many different" is a whole number from 1 to 1,000,000, with or without commas. It is asked for a group and a date. For a number it changes nothing.
- Only the columns in the chart belong here. The first group is the one people compare. A second group is what splits it, such as each region by year.

### R9. What each message needs

| Message | Needs | The callout when it is missing |
|---|---|---|
| Compare things | A group and a number | "To compare things, you need a group, such as a region. Which column has it?" |
| Change over time | A date and a number | "To show change over time, you need a date. Which column has it?" |
| Parts of a whole | A group and a number | "To show parts, you need a group, such as a department. Which column has it?" |
| How values are spread | A number | |
| How two numbers relate | Two numbers | "To show how two numbers relate, you need two numbers. What is the other one?" |
| A number against a target | A number | |

When the number is missing, it is "Every chart needs a number. Which column has it?". That comes first. The button is "Add a column".

A date can stand in for the group when things are compared, and for the group in parts of a whole. Next to a group, a date counts as the second group in both.

One value is not enough either. The callout then asks about that column:

| Message | The callout |
|---|---|
| Compare things | "To compare things, you need at least two. How many different values does "Region" have?" |
| Change over time | "To show change over time, you need at least two dates." and the same question |
| Parts of a whole | "To show parts of a whole, you need at least two parts." and the same question |

The button is "Go to column 1", with the number of the column.

### R10. The first choice

Worked out in this order. The first row that matches wins.

- A group or a date with only one value changes nothing, and is left out of the count.
- For "Compare things" and "Parts of a whole", the first group is the one people compare, or the first date when there is no group. "The rest" is all the other groups and dates, multiplied: 2 years and 3 products make 6.
- "Lines" are the groups multiplied, and for "Change over time" also by the number of columns with a number. Next to a target, the second number is often the target, so there it doesn't count.

| Message | When | First choice | Reason |
|---|---|---|---|
| Compare things | More than 30 in the first group, or more than 30 for the rest | Table | "More than 30 of anything is too much for one chart. Show the top ten, or give people a table to search." |
| Compare things | One group | Bars | "Length is what people compare best. Horizontal bars leave room for long names. Put the longest first, unless they have an order of their own, such as months." |
| Compare things | The rest is 2 to 4, and the first group at most 8 | Grouped bars | "Bars side by side show how each group splits up. More than four side by side are hard to compare." |
| Compare things | Otherwise | Small bar charts | "With this many, one chart gets crowded. Give each one its own small chart, all with the same scale." |
| Change over time | More than 30 lines | Table | "More than 30 of anything is too much for one chart. Show the top ten, or give people a table to search." |
| Change over time | 2 dates and 2 to 8 lines | Slope chart | "With two dates, a line for each one shows which went up and which went down." |
| Change over time | More than 4 lines | Small line charts | "More than four lines get tangled. Give each one its own small chart, all with the same scale." |
| Change over time | At most 4 dates and one line | Columns | "With only a few dates, columns are easy to read. A line would suggest values in between." |
| Change over time | Otherwise | Lines | "A line shows the direction at a glance. Write the name at the end of each line." |
| Parts of a whole | More than 30 in the first group, or more than 30 for the rest | Table | "More than 30 of anything is too much for one chart. Show the top ten, or give people a table to search." |
| Parts of a whole | A date, or a second group, next to the group | 100 percent stacked bars | "Bars of the same length show how the shares differ. Pies next to each other can't be compared." |
| Parts of a whole | 2 or 3 parts | Pie | "With two or three parts, a pie makes it clear that they add up to a whole." |
| Parts of a whole | Otherwise | Bars with percentages | "With more than three parts, bars are easier to compare than slices. Say in the title that they add up to 100 percent." |
| How values are spread | More than 30 groups | Table | "More than 30 of anything is too much for one chart. Show the top ten, or give people a table to search." |
| How values are spread | A group | Box plots | "A box for each group lets people compare the middle and the spread." |
| How values are spread | Otherwise | Histogram | "It shows where most values are, and which ones are far from the rest. An average hides both." |
| How two numbers relate | Always | Scatter plot | "Each dot is one case. You see whether the two numbers move together, and which cases don't fit." |
| A number against a target | More than 30 groups | Table | "More than 30 of anything is too much for one chart. Show the top ten, or give people a table to search." |
| A number against a target | A date and more than 4 lines | Small line charts | "More than four lines get tangled. Give each one its own small chart, all with the same scale." With a target, also: "Put the target line in every one." |
| A number against a target | A date | Lines with a target line | "It shows whether you are getting closer to the target." |
| A number against a target | A group | Bars with a target line | "Everyone can see which ones reached the target." |
| A number against a target | Otherwise | One bar with a target line | "A single number with its target needs no more than this. A gauge takes more room and says less." |

The page shows one first choice, as "Use bars", with the reason and a small example with invented numbers. It never shows a list of other options.

### R11. Warnings

| Warning | When | Line |
|---|---|---|
| The wrong chart | You chose another chart, and it doesn't fit the message (R12) | The line from R12 |
| A cut axis | "Does the axis start at zero?" is "No", and the chart in use has bars or columns | "The axis doesn't start at zero. People compare the length of the bars, so a small difference looks big." |
| Too many slices | The chart in use is a pie and there are more than 5 groups | "A pie with 9 slices can't be read. Five is the limit." |
| Too many lines | The chart in use is "Lines" and there are more than 4 lines. Without a date, the first group is along the bottom and is no line. Between two dates, up to 8 are fine | "9 lines in one chart get tangled. Four is the limit." |
| Two scales | "Are there two scales, left and right?" is "Yes". Not for a scatter plot or bubbles, which have two by nature, and not for a table or a pie, which have none | "With two scales, you can make any two lines cross. Use two charts, one above the other." |
| Color alone | "Is color the only way to tell things apart?" is "Yes" | "About 1 in 12 men can't tell some colors apart. Write the names next to the lines or bars." |

A histogram and bars with a target line count as bars here. An area has a cut axis too, and then the line says "People compare the size of the area, so a small difference looks big."

They are shown in this order. The wrong chart comes first, so that the callout never suggests something that doesn't fit either. For a line chart, a cut axis is fine, and then the page says so: "The axis doesn't start at zero. That is fine for lines, but say so in the text."

The three questions are under "How you will draw it". A new chart has "Yes", "No" and "No", the answers that don't warn.

### R12. Using another chart

"The chart you want to use" is a dropdown that starts with "The one the tool suggests", and has: Bars, Columns, Grouped bars, Small bar charts, Stacked bars, Lines, Small line charts, Slope chart, Area, Pie or donut, Scatter plot, Histogram, Box plots, Table, Gauge, 3D chart, Radar chart, Bubbles.

A chart that is in the column "Fits" for the message is fine, and gives no warning of its own.

| Message | Fits | Line for one that doesn't |
|---|---|---|
| Compare things | Bars, Columns, Small bar charts, Table, and grouped bars unless the first choice is small bar charts | ""Pie or donut" isn't the best fit here. To compare things, use bars." with the names of the chart and of the message |
| Change over time | Lines, Columns, Small line charts, an area with up to 4 lines, and a slope chart with 2 dates and up to 8 lines | The same, with "To show change over time, use lines." |
| Parts of a whole | Stacked bars, Bars, Columns, and a pie when there is only one group or date | "To show parts of a whole, use bars with percentages." |
| How values are spread | Histogram, Box plots | "To show how values are spread, use a histogram." |
| How two numbers relate | Scatter plot, Bubbles | "To show how two numbers relate, use a scatter plot." |
| A number against a target | Bars, Columns, Lines, Small bar charts, Small line charts | "To show a number against a target, use bars with a target line." |

The end of the line names the first choice for this chart (R10), and not always the one in the table. A 3D chart, a gauge and a radar chart never fit. When the first choice is a table, only a table fits.

The first choice stays on the page, whatever is chosen here.

### R13. What not to use

Next to the first choice, "What not to use" names the charts that people often take for this message, with the reason. The first choice is never among them.

| Message | Not | Reason |
|---|---|---|
| Compare things | Pie or donut | "People are bad at comparing slices and good at comparing lengths." |
| Compare things | Radar chart | "People look at the shape, and the shape changes when you reorder the spokes." |
| Change over time | Pies in a row | "Nobody can follow one slice from pie to pie." |
| Change over time | Stacked bars | "Only the lowest part has a flat bottom, so only that one can be followed." |
| Parts of a whole | 3D pie | "The slices in front look bigger than they are." |
| Parts of a whole | Treemap | "Its boxes have different shapes, so their sizes are hard to compare." |
| How values are spread | A bar with the average | "Two groups with the same average can be very different." |
| How two numbers relate | Two lines with two scales | "You choose the scales, so you can make it show almost anything." |
| A number against a target | Gauge | "It takes up as much room as a chart and shows only one number." |

### R14. A reason to keep it

"Keep it because" takes a reason in the visitor's own words, such as "The board asked for this pie for ten years". With a reason, all warnings of this chart are closed. They still show, with "Kept because: " and the reason. It doesn't stand in for something that is missing.

The field is always there. Without a warning it changes nothing.

### R15. The advice

When the status is none of the first six, "Use this chart" shows the first choice, its reason and the example, then "What not to use", then the warnings. "Copy advice" copies it as text: what people should see, the chart, the reason, what not to use, and the warnings with the reason to keep them.

- The example is drawn in the page, with invented numbers, and named "Example of bars" for people who can't see it. It is always the same for the same chart. Every line, bar and slice in it has its name written next to it.
- Under it, always: "The rules follow published advice. They can't see your data. If they are wrong this time, write why under "Keep it because"."
- The guide names the published advice.

### R16. Where the rules come from

| Rule | From |
|---|---|
| The message comes first, then the chart | Financial Times, Visual Vocabulary |
| Length and position are read better than angle and area | Cleveland and McGill, "Graphical Perception", 1984 |
| Bars start at zero. At most five slices and four lines. Two scales are not advised | UK Government Analysis Function, "Data visualisation: charts" |
| Color is never the only signal | W3C, Web Content Accessibility Guidelines 2.2, 1.4.1 |

The limits of 30 bars, 8 groups and 3 slices for a first choice are the tool's own.

### R17. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R18. Sample charts

- A "See it with sample charts" button on the empty state opens `/tools/chart-chooser/sample`: the same tool with 14 invented charts, some ready and some with something missing.
- A line at the top of that page says "These are sample charts. Change anything you like. Your own charts are kept separately.", with a "Go to your own charts" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's charts.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample charts" puts them all back.

## Import

### R19. Import

- An "Import charts" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a chart already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each chart found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 charts" (the real number).
- CSV: column names may be in any order and any letter case. Required column: chart. Ignored, because the tool works them out: use, warnings, missing.
- Rows with the same "chart number" belong together. Without that column, neighboring rows with the same title become one chart.
- Rows without a column give a chart without columns.
- Dropdowns are read in any letter case, by the words on the page. Empty means what a new chart has. Anything else is a problem, and the message says what it can be.
- The fields of the chart are on each of its rows in the CSV. They can't differ from row to row, apart from the letter case of a dropdown and cells that are empty.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new chart. Code block marks around the text are ignored. Text that is not part of a chart is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That chart is listed as not imported, with the part that is too long. So is one with more columns than fit.
- Imported charts get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported chart is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R20. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to choose a chart the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for help with a chart." | Downloads `choose-chart.zip` |

- Both come from one file, `src/tools/chart-chooser/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `choose-chart/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open chart | The layout below |
| Download CSV | All charts | `charts.csv`. One row for each column, and one for a chart without any. Columns: chart, what people should see, kind of message, chart you want to use, axis starts at zero, two scales, color alone, keep it because, row, column, kind, how many different, use, warnings, missing, chart number |
| Download backup | All charts | The saved JSON, as a file |
| Restore backup | All charts | Reads a backup file. Asks before replacing existing work |

"use" is the first choice, such as "Bars". "warnings" holds `Cut axis`, `Too many slices`, `Too many lines`, `Two scales`, `Color alone` and `Wrong chart`, with "; " between them. "missing" is the status of the chart, or empty when it is Ready.

```
## Sales for each region

- **What people should see:** The north sells twice as much as any other region
- **Kind of message:** Compare things
- **Axis starts at zero:** Yes
- **Two scales:** No
- **Color alone:** No
- **Use:** Bars

| Column | Kind | How many different |
| --- | --- | --- |
| Region | Group | 6 |
| Sales | Number |  |
```

An unfinished chart exports too. Fields without text are left out. Empty cells stay empty. An empty one says "No columns yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your charts" with a New chart button, and the editor.

- **Empty state:** "Which chart should you use?", then "Say what people should see and what is in your data. You get one type of chart and the reason for it, what not to use, and a warning if your chart could mislead people.", with "Start your first chart", "See it with sample charts", "Import charts" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, "What you want to show", the table of columns with "Add a column" and "Add several at once", then "How you will draw it", then "Use this chart" with the example, what not to use and the warnings, then "Duplicate chart", "Delete chart" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a chart shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the chart open, and a new visit starts at the list.

## Acceptance criteria

### Charts

- **AC-1 (allows)** Given no charts, when I choose "Start your first chart", then a new chart called "Untitled chart" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a chart, when I choose "New chart", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a chart, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a chart, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled chart" again.
- **AC-6 (allows)** Given a chart, when I choose "Add a column", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a chart with three columns, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a chart with 12 columns, then no more can be added, and the tool says so.

### What you want to show

- **AC-11 (refuses)** Given nothing under "What people should see", then the status is "Say what to show". Given a sentence and no kind of message, then it is "Choose the message".
- **AC-12 (refuses)** Given a group without a number under "How many different", then the status is "Say how many". Given a column with numbers, then it is not asked for.
- **AC-13 (refuses)** Given "Change over time" and no date, then the status is "The data doesn't fit" and the callout asks for the date.

### The first choice

- **AC-14 (allows)** Given each row of the table in R10, then the first choice and its reason are the ones in that row.
- **AC-15 (edge)** Given 30 groups, then it is bars. Given 31, then it is a table. Given 1, then the page asks for at least two.
- **AC-16 (edge)** Given 4 lines, then it is lines. Given 5, then it is small line charts.
- **AC-17 (refuses)** Given any chart, then the page shows one first choice and never a list of others.
- **AC-18 (allows)** Given a first choice, then its example is drawn, with a name for people who can't see it, and it makes no request to another host.

### What not to use

- **AC-19 (allows)** Given "Compare things", then a pie and a radar chart are named with the reason for each.
- **AC-20 (refuses)** Given any first choice, then it is never in the list of what not to use.

### Warnings

- **AC-21 (refuses)** Given bars with an axis that doesn't start at zero, then the status is "Fix the warning". Given lines, then it is not, and the page says that it is fine for lines.
- **AC-22 (refuses)** Given a pie with 6 groups, then "Too many slices" is a warning. Given 5, then it is not.
- **AC-23 (refuses)** Given two scales, or color as the only signal, then each is a warning with its reason.
- **AC-24 (refuses)** Given "Pie or donut" to compare things, then the page says that it doesn't fit, and names the first choice.
- **AC-25 (allows)** Given a warning, when I give a reason under "Keep it because", then it no longer counts, and it still shows with the reason. Then the status is "Ready", no callout shows, and the bottom bar shows "0 warnings".
- **AC-26 (allows)** Given the advice, when I choose "Copy advice", then the clipboard holds the chart, the reason, what not to use and the warnings.

### Saving

- **AC-27 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same chart is open.
- **AC-28 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-29 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-30 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-31 (allows)** Given a Ready chart, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-32 (allows)** Given charts with and without columns, when I download CSV, then it has the columns in the listed order, one row for each column, and one row for a chart without any.
- **AC-33 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-34 (refuses)** Given existing charts, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-35 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-36 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two charts with the same title.
- **AC-37 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that chart, and adding it gives the same work.
- **AC-38 (refuses)** Given I have two charts, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-39 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-40 (refuses)** Given a CSV with no "chart" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-41 (edge)** Given a file with one good chart and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-42 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-43 (refuses)** Given a CSV with text after the last column, then that chart is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-44 (refuses)** Given pasted text with a note after the columns, when I preview it, then the note is named and is not in any field.
- **AC-45 (refuses)** Given I have just imported three charts and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-46 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-47 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-48 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready chart with no errors.
- **AC-49 (refuses)** Given `SKILL.md`, then it says to give one first choice and not a list, to say what not to use and why, and never to cut the axis of a bar chart, and to ask for notes without names.
- **AC-50 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-51 (allows)** Given the row is open, when I choose "Download skill", then I get `choose-chart.zip`, which holds only `choose-chart/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-52 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-53 (allows)** Given only a keyboard, then I can make a chart, copy it, delete it and bring it back.
- **AC-54 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a chart, then the page does not scroll sideways.

### Sample charts

- **AC-55 (allows)** Given no charts, when I choose "See it with sample charts", then the tool opens with 14 sample charts, some "Ready" and some not, and every status is there.
- **AC-56 (refuses)** Given I have charts of my own, when I change or delete a sample, then my own charts are unchanged, and "Go to your own charts" shows them.

## Out of scope

- Sending charts to another tool, or importing another tool's files
- Any AI on the site
- Drawing a chart of your own data
- Maps, and charts of how things flow
- Colors, fonts and other styling
- A list of every chart type

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| One choice, or a list? | One. The visitor can use another, and the tool says whether it fits |
| Is a pie ever the first choice? | With two or three parts of a whole. A warning comes only above five slices |
| Does the tool look at the data itself? | No. It asks what the columns are and how many different values they have |
| Is a cut axis always wrong? | For bars it is a warning. For lines it is fine, and the page says so |
| Can a warning stay? | Yes, with one reason for the chart |
| Are there maps? | No. They need more questions, and are often taken when bars would do |
| Does a second number count? | For change over time, as lines of its own. Next to a target it doesn't, as it is often the target |
| Is a table a chart? | It is what the tool says above 30. Every other chart then gets a warning |
| May the advice of the FT be used? | The rules are in the tool's own words. The guide names the sources, and copies nothing from them |
