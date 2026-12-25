# Spec: Release notes writer

Tool id: `release-notes`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Turns a list of changes into notes that people can read: what is new, what is improved, what is fixed, and what they need to do. The tool's point of view: readers don't know your ticket numbers, every change is for someone, and a change that asks people to do something says what and by when.

## What the visitor can do

1. Create, rename, duplicate and delete releases.
2. Paste a list of changes, and say for each what kind it is and who it affects.
3. See words only your own team knows, such as ticket numbers and "refactored".
4. Say what people need to do, and by when.
5. Read the notes as people will get them, and copy them.
6. Keep something that was flagged, with a reason.
7. See at a glance which releases are ready and what each unready one is missing.
8. Export one release or all of them.
9. Import releases from a CSV file or pasted text.
10. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:release-notes:v1`.

```
{
  "releases": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "day": "string, up to 40 characters",
      "intro": "string, up to 300 characters",
      "changes": [
        {
          "id": "string, unique within the release",
          "text": "string, up to 300 characters",
          "kind": "empty, new, improved, fixed or inside",
          "who": "string, up to 100 characters",
          "action": "no or yes",
          "todo": "string, up to 200 characters",
          "by": "string, up to 60 characters",
          "keep": "string, up to 200 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the array is display order. A release holds up to 100 changes.

## Rules

### R1. Status of a release

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | There are no changes | "Add a change" |
| 2 | A change has no text | "Write every change" |
| 3 | A change has no kind | "Choose a kind" |
| 4 | A change has a word only your team knows (R8), and there is no reason to keep it | "Use words people know" |
| 5 | A change doesn't say who it affects | "Say who it is for" |
| 6 | A change sounds as if people have to do something (R9), "People need to act" is "No", and there is no reason to keep it | "Does it need action?" |
| 7 | People need to act, and it doesn't say what they need to do | "Say what to do" |
| 8 | People need to act, and it doesn't say by when | "Say by when" |
| 9 | Two changes have the same text, apart from letter case and spaces, and there is no reason to keep the second one | "Remove the duplicate" |
| 10 | Every change is "Not in the notes", and none has a reason under "Keep it because" | "Nothing to tell" |
| 11 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, the first change with the problem counts. A change of the kind "Not in the notes" is skipped in rows 4 to 8.

### R2. Title

New releases are added at the top of the list, titled "Untitled release". A title can't be empty: clearing it gives "Untitled release" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the release is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Add a change | What is different after this release? | Add a change |
| Write every change | Change 2 has no text. What is different? | Go to change 2 |
| Choose a kind | Is change 2 new, improved or fixed? | Go to change 2 |
| Use words people know | Change 2 says "refactored". What does a customer notice? | Go to change 2 |
| Say who it is for | Who notices change 2? | Go to change 2 |
| Does it need action? | Change 2 says "you need to". Do people have to do something? | Go to change 2 |
| Say what to do | People need to act on change 2. What exactly do they need to do? | Go to change 2 |
| Say by when | By when do people need to act on change 2? | Go to change 2 |
| Remove the duplicate | Changes 1 and 4 say the same thing. Which one stays? | Go to change 4 |
| Nothing to tell | Every change is marked "Not in the notes". Is there really nothing people will notice? If so, say why under "Keep it because". | Go to change 1 |

### R4. Counts

The bottom bar shows, for the open release: the number of changes, how many are in the notes ("6 in the notes"), and how many have something open ("2 to change"). To change are the changes that would give the release one of the statuses 2 to 9, each counted once. One is written as "1 change". A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. Changes

Each change has "Change", "Kind", "Who notices", "People need to act", "What to do", "By when" and "Keep it because".

- "Kind" is a dropdown with "New", "Improved", "Fixed" and "Not in the notes". A new row has "Choose". The last one is for a change nobody outside the team notices. It stays in the list, and out of the notes.
- "People need to act" is "No" or "Yes". A new row has "No". Text under "What to do" or "By when" shows in the notes only with "Yes".
- "By when" is free text, such as "before June 1" or "the next time you sign in".

Above the table are "Day or version", such as "May 3, 2027", and "First line", such as "This month was all about the calendar". Both are optional.

### R8. Words only your team knows

Each of these is a finding, and is marked. Whole words only, in any letter case. An ending counts only when it is in the list.

| Group | Words |
|---|---|
| Ticket numbers | Two or more capitals, a dash and digits, such as "SHOP-214". A "#" with digits right after it. "PR" and a number |
| What was done to the code | refactor, refactored, refactoring, hotfix, bugfix, bug fix, bug fixes, codebase, tech debt, technical debt, legacy code, rewrite, cleanup, clean-up, merge, merged, commit, committed, repo, deploy, deployed, deployment, rollback, unit test, unit tests, test coverage, under the hood |
| Parts of the system | API, endpoint, endpoints, backend, back end, back-end, frontend, front end, front-end, database, DB, schema, query, queries, cache, caching, server, servers, payload, config, middleware, microservice, microservices, module, component, SDK, dependency, dependencies, JSON, null, regex, pipeline |
| How the team works | sprint, epic, backlog, story points, user story, MVP, PoC, stakeholder, stakeholders |
| Saying nothing | various, misc, miscellaneous, several fixes, minor fixes, minor changes, minor improvements, general improvements, performance improvements, stability improvements, optimized, optimization, edge case, edge cases, issue with, fixed an issue, improvements |

- "Library", "branch" and "ticket" are not in the list. Outside a software team they mean something else.
- When words overlap, the longest counts. A word inside a ticket number, such as "API-214", isn't counted again. The same word twice in one change is one finding.
- "UTF-8", "COVID-19" and "ISO-9001" are not ticket numbers. Neither is "A4".
- Your readers may know some of these. Developers know what an API is. That is what "Keep it because" is for.

### R9. Changes that sound like action

A change sounds as if people have to do something when it has one of these, as whole words and in any letter case: you need to, you must, you have to, you should, you will need to, you'll need to, please, make sure, required to, will stop working, stops working, no longer works, will no longer work, no longer supported, will be removed, was removed, has been removed, sign in again, log in again, update your, reset your, before you can.

It is only looked for while "People need to act" is "No".

### R10. A reason to keep it

"Keep it because" beside a change closes what was found in it by R8 and R9, and that it is there twice, such as "Our readers are developers". It still shows under "What was found", with the reason. It doesn't stand in for a part that is empty.

The field is there for every change. A reason on a change without findings changes nothing.

### R11. The notes

When a change with text has the kind New, Improved or Fixed, "The notes" shows them as people will read them:

1. The title, then the day or version, then the first line, as far as they are there.
2. "What you need to do": every change with "Yes", with what to do, and by when, such as "Choose a new password by June 1. For: everyone with an account." When there is nothing under "What to do" yet, it shows the change itself. "By" goes only in front of a day, a month, a time, or words such as "the end of May" and "next week". Otherwise the text is used as it is: "Choose a new password the next time you sign in."
3. "New", "Improved" and "Fixed": the changes of that kind in the order of the table, each with who it is for behind it: "You can pick your own time. For: customers."

- A heading without changes is left out. A change with "Yes" is also under its own kind.
- A text without a period, a question mark or an exclamation point at the end gets a period.
- "Copy notes" copies them as Markdown. "Copy as plain text" copies them without marks, for an email.

### R12. What was found

Under the notes, "What was found" shows each change with a finding of R8 or R9, in the order of the table: its number, its text with the words marked, and a line for each finding.

| Kind | Line |
|---|---|
| A word only your team knows | "Only your team knows "refactored". What does a customer notice?" |
| A ticket number | "Ticket number: "SHOP-214". It means nothing to a customer." |
| Sounds like action | "Sounds like action: "you need to". If people have to do something, say what and by when." |

- With a reason, one more line says "Kept: " and the reason.
- Marked words are bold and underlined, so that they don't depend on color.
- When nothing is found, it says "No problems found. Read it out loud to someone outside your team."
- When nothing is found while something else is still missing, such as who notices, the part is not shown.
- While every change is empty or "Not in the notes", the part is not shown. A duplicate is only in the callout and the bottom bar. A change that is not in the notes has no findings.
- Under it, always: "This check looks for certain words. It isn't AI. It can miss things, and it can be wrong. If a finding is wrong, write why under "Keep it because"."

It never writes other words for you.

### R13. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R14. Sample releases

- A "See it with sample releases" button on the empty state opens `/tools/release-notes/sample`: the same tool with 13 invented releases, some ready and some with something missing.
- A line at the top of that page says "These are sample releases. Change anything you like. Your own releases are kept separately.", with a "Go to your own releases" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's releases.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample releases" puts them all back.

## Import

### R15. Import

- An "Import releases" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a release already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each release found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 releases" (the real number).
- CSV: column names may be in any order and any letter case. Required column: release. Ignored, because the tool works them out: found, missing.
- Rows with the same "release number" belong together. Without that column, neighboring rows with the same title become one release.
- Rows without any text for a change give an empty release. One with a number under "row" is an empty change.
- "kind" is New, Improved, Fixed or Not in the notes in any letter case. "people need to act" is Yes or No, or also y and n. Empty means what a new row has. Anything else is a problem, and the message says what it can be.
- The day and the first line are on each row of the release in the CSV. They can't differ from row to row.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new release. Code block marks around the text are ignored. Text that is not part of a release is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That release is listed as not imported, with the part that is too long. So is one with more changes than fit.
- Imported releases get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported release is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R16. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to write release notes the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for release notes." | Downloads `write-release-notes.zip` |

- Both come from one file, `src/tools/release-notes/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `write-release-notes/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open release | The layout below |
| Download CSV | All releases | `releases.csv`. One row for each change, and one for a release without any. Columns: release, day or version, first line, row, change, kind, who notices, people need to act, what to do, by when, keep it because, found, missing, release number |
| Download backup | All releases | The saved JSON, as a file |
| Restore backup | All releases | Reads a backup file. Asks before replacing existing work |

"found" holds the words of each finding in quotes, such as `Only your team knows "refactored"`, `Ticket number "SHOP-214"` and `Sounds like action "you need to"`, with "; " between them. "missing" is the status of the release, or empty when it is Ready.

"Copy as Markdown" is for keeping the work, and can be imported. "Copy notes" is for the readers.

```
## Library app, May

- **Day or version:** May 3, 2027
- **First line:** This month was all about picking up books.

| Change | Kind | Who notices | People need to act | What to do | By when | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- | --- |
| You can choose the library where you pick up a book | New | Everyone with a card | No |  |  |  |  |
| The old card numbers stop working on June 1 | Improved | People with a card from before 2020 | Yes | Ask for a new card at the desk | June 1 |  |  |
| Books you returned no longer show as late | Fixed | People who return books at night | No |  |  |  |  |
```

An unfinished release exports too. Fields without text are left out. Empty cells stay empty. An empty one says "No changes yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your releases" with a New release button, and the editor.

- **Empty state:** "What changed for the people who use it?", then "Paste your list of changes and get release notes you can copy. The tool flags words only your team knows, and asks who each change is for, what people need to do, and by when.", with "Start your first release", "See it with sample releases", "Import releases" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, "Day or version" and "First line", the table of changes with "Add a change" and "Add several at once", then "The notes", then "What was found", then "Duplicate release", "Delete release" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a release shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the release open, and a new visit starts at the list.

## Acceptance criteria

### Releases

- **AC-1 (allows)** Given no releases, when I choose "Start your first release", then a new release called "Untitled release" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a release, when I choose "New release", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a release, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a release, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled release" again.
- **AC-6 (allows)** Given a release, when I choose "Add a change", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a release with three changes, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a release with 100 changes, then no more can be added, and the tool says so.

### Changes

- **AC-11 (refuses)** Given a change without a kind, then the status is "Choose a kind". Given a kind and nobody under "Who notices", then it is "Say who it is for".
- **AC-12 (allows)** Given a change that is "Not in the notes" with a ticket number and nobody who notices, then nothing is asked about it.
- **AC-13 (refuses)** Given "SHOP-214: refactored the cart", then the status is "Use words people know", and both the number and the word are found.
- **AC-14 (edge)** Given "UTF-8" or "A4", then no ticket number is found. Given "#214", then it is.
- **AC-15 (edge)** Given "BACKEND", then it is found. Given "commitment", then "commit" is not, because only whole words count.
- **AC-16 (allows)** Given a change with a finding, when I give a reason under "Keep it because", then it no longer counts, and it still shows with the reason.
- **AC-17 (refuses)** Given a list where every change is "Not in the notes", then the status is "Nothing to tell".

### What people need to do

- **AC-18 (refuses)** Given "You need to sign in again" and "No" under "People need to act", then the status is "Does it need action?". Given "Yes", or a reason, then it is not.
- **AC-19 (refuses)** Given "Yes" and nothing under "What to do", then the status is "Say what to do". Given what to do and no day, then it is "Say by when".
- **AC-20 (allows)** Given "Yes", what to do and by when, then the notes start with "What you need to do", with all three.

### The notes

- **AC-21 (allows)** Given changes of each kind, then the notes show "New", "Improved" and "Fixed" in that order, and leave out a heading without changes.
- **AC-22 (refuses)** Given a change that is "Not in the notes", then its text is not in the notes.
- **AC-23 (allows)** Given the notes, when I choose "Copy notes", then the clipboard holds them as Markdown. When I choose "Copy as plain text", then it holds them without marks.

### What was found

- **AC-24 (allows)** Given a change with two kinds of finding, then its words are marked, and there is a line for each.
- **AC-25 (allows)** Given nothing is found, then the page says so. The line that it is not AI always shows.
- **AC-26 (refuses)** Given any finding, then nothing on the page offers other words for the change.
- **AC-27 (allows)** Given every change is complete, then the status is "Ready", no callout shows, and the bottom bar shows "0 to change".

### Saving

- **AC-28 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same release is open.
- **AC-29 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-30 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-31 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-32 (allows)** Given a Ready release, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-33 (allows)** Given releases with and without changes, when I download CSV, then it has the columns in the listed order, one row for each change, and one row for a release without any.
- **AC-34 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-35 (refuses)** Given existing releases, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-36 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-37 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two releases with the same title.
- **AC-38 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that release, and adding it gives the same work.
- **AC-39 (refuses)** Given I have two releases, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-40 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-41 (refuses)** Given a CSV with no "release" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-42 (edge)** Given a file with one good release and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-43 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-44 (refuses)** Given a CSV with text after the last column, then that release is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-45 (refuses)** Given pasted text with a note after the changes, when I preview it, then the note is named and is not in any field.
- **AC-46 (refuses)** Given I have just imported three releases and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-47 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-48 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-49 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready release with no errors.
- **AC-50 (refuses)** Given `SKILL.md`, then it says never to add a change that is not in the list it gets, to leave out ticket numbers and words only the team knows, and to ask what people need to do and by when, and to ask for notes without names.
- **AC-51 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-52 (allows)** Given the row is open, when I choose "Download skill", then I get `write-release-notes.zip`, which holds only `write-release-notes/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-53 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-54 (allows)** Given only a keyboard, then I can make a release, copy it, delete it and bring it back.
- **AC-55 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a release, then the page does not scroll sideways.

### Sample releases

- **AC-56 (allows)** Given no releases, when I choose "See it with sample releases", then the tool opens with 13 sample releases, some "Ready" and some not, and every status is there.
- **AC-57 (refuses)** Given I have releases of my own, when I change or delete a sample, then my own releases are unchanged, and "Go to your own releases" shows them.

## Out of scope

- Sending releases to another tool, or importing another tool's files
- Any AI on the site
- Reading changes from a code repository or a ticket system
- Sending the notes
- Writing the text for you
- Languages other than English
- Knowing whether your readers know a word

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| What about changes nobody notices? | They get the kind "Not in the notes". Deleting them would make people wonder if they were forgotten |
| Is a flagged word a mistake? | No. Readers who are developers know what an API is. One reason closes everything found in that change |
| Are ticket numbers taken out by the tool? | No. It flags them. Changing words by itself could take out the wrong thing |
| Where does a change go that needs action? | At the top under "What you need to do", and also under its own kind |
| Is "By when" a real date? | No, free text. "The next time you sign in" is fine |
| Why is there a third kind called "Improved"? | It was called "Better" in the plan. The product owner chose "Improved". It is for something that was there and works better now |
