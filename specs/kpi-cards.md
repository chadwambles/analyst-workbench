# Spec: KPI cards

Tool id: `kpi-cards`
Status: approved 2026-12-24

## Purpose

Help someone define a measure so that two people who work it out get the same number, and everyone knows where it stands and where it should go. The tool's point of view: a target only means something next to where you are today, and people who chase one number can make another one worse. So a card is not ready until it says what is left out of the calculation, has a measured baseline, and names what could get worse.

## What the visitor can do

1. Create, rename, duplicate and delete cards. One card is one measure.
2. Say how the measure is worked out, what is left out, and where the numbers come from.
3. Write down where it stands today, the target, by when, and who owns it.
4. See the finished card fill itself in, with the change worked out in the right words.
5. See at a glance which cards are ready and what each unready one is missing.
6. Export one card or all of them.
7. Import cards from a CSV file or pasted text.
8. Copy instructions, or download a skill, that lets their own AI agent define measures the same way.

## Data

Saved under the key `aw:kpi-cards:v1`.

```
{
  "cards": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "kind": "number, share, average, other or empty",
      "what": "string, up to 240",
      "outOf": "string, up to 240",
      "unit": "string, up to 40",
      "leftOut": "string, up to 240",
      "source": "string, up to 160",
      "every": "day, week, month, quarter, year or empty",
      "better": "higher, lower or empty",
      "baseline": "string, up to 40, as typed",
      "baselineFrom": "string, up to 60",
      "target": "string, up to 40, as typed",
      "targetBy": "string, up to 60",
      "owner": "string, up to 60",
      "watch": "string, up to 240",
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

The change, the gaps and the status are worked out and never saved.

There can be 500 cards. A new card, a copy or an import that would go past that adds nothing, and a message says so. Cards that are there already are never taken away: more than 500 still open, Undo of a delete always brings the card back, and a backup is restored with everything in it.

## Rules

### R1. Status of a card

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | The title is still "Untitled measure" | "Name the measure" |
| 2 | The kind, or a part of the calculation that this kind asks for (R3), is empty, or both parts of a share or an average are the same | "Say how it is worked out" |
| 3 | What is left out is empty | "Say what is left out" |
| 4 | The source, or how often, is empty | "Say where it comes from" |
| 5 | A baseline or a target was typed that can't be used (R4) | "Fix a number" |
| 6 | The baseline, or when it is from, is empty | "Measure the baseline" |
| 7 | Which way is better, the target, or its date is empty | "Set the target" |
| 8 | The target is worse than the baseline | "Check the target" |
| 9 | The owner is empty | "Say who owns it" |
| 10 | What could get worse is empty | "Ask what could get worse" |
| 11 | Otherwise | "Ready" |

Text that is only spaces counts as empty. Ready means that the card is complete, not that the measure is the right one or that the numbers are true. The guide says so.

### R2. Title

The title is the name of the measure. New cards are added at the top of the list, titled "Untitled measure", and keep that title until the visitor changes it. Clearing the title brings it back. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The fields

| Group | Field | What the visitor gives |
|---|---|---|
| How it is worked out | Kind of measure | One of the four below |
| | The one or two parts of the calculation | See below |
| | Unit | Such as "orders" or "minutes". Not asked for a share, which is always in % |
| | What is left out | Such as "Canceled orders" |
| Where it comes from | Source | The system, report or survey that holds the numbers |
| | One number for each | Day, week, month, quarter or year |
| Where it stands and where it should go | Which way is better | Higher or Lower |
| | Baseline | The number today |
| | Baseline from | Such as "March 2027" |
| | Target | The number to reach |
| | Reach it by | Such as "December 2027" |
| Who and what else | Owner | A role or a team that answers for it |
| | What could get worse | What suffers if people only chase this number, and how you would notice |

| Kind | First part | Second part | Example |
|---|---|---|---|
| A number | "What is counted or added up?" | Not asked | Orders sent back |
| A share, in % | "Which part?" | "Out of what?" | Orders delivered on the promised day, out of all orders delivered |
| An average | "What is added up?" | "Divided by what?" | Minutes on the phone, divided by calls answered |
| Another way | "How is it worked out?" | Not asked | The middle value of all wait times |

- Lines under the fields say: "If nothing is left out, write Nothing." under What is left out, "Write a role, not a name." under Owner, and "If you can't think of anything, ask someone who does the work." under What could get worse.
- Once "One number for each" is chosen, a line under the baseline and the target says "The number for one month", or whichever it is. That way a month is not compared with a year.
- Every choice starts empty and says "Choose". The tool never fills one in. A choice can be changed but not emptied again.
- Changing the kind keeps everything typed. A part or a unit that the new kind doesn't ask for is hidden, does not count as missing, and is back when the kind is changed back.
- Both parts are the same if they differ only in letter case or spaces. Such a share is always 100%.
- Every field holds one line of text, and long text wraps. A pasted line break becomes a space.
- The tool does not judge the words. It only sees if they are there.

### R4. The numbers

- The baseline and the target can be 0, or below 0, such as a loss. They can have up to two decimals after a period, and go from -1000000000 to 1000000000. A share goes from 0 to 100. A minus sign can be in front, and ".5" is the same as 0.5.
- For a share, one % at the end is fine. It is taken off when the visitor leaves the field, because the tool shows it anyway.
- Anything else stays as typed, is a gap, and is named under the field and in the callout: "Type numbers without commas, such as 1000 or 1.5.", "Use up to two decimal places.", "Numbers can go up to 1000000000. Try a larger unit, such as million dollars.", "Numbers can go down to -1000000000. Try a larger unit, such as million dollars.", "A share goes from 0 to 100.", "Type the number only. The unit has its own field." or `"lots" is not a number.`
- The message under the field appears when the visitor leaves it. The status and the counts follow every letter.
- A baseline that nobody has measured stays empty. The card then says "Measure the baseline", and it can still be exported and shared.
- A target equal to the baseline is allowed. It means the measure should stay where it is.
- A target is worse than the baseline if it is lower while Higher is better, or higher while Lower is better.

### R5. The finished card

Shown under the fields, and filled in from them as the visitor types. Nothing is typed in it.

- It shows the title, the baseline and the target large and side by side with the words for when, the change in words, how the measure is worked out, what is left out, the source, the owner, and what could get worse.
- The calculation is one sentence: "Orders delivered on the promised day, out of all orders delivered. One number for each month." The words are shown as typed, apart from a period at the end of a part, which is left out. An average says "divided by" instead of "out of". The other two kinds have only the first part.
- The change says how far it is from the baseline to the target. For a share it is in percentage points: "Up 13 percentage points", or "Up 1 percentage point". For the other kinds it has the unit, and the percent of the baseline: "Down 300 orders (25%)". The percent has one decimal at most, and is left out if the baseline is 0 or below. It says "less than 0.1%" instead of 0%.
- If the target is the same as the baseline, the change says "Stay at 82%".
- The change is shown once the kind and which way is better are chosen and both numbers can be used, unless the target is worse than the baseline. Until then the card has no line for it.
- A part that is empty, or a number that can't be used, says "Not given yet" on the card.
- The words "Up" and "Down" tell the direction. No color does.

### R6. The callout

The editor shows one callout, in the bottom bar, naming the single most important thing missing, in the order of R1. When the card is Ready the callout is not shown. Its button puts the cursor in the field to fill in or change.

| Status | Example | Button |
|---|---|---|
| Name the measure | "What do you want to measure?" | "Name it" |
| Say how it is worked out | "What kind of measure is it?", "Out of what? A share needs the whole it is part of.", "What unit is it in?" or "Both parts are the same, so the answer is always 100%. What is it a share of?" | "Go to the calculation" |
| Say what is left out | "What doesn't count? Two people who leave out different things get different numbers." | "Go to what is left out" |
| Say where it comes from | "Which system or report holds these numbers?" or "Is there one number for each day, week or month?" | "Go to the source" |
| Fix a number | "Baseline: type numbers without commas, such as 1000 or 1.5." | "Go to the number" |
| Measure the baseline | "Where does it stand today? Without that, nobody can tell if the target is hard or easy." or "When is the baseline from?" | "Go to the baseline" |
| Set the target | "Is higher or lower better?", "Which number do you want to reach?" or "By when?" | "Go to the target" |
| Check the target | "Higher is better, but the target of 75% is below the baseline of 82%. Which one is wrong?" | "Go to the target" |
| Say who owns it | "Which role is responsible for this number?" | "Go to the owner" |
| Ask what could get worse | "If people only chase this number, what could get worse? Say how you would notice." | "Go to what could get worse" |

If several fields of one status are missing, the callout names the first one, in the order of R3. For an average with two equal parts it says that the answer is always 1, and asks what it is divided by.

### R7. Counts

The bottom bar shows, for the open card: parts filled in, such as "11 of 14", and gaps.

- The parts are the title and the fields in R3 that the chosen kind asks for. That makes 14 for a number, a share and another way, and 15 for an average. Before a kind is chosen it is 12: the title, the kind and the fields that every kind asks for.
- The title is filled in once it is no longer "Untitled measure". A number that can't be used is not filled in.
- A gap is a part that is not filled in, plus one if both parts of the calculation are the same, and one if the target is worse than the baseline.

### R8. Deleting

Deleting a card takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the latest delete or import can be undone. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R9. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.
- A refresh ends any Undo. Loading the newer work from another tab ends the Undo of an import.

### R10. Sample cards

- A "See it with sample cards" button on the empty state opens `/tools/kpi-cards/sample`: the same tool with 14 invented cards, some ready and some with something missing. Every status and every kind is there, one target is the same as its baseline, and every owner is a role or a team.
- A line at the top of that page says "These are sample cards. Change anything you like. Your own cards are kept separately.", with a "Go to your own cards" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's cards.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample cards" puts them all back.

## Import

### R11. Import

- An "Import cards" button sits in the menu above the items and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a card already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each card found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 cards" (the real number).
- The preview names any column it does not recognize. It also says so when there is text under a column with no heading.
- CSV: column names may be in any order and any letter case. Required columns: measure. Ignored, because the tool works them out: change, missing.
- Each row is one card, also when two rows have the same words. A row with nothing in it is skipped. A row without a measure name is "Untitled measure".
- Kind accepts "A number", "A share, in %", "An average" and "Another way", and also "number", "count", "share", "percentage", "%", "average" and "other". One number for each accepts "month", "each month" and "monthly", and the same for the others. Better accepts "higher", "lower", "up" and "down". All in any letter case. An empty one is not chosen yet.
- For a share, a % after a baseline or a target is taken off, as on screen.
- A line break in a cell becomes a space.
- A baseline or a target that can't be used is imported as it is and shows as a gap.
- Text a spreadsheet could run as a formula, or change, such as a date or the words "true" and "false" on their own, has an apostrophe in front in the CSV. So has a baseline or a target that can't be used, such as "1,000". One that can be used stays a number, also below 0, and keeps its value: Excel may write 1.50 as 1.5. Only one of more than 11 characters with decimals, such as 123456789.25, has an apostrophe too, because Excel rounds it when it saves a CSV. Import takes the apostrophe off again, and keeps one the visitor typed.
- Pasted text: each heading starts a card. Each line under it starts with one of the labels in "Copy as Markdown", in any order and any letter case. "Out of" and "Divided by" mean the same. Code block marks around the text are ignored. Any other text under a heading is named, never put into a field.
- Text over the length limits in "Data" is never cut without saying so. That card is listed as not imported, with the part that is too long.
- A card with any problem is left out as a whole, with the reason. Problems are an unknown kind, how often or better, the same label twice in pasted text, and text after the last column. The others can still be added.
- Imported cards get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. Undo goes away as soon as one of the imported cards is changed, so typed work is never lost.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R12. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to define a measure the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a KPI card." | Downloads `define-kpis.zip` |

- Both come from one file, `src/tools/kpi-cards/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `define-kpis/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.
- The agent never invents a baseline, a target, a date, a source or an owner. If my notes don't say, it leaves the line out and asks.
- It does not take a number from general knowledge, such as what is typical in an industry, and present it as mine.
- What it suggests for what is left out and what could get worse, and anything it worked out from the wording, goes under "Please confirm", after the cards. It is not part of the format.
- It writes roles instead of names, and starts by asking for notes without names and private details, because what is pasted into an AI chat leaves the visitor's device. The guide says the same.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open card | Title as a level two heading (`##`), then one line per part, such as "- **Out of:** all orders delivered" |
| Download CSV | All cards | One row per card. Columns: measure, kind, what is measured, out of, unit, left out, source, one number for each, better, baseline, baseline from, target, reach it by, owner, what could get worse, change, missing |
| Download backup | All cards | The saved JSON, as a file |
| Restore backup | All cards | Reads a backup file. Asks before replacing existing work |

