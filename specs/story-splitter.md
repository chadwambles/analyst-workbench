# Spec: Story splitter

Tool id: `story-splitter`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Cuts a story that is too big into smaller ones that each do something for somebody. The tool's point of view: a slice goes through everything from the screen to the data, however thin it is. "Build the database" is a layer. It gives nobody anything on its own, so it is not accepted as a story without a reason.

## What the visitor can do

1. Create, rename, duplicate and delete stories.
2. Write the big story: who, what and why.
3. Cut it into slices, by path, by rule, by data, by role or by step, with a question for each way.
4. See which slices are only a layer, and which ones don't say what they give.
5. Put the slices in the order to build them, and copy them as stories.
6. See at a glance which stories are ready and what each unready one is missing.
7. Export one story or all of them.
8. Import stories from a CSV file or pasted text.
9. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:story-splitter:v1`.

```
{
  "stories": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "who": "string, up to 80 characters",
      "what": "string, up to 200 characters",
      "why": "string, up to 200 characters",
      "slices": [
        {
          "id": "string, unique within the story",
          "text": "string, up to 200 characters",
          "by": "empty, path, rule, data, role or step",
          "gives": "string, up to 200 characters",
          "who": "string, up to 80 characters",
          "keep": "string, up to 240 characters, why a layer can stay"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the array is display order, and the order to build the slices in. A story holds up to 30 slices. Work saved without "keep" opens with it empty.

## Rules

### R1. Status of a story

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | "Who", "What" or "Why" is empty | "Finish the story" |
| 2 | There are no slices | "Add a slice" |
| 3 | A slice has no text | "Name every slice" |
| 4 | Two slices have the same text | "Say it once" |
| 5 | A slice is a layer (R9) and doesn't say why it can stay | "Cut it another way" |
| 6 | A slice doesn't say what it gives | "Say what each one gives" |
| 7 | A slice doesn't say how it was cut | "Say how you cut it" |
| 8 | There is only one slice | "Cut it again" |
| 9 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, the first slice with the problem counts. Two texts are the same apart from letter case and spaces.

### R2. Title

New stories are added at the top of the list, titled "Untitled story". A title can't be empty: clearing it gives "Untitled story" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the story is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Finish the story | Who is this story for? | Go to who |
|  | What do they want to do? | Go to what |
|  | Why do they want it? A slice can only be judged by that. | Go to why |
| Add a slice | What is the smallest part that already helps somebody? | Add a slice |
| Name every slice | Slice 2 has no text. What can somebody do with it? | Go to slice 2 |
| Say it once | Slices 1 and 3 are the same. What is the difference? | Go to slice 3 |
| Cut it another way | Slice 1, "build the database", is a layer. Nobody can do anything with it yet. What could somebody do first? | Go to slice 1 |
| Say what each one gives | What does somebody get from slice 2, when it is the only one that is there? | Go to slice 2 |
| Say how you cut it | How did you cut slice 2: by path, rule, data, role or step? | Go to slice 2 |
| Cut it again | One slice is not a split. What did you leave out of it? That is the next one. | Add a slice |

### R4. Counts

The bottom bar shows, for the open story: the number of slices, the number of ways used, and the number of slices without "What it gives", such as "4 slices", "2 of 5 ways" and "0 give nothing yet". One slice is written as "1 slice", and "1 gives nothing yet". The number of ways is "1 of 5 ways" when one is used.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The story and its slices

The story has three fields: "Who", "What" and "Why". They are the big story, "As a customer, I want to order online, so that I don't have to call".

A slice has a place, "Slice", "Cut by", "What it gives", "For" and "Why it can stay".

- "Slice" is what somebody can do with it, such as "pay by card". It is read after "I want to".
- "Cut by" is a dropdown with "Path", "Rule", "Data", "Role" and "Step". A new slice has "Choose".
- "What it gives" is what somebody gets when this is the only slice that is there. It is read after "so that".
- "For" is optional. It is who the slice is for when that is somebody else than "Who", such as the baker in a story of a customer. On a wide screen it is on a second line of the row, and on a narrow one it comes after "What it gives".
- "Why it can stay" is optional, and next to "For". It is the reason to keep a slice that is a layer, such as "The list is wrong, customers do test their own server". With a reason, the slice counts as a story everywhere: in the status, in "As stories" and in every export. A slice that is not a layer doesn't need one, and a reason there changes nothing.
- The place is the order to build in. Choosing another place moves the slice.

### R8. Five ways to cut

Under the slices, "Five ways to cut" is a table with a row for each way: its name, a question, and the numbers of the slices that were cut that way.

| Way | Question |
|---|---|
| Path | What is the simplest way through, when nothing goes wrong? |
| Rule | Which rule can wait, or be done by hand at first? |
| Data | Which kind of thing comes first, and which kinds can wait? |
| Role | For whom is it worth the most? |
| Step | Which step helps already, when the others stay as they are? |

A way without a slice says "None yet". The table always shows, also for a new story. Not every way has to be used.

### R9. What a layer is

A slice is a layer when its text, after "to" or "I want to" in front, does one of these:

- It starts with a word for making, and has a word for a part of a system further on, without "to", "in", "on", "into", "from", "of", "with" or "for" between them. So "add a customer to the database" is no layer.
- It starts with a word for a part of a system, with or without "the", "a", "an" or "new" in front.
- It starts with "refactor", with "write tests" or "write unit tests" without "for my" after it, or with "deploy" without "a" or "an" after it.

| Words | List |
|---|---|
| For making | add, build, code, configure, connect, create, define, deploy, design, develop, implement, install, integrate, make, migrate, model, prepare, program, redesign, set up, setup, test, update, upgrade, write |
| For a part of a system | API, architecture, back end, back-end, backend, code base, data model, database, databases, endpoint, endpoints, framework, front end, front-end, frontend, infrastructure, middleware, schema, screens, server, servers, UI, user interface, UX, wireframes |

Whole words count, in any letter case. A "framework agreement" is no framework. The lists leave out words that people who are not developers use too, such as "table", "page", "service", "environment", "pipeline" and "component". So the tool can miss a layer, and call a good slice a layer. Then the visitor says why it can stay, or says it in another way. Above the slices it says: "The tool finds layers with a list of words, not with AI. It can miss one or be wrong. To keep a slice anyway, say why it can stay."

### R10. As stories

When there is a slice with text, "As stories" shows each slice as a sentence, in order, for "For" when it is filled in and for "Who" otherwise: "1. As a customer, I want to pay by card, so that I don't need cash."

- "As an" comes before a word that starts with a, e, i, o, u or "hour". "As a" comes before words that sound like "you" or "won", such as "user", "unique", "utility", "European" and "one-time". When "Who" starts with "a", "an" or "the", that word is used, in small letters.
- "As a" in front of "Who", "to" or "I want to" in front of the slice, "so that" in front of what it gives and a period at the end are not written twice.
- A part that is missing is shown as "...". A slice without text, or that is a layer without a reason to stay, is left out, and "as a story" is empty for it in the exports. The first letter of a slice is made small, unless the next one is a capital too. "!" and "?" at the end stay, without a period. And the numbers are the places of the slices.
- "Copy stories" copies the list as Markdown.

### R11. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R12. Sample stories

- A "See it with sample stories" button on the empty state opens `/tools/story-splitter/sample`: the same tool with 13 invented stories, some ready and some with something missing.
- A line at the top of that page says "These are sample stories. Change anything you like. Your own stories are kept separately.", with a "Go to your own stories" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's stories.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample stories" puts them all back.

## Import

### R13. Import

- An "Import stories" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a story already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each story found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 stories" (the real number).
- CSV: column names may be in any order and any letter case. Required column: title. Ignored, because the tool works them out: as a story and missing.
- Rows with the same "story number" belong together. Without that column, neighboring rows with the same title become one story.
- Rows without a slice, a way or what it gives make a story without slices.
- "Cut by" may be written in any letter case.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new story. Code block marks around the text are ignored. Text that is not part of a story is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That story is listed as not imported, with the part that is too long. So is one with more slices than fit.
- Imported stories get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported story is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R14. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to split stories the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a big story to be split." | Downloads `split-story.zip` |

- Both come from one file, `src/tools/story-splitter/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `split-story/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open story | The layout below |
| Download CSV | All stories | `split-stories.csv`. One row for each slice, and one for a story without any. Columns: title, who, what, why, row, slice, cut by, what it gives, for, why it can stay, as a story, missing, story number |
| Download backup | All stories | The saved JSON, as a file |
| Restore backup | All stories | Reads a backup file. Asks before replacing existing work |

"as a story" is the sentence from R10, without a number. "missing" is the status of the story, or empty when it is Ready.

```
## Order online

- **Who:** customer
- **What:** order online
- **Why:** I don't have to call

| Slice | Cut by | What it gives | For | Why it can stay | As a story |
| --- | --- | --- | --- | --- | --- |
| order one cake and pay in the shop | Path | I can order at night |  |  | As a customer, I want to order one cake and pay in the shop, so that I can order at night. |
| pay by card | Step | I don't need cash |  |  | As a customer, I want to pay by card, so that I don't need cash. |
```

An unfinished story exports too. Fields without text are left out. An empty one says "No slices yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your stories" with a New story button, and the editor.

- **Empty state:** "Cut a story that is too big", then "Write the big story, then cut it into slices that each do something for somebody. The tool turns away slices that are only a layer, such as "build the database".", with "Start your first story", "See it with sample stories", "Import stories" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, the three fields under "The big story", the slices with "Add a slice" and "Add several at once", then "Five ways to cut", then "As stories", then "Duplicate story", "Delete story" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a story shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the story open, and a new visit starts at the list.

## Acceptance criteria

### Stories

- **AC-1 (allows)** Given no stories, when I choose "Start your first story", then a new story called "Untitled story" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a story, when I choose "New story", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a story, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a story, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled story" again.
- **AC-6 (allows)** Given a story, when I choose "Add a slice", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a story with three slices, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a story with 30 slices, then no more can be added, and the tool says so.

### The big story

- **AC-11 (refuses)** Given "Who", "What" or "Why" is empty, then the status is "Finish the story" and the callout goes to the first empty one.
- **AC-12 (refuses)** Given a story without slices, then the status is "Add a slice" and the callout adds one.

### Slices

- **AC-13 (allows)** Given a new slice, then "Cut by" says "Choose" and offers Path, Rule, Data, Role and Step.
- **AC-14 (refuses)** Given "build the database" or "The API", then the status is "Cut it another way" and the callout names the slice.
- **AC-15 (allows)** Given "make a table reservation", "add a page to my album" or "see the status of the server", then it is not a layer.
- **AC-16 (refuses)** Given a slice without "What it gives", then the status is "Say what each one gives". Given one without a way, then it is "Say how you cut it".
- **AC-17 (refuses)** Given two slices with the same text in other letter case, then the status is "Say it once".
- **AC-18 (refuses)** Given one slice that is complete, then the status is "Cut it again". Given two, then it is "Ready" and no callout shows.
- **AC-19 (allows)** Given three slices, when I choose place 1 for the third, then it is the first, also after a refresh.
- **AC-55 (allows)** Given "build the database" with a reason under "Why it can stay", then the slice counts as a story: the callout goes on to the next thing missing, "As stories" shows it, and the CSV and the Markdown have its sentence and the reason. Given a reason of only spaces, then it is still a layer.
- **AC-56 (allows)** Given work saved before "Why it can stay" was there, when I open the tool or restore it as a backup, then it opens with everything in it.

### Five ways to cut

- **AC-20 (allows)** Given a new story, then the five questions show, each with "None yet".
- **AC-21 (allows)** Given slices cut by path and by role, then the table shows their numbers, and the bottom bar shows "2 of 5 ways".

### As stories

- **AC-22 (allows)** Given a customer and the slice "pay by card" that gives "I don't need cash", then it reads "As a customer, I want to pay by card, so that I don't need cash."
- **AC-23 (edge)** Given "an employee", "to see my hours." and "so that I can plan", then no word or period is there twice.
- **AC-24 (allows)** Given two slices, when I choose "Copy stories", then the clipboard holds both sentences as a numbered list.

### Saving

- **AC-25 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same story is open.
- **AC-26 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-27 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-28 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-29 (allows)** Given a Ready story, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-30 (allows)** Given stories with and without slices, when I download CSV, then it has the columns in the listed order, one row for each slice, and one row for a story without any.
- **AC-31 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-32 (refuses)** Given existing stories, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-33 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-34 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two stories with the same title.
- **AC-35 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that story, and adding it gives the same work.
- **AC-36 (refuses)** Given I have two stories, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-37 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-38 (refuses)** Given a CSV with no "title" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-39 (edge)** Given a file with one good story and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-40 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-41 (refuses)** Given a CSV with text after the last column, then that story is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-42 (refuses)** Given pasted text with a note after the slices, when I preview it, then the note is named and is not in any field.
- **AC-43 (refuses)** Given I have just imported three stories and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-44 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-45 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-46 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready story with no errors.
- **AC-47 (refuses)** Given `SKILL.md`, then it says never to give a slice that is only a layer, to say what each slice gives when it is the only one, and to ask me which one comes first, and to ask for notes without names.
- **AC-48 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-49 (allows)** Given the row is open, when I choose "Download skill", then I get `split-story.zip`, which holds only `split-story/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-50 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-51 (allows)** Given only a keyboard, then I can make a story, copy it, delete it and bring it back.
- **AC-52 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a story, then the page does not scroll sideways.

### Sample stories

- **AC-53 (allows)** Given no stories, when I choose "See it with sample stories", then the tool opens with 13 sample stories, some "Ready" and some not, and every status is there.
- **AC-54 (refuses)** Given I have stories of my own, when I change or delete a sample, then my own stories are unchanged, and "Go to your own stories" shows them.

## Out of scope

- Sending stories to another tool, or importing another tool's files
- Any AI on the site
- Checks for each slice, such as what must be allowed and refused. The user story writer does that
- Estimates, points and sprints
- Cutting a story by itself

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| Which ways to cut? | The five in the plan: path, rule, data, role and step |
| How does the tool know a layer? | By a list of words, and it says so. It is not AI. It would rather miss one than turn away a good slice |
| Can a layer be kept with a reason? | Yes, as in the requirement checker. Then it counts as a story everywhere, also in the exports |
| Is one slice enough? | No. A split has at least two |
| Is the order of the slices the order to build? | Yes. The first one is the one to start with |
| Can slices be sent to the user story writer? | No. Tools don't pass work to each other. "Copy stories" and the CSV can be used anywhere |
| How big may a slice be? | The tool doesn't ask. That is for the team |
| What if a slice is for somebody else? | "For" on that slice. Cutting by role often gives such a slice |
| Does a layer show as a story? | Not without a reason to stay. It is left out of "As stories" and has no story in the exports, until it has one or is written in another way |
