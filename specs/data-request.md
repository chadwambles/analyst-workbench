# Spec: Data request form

Tool id: `data-request`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Writes down what someone wants to know before anyone pulls data. The tool's point of view: a request starts with a question and not with a table, the answer has to change something, somebody has to decide by a certain day, and "all the data" is not an answer to anything.

## What the visitor can do

1. Create, rename, duplicate and delete requests.
2. Write the questions, each with the part of the data it is about.
3. Say what will be decided with the answers, who decides, when the answers are needed, and what is there already.
4. See requests for data with no question behind them, requests for everything, and two questions in one.
5. Keep something that was flagged, with a reason, also when there is no decision.
6. Copy the finished request, to send to whoever pulls the data.
7. See at a glance which requests are ready and what each unready one is missing.
8. Export one request or all of them.
9. Import requests from a CSV file or pasted text.
10. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:data-request:v1`.

```
{
  "requests": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "asker": "string, up to 80 characters",
      "decision": "string, up to 200 characters",
      "decider": "string, up to 80 characters",
      "by": "string, up to 40 characters",
      "have": "string, up to 200 characters",
      "none": "string, up to 200 characters",
      "questions": [
        {
          "id": "string, unique within the request",
          "text": "string, up to 200 characters",
          "part": "string, up to 200 characters",
          "keep": "string, up to 200 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the array is display order. A request holds up to 50 questions.

## Rules

### R1. Status of a request

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | There are no questions | "Add a question" |
| 2 | A question has no text | "Write every question" |
| 3 | A question sounds like a request for data (R8), and there is no reason to keep it | "Ask a question" |
| 4 | A question asks for everything (R9), and there is no reason to keep it | "Narrow it down" |
| 5 | A question looks like two in one (R10), and there is no reason to keep it | "Split the question" |
| 6 | Two questions have the same text, apart from letter case and spaces, they don't name two different parts of the data, and there is no reason to keep the second one | "Remove the duplicate" |
| 7 | There is no decision, or it only says that there is none (R11), and there is no reason under "Why there is no decision" | "Name the decision" |
| 8 | There is nobody under "Who decides", and no reason under "Why there is no decision" | "Say who decides" |
| 9 | There is no day, or only a word such as "ASAP" (R12) | "Say by when" |
| 10 | There is nothing under "What you already have" | "Say what you have" |
| 11 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, the first question with the problem counts.

### R2. Title

New requests are added at the top of the list, titled "Untitled request". A title can't be empty: clearing it gives "Untitled request" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the request is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Add a question | What do you want to know? | Add a question |
| Write every question | Question 2 has no text. What do you want to know? | Go to question 2 |
| Ask a question | Question 2 asks for data. What do you want to know from it? | Go to question 2 |
| Narrow it down | Question 2 says "all the data". What is the least data that would answer it? | Go to question 2 |
| Split the question | Question 2 looks like two questions in one. Can you split it? | Go to question 2 |
| Remove the duplicate | Questions 1 and 4 are the same. Which one stays? | Go to question 4 |
| Name the decision | What will you decide with the answers? | Go to the decision |
|  | The decision says "nice to know". What will you do differently once you know? | Go to the decision |
| Say who decides | Who makes this decision? | Go to who decides |
| Say by when | What day do you need the answers by? | Go to the day |
|  | "ASAP" is not a date. What day do you need the answers by? | Go to the day |
| Say what you have | What do you already have, such as a report or an older export? If you have nothing, write "Nothing yet". | Go to what you have |

### R4. Counts

The bottom bar shows, for the open request: the number of questions, and how many have something open ("2 to change"). To change are the questions that would give the request one of the statuses 2 to 6, each counted once. One is written as "1 question". A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The parts of a request

Above the questions is "About this request":

| Field | What it is for |
|---|---|
| Who is asking | Optional. A role, such as "Support lead" |
| What you will decide | Such as "Whether to add a second delivery company" |
| Who decides | A role, such as "Operations manager" |
| Answers needed by | Free text with a day in it, such as "June 1, 2027" or "before the board meeting on May 3" |
| What you already have | Such as "The monthly report, but it doesn't say why orders were late" |
| Why there is no decision | Optional. For a request that has to be answered without a decision, such as "The state asks for this number every year". With a reason, nothing is asked about the decision or who decides. The day is still asked for |

Each question has "Question", "Which part of the data" and "Keep it because".

- "Which part of the data" is optional, such as "Orders in Ohio, January to April". It says where to look, so that nobody pulls more than is needed.

### R8. A request for data

A question is a request for data when it has text, and one of these is true:

1. It asks somebody to hand something over. It starts with, after an optional "please", "hi" or "hello": can you, could you, would you or will you, then an optional "please", and then send, give, export, pull, get, share, provide, show, run, make, create, build, prepare, extract, download or email. This also counts with a question mark.
2. It has no question in it. A text has a question in it when it has a question mark, when it starts with a question word, also after a word such as "in", "by" or "for" (how, what, which, who, whose, where, when, why, whether, if, do, does, did, is, are, was, were, can, could, will, would, should, has, have, had), or when it says know, learn, find out, understand, see, tell, check, decide or wonder, followed by one of how, what, which, who, whose, where, when, why, whether or if. Up to two words can be in between, such as "know for sure whether".

So "Sales by region" and "Can you send me the orders?" are requests for data. "How many orders were late" and "I want to know if weekends are slower" are questions. Whole words only, in any letter case.

### R9. Asking for everything

A question asks for everything when "Question" or "Which part of the data" has one of these, as whole words and in any letter case: all the data, all data, all of the data, all our data, all your data, all the fields, all fields, all the columns, all columns, every column, every field, all the tables, all tables, the whole table, the whole database, the entire table, the entire database, full export, complete export, full dump, data dump, raw data, everything, anything you have, whatever you have, all you have, just in case.

The callout names the first one in the text. "Question" is looked at first. "How many people returned everything?" is flagged too, and can be kept with a reason.

### R10. Two questions in one

The same check as in the interview planner and the survey checker. A question is two in one when it has two question marks with words between them, or when "and", "or" or "but" is followed by a second question, such as "How many were late and why?". "How many orders and returns were there?" is one question. "Which part of the data" is not looked at.

### R11. A decision that is none

"What you will decide" says that there is no decision when it starts with one of these, in any letter case: just in case, nice to know, nice to have, good to know, for information, for your information, FYI, curious, curiosity, no decision, nothing yet, not sure yet, don't know yet, to be decided, TBD. In front of it can be: it is, it's, it would be, that is, that's, just, only, I am, I'm, we are, we're, we, I, out of.

So "It would be nice to know" is none. "Which nice to have features to drop" is a decision.

The callout names what it found. A reason under "Why there is no decision" closes it.

### R12. A day that is none

"Answers needed by" has no day when all of its text, apart from letter case, spaces and a "." or "!" at the end, is one of: asap, as soon as possible, soon, now, today if possible, urgent, urgently, whenever, whenever you can, when you can, no rush, no hurry, tbd, later, yesterday, right away, immediately.

Everything else is taken as it is. The tool doesn't check whether a day is real.

### R13. A reason to keep it

"Keep it because" beside a question closes what was found in it by R8 to R10, or that it is there twice, such as "The auditor asks for the full table". It still shows under "What was found", with the reason. It doesn't stand in for a question without text.

The field is there for every question. A reason on a question without findings changes nothing.

### R14. What was found

Under the questions, "What was found" shows each question with a finding of R8 to R10, or that is there twice, in the order of the table: its number, its text, and a line for each finding, in the order below.

| Kind | Line |
|---|---|
| A request for data | "Asks for data. What do you want to know from it?" |
| Everything | "Asks for everything: "all the data". What is the least data that would answer it?" |
| Two in one | "Looks like two questions. Ask them one at a time." |
| The same question twice | "The same as question 1." With two different parts of the data they are two questions |

- With a reason, one more line says "Kept: " and the reason.
- When nothing is found, it says "Nothing found in the wording. Ask yourself what you would do with each answer."
- While no question has text, the part is not shown.
- Under it, always: "This check looks for certain words. It isn't AI. It can miss things, and it can be wrong. If a finding is wrong, write why under "Keep it because"."

### R15. The request to send

When a question has text, "The request" shows what to send, in this order:

1. The title.
2. "What we want to know", with the questions as a numbered list. Behind each is its part of the data: "How many orders arrived late? Data needed: Orders in Ohio, January to April." Questions without text are left out.
3. "What we will decide": the decision, and then "Who decides". With a reason under "Why there is no decision", it says "No decision: " and the reason in their place.
4. When there is a real decision beside that reason (R11), both stay, and the reason follows as "About the decision: ". Nothing the visitor decided is lost.
5. "Answers needed by", "What we already have" and "Who is asking", each on its own line.

- What is still empty is left out, also its name.
- A question without a ".", "?" or "!" at the end gets a "?" when it starts with a question word of R8 other than "whether" and "if", and otherwise a ".". The part of the data gets a "." the same way.
- "Copy request" copies it as text without marks, for an email or a ticket. The reasons under "Keep it because" are not in it.

### R16. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R17. Sample requests

- A "See it with sample requests" button on the empty state opens `/tools/data-request/sample`: the same tool with 13 invented requests, some ready and some with something missing.
- A line at the top of that page says "These are sample requests. Change anything you like. Your own requests are kept separately.", with a "Go to your own requests" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's requests.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample requests" puts them all back.

## Import

### R18. Import

- An "Import requests" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a request already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each request found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 requests" (the real number).
- CSV: column names may be in any order and any letter case. Required column: request. Ignored, because the tool works them out: found, missing.
- Rows with the same "request number" belong together. Without that column, neighboring rows with the same title become one request.
- Rows without any text for a question give an empty request. One with a number under "row" is an empty question.
- The parts above the questions are on each row of the request in the CSV. They can't differ from row to row.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new request. Code block marks around the text are ignored. Text that is not part of a request is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That request is listed as not imported, with the part that is too long. So is one with more questions than fit.
- Imported requests get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported request is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R19. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to write a data request the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a data request." | Downloads `write-data-request.zip` |

- Both come from one file, `src/tools/data-request/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `write-data-request/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open request | The layout below |
| Download CSV | All requests | `data-requests.csv`. One row for each question, and one for a request without any. Columns: request, who is asking, what you will decide, who decides, answers needed by, what you already have, why there is no decision, row, question, which part of the data, keep it because, found, missing, request number |
| Download backup | All requests | The saved JSON, as a file |
| Restore backup | All requests | Reads a backup file. Asks before replacing existing work |

"found" has `Asks for data`, `Asks for everything: "all the data"` and `Two questions`, with "; " between them. "missing" is the status of the request, or empty when it is Ready.

"Copy as Markdown" is for keeping the work, and can be imported. "Copy request" is for whoever pulls the data.

```
## Late deliveries in Ohio

- **Who is asking:** Support lead
- **What you will decide:** Whether to add a second delivery company
- **Who decides:** Operations manager
- **Answers needed by:** June 1, 2027
- **What you already have:** The monthly report, but it doesn't say why orders were late

| Question | Which part of the data | Keep it because | Found |
| --- | --- | --- | --- |
| How many orders arrived late each week? | Orders in Ohio, January to April |  |  |
| Which delivery company handled the late orders? | The same orders |  |  |
```

An unfinished request exports too. Fields without text are left out. Empty cells stay empty. An empty one says "No questions yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your requests" with a New request button, and the editor.

- **Empty state:** "What do you want to know?", then "Write your questions before anyone pulls data. The tool flags requests for "all the data", asks what you will decide with the answers, and gives you a request to send.", with "Start your first request", "See it with sample requests", "Import requests" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, "About this request" with its fields, the table of questions with "Add a question" and "Add several at once", then "What was found", then "The request", then "Duplicate request", "Delete request" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a request shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the request open, and a new visit starts at the list.

## Acceptance criteria

### Requests

- **AC-1 (allows)** Given no requests, when I choose "Start your first request", then a new request called "Untitled request" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a request, when I choose "New request", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a request, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a request, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled request" again.
- **AC-6 (allows)** Given a request, when I choose "Add a question", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a request with three questions, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a request with 50 questions, then no more can be added, and the tool says so.

### Questions

- **AC-11 (refuses)** Given a question with only spaces, then the status is "Write every question" and the callout goes to it.
- **AC-12 (refuses)** Given "Sales by region", then the status is "Ask a question". Given "How many sales did each region have", then it is not.
- **AC-13 (refuses)** Given "Can you send me the orders?", then the status is "Ask a question", also with the question mark.
- **AC-14 (edge)** Given "I want to know if weekends are slower", then it is a question. Given "Know the weekends", then it is not.
- **AC-15 (refuses)** Given "What is in all the data?", then the status is "Narrow it down" and the callout names "all the data". Given the same words only under "Which part of the data", then it is the same.
- **AC-16 (refuses)** Given "How many were late and why?", then the status is "Split the question". Given "How many orders and returns were there?", then it is not.
- **AC-17 (refuses)** Given two questions with the same words in other letter case, then the status is "Remove the duplicate".
- **AC-18 (allows)** Given a question with a finding, when I give a reason under "Keep it because", then it no longer counts, and it still shows with the reason.

### The decision

- **AC-19 (refuses)** Given no decision, then the status is "Name the decision". Given "Nice to know", then it is too, and the callout names "Nice to know".
- **AC-20 (allows)** Given no decision and a reason under "Why there is no decision", then nothing is asked about the decision or who decides, and the day is still asked for.
- **AC-21 (refuses)** Given a decision and nobody who decides, then the status is "Say who decides".
- **AC-22 (refuses)** Given "ASAP" under "Answers needed by", then the status is "Say by when" and the callout names "ASAP". Given "June 1", then it is not.
- **AC-23 (refuses)** Given nothing under "What you already have", then the status is "Say what you have". Given "Nothing yet", then the request is "Ready".

### What was found

- **AC-24 (allows)** Given a question that asks for data and for everything, then there is a line for each, in the order of R14.
- **AC-25 (allows)** Given nothing is found, then the page says so. The line that it is not AI always shows.

### The request

- **AC-26 (allows)** Given a finished request, then "The request" shows its parts in the order of R15, and "Copy request" copies the same as text without marks.
- **AC-27 (refuses)** Given parts that are empty, then neither they nor their names are in it. Reasons to keep a question are never in it.
- **AC-28 (allows)** Given a reason under "Why there is no decision", then the request says "No decision: " and the reason, and not who decides.
- **AC-29 (allows)** Given everything is filled in, then the status is "Ready", no callout shows, and the bottom bar shows "0 to change".

### Saving

- **AC-30 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same request is open.
- **AC-31 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-32 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-33 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-34 (allows)** Given a Ready request, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-35 (allows)** Given requests with and without questions, when I download CSV, then it has the columns in the listed order, one row for each question, and one row for a request without any.
- **AC-36 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-37 (refuses)** Given existing requests, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-38 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-39 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two requests with the same title.
- **AC-40 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that request, and adding it gives the same work.
- **AC-41 (refuses)** Given I have two requests, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-42 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-43 (refuses)** Given a CSV with no "request" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-44 (edge)** Given a file with one good request and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-45 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-46 (refuses)** Given a CSV with text after the last column, then that request is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-47 (refuses)** Given pasted text with a note after the questions, when I preview it, then the note is named and is not in any field.
- **AC-48 (refuses)** Given I have just imported three requests and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-49 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-50 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-51 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready request with no errors.
- **AC-52 (refuses)** Given `SKILL.md`, then it says never to make up a question, a decision or a day, to ask what they want to know when they ask for data, and to ask what will be decided, and to ask for notes without names.
- **AC-53 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-54 (allows)** Given the row is open, when I choose "Download skill", then I get `write-data-request.zip`, which holds only `write-data-request/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-55 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-56 (allows)** Given only a keyboard, then I can make a request, copy it, delete it and bring it back.
- **AC-57 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a request, then the page does not scroll sideways.

### Sample requests

- **AC-58 (allows)** Given no requests, when I choose "See it with sample requests", then the tool opens with 13 sample requests, some "Ready" and some not, and every status is there.
- **AC-59 (refuses)** Given I have requests of my own, when I change or delete a sample, then my own requests are unchanged, and "Go to your own requests" shows them.

## Out of scope

- Sending requests to another tool, or importing another tool's files
- Any AI on the site
- Pulling data, or writing the query
- Checking whether a day is real, or reminding anyone of it
- A price or an estimate of the work
- A list of requests with a queue and a status

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| One question for each request, or several? | Several, up to 50. People ask for a few things at once, and the decision is the same |
| Must there always be a decision? | No. A reason under "Why there is no decision" is enough, because some numbers are required by law |
| Is the day checked? | Only words such as "ASAP" are refused. "Before the board meeting on May 3" is fine |
| Is "Which part of the data" required? | No. The person who asks may not know. The one who pulls the data can ask |
| Is the tool strict about question marks? | No. "How many were late" counts as a question |
| Does it say who should pull the data? | No. That differs in every company |
| Can the finished request be copied before it is Ready? | Yes. What is empty is left out |
