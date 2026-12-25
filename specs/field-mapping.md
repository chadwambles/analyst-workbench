# Spec: Field mapping

Tool id: `field-mapping`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Maps the fields of an old system to those of a new one, for a migration or an interface. The tool's point of view: a mapping is ready only when every required field has a source, nothing is cut without someone saying so, every code has a match, and every old field was decided on, also the ones that stay behind.

It is not a second data profile tool. It doesn't look at data. It is about what was agreed for each field.

## What the visitor can do

1. Create, rename, duplicate and delete mappings.
2. List the fields of the old and the new system, with their lengths and codes, or paste them from a spreadsheet.
3. Choose for each new field where it comes from, or say how it is filled.
4. See required fields without a source, text that will be cut, and codes without a match.
5. See the old fields nobody decided on, and say why one stays behind.
6. See at a glance which mappings are ready and what each unready one is missing.
7. Export one mapping or all of them.
8. Import mappings from a CSV file or pasted text.
9. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:field-mapping:v1`.

```
{
  "mappings": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "olds": [
        {
          "id": "string, unique within the mapping",
          "name": "string, up to 80 characters",
          "limit": "string, up to 10 characters",
          "codes": "string, up to 1000 characters",
          "why": "string, up to 200 characters"
        }
      ],
      "news": [
        {
          "id": "string, unique within the mapping",
          "name": "string, up to 80 characters",
          "required": "yes or no",
          "limit": "string, up to 10 characters",
          "codes": "string, up to 1000 characters",
          "from": "the id of an old field, or empty",
          "rule": "string, up to 1000 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the arrays is display order. A mapping holds up to 200 old fields and 200 new fields. "limit" is shown as "Length", and "codes" as "Codes".

## Rules

### R1. Status of a mapping

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | There are no new fields | "Add the new fields" |
| 2 | There are no old fields | "Add the old fields" |
| 3 | An old or a new field has no name | "Name every field" |
| 4 | Two old fields, or two new fields, have the same name | "Say it once" |
| 5 | A "Length" is not a whole number from 1 | "Fix the length" |
| 6 | A required new field has no "Comes from" and no "Rule" | "Find a source" |
| 7 | A new field is shorter than the old one it comes from, and has no "Rule" | "Say what is cut" |
| 8 | An old code has no match in the new field or means something else there, and there is no "Rule" that names it | "Match every code" |
| 9 | A new field that is not required has no "Comes from" and no "Rule" | "Decide every new field" |
| 10 | An old field is used by no new field, and has no "Left behind because" | "Decide every old field" |
| 11 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, old fields come before new fields, and then the first one counts. "Find a source", "Say what is cut", "Match every code" and "Decide every new field" go through the new fields only. Names are the same apart from letter case and spaces.

### R2. Title

New mappings are added at the top of the list, titled "Untitled mapping". A title can't be empty: clearing it gives "Untitled mapping" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the mapping is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Add the new fields | What does the new system need? | Add a new field |
| Add the old fields | What fields do you have now? | Add an old field |
| Name every field | Old field 2 has no name. What is it called there? | Go to old field 2 |
|  | New field 2 has no name. What is it called there? | Go to new field 2 |
| Say it once | Old fields 1 and 3 are both called "Phone". What is the difference? | Go to old field 3 |
|  | New fields 1 and 3 are both called "Phone". What is the difference? | Go to new field 3 |
| Fix the length | "abc" isn't a length. How many characters fit in "Phone"? | Go to old field 1 |
| Find a source | "Email" is required, and nothing fills it. Where does it come from? | Go to new field 2 |
| Say what is cut | "Street" goes from 60 to 40 characters. What happens to longer ones? | Go to new field 3 |
| Match every code | "Status" has the code "X", but the new field doesn't have it. What does it become? | Go to new field 4 |
|  | "1" is "Active" in "Status", and "Closed" in the new field. What does it become? | Go to new field 4 |
| Decide every new field | Nothing fills "Fax". Should it stay empty? | Go to new field 5 |
| Decide every old field | Nobody has decided on "Notes". Does it move, or stay behind? | Go to old field 6 |

### R4. Counts

The bottom bar shows, for the open mapping: the number of new fields, of old fields, and of fields without a decision, such as "12 new fields", "14 old fields" and "3 open". Open are the new fields that make the status "Find a source", "Say what is cut", "Match every code" or "Decide every new field", each counted once, and the old fields that make it "Decide every old field". One is written as "1 new field" and "1 old field".

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. Old fields

Each old field has "Old field", "Length", "Codes" and "Left behind because".

- "Length" is how many characters fit in it. It is optional. It is a whole number from 1 to 1,000,000, without commas.
- "Codes" is optional. It is a list of the values it can have, with commas between them, such as "A, B, X". A code may have its meaning after a "=", such as "A = Active". Then only what is in front of the "=" is the code. Spaces around a code don't count, and an empty one is skipped.
- "Left behind because" is why it doesn't move, such as "Not used since 2019". A field that moves doesn't need it, and one that does both is right too: it can be moved and also be kept for the archive.
- One old field can fill more than one new field.

### R8. New fields

Each new field has "New field", "Required", "Length", "Codes", "Comes from" and "Rule".

- "Required" is a dropdown with "Yes" and "No". A new row has "No".
- "Comes from" is a dropdown with the old fields, such as "2. Phone". A new row has "Choose". It can be emptied again.
- "Rule" says what happens on the way, such as "Cut after 40 characters", "Always US" or "Stays empty". A new field without a source needs one. A field that comes from two old fields names the second one here.
- Deleting an old field empties "Comes from" in the new fields that used it. Undo puts it back.

### R9. Length

A new field cuts text when both fields have a length, and the new one is shorter. A length in only one of the two asks nothing. Any "Rule" closes it.

When the old field has codes, the longest of them counts as its length. A code that the new field doesn't know is left out of that, because it asks for a match (R10).

### R10. Codes

Codes are compared when both the old and the new field have codes.

- An old code has a match when the new field has the same code, in the same letter case. In many systems "a" and "A" are two codes.
- Without a match, the code has to be named in "Rule", as a whole word in the same letter case. So "X becomes Closed" closes the code "X". A longer code doesn't close a shorter one: "A+ becomes 10" says nothing about "A" when "A+" is an old code too.
- A code that both know, with another meaning after "=", has to be named in the rule too, such as 1 = Active and 1 = Closed. Letter case and spaces in a meaning don't count, and a code without a meaning asks nothing. This comes after the codes without a match.
- The callout names the first code without a match. Codes that only the new field has are fine.

### R11. What moves

When there is a new field with a name, "What moves" is a table with a row for each new field with a name: "New field", "Comes from", "What happens" and "Still to decide".

| Column | Holds |
|---|---|
| New field | Its name, with ", required" after it when it is |
| Comes from | The name of the old field, or "Nothing" |
| What happens | The rule, or "Copied as is" for a field with a source and nothing to decide, or empty |
| Still to decide | What R1 would ask about this field, the first that fits: "No source", "Cut from 60 to 40", "No match for X, Y", "1 means something else", "Nothing fills it", or empty |

- Under it, when there are such fields, it says which old fields stay behind: "Stay behind: Fax, Notes." Those are the ones that no new field uses, that no rule names, and that have a reason. A field that is named in a rule, such as the second source of a field, moves too.
- "Copy table" copies the table as Markdown.
- A row with something to decide shows that cell as a warning.

### R12. Adding several at once

Under the tables, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R13. Sample mappings

- A "See it with sample mappings" button on the empty state opens `/tools/field-mapping/sample`: the same tool with 13 invented mappings, some ready and some with something missing.
- A line at the top of that page says "These are sample mappings. Change anything you like. Your own mappings are kept separately.", with a "Go to your own mappings" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's mappings.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample mappings" puts them all back.

## Import

### R14. Import

- An "Import mappings" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a mapping already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each mapping found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 mappings" (the real number).
- CSV: column names may be in any order and any letter case. Required column: mapping. Ignored, because the tool works them out: missing.
- Rows with the same "mapping number" belong together. Without that column, neighboring rows with the same title become one mapping.
- Rows without a field give a mapping without fields.
- "Required" may be Yes or No in any letter case, or also y and n. An empty one is No.
- "Comes from" is the number, or the number and the name of an old field, such as "2. Phone", or only its name when one old field has it. Otherwise the mapping is not imported, and the message names the row.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new mapping. Code block marks around the text are ignored. Text that is not part of a mapping is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That mapping is listed as not imported, with the part that is too long. So is one with more new fields than fit.
- Imported mappings get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported mapping is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R15. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to map fields the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a field mapping." | Downloads `map-fields.zip` |

- Both come from one file, `src/tools/field-mapping/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `map-fields/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open mapping | The layout below |
| Download CSV | All mappings | `field-mappings.csv`. One row for each old field, then one for each new field, and one for a mapping without any. Columns: mapping, row, old field, old length, old codes, left behind because, new field, required, length, codes, comes from, rule, missing, mapping number |
| Download backup | All mappings | The saved JSON, as a file |
| Restore backup | All mappings | Reads a backup file. Asks before replacing existing work |

"missing" is the status of the mapping, or empty when it is Ready. "row" is such as "old field 1" and "new field 1".

```
## Customers

### Old fields

| Old field | Old length | Old codes | Left behind because |
| --- | --- | --- | --- |
| Name | 60 |  |  |
| State | 1 | A = Active, X = Closed |  |
| Fax | 20 |  | Nobody uses it |

### New fields

| New field | Required | Length | Codes | Comes from | Rule |
| --- | --- | --- | --- | --- | --- |
| Full name | Yes | 80 |  | 1. Name |  |
| Status | Yes | 10 | Active, Closed | 2. State | A becomes Active, X becomes Closed |
| Country | Yes | 2 |  |  | Always US |
```

An unfinished mapping exports too. Fields without text are left out. An empty one says "No new fields yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your mappings" with a New mapping button, and the editor.

- **Empty state:** "Where does each field go?", then "List the old and the new fields, and say what comes from what. The tool finds required fields with no source, text that will be cut off, codes with no match, and old fields nobody decided on.", with "Start your first mapping", "See it with sample mappings", "Import mappings" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, the old fields with "Add an old field" and "Add several at once", the new fields with "Add a new field" and "Add several at once", then "What moves", then "Duplicate mapping", "Delete mapping" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a mapping shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the mapping open, and a new visit starts at the list.

## Acceptance criteria

### Mappings

- **AC-1 (allows)** Given no mappings, when I choose "Start your first mapping", then a new mapping called "Untitled mapping" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a mapping, when I choose "New mapping", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a mapping, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a mapping, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled mapping" again.
- **AC-6 (allows)** Given a mapping, when I choose "Add a new field", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a mapping with three new fields, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a mapping with 200 new fields, then no more can be added, and the tool says so.

### Old fields

- **AC-11 (allows)** Given a new mapping, when I choose "Add an old field", then a new row is at the end, ready to type in.
- **AC-12 (refuses)** Given an old field that no new field uses, then the status is "Decide every old field". Given a reason under "Left behind because", then it is not.
- **AC-13 (allows)** Given an old field that is used, when I delete it, then "Comes from" is empty in the new field, and Undo brings back both.
- **AC-14 (refuses)** Given a length of "abc", "0" or "1.5", then the status is "Fix the length" and the callout goes to it.

### New fields

- **AC-15 (allows)** Given two old fields, then "Comes from" offers both with their numbers, and "Choose" to empty it.
- **AC-16 (refuses)** Given a required new field without a source and without a rule, then the status is "Find a source". Given the rule "Always US", then it is not.
- **AC-17 (refuses)** Given a new field that is not required, without a source and without a rule, then the status is "Decide every new field".
- **AC-18 (refuses)** Given an old field of 60 and a new one of 40, then the status is "Say what is cut". Given a rule, or a new length of 60, then it is not.
- **AC-19 (refuses)** Given an old field with "A, X" and a new one with "A, B", then the status is "Match every code" and the callout names "X". Given the rule "X becomes B", then it is not.
- **AC-20 (edge)** Given the old code "a" and the new code "A", then there is no match.
- **AC-21 (refuses)** Given two new fields with the same name in other letter case, then the status is "Say it once".
- **AC-22 (allows)** Given every field is decided on, then the status is "Ready", no callout shows, and the bottom bar shows "0 open".

### What moves

- **AC-23 (allows)** Given new fields with and without a source, then the table shows where each comes from and what is still to decide.
- **AC-24 (allows)** Given an old field with a reason, then it says "Stay behind" with its name.
- **AC-25 (allows)** Given the table, when I choose "Copy table", then the clipboard holds it as a Markdown table.

### Saving

- **AC-26 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same mapping is open.
- **AC-27 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-28 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-29 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-30 (allows)** Given a Ready mapping, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-31 (allows)** Given mappings with and without new fields, when I download CSV, then it has the columns in the listed order, one row for each new field, and one row for a mapping without any.
- **AC-32 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-33 (refuses)** Given existing mappings, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-34 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-35 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two mappings with the same title.
- **AC-36 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that mapping, and adding it gives the same work.
- **AC-37 (refuses)** Given I have two mappings, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-38 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-39 (refuses)** Given a CSV with no "mapping" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-40 (edge)** Given a file with one good mapping and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-41 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-42 (refuses)** Given a CSV with text after the last column, then that mapping is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-43 (refuses)** Given pasted text with a note after the new fields, when I preview it, then the note is named and is not in any field.
- **AC-44 (refuses)** Given I have just imported three mappings and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-45 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-46 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-47 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready mapping with no errors.
- **AC-48 (refuses)** Given `SKILL.md`, then it says never to guess where a field comes from, to ask what happens to each code and each text that does not fit, and to name every old field that stays behind, and to ask for notes without names.
- **AC-49 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-50 (allows)** Given the row is open, when I choose "Download skill", then I get `map-fields.zip`, which holds only `map-fields/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-51 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-52 (allows)** Given only a keyboard, then I can make a mapping, copy it, delete it and bring it back.
- **AC-53 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a mapping, then the page does not scroll sideways.

### Sample mappings

- **AC-54 (allows)** Given no mappings, when I choose "See it with sample mappings", then the tool opens with 13 sample mappings, some "Ready" and some not, and every status is there.
- **AC-55 (refuses)** Given I have mappings of my own, when I change or delete a sample, then my own mappings are unchanged, and "Go to your own mappings" shows them.

## Out of scope

- Sending mappings to another tool, or importing another tool's files
- Any AI on the site
- Moving the data, or making a script for it
- Looking into the data. The CSV inspector and the data profile tool do that
- Field types, such as text or date. Write what changes under "Rule"
- More than one source in the dropdown. Name the second one under "Rule"

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| Can a new field come from two old ones? | One is chosen, and the other is named under "Rule". It keeps the table easy to fill in. That second field needs a reason under "Left behind because", such as "Goes into Full name" |
| Are field types checked? | No. The plan names four checks, and a type can be called many things |
| How are codes written? | In one cell, with commas, and with "=" for the meaning. It can be copied from most documents |
| Is "a" the same code as "A"? | No. Saying so would hide a real problem |
| When is a code named in the rule? | When it is there as a whole word. The tool can't check what the rule says about it |
| Does any rule close a text that is cut? | Yes. The tool can't read what it means |
| Must a field that is not required be decided on? | Yes. "Stays empty" is a decision too. It comes after the others |
