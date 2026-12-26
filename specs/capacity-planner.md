# Spec: Capacity planner

Tool id: `capacity-planner`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Works out how much a team can take on in the next period. The tool's point of view: a day at work is not a day for the plan, nobody is planned for all of their time, something always comes up, and work that only one person can do is a risk.

## What the visitor can do

1. Create, rename, duplicate and delete capacity plans.
2. List who is on the team, by role, with days off, meetings and other duties.
3. See how many days are left for work, step by step.
4. List the tasks, with a size in days and who does them.
5. See when more is planned than there is time for, for the team and for each person.
6. See who everything depends on, and when there is little room for surprises.
7. Keep something that was flagged, with a reason.
8. Copy the plan.
9. See at a glance which capacity plans are ready and what each unready one is missing.
10. Export one capacity plan or all of them.
11. Import capacity plans from a CSV file or pasted text.
12. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:capacity-planner:v1`.

```
{
  "plans": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "days": "string, up to 6 characters",
      "hours": "string, up to 6 characters",
      "spare": "string, up to 6 characters",
      "low": "string, up to 200 characters",
      "idle": "string, up to 200 characters",
      "tight": "string, up to 200 characters",
      "alone": "string, up to 200 characters",
      "people": [
        {
          "id": "string, unique within the capacity plan",
          "who": "string, up to 80 characters",
          "off": "string, up to 6 characters",
          "meetings": "string, up to 6 characters",
          "duties": "string, up to 6 characters"
        }
      ],
      "tasks": [
        {
          "id": "string, unique within the capacity plan",
          "task": "string, up to 200 characters",
          "size": "string, up to 6 characters",
          "person": "the id of a person, or empty",
          "backup": "empty, yes or no"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the arrays is display order. A capacity plan holds up to 50 people and 100 tasks. When a person is deleted, their tasks are for anyone, and "backup" is empty again.

## Rules

### R1. Status of a capacity plan

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | "Workdays" is not a whole number from 1 to 130 | "Say how many workdays" |
| 2 | "Hours in a workday" is not a number from 1 to 12 | "Say how long a workday is" |
| 3 | "Room for surprises" is not a number from 5 to 60 | "Leave room for surprises" |
| 4 | There are no people | "Add a person" |
| 5 | A person has no name | "Name everyone" |
| 6 | A person's "Days off" is not a number from 0 to the number of workdays | "Say how many days off" |
| 7 | A person's "Meetings" or "Other duties" is not a number from 0 to 60. "Other duties" can be empty | "Fill in meetings and duties" |
| 8 | A person has no time left for work (R8), and there is no reason under "Why someone has no time" | "Check who has no time" |
| 9 | "Room for surprises" is less than 10, and there is no reason under "Why so little room" | "Leave more room" |
| 10 | There are no tasks | "Add a task" |
| 11 | A task has no text | "Name every task" |
| 12 | A task's "Size in days" is not a number from 0.1 to 500 | "Give every task a size" |
| 13 | A task has a person, and nothing is chosen under "Can someone else do it" | "Say if someone else can do it" |
| 14 | Everything depends on one person (R10), and there is no reason under "Why one person is fine" | "Don't depend on one person" |
| 15 | More is planned than there is time for (R9), and there is no reason under "Why it still fits" | "Plan less" |
| 16 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, the first person or task with the problem counts.

### R2. Title

New capacity plans are added at the top of the list, titled "Untitled capacity plan". A title can't be empty: clearing it gives "Untitled capacity plan" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the capacity plan is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Say how many workdays | How many workdays are in this period? Use a whole number from 1 to 130. Two weeks is 10. | Go to "Workdays" |
| Say how long a workday is | How many hours are in a workday? Use a number from 1 to 12, such as 8 or 7.5. | Go to "Hours in a workday" |
| Leave room for surprises | How much time do you keep free for sick days, bugs and questions? Use a percentage from 5 to 60. Many teams start with 20. | Go to "Room for surprises" |
| Add a person | Who is on the team? Write a role, not a name. | Add a person |
| Name everyone | Person 2 has no role. What do they do? | Go to person 2 |
| Say how many days off | How many days off does "Tester" have? Use a number from 0 to 10. Count holidays, and the days a part-time person doesn't work. | Go to person 2 |
| Fill in meetings and duties | How many hours a week does "Tester" spend in meetings? Use a number from 0 to 60. | Go to person 2 |
|  | How many hours a week does "Tester" spend on other duties? Use a number from 0 to 60, or leave it empty. | Go to person 2 |
| Check who has no time | "Tester" has no time left for work. Check the days off and the hours. If it's right, say why under "Why someone has no time". | Go to person 2 |
| Leave more room | You keep only 5 percent free. What happens when someone is sick for a day? Leave more room, or say why this is enough under "Why so little room". | Go to "Room for surprises" |
| Add a task | What do you want to get done in this period? Start with the most important task. | Add a task |
| Name every task | Task 2 has no text. What has to be done? | Go to task 2 |
| Give every task a size | How many days of work is "Refund screen"? Use a number from 0.1 to 500. A guess is fine. | Go to task 2 |
| Say if someone else can do it | If "Tester" is out, can someone else do "Refund screen"? | Go to task 2 |
| Don't depend on one person | 12 of the 20 planned days are for tasks that only "Tester" can do. Who can learn it, or what can wait? If it's fine, say why under "Why one person is fine". | Go to "Why one person is fine" |
| Plan less | 20 days are planned, but only 16.4 are left for work. What can wait? If it does fit, say why under "Why it still fits". | Go to "Why it still fits" |
|  | "Tester" has 9 days of tasks, but only 6.2 days left for work. What can wait, or who can take over? If it does fit, say why under "Why it still fits". | Go to "Why it still fits" |

### R4. Counts

The bottom bar shows, for the open capacity plan: the number of people ("4 people"), the number of tasks, the days that are left for work ("16.4 days left for work"), and how many people and tasks have something open ("2 to change"). To change are the people and tasks that would give the capacity plan one of the statuses 5 to 8 or 11 to 13, each counted once. One is written as "1 person" and "1 task". The days are 0 while they can't be worked out. A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The parts of a capacity plan

"About this capacity plan" has:

| Field | What it is for |
|---|---|
| Workdays | The workdays in the period, such as 10 |
| Hours in a workday | Such as 8 |
| Room for surprises | The part of the time that stays free, as a percentage, such as 20 |
| Why so little room | Optional. For less than 10 percent |
| Why someone has no time | Optional. For someone who is on leave, or does other work all the time |
| Why it still fits | Optional. For more work than there is time for |
| Why one person is fine | Optional. For work that depends on one person |

"The team" is a table with:

- "Who": a role, such as "Tester". Two people with one role are "Tester 1" and "Tester 2".
- "Days off": holidays, vacation, and the days that a part-time person doesn't work.
- "Meetings": hours a week.
- "Other duties": hours a week, such as support or training. Empty counts as 0.

"The work" is a table with:

- "Task", such as "Refund screen".
- "Size in days": days of work, not days on the calendar.
- "Who does it": a dropdown with the people. Its empty choice is "Anyone on the team".
- "Can someone else do it": "Yes" or "No, only this person". It only counts with a person, and starts empty again when another person does it.

Days, hours and percentages can have two digits after the point, and workdays none. In a callout, a role and a task are cut at 60 characters, with "..." behind them.

### R8. The days left for work

For each person, in days, each step rounded to one decimal place before the next one:

1. Workdays, minus days off. That is how long the person is there.
2. Meetings and duties: that time, times the hours a week for both, divided by 5 times the hours in a workday. It is never more than the time from step 1.
3. Room for surprises: what is left after step 2, times the percentage.
4. Left for work: what is left after steps 1 to 3.

So with 10 workdays of 8 hours, 2 days off, 5 hours of meetings, 3 hours of support and 20 percent room: 8 days there, 1.6 days of meetings and duties, 1.3 days of room, and 5.1 days left for work.

- Only people with good numbers under "Days off", "Meetings" and "Other duties" count. Nobody counts while "Workdays", "Hours in a workday" or "Room for surprises" isn't good.
- The team has the sum of all people. Nothing is ever worked out for a full 100 percent, because the room for surprises is 5 percent or more.
- A person has no time left when step 4 gives 0.

### R9. More planned than there is time for

- For the team: the sizes of all tasks with a good size, against the days left for work of all people.
- For each person: the sizes of the tasks that are theirs, against their own days.
- Exactly as much is fine. The first of these that is too much is in the callout: the team, and then the people in the order of the table.
- "Why it still fits" closes all of it. It still shows under "Where the days go".
- Nothing is too much for the team until all people count (R8). A person who doesn't count is left out.

### R10. Everything depends on one person

Everything depends on one person when at least half of the planned days are tasks with "No, only this person" for the same person, and the team has two people or more. The one with the most counts, and with the same days, the first one in the table. "Why one person is fine" closes it. It still shows under "Where the days go".

### R11. Where the days go

When a person counts, "Where the days go" shows a table with a row for each person who does, in the order of the table: "Who", "Workdays", "Days off", "Meetings and duties", "Room for surprises", "Left for work" and "Planned".

- "Planned" has the days of the tasks that are theirs. With more than is left, it says "9, too much".
- When there are tasks for anyone, a row "Anyone on the team" has only their days, under "Planned".
- The last row is "Total", with the sum of each column. When it is more than the team has, it says "20, too much".
- Under it: "Each number is rounded to one decimal place before the next step, so you can check the math. Days off come first, then meetings and duties, then room for surprises."
- When everything depends on one person (R10), one more line says "12 of the 20 planned days are for tasks that only "Tester" can do." With all of them it is "All of the 20 planned days are". A person without a role is "Person 2".
- Numbers have no "0" at the end: "6" and not "6.0".

### R12. The plan

When a person counts and a task has text, "The plan" has what to send:

1. The title.
2. "We have 16.4 days for work, and 14 are planned." With too much: "We have 16.4 days for work, and 20 are planned. That is 3.6 too many." While someone doesn't count: "1 person isn't counted yet."
3. "Why it still fits", when more is planned than there is time for and there is a reason.
4. For each person with tasks, and then for "Anyone on the team", a heading and a point for each task, in the order of the table: "Refund screen: 5 days." or "Refund screen: 1 day. Nobody else can do it." Without a good size, it is "Refund screen."
5. "Room for surprises": "20 percent of the time stays free."

A task without text is left out. Behind each person is what they have: "Tester: 5.1 days left for work". "Copy plan" copies it as Markdown. "Copy as plain text" copies it without marks.

### R13. Adding several at once

Under the tables, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R14. Sample capacity plans

- A "See it with sample capacity plans" button on the empty state opens `/tools/capacity-planner/sample`: the same tool with 21 invented capacity plans, some ready and some with something missing.
- A line at the top of that page says "These are sample capacity plans. Change anything you like. Your own capacity plans are kept separately.", with a "Go to your own capacity plans" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's capacity plans.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample capacity plans" puts them all back.

## Import

### R15. Import

- An "Import capacity plans" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a capacity plan already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each capacity plan found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 capacity plans" (the real number).
- CSV: column names may be in any order and any letter case. Required column: capacity plan. Ignored, because the tool works them out: left for work, missing.
- Rows with the same "capacity plan number" belong together. Without that column, neighboring rows with the same title become one capacity plan.
- The CSV has a row for each person, and then one for each task. "row" says which: "person 1" or "task 2". Without that column, a row with something under "who" is a person, and one with something under "task" is a task.
- "who does it" has the number and the role of a person, such as "2. Tester". The number alone is enough. One that is not a person of this plan is a problem. Empty is anyone on the team, and so is "Anyone on the team".
- "can someone else do it" is Yes or No, only this person in any letter case, or also no. Empty is not chosen yet. Anything else is a problem, and the message says what it can be.
- A number that isn't good comes in as it is, and the status asks for it.
- The parts above the tables are on each row of the capacity plan in the CSV. They can't differ from row to row.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new capacity plan. Code block marks around the text are ignored. Text that is not part of a capacity plan is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That capacity plan is listed as not imported, with the part that is too long. So is one with more people than fit.
- Imported capacity plans get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported capacity plan is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R16. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to plan capacity the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a capacity plan." | Downloads `plan-capacity.zip` |

- Both come from one file, `src/tools/capacity-planner/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `plan-capacity/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open capacity plan | The layout below |
| Download CSV | All capacity plans | `capacity-plans.csv`. One row for each person, then one for each task, and one for a capacity plan without any. Columns: capacity plan, workdays, hours in a workday, room for surprises, why so little room, why someone has no time, why it still fits, why one person is fine, row, who, days off, meetings, other duties, task, size in days, who does it, can someone else do it, left for work, missing, capacity plan number |
| Download backup | All capacity plans | The saved JSON, as a file |
| Restore backup | All capacity plans | Reads a backup file. Asks before replacing existing work |

"left for work" is about the person: the days of R8, or empty while they can't be worked out. "missing" is the status of the capacity plan, or empty when it is Ready.

"Copy as Markdown" is for keeping the work, and can be imported. "Copy plan" is for the readers.

```
## Two weeks in June

- **Workdays:** 10
- **Hours in a workday:** 8
- **Room for surprises:** 20

### People

| Who | Days off | Meetings | Other duties | Left for work |
| --- | --- | --- | --- | --- |
| Developer 1 | 0 | 5 |  | 7 |
| Developer 2 | 2 | 5 | 3 | 5.1 |
| Tester | 1 | 4 | 4 | 5.8 |

### Tasks

| Task | Size in days | Who does it | Can someone else do it |
| --- | --- | --- | --- |
| Refund screen | 6 | 1. Developer 1 | Yes |
| New receipt | 4 | 2. Developer 2 | Yes |
| Test the refunds | 3 | 3. Tester | No, only this person |
| Clean up old orders | 2 |  |  |
```

An unfinished capacity plan exports too. Fields without text are left out. Empty cells stay empty. An empty one says "No people yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your capacity plans" with a New capacity plan button, and the editor.

- **Empty state:** "How much can the team really take on?", then "Plan the next two weeks, a month or a quarter. List who is on the team, with days off, meetings and other duties. The tool shows how many days are left for work, step by step. Then list the tasks. It flags a plan that is too full, too little room for surprises, and work that only one person can do.", with "Start your first capacity plan", "See it with sample capacity plans", "Import capacity plans" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, "About this capacity plan" with its fields, "The team" with "Add a person", "The work" with "Add a task", each with "Add several at once", then "Where the days go", then "The plan", then "Duplicate capacity plan", "Delete capacity plan" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a capacity plan shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the capacity plan open, and a new visit starts at the list.

## Acceptance criteria

### Capacity plans

- **AC-1 (allows)** Given no capacity plans, when I choose "Start your first capacity plan", then a new capacity plan called "Untitled capacity plan" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a capacity plan, when I choose "New capacity plan", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a capacity plan, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a capacity plan, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled capacity plan" again.
- **AC-6 (allows)** Given a capacity plan, when I choose "Add a person", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a capacity plan with three people, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a capacity plan with 50 people, then no more can be added, and the tool says so.

### The team

- **AC-11 (refuses)** Given 0 or 131 workdays, then the status is "Say how many workdays". Given 0 or 13 hours, then it is "Say how long a workday is".
- **AC-12 (refuses)** Given nothing or 4 under "Room for surprises", then the status is "Leave room for surprises".
- **AC-13 (refuses)** Given 5 percent, then the status is "Leave more room" once the team is filled in, and a reason closes it.
- **AC-14 (refuses)** Given a person without a role, then the status is "Name everyone". Given a role and no days off, then it is "Say how many days off". Given 0, then it is fine.
- **AC-15 (refuses)** Given more days off than workdays, then the status is "Say how many days off", and the callout names the most it can be.
- **AC-16 (refuses)** Given no number under "Meetings", then the status is "Fill in meetings and duties". Given nothing under "Other duties", then it is fine.
- **AC-17 (refuses)** Given a person with all days off, then the status is "Check who has no time", and a reason closes it.

### Where the days go

- **AC-18 (allows)** Given 10 workdays of 8 hours, 2 days off, 5 hours of meetings, 3 hours of duties and 20 percent room, then the table shows 10, 2, 1.6, 1.3 and 5.1.
- **AC-19 (allows)** Given the example under "Exports", then "Total" has 17.9 days left for work, and 15 planned.
- **AC-20 (edge)** Given a person whose numbers aren't good yet, then that person is not in the table, and the others are.

### The work

- **AC-21 (refuses)** Given a task without text, then the status is "Name every task". Given text and no size, then it is "Give every task a size".
- **AC-22 (allows)** Given a task for anyone, then nothing more is asked about it. Given a person, then the status is "Say if someone else can do it" until that is chosen.
- **AC-23 (refuses)** Given more planned than the team has, then the status is "Plan less", the callout has both numbers, and "Total" says "too much".
- **AC-24 (edge)** Given exactly as much planned as there is, then it fits.
- **AC-25 (refuses)** Given one person with too much and a team with enough, then the status is "Plan less", and the callout names that person.
- **AC-26 (allows)** Given a reason under "Why it still fits", then the status goes on, and the table still says "too much".
- **AC-27 (refuses)** Given half of the planned days or more that only one person can do, then the status is "Don't depend on one person". Given a team of one, then it is not.
- **AC-28 (edge)** Given a task of a person, when I delete the person, then the task is for anyone. When I choose Undo, then it is theirs again.

### The plan

- **AC-29 (allows)** Given people and tasks, then "The plan" has the days, the tasks for each person and the room for surprises.
- **AC-30 (allows)** Given the plan, when I choose "Copy plan", then the clipboard holds it as Markdown, and "Copy as plain text" gives it without marks.
- **AC-31 (allows)** Given everything is filled in, then the status is "Ready", no callout shows, and the bottom bar shows "0 to change".

### Saving

- **AC-32 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same capacity plan is open.
- **AC-33 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-34 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-35 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-36 (allows)** Given a Ready capacity plan, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-37 (allows)** Given capacity plans with and without people, when I download CSV, then it has the columns in the listed order, one row for each person, and one row for a capacity plan without any.
- **AC-38 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-39 (refuses)** Given existing capacity plans, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-40 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-41 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two capacity plans with the same title.
- **AC-42 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that capacity plan, and adding it gives the same work.
- **AC-43 (refuses)** Given I have two capacity plans, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-44 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-45 (refuses)** Given a CSV with no "capacity plan" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-46 (edge)** Given a file with one good capacity plan and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-47 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-48 (refuses)** Given a CSV with text after the last column, then that capacity plan is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-49 (refuses)** Given pasted text with a note after the people, when I preview it, then the note is named and is not in any field.
- **AC-50 (refuses)** Given I have just imported three capacity plans and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-51 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-52 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-53 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready capacity plan with no errors.
- **AC-54 (refuses)** Given `SKILL.md`, then it says never to make up a number, to use roles and no names, to show the math step by step, never to plan someone for all of their time, and to ask if someone else can do a task, and to ask for notes without names.
- **AC-55 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-56 (allows)** Given the row is open, when I choose "Download skill", then I get `plan-capacity.zip`, which holds only `plan-capacity/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-57 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-58 (allows)** Given only a keyboard, then I can make a capacity plan, copy it, delete it and bring it back.
- **AC-59 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a capacity plan, then the page does not scroll sideways.

### Sample capacity plans

- **AC-60 (allows)** Given no capacity plans, when I choose "See it with sample capacity plans", then the tool opens with 21 sample capacity plans, some "Ready" and some not, and every status is there.
- **AC-61 (refuses)** Given I have capacity plans of my own, when I change or delete a sample, then my own capacity plans are unchanged, and "Go to your own capacity plans" shows them.

## Out of scope

- Sending capacity plans to another tool, or importing another tool's files
- Any AI on the site
- A forecast from what the team finished before. The release forecaster does that
- A calendar, dates or the order of the work
- Which task matters most. The prioritization scorer does that
- Real names, or how well someone works
- Points instead of days

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| Which unit? | Days of work. Meetings and duties are hours a week, because that is how a calendar shows them |
| How much room for surprises is enough? | The visitor decides, from 5 to 60 percent. Less than 10 is flagged. A rule of thumb |
| Can someone be planned for 100 percent? | No. The room is never less than 5 percent, and there is no way around it. More tasks than days are possible with a reason |
| Does every task need a person? | No. "Anyone on the team" is fine, and counts for the team only |
| When does everything depend on one person? | When half of the planned days or more are tasks that only that person can do. A rule of thumb |
| How is it rounded? | After each step, to one decimal place. A sum that anyone can check is worth more than the last digit |
| Can two people share a task? | As two tasks, one for each |
| Does part-time have a field? | No. The days they don't work go under "Days off", and the page says so |