- The labels in Markdown are the CSV columns from kind to what could get worse, each starting with a capital letter. For an average, "Out of" is written as "Divided by". The change comes last, as "- **Change:** Up 13 percentage points". Import skips it, because the tool works it out.
- For a share, baseline and target have a % in Markdown, such as "82%", if they can be used. In the CSV they are the number only.
- In Markdown, a part that is empty, or hidden for this kind, is left out. The CSV and the backup hold hidden parts too, so nothing typed is lost.
- "Missing" in the CSV holds the status in words, and is empty when the card is Ready.
- If the visitor's own text could be read as something else, Markdown marks it so that import reads it back as typed.
- Nothing is left out for being unfinished.

## Screens

Two parts as in `DESIGN.md`: a sidebar with the tool list and "Your cards" with a New card button, and the editor.

- **Empty state:** the heading "Define a number everyone can trust", then "Say how it is worked out, where it stands and where it should go. The tool asks what is left out and what could get worse.", a "Start your first card" button, "See it with sample cards", "Import cards" and "Restore backup".
- **Editor:** title, with "Export" and a menu with "Duplicate card" and "Delete card" beside it, then the four groups of fields, the finished card, then the agent instructions row. The callout and the counts are in the bottom bar.
- **Fields:** the shared form fields. Short ones that belong together, such as the baseline and when it is from, sit side by side, and under each other when there is no room.
- **The finished card:** without a border or a fill. The two numbers are the largest text on it. Long numbers and words wrap and are never cut.
- **Under 700px:** the list is the first screen. Opening a card shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the card open, and a new visit starts at the list.
- **Addition to `DESIGN.md`:** the finished card.

