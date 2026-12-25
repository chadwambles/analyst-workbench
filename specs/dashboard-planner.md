# Spec: Dashboard planner

Tool id: `dashboard-planner`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Lists the charts for a dashboard before anyone builds it, each with the question it answers, who asks it, how often, and what they do when the number moves. The tool's point of view: a chart nobody would act on doesn't belong on the page, every chart answers one question for somebody, and a page with too many charts is read by nobody.

## What the visitor can do

1. Create, rename, duplicate and delete dashboards.
2. Write each chart as a question, with who asks it, how often they look, and what they do when it changes.
3. Say where each number comes from.
4. See charts nobody would act on, two charts with the same question, and a page that is too full.
5. Keep something that was flagged, with a reason.
6. Copy the plan for each reader, and a list of charts to build for each source.
7. See at a glance which dashboards are ready and what each unready one is missing.
8. Export one dashboard or all of them.
9. Import dashboards from a CSV file or pasted text.
10. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:dashboard-planner:v1`.

```
{
  "dashboards": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "most": "string, up to 6 characters",
      "full": "string, up to 200 characters",
      "charts": [
        {
          "id": "string, unique within the dashboard",
          "question": "string, up to 200 characters",
          "who": "string, up to 80 characters",
          "often": "empty, daily, weekly, monthly, quarterly or rarely",
          "act": "string, up to 200 characters",
          "source": "string, up to 80 characters",
          "keep": "string, up to 200 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the array is display order. A dashboard holds up to 50 charts.

## Rules

### R1. Status of a dashboard

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | There are no charts | "Add a chart" |
| 2 | A chart has no question | "Write every question" |
| 3 | A chart has nobody under "Who asks" | "Say who asks" |
| 4 | A chart has nothing under "What they do when it changes" | "Say what they will do" |
| 5 | A chart has an action that is none (R8), and there is no reason to keep it | "Find the action" |
| 6 | Two charts have the same question (R9), and there is no reason to keep the second one | "Remove the duplicate" |
| 7 | A chart has no source | "Name the source" |
| 8 | A chart has nothing under "How often" | "Say how often" |
| 9 | "Chart limit" is not a whole number from 1 to 50 | "Fix the limit" |
| 10 | There are more charts than the limit (R10), and there is no reason under "Why you need more" | "Take some charts off" |
| 11 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, the first chart with the problem counts.

### R2. Title

New dashboards are added at the top of the list, titled "Untitled dashboard". A title can't be empty: clearing it gives "Untitled dashboard" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the dashboard is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Add a chart | What is the first question people want answered? | Add a chart |
| Write every question | Chart 2 has no question. What should it answer? | Go to chart 2 |
| Say who asks | Who asks the question in chart 2? | Go to chart 2 |
| Say what they will do | Chart 2 is for "Shift lead". What do they do when the number changes? If the answer is nothing, delete the chart, or write "Nothing" and say under "Keep it because" why it stays. | Go to chart 2 |
| Find the action | Chart 2 says "keep an eye on it". What does someone do differently when the number changes? | Go to chart 2 |
| Remove the duplicate | Charts 1 and 4 seem to ask the same question. Can one chart serve everyone who asks it? | Go to chart 4 |
| Name the source | Where does the number in chart 2 come from? | Go to chart 2 |
| Say how often | How often does someone look at chart 2? | Go to chart 2 |
| Fix the limit | "Chart limit" has to be a whole number from 1 to 50. | Go to the limit |
| Take some charts off | There are 12 charts, and the limit is 8. Which 4 can go, or move to a page of their own? With one too many: Which one can go, or move to a page of its own? | Go to the limit |

### R4. Counts

The bottom bar shows, for the open dashboard: the number of charts, how many readers there are ("3 readers"), and how many charts have something open ("2 to change"). Readers are the different texts under "Who asks", apart from letter case and spaces. To change are the charts that would give the dashboard one of the statuses 2 to 8, each counted once. One is written as "1 chart" and "1 reader". A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. A chart in parts

Each chart has "Question", "Who asks", "How often", "What they do when it changes", "Source" and "Keep it because".

- "Question" is what the chart answers, such as "How many orders are waiting right now?".
- "Who asks" is a role, such as "Shift lead".
- "How often" is a dropdown with "Every day", "Every week", "Every month", "Every quarter" and "Less often". A new row has "Choose", and it can go back to that.
- "What they do when it changes" is something a person does, such as "Calls in one more packer".
- "Source" is a system, a table or a file, such as "Order system".

### R8. An action that is none

"What they do when it changes" says that nobody acts when one of these is true, in any letter case:

1. All of its text is one of: nothing, none, n/a, na, no action, not sure, don't know, unknown, tbd, does nothing, nothing yet, not sure yet, no idea, ?, -.
2. It has one of these, as whole words: keep an eye, keeps an eye, keeping an eye, monitor, monitors, monitoring, monitor it, be aware, is aware, stay informed, stays informed, for information, FYI, just looks, look at it, looks at it, take a look, nice to know, good to know, good to have, know how we are doing, knows how we are doing, see how we are doing, sees how we are doing, track it, tracks it, review it, reviews it, have insight, gain insight, insights.

And it doesn't say what they do then: it has no "then", and none of these, with or without an "s": add, ask, book, buy, call, cancel, change, close, cut, email, fix, give, hire, invite, lower, move, offer, open, order, pay, pick, plan, raise, remove, repair, replace, schedule, send, set, start, stop, switch, talk, tell, turn, visit or write, at the start, after a comma, a period or another mark, or after "and", "or" or "to". "Monitors the queue and calls in one more packer" is an action. "Monitors the calls" is not. "Nothing" on its own never is.

The callout names what it found. The tool never writes an action for you.

### R9. Two charts with the same question

Two charts have the same question when the words that matter are the same. To compare them, the tool takes off letter case, punctuation, accents and double spaces, and leaves out "'s" and these words: how, many, much, what, is, are, was, were, do, does, did, the, a, an, of, our, we, have, has, there, in, on, for, to, right, now, currently, number, count.

The order doesn't matter. So "How many orders are late?" and "Number of late orders" are the same. When nothing is left after that, the whole text is compared. The second chart is the one that is flagged, and it can be kept with a reason, such as "One is for each store".

### R10. A page that is too full

Under "About this dashboard" are "Chart limit" and "Why you need more".

- "Chart limit" starts at 8, and can be any whole number from 1 to 50. Empty counts as 8. It is a rule of thumb, and the page says so.
- Charts without a question count too.
- A reason under "Why you need more" closes it, such as "Operators need every tank in view".

### R11. A reason to keep it

"Keep it because" beside a chart closes what was found in it by R8 and R9. It still shows under "What was found", with the reason. It doesn't stand in for a part that is empty.

The field is there for every chart. A reason on a chart without findings changes nothing.

### R12. What was found

Under the charts, "What was found" shows each chart with a finding of R8 or R9, in the order of the table: its number, its question, and a line for each finding.

| Kind | Line |
|---|---|
| No action | "Nobody acts on it: "keep an eye". What does someone do differently?" |
| Same question | "Asks the same question as chart 1." |

- With a reason, one more line says "Kept: " and the reason.
- When nothing is found, it says "No problems found. Ask the people who use each chart what they did the last time the number changed."
- While no chart has a question, the part is not shown.
- Under it, always: "This check compares words. It isn't AI. It can miss things, and it can be wrong. If a finding is wrong, write why under "Keep it because"."

### R13. The plan

When a chart has a question, "The plan" shows the charts as people will use them.

1. The title.
2. For each reader, in the order of the table, the name as a heading and their charts as a numbered list. Each says the question, how often, and what they do: "How many orders are waiting right now? Every day. When it changes: Calls in one more packer." What is empty is left out.
3. Charts with nobody under "Who asks" come last, under "No reader yet".
4. "Where the numbers come from": each source with the questions of its charts, such as "Order system: How many orders are waiting right now? Which orders are late?". Charts without a source come last, under "No source yet".

- The same reader or source in other letter case is one, with the words of the first one.
- A question without a "?", "." or "!" at the end gets a "?" when it starts with how, what, which, who, where, when, why, is, are, was, were, do, does, did, has, have, can, will, could, would or should, and otherwise a ".". An action without one of the three gets a ".".
- "Copy plan" copies it as Markdown.

### R14. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R15. Sample dashboards

- A "See it with sample dashboards" button on the empty state opens `/tools/dashboard-planner/sample`: the same tool with 13 invented dashboards, some ready and some with something missing.
- A line at the top of that page says "These are sample dashboards. Change anything you like. Your own dashboards are kept separately.", with a "Go to your own dashboards" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's dashboards.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample dashboards" puts them all back.

## Import

### R16. Import

- An "Import dashboards" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a dashboard already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each dashboard found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 dashboards" (the real number).
- CSV: column names may be in any order and any letter case. Required column: dashboard. Ignored, because the tool works them out: found, missing.
- Rows with the same "dashboard number" belong together. Without that column, neighboring rows with the same title become one dashboard.
- Rows without any text for a chart give an empty dashboard. One with a number under "row" is an empty chart.
- "how often" is Every day, Every week, Every month, Every quarter or Less often in any letter case, or also daily, weekly, monthly, quarterly, rarely and yearly. Yearly is "Less often". Empty is not chosen yet. Anything else is a problem, and the message says what it can be.
- "chart limit" that is empty is 8.
- The parts above the charts are on each row of the dashboard in the CSV. They can't differ from row to row.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new dashboard. Code block marks around the text are ignored. Text that is not part of a dashboard is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That dashboard is listed as not imported, with the part that is too long. So is one with more charts than fit.
- Imported dashboards get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported dashboard is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R17. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to plan a dashboard the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a dashboard plan." | Downloads `plan-dashboard.zip` |

- Both come from one file, `src/tools/dashboard-planner/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `plan-dashboard/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open dashboard | The layout below |
| Download CSV | All dashboards | `dashboards.csv`. One row for each chart, and one for a dashboard without any. Columns: dashboard, chart limit, why you need more, row, question, who asks, how often, what they do when it changes, source, keep it because, found, missing, dashboard number |
| Download backup | All dashboards | The saved JSON, as a file |
| Restore backup | All dashboards | Reads a backup file. Asks before replacing existing work |

"found" has `Nobody acts on it: "keep an eye"` and `Same question as chart 1`, with "; " between them. "missing" is the status of the dashboard, or empty when it is Ready.

"Copy as Markdown" is for keeping the work, and can be imported. "Copy plan" is for the people who build it.

```
## Packing floor

- **Chart limit:** 8

| Question | Who asks | How often | What they do when it changes | Source | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- |
| How many orders are waiting right now? | Shift lead | Every day | Calls in one more packer | Order system |  |  |
| Which products come back most? | Buyer | Every month | Asks the supplier for a better box | Returns list |  |  |
```

An unfinished dashboard exports too. Fields without text are left out. Empty cells stay empty. An empty one says "No charts yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your dashboards" with a New dashboard button, and the editor.

- **Empty state:** "What will people do with your dashboard?", then "Write each chart as a question, with who asks it and what they do when the number changes. The tool flags charts nobody would act on, charts that ask the same question, and pages that are too full.", with "Start your first dashboard", "See it with sample dashboards", "Import dashboards" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, "About this dashboard" with its two fields, the table of charts with "Add a chart" and "Add several at once", then "What was found", then "The plan", then "Duplicate dashboard", "Delete dashboard" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a dashboard shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the dashboard open, and a new visit starts at the list.

## Acceptance criteria

### Dashboards

- **AC-1 (allows)** Given no dashboards, when I choose "Start your first dashboard", then a new dashboard called "Untitled dashboard" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a dashboard, when I choose "New dashboard", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a dashboard, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a dashboard, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled dashboard" again.
- **AC-6 (allows)** Given a dashboard, when I choose "Add a chart", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a dashboard with three charts, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a dashboard with 50 charts, then no more can be added, and the tool says so.

### Charts

- **AC-11 (refuses)** Given a chart without a question, then the status is "Write every question" and the callout goes to it.
- **AC-12 (refuses)** Given a chart that nobody asks for, then the status is "Say who asks". Given somebody and no action, then it is "Say what they will do", and the callout names who asks.
- **AC-13 (refuses)** Given "Keep an eye on it", then the status is "Find the action" and the callout names "Keep an eye". Given "Nothing", then it is too.
- **AC-14 (edge)** Given "Monitors the queue and calls in one more packer", then it is an action.
- **AC-15 (refuses)** Given "How many orders are late?" and "Number of late orders", then the status is "Remove the duplicate" and the callout goes to the second one.
- **AC-16 (edge)** Given "How many orders are late?" and "How many orders are lost?", then they are different.
- **AC-17 (refuses)** Given a chart without a source, then the status is "Name the source". Given a source and nothing under "How often", then it is "Say how often".
- **AC-18 (allows)** Given a chart with a finding, when I give a reason under "Keep it because", then it no longer counts, and it still shows with the reason.

### A page that is too full

- **AC-19 (allows)** Given a new dashboard, then "Chart limit" is 8.
- **AC-20 (edge)** Given 8 finished charts and a limit of 8, then the status is "Ready". Given a ninth, then it is "Take some charts off", and the callout says how many can go.
- **AC-21 (allows)** Given too many charts and a reason under "Why you need more", then the status is "Ready".
- **AC-22 (refuses)** Given a limit of 0, 51 or "ten", then the status is "Fix the limit".

### What was found

- **AC-23 (allows)** Given a chart with an action that is none and the same question as another, then there is a line for each.
- **AC-24 (allows)** Given nothing is found, then the page says so. The line that it is not AI always shows.

### The plan

- **AC-25 (allows)** Given charts for two readers, then the plan has each reader once, in the order of the table, with their charts under it.
- **AC-26 (allows)** Given charts from two sources, then the plan says which charts come from each, by number.
- **AC-27 (refuses)** Given a chart that nobody asks for, or without a source, then the plan says so and doesn't leave it out.
- **AC-28 (allows)** Given the plan, when I choose "Copy plan", then the clipboard holds it as Markdown.
- **AC-29 (allows)** Given everything is filled in, then the status is "Ready", no callout shows, and the bottom bar shows "0 to change".

### Saving

- **AC-30 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same dashboard is open.
- **AC-31 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-32 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-33 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-34 (allows)** Given a Ready dashboard, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-35 (allows)** Given dashboards with and without charts, when I download CSV, then it has the columns in the listed order, one row for each chart, and one row for a dashboard without any.
- **AC-36 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-37 (refuses)** Given existing dashboards, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-38 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-39 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two dashboards with the same title.
- **AC-40 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that dashboard, and adding it gives the same work.
- **AC-41 (refuses)** Given I have two dashboards, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-42 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-43 (refuses)** Given a CSV with no "dashboard" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-44 (edge)** Given a file with one good dashboard and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-45 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-46 (refuses)** Given a CSV with text after the last column, then that dashboard is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-47 (refuses)** Given pasted text with a note after the charts, when I preview it, then the note is named and is not in any field.
- **AC-48 (refuses)** Given I have just imported three dashboards and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-49 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-50 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-51 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready dashboard with no errors.
- **AC-52 (refuses)** Given `SKILL.md`, then it says never to make up a reader, an action or a source, to ask what someone does when the number changes, and to leave the type of chart open, and to ask for notes without names.
- **AC-53 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-54 (allows)** Given the row is open, when I choose "Download skill", then I get `plan-dashboard.zip`, which holds only `plan-dashboard/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-55 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-56 (allows)** Given only a keyboard, then I can make a dashboard, copy it, delete it and bring it back.
- **AC-57 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a dashboard, then the page does not scroll sideways.

### Sample dashboards

- **AC-58 (allows)** Given no dashboards, when I choose "See it with sample dashboards", then the tool opens with 13 sample dashboards, some "Ready" and some not, and every status is there.
- **AC-59 (refuses)** Given I have dashboards of my own, when I change or delete a sample, then my own dashboards are unchanged, and "Go to your own dashboards" shows them.

## Out of scope

- Sending dashboards to another tool, or importing another tool's files
- Any AI on the site
- Choosing the type of chart. The chart chooser does that
- Defining a number. KPI cards do that
- Drawing a dashboard or its layout
- Reading any data

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| How many charts are too many? | 8, and the visitor can change it. There is no agreed number, so the page calls it a rule of thumb |
| Does the visitor say which type of chart it is? | No. That comes after the question, and the chart chooser is for that |
| Must every chart have a source? | Yes. A chart without one can't be built |
| Can a chart stay that nobody acts on? | Yes, with a reason, such as a number the law requires on the wall |
| Is "the same question" exact? | No. Small words, order and letter case don't count, so it finds more and is sometimes wrong. A reason closes it |
| Does the plan have the charts in order of importance? | No. They keep the order of the table |
