# Spec: Finding writer

Tool id: `finding-writer`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Turns a result into a claim, its evidence, its limits and what to do about it. The tool's point of view: a claim says no more than the data shows, it has a number in it, every fact has a source, there is always something the data can't tell, and a finding nobody can use is only a number.

## What the visitor can do

1. Create, rename, duplicate and delete findings.
2. Write the claim in one sentence, and say how you know.
3. List the facts under it, each with its source.
4. Say what the data can't tell, why it matters and what to do.
5. See a claim that says more than the data shows, such as "caused" when two things only happened together.
6. Keep something that was flagged, with a reason.
7. Copy the finished finding, for a report or an email.
8. See at a glance which findings are ready and what each unready one is missing.
9. Export one finding or all of them.
10. Import findings from a CSV file or pasted text.
11. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:finding-writer:v1`.

```
{
  "findings": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "claim": "string, up to 200 characters",
      "how": "empty, test, numbers, asked or watched",
      "limits": "string, up to 300 characters",
      "matters": "string, up to 200 characters",
      "next": "string, up to 200 characters",
      "reason": "string, up to 200 characters",
      "facts": [
        {
          "id": "string, unique within the finding",
          "text": "string, up to 200 characters",
          "source": "string, up to 80 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the array is display order. A finding holds up to 50 facts.

## Rules

### R1. Status of a finding

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | There is no claim | "Write the claim" |
| 2 | Nothing is chosen under "How you know" | "Say how you know" |
| 3 | The claim says that one thing caused another (R8), it doesn't come from a controlled test, and there is no reason to keep it | "Say only what you saw" |
| 4 | The claim is too sure (R9), and there is no reason to keep it | "Say it less strongly" |
| 5 | The claim has no number (R10), and there is no reason to keep it | "Put a number in it" |
| 6 | There are no facts | "Add a fact" |
| 7 | A fact has no text | "Write every fact" |
| 8 | A fact has no source | "Name the source" |
| 9 | There is nothing under "What it can't tell you", or only that there are no limits (R11) | "Say what it can't tell" |
| 10 | There is nothing under "Why it matters" | "Say why it matters" |
| 11 | There is nothing under "What to do" | "Say what to do" |
| 12 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, the first fact with the problem counts.

### R2. Title

New findings are added at the top of the list, titled "Untitled finding". A title can't be empty: clearing it gives "Untitled finding" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the finding is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Write the claim | What did you find, in one sentence? | Go to the claim |
| Say how you know | How do you know this: from a controlled test, from numbers you already had, from what people told you, or from watching it happen? | Go to "How you know" |
| Say only what you saw | The claim says "caused", but this didn't come from a controlled test. Something else may be the reason. Say only what you saw. | Go to the claim |
| Say it less strongly | The claim says "proves". One exception would prove you wrong. Say how many, or how often. | Go to the claim |
| Put a number in it | The claim has no number. How much, how many, or how often? | Go to the claim |
| Add a fact | What did you see that makes you say this? | Add a fact |
| Write every fact | Fact 2 has no text. What did you see? | Go to fact 2 |
| Name the source | Where does fact 2 come from? | Go to fact 2 |
| Say what it can't tell | What can this data not tell you? Think of who is not in it, how long it covers, and what else changed. | Go to "What it can't tell you" |
|  | There is always something. "None" is never the right answer. Who is not in the data, how long does it cover, and what else changed? | Go to "What it can't tell you" |
| Say why it matters | So what? What does this change for the people who read it? | Go to "Why it matters" |
| Say what to do | What should happen now? | Go to "What to do" |

### R4. Counts

The bottom bar shows, for the open finding: the number of facts, and how many of them have something open ("1 to change"). To change are the facts without text or without a source, each counted once. One is written as "1 fact". A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The parts of a finding

Above the facts is "About this finding":

| Field | What it is for |
|---|---|
| Claim | One sentence, such as "Orders with a free return come back twice as often" |
| How you know | A dropdown: "A controlled test", "Numbers we already had", "People told us" and "We watched it happen". A new finding has "Choose", and it can go back to that |
| What it can't tell you | Such as "Only online orders. In March there was also a sale" |
| Why it matters | Such as "Each return costs us $9" |
| What to do | Such as "Try a $3 fee in one state for a month" |
| Why the claim can stay as it is | Optional. A reason for what was found in the claim |

Each fact has "What you saw" and "Source". The source is a system, a file, a report or a kind of people, such as "Return list, January to March".

A hint under "How you know" says: "A controlled test means that chance decided who got what, such as an A/B test."

### R8. One thing caused another

The claim says so when it has one of these, as whole words and in any letter case: cause, causes, caused, causing, because, because of, due to, thanks to, as a result of, resulted in, results in, result in, led to, leads to, lead to, leading to, makes people, made people, makes them, made them, increases, increased by the, reduces, improves, boosts, drives, drove, triggers, triggered, the reason, is why, that's why, impact of, effect of, effects of, affects, affected.

- With "A controlled test" under "How you know", nothing is flagged.
- With "People told us", nothing is flagged when the claim says that they did: with say, says, said, tell, told, think, thought, believe, name, named, mentioned or gave, such as "6 in 10 said they left because of the price".
- Increase, increased, reduce, reduced, improve, improved, boost and boosted count when something stands in front of them and the thing that changed right after them, such as "The new page increased sales by 5 percent". They do not count before a number, a time or words such as "by", "from" and "last", or after "the", "a", "our" or "were".
- "Increased by 5 percent" and "Sales increased" are not flagged. They say what happened, and not why.
- The callout names the first one in the text.

### R9. Too sure

The claim is too sure when it has one of these, as whole words and in any letter case: prove, proves, proved, proven, proof, definitely, certainly, clearly, obviously, undoubtedly, without a doubt, no doubt, always, never, everyone, everybody, nobody, no one, guaranteed, guarantees, impossible, 100 percent of, 100% of.

This holds after a controlled test too. "Always" and "never" don't count in a claim about a part of something: with a "%", or with percent, out of, one in, half, most or some. "40 percent of new users never come back" is a count.

### R10. A number in the claim

The claim has a number in it when it has a digit, or one of these words: half, third, thirds, quarter, quarters, fifth, fifths, tenth, twice, double, doubled, triple, tripled, two, three, four, five, six, seven, eight, nine, ten, eleven, twelve, twenty, thirty, forty, fifty, sixty, seventy, eighty, ninety, hundred, thousand, million, billion, dozen, percent, one in.

Digits inside a word, such as "Q3", "2027" on its own, or "Version 4", count too. The tool doesn't check what a number is about.

### R11. No limits

"What it can't tell you" says that there are no limits when all of its text, apart from letter case, spaces and a "." at the end, is one of: none, no, nothing, no limits, no limitations, there are none. It counts as empty when it is one of n/a, na, not applicable, unknown, tbd, or has no letter or digit, such as "-" or "?".

### R12. A reason to keep it

"Why the claim can stay as it is" closes what was found by R8 to R10, such as "The law changed on that day and nothing else did". It still shows under "What was found", with the reason. It doesn't stand in for anything that is empty.

### R13. What was found

Under the facts, "What was found" shows the claim with a line for each finding of R8 to R10, in this order:

| Kind | Line |
|---|---|
| Caused | "Says why it happened: "caused". Without a controlled test, you only know that the two things happened together." |
| Too sure | "Too sure: "proves". One exception would prove you wrong." |
| No number | "No number. How much, how many, or how often?" |

- With a reason, one more line says "Kept: " and the reason.
- When nothing is found, it says "Nothing was flagged in the claim. Before you share it, ask someone who might disagree to read it."
- "How you know" is part of it. While nothing is chosen there, "caused" is flagged.
- While there is no claim, the part is not shown.
- Under it, always: "This check looks for certain words. It isn't AI. It can miss things, and it can be wrong. If a finding is wrong, write why under "Why the claim can stay as it is"."

### R14. The finding to send

When there is a claim, "The finding" shows what to send:

1. The title, and the claim under it.
2. "What we saw", with a point for each fact: "One in five orders with a free return came back. Source: return list, January to March."
3. "How we know", "What it can't tell you", "Why it matters" and "What to do", each on its own line.

- What is empty is left out, also its name. A fact without text is left out. The reason to keep the claim is not in it.
- A claim or a fact without a ".", "?" or "!" at the end gets a ".". So does the source.
- "How we know" says: "A controlled test", "Numbers we already had, so this shows what happened, not why", "People told us" or "We watched it happen". With a reason to keep the claim, it says only "Numbers we already had".
- "Copy finding" copies it as Markdown. "Copy as plain text" copies it without marks.

### R15. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R16. Sample findings

- A "See it with sample findings" button on the empty state opens `/tools/finding-writer/sample`: the same tool with 14 invented findings, some ready and some with something missing.
- A line at the top of that page says "These are sample findings. Change anything you like. Your own findings are kept separately.", with a "Go to your own findings" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's findings.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample findings" puts them all back.

## Import

### R17. Import

- An "Import findings" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a finding already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each finding found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 findings" (the real number).
- CSV: column names may be in any order and any letter case. Required column: finding. Ignored, because the tool works them out: found, missing.
- Rows with the same "finding number" belong together. Without that column, neighboring rows with the same title become one finding.
- Rows without any text for a fact give a finding without facts. One with a number under "row" is an empty fact.
- "how you know" is A controlled test, Numbers we already had, People told us or We watched it happen in any letter case, or also test, numbers, asked and watched. Empty is not chosen yet. Anything else is a problem, and the message says what it can be.
- The parts above the facts are on each row of the finding in the CSV. They can't differ from row to row.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new finding. Code block marks around the text are ignored. Text that is not part of a finding is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That finding is listed as not imported, with the part that is too long. So is one with more facts than fit.
- Imported findings get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported finding is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R18. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to write a finding the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a finding." | Downloads `write-finding.zip` |

- Both come from one file, `src/tools/finding-writer/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `write-finding/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open finding | The layout below |
| Download CSV | All findings | `findings.csv`. One row for each fact, and one for a finding without any. Columns: finding, claim, how you know, what it can't tell you, why it matters, what to do, why the claim can stay as it is, row, what you saw, source, found, missing, finding number |
| Download backup | All findings | The saved JSON, as a file |
| Restore backup | All findings | Reads a backup file. Asks before replacing existing work |

"found" is about the claim: `Says why: "caused"`, `Too sure: "proves"` and `No number`, with "; " between them. It is the same on each row of a finding, and in Markdown it is a line under the others. "missing" is the status of the finding, or empty when it is Ready.

"Copy as Markdown" is for keeping the work, and can be imported. "Copy finding" is for the readers.

```
## Free returns

- **Claim:** Orders with a free return come back twice as often
- **How you know:** Numbers we already had
- **What it can't tell you:** Only online orders. In March there was also a sale
- **Why it matters:** Each return costs us $9
- **What to do:** Try a $3 fee in one state for a month

| What you saw | Source |
| --- | --- |
| 18 percent of orders with a free return came back | Return list, January to March |
| 9 percent of the other orders came back | Return list, January to March |
```

An unfinished finding exports too. Fields without text are left out. Empty cells stay empty. An empty one says "No facts yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your findings" with a New finding button, and the editor.

- **Empty state:** "What did you find, and does it hold up?", then "Write your claim, the facts under it and what the data can't tell. The tool flags "caused" when there was no controlled test, a claim with no number, and a finding with no "so what".", with "Start your first finding", "See it with sample findings", "Import findings" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, "About this finding" with its fields, the table of facts with "Add a fact" and "Add several at once", then "What was found", then "The finding", then "Duplicate finding", "Delete finding" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a finding shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the finding open, and a new visit starts at the list.

## Acceptance criteria

### Findings

- **AC-1 (allows)** Given no findings, when I choose "Start your first finding", then a new finding called "Untitled finding" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a finding, when I choose "New finding", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a finding, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a finding, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled finding" again.
- **AC-6 (allows)** Given a finding, when I choose "Add a fact", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a finding with three facts, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a finding with 50 facts, then no more can be added, and the tool says so.

### The claim

- **AC-11 (refuses)** Given only spaces under "Claim", then the status is "Write the claim". Given a claim and nothing under "How you know", then it is "Say how you know".
- **AC-12 (refuses)** Given "Free returns caused 20 more returns" and "Numbers we already had", then the status is "Say only what you saw" and the callout names "caused".
- **AC-13 (allows)** Given the same claim and "A controlled test", then nothing is found.
- **AC-14 (edge)** Given "Sales increased by 5 percent", then it doesn't say why. Given "The new page increases sales by 5 percent", then it does.
- **AC-15 (refuses)** Given "This proves that 3 in 10 leave" after a controlled test, then the status is "Say it less strongly" and the callout names "proves".
- **AC-16 (refuses)** Given "People like the new page", then the status is "Put a number in it". Given "Half of the people like the new page", then it is not.
- **AC-17 (allows)** Given a claim with a finding, when I give a reason under "Why the claim can stay as it is", then it no longer counts, and it still shows with the reason.

### The facts

- **AC-18 (refuses)** Given a fact without text, then the status is "Write every fact" and the callout goes to it. Given text and no source, then it is "Name the source".

### Limits and what to do

- **AC-19 (refuses)** Given nothing under "What it can't tell you", then the status is "Say what it can't tell". Given "None", then it is too, and the callout names "None".
- **AC-20 (edge)** Given "None of the stores in Ohio are in it", then it is a limit.
- **AC-21 (refuses)** Given nothing under "Why it matters", then the status is "Say why it matters". Given that and nothing under "What to do", then it is "Say what to do".

### What was found

- **AC-22 (allows)** Given a claim with all three kinds of finding, then there is a line for each, in the order of R13.
- **AC-23 (allows)** Given nothing is found, then the page says so. The line that it is not AI always shows.

### The finding

- **AC-24 (allows)** Given a finished finding, then "The finding" shows its parts in the order of R14, "Copy finding" copies it as Markdown, and "Copy as plain text" copies it without marks.
- **AC-25 (refuses)** Given parts that are empty, then neither they nor their names are in it.
- **AC-26 (allows)** Given "Numbers we already had", then the finding says that this shows what happened, not why.
- **AC-27 (allows)** Given everything is filled in, then the status is "Ready", no callout shows, and the bottom bar shows "0 to change".

### Saving

- **AC-28 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same finding is open.
- **AC-29 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-30 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-31 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-32 (allows)** Given a Ready finding, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-33 (allows)** Given findings with and without facts, when I download CSV, then it has the columns in the listed order, one row for each fact, and one row for a finding without any.
- **AC-34 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-35 (refuses)** Given existing findings, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-36 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-37 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two findings with the same title.
- **AC-38 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that finding, and adding it gives the same work.
- **AC-39 (refuses)** Given I have two findings, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-40 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-41 (refuses)** Given a CSV with no "finding" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-42 (edge)** Given a file with one good finding and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-43 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-44 (refuses)** Given a CSV with text after the last column, then that finding is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-45 (refuses)** Given pasted text with a note after the facts, when I preview it, then the note is named and is not in any field.
- **AC-46 (refuses)** Given I have just imported three findings and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-47 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-48 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-49 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready finding with no errors.
- **AC-50 (refuses)** Given `SKILL.md`, then it says never to make up a number, a source or a limit, to say "caused" only after a controlled test, and to ask what the data can't tell, and to ask for notes without names.
- **AC-51 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-52 (allows)** Given the row is open, when I choose "Download skill", then I get `write-finding.zip`, which holds only `write-finding/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-53 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-54 (allows)** Given only a keyboard, then I can make a finding, copy it, delete it and bring it back.
- **AC-55 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a finding, then the page does not scroll sideways.

### Sample findings

- **AC-56 (allows)** Given no findings, when I choose "See it with sample findings", then the tool opens with 14 sample findings, some "Ready" and some not, and every status is there.
- **AC-57 (refuses)** Given I have findings of my own, when I change or delete a sample, then my own findings are unchanged, and "Go to your own findings" shows them.

## Out of scope

- Sending findings to another tool, or importing another tool's files
- Any AI on the site
- Working out a result, a range or a chance. The test result reader does that
- Checking whether a number is right
- Several claims in one finding
- Two versions for two kinds of readers. The readout builder does that

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| When is "caused" allowed? | After a controlled test, or with a reason |
| Must the number be in the claim? | Yes, or a reason why not. A number only in the facts gets lost when people repeat the claim |
| Must there always be a limit? | Yes. "None" is refused, because every data set leaves someone out |
| Must every finding say what to do? | Yes. "Nothing, we keep it as it is" is fine |
| Do people who told us something count as evidence? | Yes. The finding says that it comes from them |