## Acceptance criteria

### Cards (step 10.3)

- **AC-1 (allows)** Given no cards, when I choose "Start your first card", then a card titled "Untitled measure" is created, selected and open in the editor.
- **AC-2 (allows)** Given two cards, when I rename one, then only its title changes, in the list and in the editor.
- **AC-3 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted.
- **AC-4 (edge)** Given a renamed card, when I clear its title, then it is "Untitled measure" again.

### Fields (step 10.4)

- **AC-5 (allows)** Given a new card, then no choice is made for me: the kind, how often and which way is better all say "Choose".
- **AC-6 (allows)** Given the kind "A share, in %", then I am asked which part and out of what, and not for a unit.
- **AC-7 (allows)** Given the kind "An average", then I am asked what is added up, what it is divided by, and the unit.
- **AC-8 (allows)** Given the kind "A number" or "Another way", then I am asked for one part and the unit.
- **AC-9 (edge)** Given a share with both parts typed, when I change the kind to "A number" and back, then both parts are still there.
- **AC-10 (allows)** Given "One number for each" is month, then a line under the baseline and one under the target says that it is the number for one month.
- **AC-11 (edge)** Given text with a line break, when I paste it into a field, then the line break is a space.
- **AC-12 (edge)** Given a source of exactly 160 characters, when I type one more, then the extra character is not accepted.
- **AC-13 (refuses)** Given a baseline of "1,200", "1.234", "lots", "12 orders", 1000000001 or -1000000001, when I leave the field, then what I typed stays and a message under it says what is wrong.
- **AC-14 (refuses)** Given a share, when I type 101 or -1 and leave the field, then a message says that a share goes from 0 to 100.
- **AC-15 (allows)** Given a share, when I type "82%" and leave the field, then it is 82 and no message is shown.
- **AC-16 (allows)** Given a baseline of 0, -250.5, .5, 1000000000 or -1000000000 on a card that is not a share, then no message is shown.

