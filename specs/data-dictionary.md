# Spec: Data dictionary

Tool id: `data-dictionary`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Defines the words and fields a team uses, so that two people mean the same thing. The tool's point of view: a term is ready only when it has one meaning, a meaning that says more than the term itself, an explanation for each of its codes, and an owner who can settle an argument about it.

## What the visitor can do

1. Create, rename, duplicate and delete dictionaries.
2. Write down each term or field: what it means, an example, its codes, where it comes from and who owns it.
3. See a term with two meanings, and two terms with the same meaning.
4. See a meaning that only repeats the term, and a code nobody explained.
5. Keep something that was flagged, with a reason.
6. See at a glance which dictionaries are ready and what each unready one is missing.
7. Export one dictionary or all of them.
8. Import dictionaries from a CSV file or pasted text.
9. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:data-dictionary:v1`.

```
{
  "dictionaries": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "terms": [
        {
          "id": "string, unique within the dictionary",
          "term": "string, up to 80 characters",
          "meaning": "string, up to 500 characters",
          "owner": "string, up to 80 characters",
          "example": "string, up to 200 characters",
          "codes": "string, up to 1000 characters",
          "source": "string, up to 200 characters",
          "keep": "string, up to 200 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the array is display order. A dictionary holds up to 500 terms.

## Rules

### R1. Status of a dictionary

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | There are no terms | "Add a term" |
| 2 | A term has no name | "Name every term" |
| 3 | A term has no meaning | "Give every term a meaning" |
| 4 | A term is in the list twice with the same meaning (R8), and there is no reason to keep it | "Remove the duplicate" |
| 5 | A term is in the list twice with another meaning (R8), and there is no reason to keep it | "Settle on one meaning" |
| 6 | A meaning only repeats the term (R9), and there is no reason to keep it | "Don't just repeat the term" |
| 7 | Two terms have the same meaning (R10), and there is no reason to keep both | "Settle on one term" |
| 8 | A code has no meaning (R11), and there is no reason to keep it | "Explain every code" |
| 9 | A term has no owner | "Give every term an owner" |
| 10 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, the first term with the problem counts, from the top.

### R2. Title

New dictionaries are added at the top of the list, titled "Untitled dictionary". A title can't be empty: clearing it gives "Untitled dictionary" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the dictionary is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Add a term | Which word do people keep asking about? | Add a term |
| Name every term | Term 2 has no name. What is the word? | Go to term 2 |
| Give every term a meaning | What does "Active customer" mean? | Go to term 2 |
| Remove the duplicate | "Active customer" is in the list twice, as terms 2 and 5, with the same meaning. Which one stays? | Go to term 5 |
| Settle on one meaning | "Active customer" means two things, in terms 2 and 5. Which one is right? | Go to term 5 |
| Don't just repeat the term | The meaning of "Order date" only repeats the term. What would someone new get wrong? | Go to term 2 |
| Settle on one term | "Client" and "Customer" mean the same thing. Which word will you use? | Go to term 5 |
| Explain every code | What does the code "X" mean in "Status"? | Go to term 2 |
| Give every term an owner | Who decides what "Active customer" means? | Go to term 2 |

### R4. Counts

The bottom bar shows, for the open dictionary: the number of terms, how many have something open ("2 to settle"), and how many stay with a reason ("1 kept"). To settle are the terms with an open finding (R7) and those that have no name, no meaning or no owner, each counted once. Kept are the terms with a finding and a reason. One is written as "1 term". A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. What is found

The tool compares the words of the terms and the meanings. It doesn't understand them, and says so on the page (R13).

| Kind | What it means |
|---|---|
| Two meanings | The same term stands higher in the list, with another meaning |
| Repeats the term | The meaning uses no word that isn't in the term already |
| Same meaning | A term higher in the list has the same meaning |
| No meaning for a code | A code stands there without words |

- With two terms, the finding belongs to the lower one. So does the reason to keep it.
- A finding is open while its term has nothing under "Keep it because" (R12). A term without a name or without a meaning has no findings, except for its codes.

### R8. The same term twice

Terms are the same when they have the same letters, apart from letter case and spaces at the ends or doubled. "Customer" and "Customers" are two terms.

- Each term is compared with every term above it that has the same name. If one of those has the same meaning (R10), it is a duplicate. Otherwise it has two meanings.
- The callout names the first term above it with that meaning, or, for two meanings, the first one with that name.
- Most duplicates can go. One can stay with a reason, such as "Status" in two tables, each with its own codes.
- Two meanings can be right, such as when Sales and Finance each have their own. "Keep it because" closes it.

### R9. A meaning that repeats the term

A meaning repeats the term when, without the small words, every word in it is in the term too. "Order date: the date of the order" repeats it. "Order date: the day the customer paid" doesn't.

- The small words are: a, an, and, any, are, as, at, be, by, each, every, for, from, has, have, how, in, is, it, its, of, on, or, our, that, the, their, this, to, was, we, what, when, where, which, who, with, your. So are these, which say nothing about a term: called, column, field, term, value, word.
- Words are the same in any letter case, and with or without "s" or "'s" at the end.
- A term such as "customer_id" or "customerId" is two words: customer and id.
- A meaning with only small words is not flagged. There is nothing to compare.

### R10. Two terms with the same meaning

Meanings are the same when they have the same words in the same order, apart from letter case, spaces, punctuation around a word, and "a", "an" and "the". "The person who pays." and "a person who pays" are the same. "< 5" and "> 5" are not, and neither are "5" and "5%", or "group A" and "group".

Terms that already have the finding "Two meanings", or that are a duplicate, are not compared here. With more than two terms that mean the same, each names the first.

### R11. Codes

"Codes" is optional. It is for a field with short values that stand for something, such as "A = Active, X = Closed".

- Codes have commas between them. When there is a semicolon in the text, the codes are what is between the semicolons, so a meaning can have a comma: "A = Active, paid; X = Closed".
- What is in front of the first "=" is the code, and what comes after it is what it means. Spaces around them don't count. An empty part is skipped.
- A code without "=", or with nothing after it, has no meaning. The callout names the first one.
- A code has no meaning also when it says itself, such as "X = X". A part that starts with "=" has no code, and is named as it stands.

### R12. A reason to keep it

"Keep it because" beside a term takes a reason in the visitor's own words, such as "Finance has its own meaning, by law". With a reason, all findings of that term are closed. They still show, with the reason, and no longer count for the status. Taking the reason away opens them again.

The field is there for every term. A reason on a term without findings changes nothing.

### R13. What was found

Under the table, "What was found" shows each term with a finding, in the order of the table: its number, its name, and a line for each finding.

| Kind | Line |
|---|---|
| Two meanings | "Two meanings: term 2 says something else. Which one is right?" |
| Repeats the term | "Repeats the term. What would someone new get wrong?" |
| Same meaning | "Same meaning as "Customer", term 2. Which word will you use?" |
| No meaning for a code | "No meaning for the code "X". What does it stand for?" or, for more, "No meaning for the codes "X", "Y". What do they stand for?" |
| Duplicate | "The same as term 2. Which one stays?" |

- With a reason, one more line says "Kept: " and the reason.
- When nothing is found, it says "No problems found. Ask someone new on the team to read the dictionary."
- While no term has both a name and a meaning, the part is not shown.
- Under it, always: "The tool compares words. It isn't AI, and it doesn't know what your terms mean. If a finding is wrong, write why under \"Keep it because\"."

It never suggests a meaning.

### R14. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R15. Sample dictionaries

- A "See it with sample dictionaries" button on the empty state opens `/tools/data-dictionary/sample`: the same tool with 13 invented dictionaries, some ready and some with something missing.
- A line at the top of that page says "These are sample dictionaries. Change anything you like. Your own dictionaries are kept separately.", with a "Go to your own dictionaries" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's dictionaries.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample dictionaries" puts them all back.

## Import

### R16. Import

- An "Import dictionaries" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a dictionary already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each dictionary found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 dictionaries" (the real number).
- CSV: column names may be in any order and any letter case. Required column: dictionary. Ignored, because the tool works them out: found, missing.
- Rows with the same "dictionary number" belong together. Without that column, neighboring rows with the same title become one dictionary.
- Rows without any text for a term give an empty dictionary. One with a number under "row" is a term without a name.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new dictionary. Code block marks around the text are ignored. Text that is not part of a dictionary is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That dictionary is listed as not imported, with the part that is too long. So is one with more terms than fit.
- Imported dictionaries get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported dictionary is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R17. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to build a data dictionary the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a data dictionary." | Downloads `build-data-dictionary.zip` |

- Both come from one file, `src/tools/data-dictionary/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `build-data-dictionary/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open dictionary | The layout below |
| Download CSV | All dictionaries | `data-dictionary.csv`. One row for each term, and one for a dictionary without any. Columns: dictionary, row, term, meaning, owner, example, codes, comes from, keep it because, found, missing, dictionary number |
| Download backup | All dictionaries | The saved JSON, as a file |
| Restore backup | All dictionaries | Reads a backup file. Asks before replacing existing work |

"found" has every finding of that term in the order of R7, with "; " between them: `Two meanings`, `Repeats the term`, `Same meaning as "Customer"`, `No meaning for the code "X"`, or `Duplicate`. "missing" is the status of the dictionary, or empty when it is Ready.

```
## Online store

| Term | Meaning | Owner | Example | Codes | Comes from | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Active customer | Someone who ordered in the last 12 months | Head of sales | Bought a lamp in March |  | orders table |  |  |
| Order status | How far along the order is | Warehouse lead | S | N = New, S = Shipped, C = Canceled | orders.status |  |  |
| Region | The region | Head of sales | North |  |  | Everyone here knows the four regions | Repeats the term |
```

An unfinished dictionary exports too. Empty cells stay empty. An empty one says "No terms yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your dictionaries" with a New dictionary button, and the editor.

- **Empty state:** "What do your team's words mean?", then "Write down each term or field your team uses and what it means. The tool flags a term with two meanings, two terms with the same meaning, and a meaning that only repeats the term.", with "Start your first dictionary", "See it with sample dictionaries", "Import dictionaries" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, the table of terms with "Add a term" and "Add several at once", then "What was found", then "Duplicate dictionary", "Delete dictionary" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a dictionary shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the dictionary open, and a new visit starts at the list.

## Acceptance criteria

### Dictionaries

- **AC-1 (allows)** Given no dictionaries, when I choose "Start your first dictionary", then a new dictionary called "Untitled dictionary" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a dictionary, when I choose "New dictionary", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a dictionary, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a dictionary, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled dictionary" again.
- **AC-6 (allows)** Given a dictionary, when I choose "Add a term", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a dictionary with three terms, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a dictionary with 500 terms, then no more can be added, and the tool says so.

### Terms

- **AC-11 (refuses)** Given a term without a name, then the status is "Name every term". Given a name and no meaning, then it is "Give every term a meaning".
- **AC-12 (refuses)** Given a term with a name and a meaning and no owner, then the status is "Give every term an owner". An example, codes and where it comes from are never asked for.

### Two meanings, and the same meaning

- **AC-13 (refuses)** Given "Active customer" twice with different meanings, then the status is "Settle on one meaning", and the callout names both numbers and goes to the lower one.
- **AC-14 (edge)** Given "active  customer" and "Active customer", then they are the same term. Given "Customer" and "Customers", then they are not.
- **AC-15 (refuses)** Given the same term twice with the same meaning, then the status is "Remove the duplicate". Given a reason under "Keep it because", then it is not.
- **AC-16 (refuses)** Given "Client" and "Customer" with the same meaning, apart from letter case, a period and "the", then the status is "Settle on one term" and the callout names both.

### A meaning that says nothing new

- **AC-17 (refuses)** Given "Order date" with "The date of the order", then the status is "Don't just repeat the term". Given "The day the customer paid", then it is not.
- **AC-18 (edge)** Given "customer_id" with "The ID of the customer", then it repeats the term.

### Codes

- **AC-19 (refuses)** Given the codes "A = Active, X", then the status is "Explain every code" and the callout names "X". Given "A = Active, X = Closed", then it is not.
- **AC-20 (edge)** Given "A = Active, paid; X = Closed", then every code has a meaning.

### Keeping something with a reason

- **AC-21 (allows)** Given a term with a finding, when I give a reason under "Keep it because", then the finding no longer counts, and it still shows with the reason.
- **AC-22 (refuses)** Given a reason of only spaces, then the finding still counts.
- **AC-23 (allows)** Given terms without an open finding, each with an owner, then the status is "Ready", no callout shows, and the bottom bar shows "0 to settle".

### What was found

- **AC-24 (allows)** Given a term with two kinds of finding, then its number and name show with a line for each.
- **AC-25 (allows)** Given nothing is found, then the page says so and tells me to ask someone new on the team. The line that it isn't AI always shows.
- **AC-26 (refuses)** Given any finding, then nothing on the page offers a meaning for the term.

### Many terms

- **AC-27 (edge)** Given a dictionary with 500 terms, when I type a word in one of them, then each letter shows within a fifth of a second.

### Saving

- **AC-28 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same dictionary is open.
- **AC-29 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-30 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-31 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-32 (allows)** Given a Ready dictionary, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-33 (allows)** Given dictionaries with and without terms, when I download CSV, then it has the columns in the listed order, one row for each term, and one row for a dictionary without any.
- **AC-34 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-35 (refuses)** Given existing dictionaries, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-36 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-37 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two dictionaries with the same title.
- **AC-38 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that dictionary, and adding it gives the same work.
- **AC-39 (refuses)** Given I have two dictionaries, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-40 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-41 (refuses)** Given a CSV with no "dictionary" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-42 (edge)** Given a file with one good dictionary and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-43 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-44 (refuses)** Given a CSV with text after the last column, then that dictionary is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-45 (refuses)** Given pasted text with a note after the terms, when I preview it, then the note is named and is not in any field.
- **AC-46 (refuses)** Given I have just imported three dictionaries and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-47 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-48 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-49 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready dictionary with no errors.
- **AC-50 (refuses)** Given `SKILL.md`, then it says never to invent a meaning, a code or an owner, to ask who decides when two people mean different things, and to keep one meaning for each term, and to ask for notes without names.
- **AC-51 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-52 (allows)** Given the row is open, when I choose "Download skill", then I get `build-data-dictionary.zip`, which holds only `build-data-dictionary/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-53 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-54 (allows)** Given only a keyboard, then I can make a dictionary, copy it, delete it and bring it back.
- **AC-55 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a dictionary, then the page does not scroll sideways.

### Sample dictionaries

- **AC-56 (allows)** Given no dictionaries, when I choose "See it with sample dictionaries", then the tool opens with 13 sample dictionaries, some "Ready" and some not, and every status is there.
- **AC-57 (refuses)** Given I have dictionaries of my own, when I change or delete a sample, then my own dictionaries are unchanged, and "Go to your own dictionaries" shows them.

## Out of scope

- Sending dictionaries to another tool, or importing another tool's files
- Any AI on the site
- Moving fields from one system to another. The field mapping does that
- Checking the data itself. The data profile queries do that
- Reading a database to fill in the terms
- Sorting the terms, or searching in them. A spreadsheet can do that with the CSV
- Knowing whether a meaning is right

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| What is a row? | One term or field. A field is a term too, so there is one kind of row |
| Which parts must be filled in? | The name, the meaning and the owner. An example, codes and where it comes from help, but many terms have none |
| Can a flagged term stay? | Yes, with a reason under "Keep it because". One reason closes everything found about that term, as in the requirement checker |
| Can the same term with the same meaning stay twice? | Yes, with a reason. Two tables can each have a "Status" with its own codes |
| When two terms clash, which one is flagged? | The lower one. That is where the reason goes |
| Are "Customer" and "Customers" the same term? | No. Saying so would be wrong for words such as "Good" and "Goods" |
| How are codes written? | In one cell, as "A = Active, X = Closed", the same way as in the field mapping. A semicolon between them allows commas in a meaning |
| Does the tool judge a meaning? | Only whether it uses a word that isn't in the term. More rules would flag good meanings |
| In which order do the terms show? | The order they were added in. There is no sorting yet |
