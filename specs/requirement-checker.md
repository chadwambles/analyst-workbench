# Spec: Requirement checker

Tool id: `requirement-checker`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Shows which requirements nobody could test, with the words that cause it. The tool's point of view: a requirement is ready only when it says who does what, holds one need, has a number where one is needed, and uses no word that two people would measure differently. It points and asks. It never rewrites for you.

## What the visitor can do

1. Create, rename, duplicate and delete lists.
2. Paste requirements, or type them one by one.
3. See each word that makes a requirement hard to test, and the question it leaves open.
4. Give a reason when a requirement can stay as it is.
5. See at a glance which lists are ready and what each unready one is missing.
6. Export one list or all of them.
7. Import lists from a CSV file or pasted text.
8. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:requirement-checker:v1`.

```
{
  "lists": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "requirements": [
        {
          "id": "string, unique within the list",
          "text": "string, up to 500 characters",
          "ref": "string, up to 40 characters, such as REQ-12",
          "keep": "string, up to 240 characters, why it can stay as it is"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the array is display order. A list holds up to 200 requirements.

## Rules

### R1. Status of a list

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | There are no requirements | "Add a requirement" |
| 2 | A requirement has no text | "Write every requirement" |
| 3 | A requirement has an open finding of "No actor" (R7) | "Say who does it" |
| 4 | A requirement has an open finding of "Two needs" | "Split two needs" |
| 5 | A requirement has an open finding of "No number" | "Add a number" |
| 6 | A requirement has an open finding of "Vague" | "Replace vague words" |
| 7 | Two requirements have the same text, apart from letter case and spaces | "Take out the one that is there twice" |
| 8 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

A finding is open while its requirement has no reason to stay (R12). Two requirements with the same text can't be kept with a reason.

### R2. Title

New lists are added at the top of the list, titled "Untitled list". A title can't be empty: clearing it gives "Untitled list" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the list is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Add a requirement | What does it have to do? | Add a requirement |
| Write every requirement | Requirement 2 is empty. What does it have to do? | Go to requirement 2 |
| Say who does it | Requirement 2 does not say who does it. Who, or which system? | Go to requirement 2 |
| Split two needs | Requirement 2 holds two needs. If only one of them works, is it done? | Go to requirement 2 |
| Add a number | Requirement 2 says "within" without a number. How much? | Go to requirement 2 |
| Replace vague words | Requirement 2 says "fast". How would you measure it? | Go to requirement 2 |
| Take out the one that is there twice | Requirements 1 and 4 say the same. Which one stays? | Go to requirement 4 |

### R4. Counts

The bottom bar shows, for the open list: the number of requirements, how many have an open finding ("2 to change"), and how many stay with a reason ("1 kept"). A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. What is found

Each requirement is compared with the word lists in R8 to R11. Whole words only, in any letter case. The tool looks for words. It does not understand the text, and says so on the page (R13).

Kinds, in the order they are shown:

| Kind | What it means |
|---|---|
| No actor | It does not say who, or which system, has to do it |
| Two needs | More than one thing has to be true |
| No number | A limit without a number |
| Vague | A word that two people would measure differently |

An empty requirement has no findings.

### R8. No actor

The duty words are: must, shall, should, will, has to, have to, needs to, need to.

A requirement has no actor when one of these is true. The first that matches wins, and only one is shown.

| Case | Example | Words marked |
|---|---|---|
| There is no duty word | "Password reset by email" | Nothing |
| Nothing stands before the first duty word, or only a pronoun: it, they, this, that, these, those, there, he, she, you, we, one | "It must close after an hour" | The pronoun, if there is one |
| The first duty word is followed by "be" (also "not be", "always be", "also be", "only be", "never be") and a word such as "sent" or one that ends in "ed", and no "by" comes later in the text | "The total must be shown" | From the duty word up to that word |

- A mark in front, such as "1." or "-", an opening bracket and quotes are nothing.
- What counts before the duty word is the last word. "If the card is refused, it must stop" has a pronoun there. "also", "always", "only", "never" and "then" are skipped.
- The words that don't end in "ed" are: sent, made, shown, done, kept, paid, written, built, given, found, read, sold, held, told, put, set, seen, chosen, taken, hidden, left, cut, drawn, bought, brought, met, run.
- "be allowed", "be required" and "be based" are fine, because the one in front is the actor: "A guest must be allowed to cancel". So is "be red", which is a color.

### R9. Two needs

A requirement has two needs when one of these is true. Each place is a finding.

- It has a second duty word. The second and later ones are marked: "The shop must send a receipt and must save the order".
- It has "and/or". That is marked.
- After the first duty word comes "and" or "or" (also "and then", "and also"), directly followed by one of these verbs: add, allow, approve, archive, block, calculate, cancel, change, check, close, compare, confirm, copy, create, delete, display, download, edit, email, export, hide, import, keep, let, list, lock, log, make, notify, open, pay, print, read, receive, record, refuse, reject, remove, save, search, see, select, send, show, sort, stop, store, submit, tell, track, update, upload, view, warn, write. Both words are marked: "The shop must pack and send the order".

### R10. No number

The limit words are: within, at least, at most, no more than, no less than, more than, less than, fewer than, up to, faster than, slower than, longer than, shorter than, higher than, lower than, maximum, minimum.

A limit word is a finding when no number comes after it before the end of the sentence. For "maximum" and "minimum", a number anywhere in the sentence is enough.

- A number is a digit, or one of: zero, one, two, three, four, five, six, seven, eight, nine, ten, eleven, twelve, fifteen, twenty, thirty, forty, fifty, sixty, ninety, hundred, thousand, million, half, twice, once, a second, a minute, an hour, a day, a week, a month, a year.
- "up to date" is not a limit.
- A period ends no sentence after approx, ca, e.g, i.e, max or min, or in "No. 5".
- When limit words overlap, the longest counts: "no more than" is one finding.

### R11. Vague

Each of these is a finding, and is marked.

| Group | Words |
|---|---|
| Speed and time | fast, quick, quickly, rapid, rapidly, slow, soon, timely, promptly, immediately, instantly, as soon as possible, asap, real time, real-time |
| How often | often, sometimes, regularly, periodically, occasionally, frequently, usually, normally, typically |
| How it feels | easy, easily, simple, simply, user-friendly, user friendly, intuitive, friendly, convenient, seamless, seamlessly, modern, nice, attractive, clear, clearly |
| How good | good, better, best, high quality, robust, reliable, reliably, flexible, scalable, efficient, efficiently, effective, effectively, secure, securely, stable, state of the art, properly, correctly |
| How much | some, several, many, few, various, enough, sufficient, sufficiently, adequate, adequately, reasonable, reasonably, large, small, significant, significantly, approximately, roughly, minimal |
| Left open | etc, and so on, appropriate, appropriately, suitable, relevant, normal, usual, typical, if possible, where possible, if needed, as needed, where needed, if necessary, when necessary, where necessary, as necessary, as required, if appropriate, as appropriate, optimize, optimise, maximize, maximise, minimize, minimise |

When words overlap, the longest counts: "as soon as possible" is one finding, and so is "if appropriate". The same word twice in one requirement is one finding with both places marked.

### R12. A reason to stay

"Why it can stay" beside a requirement takes a reason in the visitor's own words, such as "The law uses this word". With a reason, all findings of that requirement are closed. They still show, with the reason, and no longer count for the status. Taking the reason away opens them again.

The field is there for every requirement. A reason on a requirement without findings changes nothing.

### R13. What was found

Under the table, "What was found" shows each requirement that has a finding, in the order of the table: its number in the table, its reference if it has one, its text with the words marked, and a line for each finding.

| Kind | Line |
|---|---|
| No actor | "No actor. Who does it, or which system?" |
| Two needs | "Two needs: "and send". Give each a requirement of its own." |
| No number | "No number: "within". How much, or how long?" |
| Vague | "Vague: "fast". How would you measure it?" |

- With a reason, one more line says "Stays: " and the reason.
- Marked words are bold and underlined, so that they don't depend on color.
- When nothing is found, it says "Nothing was found. Ask someone who has to test it how they would."
- When there is no text yet, the part is not shown.
- Under it, always: "This is a list of words and rules, not AI. It can miss things, and it can be wrong. When it is, say why the requirement can stay."

It never suggests new words.

### R14. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R15. Sample lists

- A "See it with sample lists" button on the empty state opens `/tools/requirement-checker/sample`: the same tool with 12 invented lists, some ready and some with something missing.
- A line at the top of that page says "These are sample lists. Change anything you like. Your own lists are kept separately.", with a "Go to your own lists" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's lists.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample lists" puts them all back.

## Import

### R16. Import

- An "Import lists" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a list already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each list found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 lists" (the real number).
- CSV: column names may be in any order and any letter case. Required column: list. Ignored, because the tool works them out: found, missing.
- Rows with the same "list number" belong together. Without that column, neighboring rows with the same title become one list.
- Rows without a requirement, a reference or a reason give an empty list. One with a number under "row" is a requirement without words.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new list. Code block marks around the text are ignored. Text that is not part of a list is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That list is listed as not imported, with the part that is too long. So is one with more requirements than fit.
- Imported lists get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported list is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R17. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to check requirements the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a check of your requirements." | Downloads `check-requirements.zip` |

- Both come from one file, `src/tools/requirement-checker/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `check-requirements/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open list | The layout below |
| Download CSV | All lists | `requirements.csv`. One row for each requirement, and one for a list without any. Columns: list, row, requirement, reference, why it can stay, found, missing, list number |
| Download backup | All lists | The saved JSON, as a file |
| Restore backup | All lists | Reads a backup file. Asks before replacing existing work |

"found" has every finding of that requirement, such as `Two needs: "and send"; Vague: "fast"`, with "; " between them. "No actor" has no words after it. "missing" is the status of the list, or empty when it is Ready.

```
## Web shop, first release

| Requirement | Reference | Why it can stay | Found |
| --- | --- | --- | --- |
| The shop must show the total within 2 seconds | REQ-1 |  |  |
| The shop must store personal data securely | REQ-2 | The security team has a standard for this | Vague: "securely" |
```

An unfinished list exports too. Empty cells stay empty. An empty one says "No requirements yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your lists" with a New list button, and the editor.

- **Empty state:** "Find the requirements nobody can test", then "Paste your requirements and see the words that two people would read differently. It points and asks. You decide.", with "Start your first list", "See it with sample lists", "Import lists" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, the table of requirements with "Add a requirement" and "Add several at once", then "What was found", then "Duplicate list", "Delete list" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a list shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the list open, and a new visit starts at the list.

## Acceptance criteria

### Lists

- **AC-1 (allows)** Given no lists, when I choose "Start your first list", then a new list called "Untitled list" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a list, when I choose "New list", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a list, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a list, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled list" again.
- **AC-6 (allows)** Given a list, when I choose "Add a requirement", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a list with three requirements, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a list with 200 requirements, then no more can be added, and the tool says so.

### No actor

- **AC-11 (allows)** Given "The shop must send a receipt", then it has no finding.
- **AC-12 (refuses)** Given "Password reset by email", then it has no actor.
- **AC-13 (refuses)** Given "It must close after 1 hour" and "If the card is refused, it must stop", then both have no actor and "it" is marked.
- **AC-14 (refuses)** Given "The total must be shown", then it has no actor and "must be shown" is marked.
- **AC-15 (edge)** Given "The total must be shown by the till" and "A guest must be allowed to cancel", then neither has a finding.

### Two needs

- **AC-16 (refuses)** Given "The shop must pack and send the order", then it has two needs and "and send" is marked.
- **AC-17 (refuses)** Given "The shop must send a receipt. It must save the order", then the second "must" is marked.
- **AC-18 (edge)** Given "The shop must show the name and the price", then it does not have two needs. Given "and/or", then it does.

### No number

- **AC-19 (refuses)** Given "The shop must answer within the time agreed", then "within" is found. Given "within 2 seconds", "within two seconds" or "within a day", then it is not.
- **AC-20 (edge)** Given "at least" in one sentence and a number only in the next, then it is found. Given "keep the list up to date", then it is not.

### Vague

- **AC-21 (refuses)** Given "The shop must be fast", then "fast" is found, and the callout asks how you would measure it.
- **AC-22 (edge)** Given "The shop must deliver breakfast", then nothing is found, because only whole words count. Given "FAST", then it is found.
- **AC-23 (edge)** Given "as soon as possible", then it is one finding, and "soon" is not found again.

### A reason to stay, and the status

- **AC-24 (allows)** Given a requirement with findings, when I give a reason, then its findings no longer count, and they still show with the reason.
- **AC-25 (refuses)** Given a reason of only spaces, then the findings still count.
- **AC-26 (refuses)** Given requirements with every kind of finding, then the status names them in the order of R1 as I close them one by one.
- **AC-27 (refuses)** Given two requirements that differ only in letter case and spaces, then the status is "Take out the one that is there twice".
- **AC-28 (allows)** Given requirements without an open finding, then the status is "Ready", no callout is shown, and the bottom bar shows "0 to change".

### What was found

- **AC-29 (allows)** Given a requirement with two kinds of finding, then its text shows with the words marked, and there is a line for each finding with its question.
- **AC-30 (allows)** Given nothing is found, then the page says so and tells me to ask someone who has to test it. The line that it is not AI always shows.
- **AC-31 (refuses)** Given any finding, then nothing on the page offers other words for the requirement.

### Saving

- **AC-32 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same list is open.
- **AC-33 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-34 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-35 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-36 (allows)** Given a Ready list, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-37 (allows)** Given lists with and without requirements, when I download CSV, then it has the columns in the listed order, one row for each requirement, and one row for a list without any.
- **AC-38 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-39 (refuses)** Given existing lists, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-40 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.
- **AC-41 (edge)** Given a requirement with findings, when I export it, then the CSV and the Markdown say what was found, and import skips that column.

### Import

- **AC-42 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two lists with the same title.
- **AC-43 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that list, and adding it gives the same work.
- **AC-44 (refuses)** Given I have two lists, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-45 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-46 (refuses)** Given a CSV with no "list" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-47 (edge)** Given a file with one good list and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-48 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-49 (refuses)** Given a CSV with text after the last column, then that list is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-50 (refuses)** Given pasted text with a note after the requirements, when I preview it, then the note is named and is not in any field.
- **AC-51 (refuses)** Given I have just imported three lists and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-52 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-53 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-54 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready list with no errors.
- **AC-55 (refuses)** Given `SKILL.md`, then it says never to rewrite a requirement without being asked, never to invent a number or an actor, and to keep the words of the notes, and to ask for notes without names.
- **AC-56 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-57 (allows)** Given the row is open, when I choose "Download skill", then I get `check-requirements.zip`, which holds only `check-requirements/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-58 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-59 (allows)** Given only a keyboard, then I can make a list, copy it, delete it and bring it back.
- **AC-60 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a list, then the page does not scroll sideways.

### Sample lists

- **AC-61 (allows)** Given no lists, when I choose "See it with sample lists", then the tool opens with 12 sample lists, some "Ready" and some not, and every status is there.
- **AC-62 (refuses)** Given I have lists of my own, when I change or delete a sample, then my own lists are unchanged, and "Go to your own lists" shows them.

## Out of scope

- Sending lists to another tool, or importing another tool's files
- Any AI on the site
- Rewriting requirements, or suggesting other words
- Languages other than English
- Knowing if a requirement is right, wanted or possible

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| Is a finding a mistake? | No. A reason lets a requirement stay as it is, because a list of words is sometimes wrong |
| One reason for each finding, or one for the requirement? | One for the requirement. It is quicker, and one good reason is worth more than three short ones |
| Which words are vague? | The list in R11. It leaves out words that are often fine, such as "most", "support" and "handle" |
| Which finding comes first? | No actor, two needs, no number, vague. A requirement without an actor has to change most |
| Must references be unique? | No. The traceability matrix checks that |
| How many requirements in a list? | 200 |
| What if a rule is wrong, such as "The shop will need to send" (two duty words) or "show the name and email" ("email" is also a verb)? | It is a finding. The visitor says why it can stay. More rules would make it harder to see why something was found |
| Does "by noon" count as an actor, as in "must be shown by noon"? | Yes. The rule only looks for "by" |
| Does a reason on a requirement without findings count as "kept"? | No. There is nothing to keep |