### Status, callout and counts (step 10.5)

- **AC-17 (refuses)** Given a new card, then the status is "Name the measure" and the callout goes to the title.
- **AC-18 (refuses)** Given a named card without a kind, or a share without "Out of what?", then the status is "Say how it is worked out" and the callout goes to the first field that is missing.
- **AC-19 (refuses)** Given a number, an average or another way without a unit, then the status is "Say how it is worked out". Given a share, then no unit is asked for.
- **AC-20 (refuses)** Given a share whose two parts differ only in letter case or spaces, then the status is "Say how it is worked out" and the callout says the answer is always 100%. Given an average with two equal parts, then it says the answer is always 1.
- **AC-21 (refuses)** Given nothing about what is left out, then the status is "Say what is left out". Given "Nothing", then it moves on.
- **AC-22 (refuses)** Given no source, or no choice for how often, then the status is "Say where it comes from".
- **AC-23 (refuses)** Given a target of "1,000" and no baseline, then the status is "Fix a number" and the callout goes to the target.
- **AC-24 (refuses)** Given a target and no baseline, then the status is "Measure the baseline" and not "Ready".
- **AC-25 (edge)** Given a baseline of 0, then it is not missing.
- **AC-26 (refuses)** Given a baseline without when it is from, then the status is "Measure the baseline" and the callout asks when.
- **AC-27 (refuses)** Given no target, no date for it, or no choice for which way is better, then the status is "Set the target".
- **AC-28 (refuses)** Given higher is better, a baseline of 82 and a target of 75, then the status is "Check the target" and the callout names both numbers. When I choose Lower, then the status moves on.
- **AC-29 (edge)** Given a target equal to the baseline, then the target is not a gap.
- **AC-30 (refuses)** Given no owner, then the status is "Say who owns it".
- **AC-31 (refuses)** Given nothing about what could get worse, then the status is "Ask what could get worse".
- **AC-32 (allows)** Given a card with nothing missing, then the status is "Ready" and no callout is shown.
- **AC-33 (edge)** Given an owner that is only spaces, then it counts as empty.
- **AC-34 (edge)** Given a Ready share with a unit from before still hidden, then it is Ready. When I change the kind to "An average" and empty the unit, then the unit is a gap.
- **AC-35 (allows)** Given a new card, then the count says 0 of 12. When I choose "An average", then it says 1 of 15.
- **AC-36 (allows)** Given a card with two gaps, when I fill in one of them, then the count of gaps goes down by one.

