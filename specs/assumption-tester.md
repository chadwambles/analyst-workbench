# Spec: Assumption tester

Tool id: `assumption-tester`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Lists what has to be true for an idea to work, and picks what to test first. The tool's point of view: a guess is fine as long as you call it one, the guess to test first is the one that hurts most and that you know least about, a test that can't fail tells you nothing, and you decide when to stop before you start.

## What the visitor can do

1. Create, rename, duplicate and delete ideas.
2. List what has to be true for an idea to work.
3. Say how you know each one, and how bad it is when it is wrong.
4. See which one to test first, and why.
5. Plan a test for it, with a line that says when to stop.
6. See a guess that is written as a fact, a test that can't fail, and a long test when a short one may do.
7. Keep something that was flagged, with a reason.
8. Copy the plan.
9. See at a glance which ideas are ready and what each unready one is missing.
10. Export one idea or all of them.
11. Import ideas from a CSV file or pasted text.
12. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:assumption-tester:v1`.

```
{
  "ideas": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "assumptions": [
        {
          "id": "string, unique within the idea",
          "assumption": "string, up to 200 characters",
          "basis": "empty, seen, told, guess or wrong",
          "harm": "empty, stop, change or small",
          "evidence": "string, up to 200 characters",
          "test": "string, up to 200 characters",
          "stop": "string, up to 200 characters",
          "length": "empty, day, week or longer",
          "keep": "string, up to 200 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the array is display order. A idea holds up to 50 assumptions.

## Rules

### R1. Status of an idea

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | There are no assumptions | "Add an assumption" |
| 2 | An assumption has no text | "Write every assumption" |
| 3 | An assumption has nothing chosen under "How you know" | "Say how you know" |
| 4 | An assumption that is no guess has nothing under "What you saw or heard" | "Say what you saw or heard" |
| 5 | A guess is written as a fact (R8), without a reason | "Reword the guess" |
| 6 | An assumption has nothing chosen under "If it's wrong" | "Say how bad it is" |
| 7 | An assumption turned out wrong and the idea depends on it (R9), without a reason | "Change the idea" |
| 8 | The one to test first (R9) has nothing under "How to test it" | "Plan a test" |
| 9 | A test can't fail (R10), without a reason | "Make a test that can fail" |
| 10 | An assumption with a test has nothing under "Stop if" | "Say when to stop" |
| 11 | An assumption with a test has nothing chosen under "How long it takes" | "Say how long it takes" |
| 12 | A test takes longer than a week, without a reason | "Look for a shorter test" |
| 13 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, the first assumption with the problem counts. Only the one to test first needs a test. Another one can have a test, and then it needs the rest as well. Once you saw it happen or it turned out wrong, nothing more is asked about its test.

### R2. Title

New ideas are added at the top of the list, titled "Untitled idea". A title can't be empty: clearing it gives "Untitled idea" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the idea is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Add an assumption | What has to be true for this idea to work? Think about who has to want it, who has to pay, and what people have to stop doing. | Add an assumption |
| Write every assumption | Assumption 2 has no text. What has to be true? | Go to assumption 2 |
| Say how you know | How do you know "Drivers check the app before a shift"? A guess is a fine answer. | Go to assumption 2 |
| Say what you saw or heard | What did you see or hear about "Drivers check the app before a shift"? If you can't say, choose "It's a guess". | Go to assumption 2 |
| Reword the guess | "Of course drivers want this" is a guess, but "of course" makes it sound like a fact. How would you say it if you weren't sure? | Go to assumption 2 |
| Say how bad it is | What happens to the idea if "Drivers check the app before a shift" is wrong? | Go to assumption 2 |
| Change the idea | "Drivers check the app before a shift" turned out wrong. Change the idea so that it no longer depends on this, or say why you go on under "Keep it because". | Go to assumption 2 |
| Plan a test | Test "Drivers check the app before a shift" first. What's the quickest way to find out if it's wrong? | Go to assumption 2 |
| Make a test that can fail | Your test for "Drivers check the app before a shift" can't fail, because it says "ask if they like". People are polite. What could you watch them do instead? | Go to assumption 2 |
|  | You wrote "Nothing" under "Stop if", so your test for "Drivers check the app before a shift" can't fail. What result would make you stop or change the idea? | Go to assumption 2 |
| Say when to stop | What result would make you stop or change the idea? Decide that before you test "Drivers check the app before a shift". | Go to assumption 2 |
| Say how long it takes | How long does it take to test "Drivers check the app before a shift"? | Go to assumption 2 |
| Look for a shorter test | Your test for "Drivers check the app before a shift" takes longer than a week. What could you find out in a day? | Go to assumption 2 |

### R4. Counts

The bottom bar shows, for the open idea: the number of assumptions, how many of them are guesses ("3 guesses"), and how many have something open ("2 to change"). To change are the assumptions that would give the idea a status from 2 to 12, each counted once. One is written as "1 assumption" and "1 guess". A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The parts of an assumption

Each assumption has:

| Column | What it is for |
|---|---|
| What has to be true | One thing, such as "Drivers check the app before a shift" |
| How you know | A dropdown with "We saw it happen", "People told us", "It's a guess" and "It turned out wrong" |
| If it's wrong | A dropdown with "The idea fails", "We change the plan" and "Not much happens" |
| What you saw or heard | Such as "12 of 15 drivers opened it on Monday". Optional for a guess |
| How to test it | Such as "Send a fake schedule change at 6 a.m., and count who opens it" |
| Stop if | The result that would make you stop or change the idea, such as "Fewer than 8 of 15 open it" |
| How long it takes | A dropdown with "A day or less", "A week or less" and "Longer" |
| Keep it because | Optional. For something that was flagged and is right as it is |

In a callout, an assumption is cut at 60 characters, with "..." behind it. After the test, you write what you saw, and change "How you know" to "We saw it happen" or "It turned out wrong". The page says so.

### R8. A guess that is written as a fact

A guess is written as a fact when "It's a guess" is chosen and "What has to be true" has one of these, in any letter case and as whole words: obviously, clearly, of course, certainly, definitely, surely, without a doubt, no doubt, undoubtedly, we know, everyone knows, everybody knows, as we all know, it's a fact, proven, guaranteed, always, never, everyone, everybody, nobody, no one, no-one.

The callout names the first one in the text. "Keep it because" closes it. "Most people" and "many" are fine.

### R9. What to test first

- An assumption takes part when it has text, a choice under "How you know" and a choice under "If it's wrong".
- The points are how bad it is times how unsure you are. "The idea fails" counts 3, "We change the plan" 2 and "Not much happens" 1. "It's a guess" counts 3, "People told us" 2 and "We saw it happen" and "It turned out wrong" 1.
- The highest comes first. With the same points, the one that is worse comes first, and then the order of the table.
- One that you saw happen, that turned out wrong, or where not much happens when it is wrong, needs no test. The one to test first is the highest of the others. When there are none, nothing needs a test.
- When something turned out wrong, and the idea fails or the plan changes without it, the idea has to change. "Keep it because" closes that.
- "The idea fails", "People told us" gives 6 points, and so does "We change the plan", "It's a guess". The first one comes first.

### R10. A test that can't fail

A test can't fail when "How to test it" has one of these, in any letter case and as whole words:

- ask if they, or ask whether they, with would, like or want behind it, also with up to five words for who is asked, as in "ask 20 drivers if they would"
- ask what they think, also with who is asked
- ask people if, ask customers if, ask users if and ask them if, unless they can, could or will comes next: "Ask customers if they can show their last bill" is a test
- would they use, would you use, would they buy, would you buy, would they pay, would you pay
- get feedback, gather feedback, collect feedback, see if people like, see if they like, see what people think, see what they think, see how it goes, see how people react, show them the idea, show people the idea, present the idea, pitch the idea

It is also so when there is a test, and "Stop if" is one of these and nothing more, apart from punctuation: nothing, never, none, no, we don't stop, we won't stop, it can't fail, not applicable, n/a.

The callout and "What was found" name the words. "Keep it because" closes it.

### R11. A test that takes long

"Longer" under "How long it takes" is flagged. Many guesses can be checked in a day, and a big test is hard to stop. "Keep it because" closes it. The tool can't know whether there is a shorter one, so it only asks.

### R12. What was found

Under the table, "What was found" shows each assumption with a finding of R8, R10 or R11, in the order of the table: its number, its text, and a line for each finding.

| Kind | Line |
|---|---|
| A guess as a fact | ""of course" makes this guess sound like a fact. How would you say it if you weren't sure?" |
| A test that can't fail | "This test can't fail, because it says "ask if they like". What could you watch people do instead?" |
| "Stop if" says nothing | "This test can't fail, because "nothing" makes you stop. What result would?" |
| A long test | "This test takes longer than a week. What could you find out in a day?" |

- With a reason, one more line says "Kept: " and the reason. One reason closes everything found in that assumption.
- When nothing is found, it says "Nothing was flagged. Ask someone who doesn't like the idea what's missing."
- While no assumption has text, the part is not shown.
- Under it, always: "This check looks for certain words. It isn't AI. It can miss things, and it can be wrong. If a finding is wrong, write why under "Keep it because"."

### R13. The order

When at least one assumption takes part (R9), "What to test first" shows a table with a row for each one that does, in the order of R9: "Place", "Assumption", "If it's wrong", "How you know" and "Test it?".

"Test it?" says "Test this first", "Later", "No need: you saw it", "Tested: it was wrong" or "No need: not much happens". When both reasons fit, it is the first.

Under it: "The order comes from how bad it would be if you're wrong, multiplied by how unsure you are. After a test, change "How you know" and look again." When nothing needs a test, it starts with "Nothing here needs a test.", and the last sentence is left out.

### R14. The plan

When there is one to test first, "The plan" has what to send:

1. The title.
2. "Test this first", with the assumption.
3. "If it's wrong", with the words that were chosen.
4. "The test", with how to test it and how long it takes: "Send a fake schedule change at 6 a.m. Takes a day or less." or "Takes a week or less." or "Takes longer than a week."
5. "Stop if".
6. "Test later", with a point for each other one that needs a test, in the order of R9.
7. "What we saw", with a point for each assumption that you saw happen: "Drivers have a phone: 15 of 15 showed theirs."
8. "What turned out wrong", in the same way.

What is empty is left out, with its heading. A text without a ".", "?" or "!" at the end gets a ".". "Copy plan" copies it as Markdown. "Copy as plain text" copies it without marks.

### R15. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R16. Sample ideas

- A "See it with sample ideas" button on the empty state opens `/tools/assumption-tester/sample`: the same tool with 16 invented ideas, some ready and some with something missing.
- A line at the top of that page says "These are sample ideas. Change anything you like. Your own ideas are kept separately.", with a "Go to your own ideas" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's ideas.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample ideas" puts them all back.

## Import

### R17. Import

- An "Import ideas" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces an idea already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each idea found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 ideas" (the real number).
- CSV: column names may be in any order and any letter case. Required column: idea. Ignored, because the tool works them out: found and missing.
- Rows with the same "idea number" belong together. Without that column, neighboring rows with the same title become one idea.
- Rows without any text for an assumption give an empty idea. One with a number under "row" is an empty assumption.
- "how you know" is We saw it happen, People told us, It's a guess or It turned out wrong in any letter case, or also seen, told, guess and wrong.
- "if it's wrong" is The idea fails, We change the plan or Not much happens, or also stop, change and small.
- "how long it takes" is A day or less, A week or less or Longer, or also day, week and longer.
- Empty is not chosen yet. Anything else is a problem, and the message says what it can be.
- The column "found" is read past, because the tool works it out.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new idea. Code block marks around the text are ignored. Text that is not part of an idea is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That idea is listed as not imported, with the part that is too long. So is one with more assumptions than fit.
- Imported ideas get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported idea is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R18. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to test assumptions the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for an assumption test." | Downloads `test-assumptions.zip` |

- Both come from one file, `src/tools/assumption-tester/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `test-assumptions/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open idea | The layout below |
| Download CSV | All ideas | `ideas.csv`. One row for each assumption, and one for an idea without any. Columns: idea, row, what has to be true, how you know, if it's wrong, what you saw or heard, how to test it, stop if, how long it takes, keep it because, found, missing, idea number |
| Download backup | All ideas | The saved JSON, as a file |
| Restore backup | All ideas | Reads a backup file. Asks before replacing existing work |

"found" has "Guess written as a fact", "Test can't fail" and "Long test", with "; " between them. "missing" is the status of the idea, or empty when it is Ready.

"Copy as Markdown" is for keeping the work, and can be imported. "Copy plan" is for the people who do the test.

```
## Shift changes by phone

| What has to be true | How you know | If it's wrong | What you saw or heard | How to test it | Stop if | How long it takes | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Drivers check the app before a shift | It's a guess | The idea fails |  | Send a fake schedule change at 6 a.m., and count who opens it | Fewer than 8 of 15 open it | A day or less |  |  |
| Drivers have a phone that runs the app | We saw it happen | The idea fails | 15 of 15 showed theirs |  |  |  |  |  |
| Planners stop calling | People told us | We change the plan | Two of three planners said so |  |  |  |  |  |
```

An unfinished idea exports too. Empty cells stay empty. An empty one says "No assumptions yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your ideas" with a New idea button, and the editor.

- **Empty state:** "What has to be true for this to work?", then "List the things your idea depends on. For each one, say how you know it's true and what happens if it isn't. The tool shows which one to test first. It flags a guess written as a fact, a test that can't fail, and a test that doesn't say when to stop.", with "Start your first idea", "See it with sample ideas", "Import ideas" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, the table of assumptions with "Add an assumption" and "Add several at once", then "What was found", then "What to test first", then "The plan", then "Duplicate idea", "Delete idea" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening an idea shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the idea open, and a new visit starts at the list.

## Acceptance criteria

### Ideas

- **AC-1 (allows)** Given no ideas, when I choose "Start your first idea", then a new idea called "Untitled idea" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given an idea, when I choose "New idea", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given an idea, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given an idea, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled idea" again.
- **AC-6 (allows)** Given an idea, when I choose "Add an assumption", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given an idea with three assumptions, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given an idea with 50 assumptions, then no more can be added, and the tool says so.

### What has to be true

- **AC-11 (refuses)** Given an assumption without text, then the status is "Write every assumption". Given text and no choice, then it is "Say how you know".
- **AC-12 (refuses)** Given "We saw it happen" or "People told us" with nothing under "What you saw or heard", then the status is "Say what you saw or heard". Given "It's a guess", then it goes on.
- **AC-13 (refuses)** Given a guess with a word of R8, then the status is "Reword the guess", and the callout names the word. Given the same text for something you saw, then it is fine.
- **AC-14 (allows)** Given a reason under "Keep it because", then that guess no longer counts, and its line stays with "Kept: ".
- **AC-15 (refuses)** Given nothing chosen under "If it's wrong", then the status is "Say how bad it is".

### What to test first

- **AC-16 (allows)** Given the example under "Exports", then "Drivers check the app before a shift" is first, "Planners stop calling" is second with "Later", and "Drivers have a phone that runs the app" is third with "No need: you saw it".
- **AC-17 (edge)** Given two with the same points, then the worse one comes first, and else the first one in the table.
- **AC-18 (allows)** Given only assumptions that you saw happen, or where not much happens, then nothing needs a test, the page says so, and the status is "Ready".
- **AC-19 (refuses)** Given something that turned out wrong, then the status is "Change the idea", and a reason closes it. Given that not much happens, then it is fine.
- **AC-20 (refuses)** Given one to test first without a test, then the status is "Plan a test". Another one without a test is fine.

### The test

- **AC-21 (refuses)** Given a test with words of R10, then the status is "Make a test that can fail". Given "Ask 20 drivers to sign up", then it is fine.
- **AC-22 (refuses)** Given a test and nothing under "Stop if", then the status is "Say when to stop". Given "Nothing", then the test can't fail, and the button goes to "Stop if".
- **AC-23 (refuses)** Given a test that takes longer than a week, then the status is "Look for a shorter test", and a reason closes it.
- **AC-24 (edge)** Given a second assumption with a test, then that test needs a stop line and a length too. Once you saw it happen, nothing more is asked about it.
- **AC-25 (allows)** Given an assumption with two findings, then "What was found" has both lines, and one reason closes both.
- **AC-26 (allows)** Given text and nothing found, then the page says so, and says that the check isn't AI.

### The plan

- **AC-27 (allows)** Given one to test first, then "The plan" has the parts of R14 in that order, without what is empty.
- **AC-28 (allows)** Given the plan, when I choose "Copy plan", then the clipboard holds it as Markdown, and "Copy as plain text" gives it without marks.
- **AC-29 (allows)** Given everything is filled in, then the status is "Ready", no callout shows, and the bottom bar shows "0 to change".

### Saving

- **AC-30 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same idea is open.
- **AC-31 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-32 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-33 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-34 (allows)** Given a Ready idea, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-35 (allows)** Given ideas with and without assumptions, when I download CSV, then it has the columns in the listed order, one row for each assumption, and one row for an idea without any.
- **AC-36 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-37 (refuses)** Given existing ideas, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-38 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-39 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two ideas with the same title.
- **AC-40 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that idea, and adding it gives the same work.
- **AC-41 (refuses)** Given I have two ideas, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-42 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-43 (refuses)** Given a CSV with no "idea" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-44 (edge)** Given a file with one good idea and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-45 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-46 (refuses)** Given a CSV with text after the last column, then that idea is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-47 (refuses)** Given pasted text with a note after the assumptions, when I preview it, then the note is named and is not in any field.
- **AC-48 (refuses)** Given I have just imported three ideas and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-49 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-50 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-51 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready idea with no errors.
- **AC-52 (refuses)** Given `SKILL.md`, then it says never to make up what someone saw or heard, to call a guess a guess, to ask for a test that can fail and for the result that makes me stop, and never to say that an idea will work, and to ask for notes without names.
- **AC-53 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-54 (allows)** Given the row is open, when I choose "Download skill", then I get `test-assumptions.zip`, which holds only `test-assumptions/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-55 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-56 (allows)** Given only a keyboard, then I can make an idea, copy it, delete it and bring it back.
- **AC-57 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open an idea, then the page does not scroll sideways.

### Sample ideas

- **AC-58 (allows)** Given no ideas, when I choose "See it with sample ideas", then the tool opens with 16 sample ideas, some "Ready" and some not, and every status is there.
- **AC-59 (refuses)** Given I have ideas of my own, when I change or delete a sample, then my own ideas are unchanged, and "Go to your own ideas" shows them.

## Out of scope

- Sending ideas to another tool, or importing another tool's files
- Any AI on the site
- An A/B test with numbers. The experiment planner does that
- What people think of a change. The stakeholder map does that
- Risks during the work. The risk log does that
- Deciding whether to go on after the test
- Points that you set yourself

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| How is the order worked out? | How bad times how unsure, each from 1 to 3. The page says so. It is a rule of thumb |
| How many need a test? | Only the first one. Test it, change what you know, and look again. A list of ten tests never gets done |
| Is an opinion of a customer worth something? | Yes, more than a guess and less than something you saw. "People told us" counts in between |
| Does the tool check whether "Stop if" has a number? | No. "Nobody signs up" is clear without one. The guide says that a number is better |
| Is every test over a week flagged? | Yes, with a question. A reason closes it |
| Are "always", "never", "everyone" and "nobody" words of a fact? | Yes, for a guess. A guess about everyone is almost always too big. A reason closes it |
| Where does the result of a test go? | Under "How you know" and "What you saw or heard". A column of its own would be one more to fill in |
