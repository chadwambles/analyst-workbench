# Spec: Metric tree

Tool id: `metric-tree`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Breaks one number into the parts that drive it, and draws it. The tool's point of view: the parts have to add up or multiply to the whole, a branch with only one part explains nothing, a number without a source is a rumor, and a tree in which nobody can change anything is only decoration.

## What the visitor can do

1. Create, rename, duplicate and delete trees.
2. Start with one number, and break it into parts, down to four levels.
3. Say for each number whether its parts add up or multiply, and check the sum.
4. See how much a sum is off, and what counts as rounding.
5. See a branch with only one part, a part without a source, and a part nobody can change.
6. See the tree as a diagram, and save it as a picture.
7. Keep something that was flagged, with a reason.
8. See at a glance which trees are ready and what each unready one is missing.
9. Export one tree or all of them.
10. Import trees from a CSV file or pasted text.
11. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:metric-tree:v1`.

```
{
  "trees": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "parts": [
        {
          "id": "string, unique within the tree",
          "name": "string, up to 80 characters",
          "parent": "the id of another part, or empty for the top",
          "value": "string, up to 20 characters",
          "how": "empty, add or multiply",
          "source": "string, up to 200 characters",
          "can": "empty, yes or no",
          "keep": "string, up to 200 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the array is display order. A tree holds up to 40 parts.

## Rules

### R1. Status of a tree

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | There are no parts | "Add the number" |
| 2 | A part has no name | "Name every part" |
| 3 | A part is a part of itself, straight or through others | "Break the circle" |
| 4 | There is more than one part at the top | "Say what it is part of" |
| 5 | A part is on the fifth level or lower, and there is no reason to keep it | "Too many levels" |
| 6 | There is only one part | "Break it down" |
| 7 | Two parts of the same number have the same name, apart from letter case and spaces | "Remove the duplicate" |
| 8 | A part with two parts or more under it has nothing under "Its parts" | "Say how the parts combine" |
| 9 | A number has only one part (R9), and there is no reason to keep it | "Find the other parts" |
| 10 | A value is empty or not right (R8) | "Fill in or fix a number" |
| 11 | The parts don't make the whole (R10), and there is no reason to keep it | "The parts don't fit" |
| 12 | A part without parts of its own has no source | "Say where it comes from" |
| 13 | A part without parts of its own doesn't say whether you can change it | "Say if you can change it" |
| 14 | You can't change a part without parts of its own, and there is no reason to keep it | "Nobody can change it" |
| 15 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, the first part with the problem counts, in the order of the table. With more than one part at the top, the first of them with parts under it is the top, or the first one when none has any. The question is about the others.

### R2. Title

New trees are added at the top of the list, titled "Untitled tree". A title can't be empty: clearing it gives "Untitled tree" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the tree is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Add the number | Which number do you want to explain? | Add a part |
| Name every part | Part 2 has no name. What does it measure? | Go to part 2 |
| Break the circle | "Visits" is a part of itself. What is it really a part of? | Go to part 2 |
| Say what it is part of | "Visits" is at the top too. Which number is it a part of? | Go to part 3 |
| Too many levels | "Visits" is on level five. Can you leave a level out? | Go to part 6 |
| Break it down | What makes "Sales" go up or down? | Add a part |
| Remove the duplicate | "Visits" is under "Sales" twice. Which one do you want to keep? | Go to part 4 |
| Say how the parts combine | Do you add or multiply the parts of "Sales"? | Go to part 1 |
| Find the other parts | "Sales" has only one part, "Visits". What else drives it? | Go to part 1 |
| Fill in or fix a number | What is the value of "Visits"? | Go to part 2 |
|  | "about 40" can't be read. Write a number like 1200, 1,200 or 2.5%, with 15 digits at most. | Go to part 2 |
| The parts don't fit | The parts of "Sales" come to 900, but "Sales" is 1,000. That is 10% off. What is missing? | Go to part 1 |
| Say where it comes from | Where does the number for "Visits" come from? | Go to part 2 |
| Say if you can change it | Can your team make "Visits" go up or down? | Go to part 2 |
| Nobody can change it | Your team can't change "Visits". Why is it in the tree? | Go to part 2 |

### R4. Counts

The bottom bar shows, for the open tree: the number of parts, of levels, and how many parts have something open, such as "7 parts", "3 levels" and "2 to settle". To settle are the parts that would give the tree one of the statuses 2 to 5 or 7 to 14, each counted once. One is written as "1 part" and "1 level". Without parts there are "0 levels". In a circle, the parts of it are not counted for the levels. A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. Parts

Each part has "Part", "Part of", "Value", "Its parts", "Source", "Can you change it?" and "Keep it because".

- The number to explain is a part too: the one with nothing under "Part of". It is at the top of the tree.
- "Part of" is a dropdown with all parts, with their numbers. It starts with "Nothing, this is the top" and can go back to that.
- "Its parts" says how the parts under it make this number: "Add up" or "Multiply". It starts with "Choose". For a part without parts it changes nothing.
- "Can you change it?" is "Yes" or "No", and starts with "Choose".
- Deleting a part empties "Part of" for the parts under it. Undo puts it back.
- "Add a part" in the callout for "Break it down" adds one under the top.

### R8. Numbers

A value is a number that may be negative, with a period for decimals, and with or without commas in groups of three. It may have "%" behind it, which divides it by 100, or "$", "€" or "£" in front, but not both. Spaces don't count. "1,200", "-3.5", "2.5%" and "$40" are right. "1,20", "40k" and "about 40" are not.

It has at most 15 digits.

### R9. A branch with one part

When a number has exactly one part under it, that part is the number again, or something is missing. The finding is on the number above, and so is the reason to keep it.

### R10. Do the parts make the whole?

For each number with two parts or more, "Its parts" chosen and right values in all of them, the tool adds the values of the parts right under it, or multiplies them, and compares that with its own value.

- The difference is given in percent of the number's own value. When that is 0, any difference counts as 100%.
- Up to 1% is rounding. The tool says how much it is, and goes on.
- More than 1% is a finding, on the number and not on its parts. The percentage is rounded to 1 decimal first, so what the tool says and what it does are the same.
- Numbers have commas in groups of three. What the visitor typed is never rounded. What the parts make has at least 2 decimals, at least 4 digits, and as many decimals as the typed numbers, without zeros at the end. When all the values are percentages, so is the sum. A percentage of the difference has 1 decimal at most, and says "less than 0.1%" for a smaller one that is not 0.
- Values with "$", "€" or "£" and without are compared as they are. The tool doesn't work with units.

### R11. A reason to keep it

"Keep it because" beside a part closes the findings "too many levels", "only one part", "the parts don't fit" and "nobody can change it" of that part, such as "The rest is too small to count". They still show under "What was found", with the reason. It doesn't stand in for a value or a source.

The field is there for every part. A reason on a part without findings changes nothing.

### R12. The diagram

When a part has a name, "Diagram" draws the tree from left to right, with the top at the left.

- A part is a box with its name in bold and its value. A value that is missing shows as "?".
- Each number with parts under it has "+" or "×" beside it, after "Its parts", or "?" when nothing is chosen. With only one part there is no sign.
- A box with something to settle has another color, and "!" in front of its name, so that it doesn't depend on color.
- Parts in a circle, and parts under them, are left out. Below the diagram it then says "Left out of the diagram until you break the circle: 3, 4." Every level is drawn.
- With more than one part at the top, each has its own tree, below each other.
- It scrolls in its own box. The page never scrolls sideways.
- "Download picture" saves it as a PNG with the title above it.

### R13. What was found

Under the diagram, "What was found" shows each number with its sum, in the order of the table, and then a line for each finding.

| What | Line |
|---|---|
| The parts make the whole | "Fits: 400 + 600 = 1,000." |
| Rounding | "Fits, with rounding: 4,000 × 2.5% = 100, but the value is 100.4. That is 0.4% off." |
| The parts don't fit | "Doesn't fit: 400 + 500 = 900, but the value is 1,000. That is 10% off." |
| Too many levels | "On level five. Can you leave a level out?" with its own level |
| Only one part | "Only one part. What else drives it?" When that part is another number, and they don't multiply: "Only one part: 400 of 1,000. What else drives it?" |
| Nobody can change it | "Your team can't change it. Why is it in the tree?" |

- With a reason, one more line says "Kept: " and the reason.
- A negative part that adds up shows as "1,000 - 300 = 700".
- With more than 6 parts, the sum shows the first 5, then "...", then the last one.
- A sum that fits is in the color of the text, and the other lines are in the color of what is open, or grey with a reason.
- While there is no sum and no finding, the part is not shown.
- Under it, always: "The tool checks the math. It doesn't know whether these are the right parts."

### R14. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R15. Sample trees

- A "See it with sample trees" button on the empty state opens `/tools/metric-tree/sample`: the same tool with 16 invented trees, some ready and some with something missing.
- A line at the top of that page says "These are sample trees. Change anything you like. Your own trees are kept separately.", with a "Go to your own trees" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's trees.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample trees" puts them all back.

## Import

### R16. Import

- An "Import trees" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a tree already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each tree found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 trees" (the real number).
- CSV: column names may be in any order and any letter case. Required column: tree. Ignored, because the tool works them out: level, check, missing.
- Rows with the same "tree number" belong together. Without that column, neighboring rows with the same title become one tree.
- Rows without any text for a part give an empty tree. One with a number under "row" is an empty part.
- "part of" is the number, or the number and the name of another part, such as "1. Sales", or only its name when one part has it. When the number and the name don't fit together, the name counts. Otherwise the tree is not imported, and the message names the row.
- "its parts" is Add up or Multiply, and "can you change it" is Yes or No, in any letter case. Empty means that nothing was chosen. Anything else is a problem, and the message says what it can be.
- A value that isn't a number is imported as it is, and the tool asks about it.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new tree. Code block marks around the text are ignored. Text that is not part of a tree is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That tree is listed as not imported, with the part that is too long. So is one with more parts than fit.
- Imported trees get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported tree is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R17. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to build a metric tree the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a metric tree." | Downloads `build-metric-tree.zip` |

- Both come from one file, `src/tools/metric-tree/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `build-metric-tree/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open tree | The layout below |
| Download CSV | All trees | `metric-trees.csv`. One row for each part, and one for a tree without any. Columns: tree, row, part, part of, value, its parts, source, can you change it, keep it because, level, check, missing, tree number |
| Download backup | All trees | The saved JSON, as a file |
| Restore backup | All trees | Reads a backup file. Asks before replacing existing work |

"level" is 1 for the top, 2 for the parts under it, and so on, or empty for a part in a circle. "check" is `Fits`, `Rounding, 0.4% off`, `10% off`, `Only one part` or `Nobody can change it`, with "; " between them, or empty. "missing" is the status of the tree, or empty when it is Ready.

```
## Orders in the online store

| Part | Part of | Value | Its parts | Source | Can you change it | Keep it because | Level | Check |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Orders per week |  | 1,000 | Multiply | Order system | Yes |  | 1 | Fits |
| Visits per week | 1. Orders per week | 40,000 | Add up | Web analytics | Yes |  | 2 | Fits |
| Share of visits with an order | 1. Orders per week | 2.5% |  | Web analytics | Yes |  | 2 |  |
| Visits from search | 2. Visits per week | 25,000 |  | Web analytics | Yes |  | 3 |  |
| Visits from the newsletter | 2. Visits per week | 15,000 |  | Newsletter tool | Yes |  | 3 |  |
```

An unfinished tree exports too. Empty cells stay empty. An empty one says "No parts yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your trees" with a New tree button, and the editor.

- **Empty state:** "What drives this number?", then "Start with one number and break it into the parts that make it up. The tool checks the math, and finds branches with only one part, numbers without a source, and parts nobody can change.", with "Start your first tree", "See it with sample trees", "Import trees" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, the table of parts with "Add a part" and "Add several at once", then "Diagram", then "What was found", then "Duplicate tree", "Delete tree" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a tree shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the tree open, and a new visit starts at the list.

## Acceptance criteria

### Trees

- **AC-1 (allows)** Given no trees, when I choose "Start your first tree", then a new tree called "Untitled tree" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a tree, when I choose "New tree", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a tree, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a tree, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled tree" again.
- **AC-6 (allows)** Given a tree, when I choose "Add a part", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a tree with three parts, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a tree with 40 parts, then no more can be added, and the tool says so.

### Parts

- **AC-11 (refuses)** Given two parts with nothing under "Part of", then the status is "Say what it is part of".
- **AC-12 (refuses)** Given a part under itself, or two under each other, then the status is "Break the circle", and the page keeps working.
- **AC-13 (edge)** Given four levels, then nothing is asked. Given a fifth, then the status is "Too many levels". Given a reason under "Keep it because" of that part, then it is not.
- **AC-14 (allows)** Given a part with parts under it, when I delete it, then "Part of" is empty for those, and Undo brings back both.
- **AC-15 (refuses)** Given a number with one part, then the status is "Find the other parts". Given a reason under "Keep it because", then it is not.

### Numbers

- **AC-16 (refuses)** Given "about 40", "40k" or "1,20", then the status is "Fill in or fix a number" and the callout goes to it.
- **AC-17 (allows)** Given 400 and 600 that add up to 1,000, and 40,000 times 2.5% that is 1,000, then both fit.
- **AC-18 (edge)** Given 996 for a whole of 1,000, then it is rounding, and the page says that it is 0.4% off.
- **AC-19 (refuses)** Given 900 for a whole of 1,000, then the status is "The parts don't fit" and the callout says that it is 10% off.
- **AC-20 (allows)** Given parts that don't fit and a reason on the number, then it no longer counts, and it still shows with the reason.
- **AC-21 (edge)** Given a whole of 0 and parts of 5 and -5, then it fits. Given 0.1 and 0.2 for a whole of 0.3, then it fits without rounding.

### Sources and what you can change

- **AC-22 (refuses)** Given a part without parts of its own and without a source, then the status is "Say where it comes from". Given a number with parts and no source, then it is not asked for.
- **AC-23 (refuses)** Given a part you can't change, then the status is "Nobody can change it". Given a reason, then the status is "Ready", no callout shows, and the bottom bar shows "0 to settle".

### The diagram

- **AC-24 (allows)** Given parts on three levels, then the diagram shows each with its name and value, to the right of the number it is a part of.
- **AC-25 (allows)** Given a part in a circle, then it is not in the diagram, and a line says so with its number.
- **AC-26 (allows)** Given a diagram, when I choose "Download picture", then I get a PNG with the title in its name, and nothing about me in it.

### What was found

- **AC-27 (allows)** Given a number with parts, then its sum shows with the values and the difference.
- **AC-28 (allows)** Given any tree with a sum, then the line that the tool doesn't know the right parts always shows.

### Saving

- **AC-29 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same tree is open.
- **AC-30 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-31 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-32 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-33 (allows)** Given a Ready tree, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-34 (allows)** Given trees with and without parts, when I download CSV, then it has the columns in the listed order, one row for each part, and one row for a tree without any.
- **AC-35 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-36 (refuses)** Given existing trees, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-37 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-38 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two trees with the same title.
- **AC-39 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that tree, and adding it gives the same work.
- **AC-40 (refuses)** Given I have two trees, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-41 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-42 (refuses)** Given a CSV with no "tree" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-43 (edge)** Given a file with one good tree and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-44 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-45 (refuses)** Given a CSV with text after the last column, then that tree is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-46 (refuses)** Given pasted text with a note after the parts, when I preview it, then the note is named and is not in any field.
- **AC-47 (refuses)** Given I have just imported three trees and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-48 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-49 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-50 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready tree with no errors.
- **AC-51 (refuses)** Given `SKILL.md`, then it says never to make up a number or a source, to check that the parts add up or multiply to the whole, and to stop at four levels, and to ask for notes without names.
- **AC-52 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-53 (allows)** Given the row is open, when I choose "Download skill", then I get `build-metric-tree.zip`, which holds only `build-metric-tree/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-54 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-55 (allows)** Given only a keyboard, then I can make a tree, copy it, delete it and bring it back.
- **AC-56 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a tree, then the page does not scroll sideways.

### Sample trees

- **AC-57 (allows)** Given no trees, when I choose "See it with sample trees", then the tool opens with 16 sample trees, some "Ready" and some not, and every status is there.
- **AC-58 (refuses)** Given I have trees of my own, when I change or delete a sample, then my own trees are unchanged, and "Go to your own trees" shows them.

## Out of scope

- Sending trees to another tool, or importing another tool's files
- Any AI on the site
- Parts that are subtracted or divided. Write costs as a negative number that adds up
- What happens when a number changes
- Reading numbers from a system
- A number in full, with its target and calculation. The KPI cards do that
- More than four levels

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| How much may a sum be off? | Up to 1% is rounding, and the tool says how much it is. More needs a reason |
| How is something subtracted? | As a negative number that adds up, such as costs of -300 |
| Does every number need a source? | Only the ones at the end of a branch. The others follow from their parts |
| Does every number need an answer to "Can you change it?" | Only the ones at the end of a branch. You change those, and the rest follows |
| Must every part have a value? | Yes. Without it the sum can't be checked. An estimate is fine, if the source says so |
| Can a part belong to two numbers? | No. Then it is not a tree. Add it twice |
| How does the tree get its shape? | By choosing "Part of" for each part. It works by keyboard and on a phone |
| Does one reason close everything found about a part? | Yes. After a change, an old reason can cover something new. It stays in sight beside what was found |