### The finished card (step 10.6)

- **AC-37 (allows)** Given a complete card, then the finished card shows the title, both numbers with their dates, the calculation in one sentence, what is left out, the source, the owner and what could get worse.
- **AC-38 (edge)** Given an average whose parts both end with a period, then the sentence says "divided by" between them and has no double period.
- **AC-39 (allows)** Given a finished card, when I change a field, then the card follows without another click.
- **AC-40 (edge)** Given a share from 82 to 95, then the change says "Up 13 percentage points" and not a percent. Given 82 to 83, then it says "Up 1 percentage point".
- **AC-41 (allows)** Given 1200 orders to 900 orders with lower as better, then the change says "Down 300 orders (25%)".
- **AC-42 (edge)** Given a baseline of 0 or -50, then the change has no percent.
- **AC-43 (edge)** Given 0.1 to 0.3, then the change says 0.2 and not a longer number.
- **AC-44 (edge)** Given a change from 1000000 to 1000001, then the percent is "less than 0.1%" and not 0%.
- **AC-45 (edge)** Given a target equal to the baseline, then the change says "Stay at" with the number.
- **AC-46 (refuses)** Given a target that is worse than the baseline or can't be used, or a card without a kind or without which way is better, then there is no line for the change.
- **AC-47 (edge)** Given a card with an empty owner and a target of "lots", then the finished card says "Not given yet" in both places.
- **AC-48 (edge)** Given a source of 160 characters without a space, then all of it is inside the finished card.

### Saving and deleting (step 10.7)

- **AC-49 (allows)** Given I have filled in fields, when I refresh the page after one second, then they are still there and the same card is open.
- **AC-50 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-51 (allows)** Given a card, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-52 (allows)** Given a card, when I duplicate it, then "Copy of" it is at the top with the same fields, and changing the copy leaves the first as it was.
- **AC-53 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-54 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports (step 10.8)

- **AC-55 (allows)** Given a Ready card, when I choose "Copy as Markdown", then the clipboard holds the title, every part and the change, and a confirmation appears.
- **AC-56 (edge)** Given an unfinished card, when I copy it as Markdown, then the empty and hidden parts are left out and nothing else is. Given an average, then its second part is called "Divided by".
- **AC-57 (allows)** Given three cards, when I download CSV, then it has one row per card and opens in Excel with the columns in the listed order.
- **AC-58 (allows)** Given baselines of 82, 0.25 and -250.5, when I open the CSV in Excel, then they are numbers.
- **AC-59 (edge)** Given text containing a comma and a double quote, when I download CSV, then that cell is intact when opened in Excel.
- **AC-60 (refuses)** Given existing cards, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-61 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import (step 10.9)

- **AC-62 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then every card matches the original, including hidden parts, commas, quotes, text that starts with "=", numbers that can't be used, and two cards with the same words.
- **AC-63 (edge)** Given a baseline from "Mar 2027", a source called "007", a baseline of -250.5 and a target of 123456789.25, when I download CSV, save it in Excel and import it, then they are unchanged.
- **AC-64 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that card, and adding it gives the same parts.
- **AC-65 (edge)** Given an owner called "Source: the web team", when I copy the card as Markdown and import it, then it comes back unchanged.
- **AC-66 (allows)** Given a CSV with only the column measure, when I import it, then each row is a card that says "Say how it is worked out".
- **AC-67 (allows)** Given a CSV with the kind "percentage", a baseline of "82%", "monthly" and "up", when I import it, then the card is a share from 82, with one number for each month, and higher is better.
- **AC-68 (refuses)** Given a CSV with the kind "ratio", then that card is left out, with the row number and the words it can be.
- **AC-69 (refuses)** Given I have two cards, when I import three more, then I have five and the first two are unchanged.
- **AC-70 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-71 (refuses)** Given a CSV with no "measure" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-72 (edge)** Given a file with one good card and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-73 (edge)** Given a CSV saved by Excel, with columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-74 (refuses)** Given a CSV with text after the last column, then that card is left out with the reason. Given text under a column with no heading, then the preview says that text will not be imported.
- **AC-75 (refuses)** Given pasted text with a note after the parts, when I preview it, then the note is named and is not in any field.
- **AC-76 (refuses)** Given a pasted card with two lines for "Owner", then it is left out with the reason.
- **AC-77 (allows)** Given I have just imported three cards, when I choose Undo within 8 seconds, then all three are removed and nothing else changes.
- **AC-78 (refuses)** Given I have just imported three cards and changed one, then Undo is no longer offered.

### Agent instructions and skill (step 10.10)

- **AC-79 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears.
- **AC-80 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-81 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready card with no errors.
- **AC-82 (refuses)** Given `SKILL.md`, then it says to use roles, never to invent a baseline, a target, a date, a source or an owner, not to present a usual number as mine, to put suggestions under "Please confirm", and to ask for notes without names.
- **AC-83 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-84 (allows)** Given the row is open, when I choose "Download skill", then I get `define-kpis.zip`, and unzipping it on Windows and Mac gives `define-kpis/SKILL.md`.
- **AC-85 (refuses)** Given a `SKILL.md` whose name is over 64 characters or not lowercase letters, numbers and hyphens, or whose description is empty or over 200 characters, when the tests run, then they fail.
- **AC-86 (edge)** Given the copied instructions and the downloaded skill, when I compare them, then the only difference is the settings block.

### Use (step 10.11)

- **AC-87 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-88 (allows)** Given a screen 390px wide, when I open a card, then the page does not scroll sideways, and all of the finished card is in view without scrolling sideways.

### The limit

- **AC-92 (refuses)** Given 500 cards, when I choose "New card" or "Duplicate card", then nothing is added and a message says that the limit is 500. Given 499, then one more can be added.
- **AC-93 (refuses)** Given 498 cards, when I import three, then nothing is added and a message says "That would make 501 cards. The limit is 500. Nothing was added." Given two, then both are added.
- **AC-94 (allows)** Given 510 cards from before there was a limit, when I open the tool, delete one and choose Undo, or restore a backup with 510 cards, then all 510 are there.

### Sample cards (step 10.13)

- **AC-89 (allows)** Given no cards, when I choose "See it with sample cards", then the tool opens with 14 sample cards, some "Ready" and some not. Every status and every kind is there, one target is the same as its baseline, and every owner is a role or a team.
- **AC-90 (refuses)** Given I have cards of my own, when I change or delete a sample, then my own cards are unchanged.
- **AC-91 (allows)** Given the page with samples is open, when I choose "Go to your own cards", then I see my own cards as I left them.

## Out of scope

- Sending cards to another tool, or importing another tool's files
- Any AI on the site, including suggesting measures or targets
- Working out the measure itself from data, or connecting to a database or a dashboard
- Keeping results over time, charts, and red, amber and green
- A target that is a range, or several targets on the way
- Judging if a target is realistic, or comparing it with other companies
- Reminders when a target date has passed
- Working on a card together

## Where the method comes from

| Part | Source |
|---|---|
| Formula with what is left out, unit, which way is better, baseline with its date, target, how often, source and one owner | A list of fields by [Profit.co](https://www.profit.co/blog/hoshin-kanri-planning-software/writing-kpis-for-the-hoshin-kanri-x-matrix-definitions-baselines-sources/), a software company. It also asks if a measure looks back or ahead, which this tool leaves out |
| Asking what could get worse | The [KPI template by Bernard Marr](https://bernardmarr.com/a-sample-kpi-template/) asks for possible unintended consequences and how people could cheat |
| Watching something else next to the number | Credited to Andy Grove's book "High Output Management", as described by [Holistics](https://www.holistics.io/blog/beware-what-you-measure-the-principle-of-pairing-indicators/). The book was not read while writing this |
| Why a target can spoil a measure | Goodhart's law, from 1975, in the words Marilyn Strathern made popular in 1997. Described on [Wikipedia](https://en.wikipedia.org/wiki/Goodhart%27s_law). The papers were not read |
| Percentage points for a share, percent for the rest | The usual difference between the two, as described on [Wikipedia](https://en.wikipedia.org/wiki/Percentage_point) |
| Not Ready without what is left out and what could get worse | This tool's own point of view. The sources ask for both, but don't make a card wait for them |

## Decisions by the product owner

| Question | Decision |
|---|---|
| Is one item one measure, or a set of measures? | One measure. It is the simplest screen, and the CSV gives all of them in one table. The cost: measures for two projects share one list. Decided 2026-12-24 |
| Can a card be Ready without a baseline? | No. It says "Measure the baseline" until there is one. It can still be exported, so an honest "we don't know yet" is not hidden. Decided 2026-12-24 |
| Does "What is left out" have to be filled in? | Yes, and "Nothing" is an answer. It is where two people most easily get different numbers. Decided 2026-12-24 |
| Does "What could get worse" have to be filled in? | Yes. It is the question that a plain template lets you skip. Decided 2026-12-24 |
| Should it also ask what you will do if the target is missed? | Not in the first version. A card already has 14 or 15 parts, and the aim is a usable export in under five minutes. Decided 2026-12-24 |
| Are dates typed as text? | Yes. "Q3 2027" and "end of the school year" are how people say it. The cost: the tool can't see that a date has passed. Decided 2026-12-24 |
| Can the finished card be downloaded as a picture? | Not in the first version. Markdown goes into a document and the CSV into a sheet. The parts for making a picture exist, so it can be added later with its own approval. Decided 2026-12-24 |
| How many cards can there be? | 500. More makes the screen slow. Cards that someone already has are never taken away. Decided 2026-12-25 |
| Can a target be a range, such as between 20 and 22 degrees? | Not in the first version. It would need a second number and other words everywhere, for a few measures. Decided 2026-12-24 |
