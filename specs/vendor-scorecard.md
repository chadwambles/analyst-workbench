# Spec: Vendor scorecard

Tool id: `vendor-scorecard`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Compares two to four products to buy against a list of needs, with proof for every score. The tool's point of view: what you need comes before what is for sale, a score without proof is an opinion, a product without a must-have can't win on points, and two totals that are close are a tie.

## What the visitor can do

1. Create, rename, duplicate and delete scorecards.
2. List what is needed, and how much each need matters.
3. Name two to four products, and score each one on each need, with proof.
4. See the totals, with products that miss a must-have left out of the ranking.
5. See scores without proof, needs that were weighed after the scores, and totals too close to call.
6. Keep something that was flagged, with a reason.
7. Copy the result, with what each product is weak at.
8. See at a glance which scorecards are ready and what each unready one is missing.
9. Export one scorecard or all of them.
10. Import scorecards from a CSV file or pasted text.
11. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:vendor-scorecard:v1`.

```
{
  "scorecards": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "product1": "string, up to 60 characters",
      "product2": "string, up to 60 characters",
      "product3": "string, up to 60 characters",
      "product4": "string, up to 60 characters",
      "order": "empty, before or after",
      "late": "string, up to 200 characters",
      "tie": "string, up to 200 characters",
      "needs": [
        {
          "id": "string, unique within the scorecard",
          "need": "string, up to 200 characters",
          "weight": "empty, must, high, medium or low",
          "score1": "empty, 0, 1, 2 or 3",
          "proof1": "string, up to 200 characters",
          "score2": "empty, 0, 1, 2 or 3",
          "proof2": "string, up to 200 characters",
          "score3": "empty, 0, 1, 2 or 3",
          "proof3": "string, up to 200 characters",
          "score4": "empty, 0, 1, 2 or 3",
          "proof4": "string, up to 200 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the array is display order. A scorecard holds up to 60 needs.

## Rules

### R1. Status of a scorecard

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | There are no needs | "Add a need" |
| 2 | A need has no text | "Write every need" |
| 3 | A need has nothing chosen under "How much it matters" | "Say how much it matters" |
| 4 | There are fewer than two products | "Name the products" |
| 5 | Two products have the same name, apart from letter case and spaces | "Rename a product" |
| 6 | Nothing is chosen under "When you decided what matters" | "Say when you decided" |
| 7 | "After some scores" is chosen, and there is no reason under "Why that is fine" | "Look at what matters again" |
| 8 | A need has no score for a product | "Score every product" |
| 9 | A score has no proof | "Show the proof" |
| 10 | The first two are too close to call (R9), and there is nothing under "What decides" | "Say what decides" |
| 11 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, the first need with the problem counts, and within a need the first product.

### R2. Title

New scorecards are added at the top of the list, titled "Untitled scorecard". A title can't be empty: clearing it gives "Untitled scorecard" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the scorecard is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Add a need | What do you need, no matter which product you buy? Write that down before you look at products. | Add a need |
| Write every need | Need 2 has no text. What do you need? | Go to need 2 |
| Say how much it matters | How much does "Works offline" matter? | Go to need 2 |
| Name the products | Which products are you comparing? You need at least two. Doing nothing can be one of them. | Go to product 1 |
| Rename a product | Two products are called "Blue". Give one of them another name. | Go to product 2 |
| Say when you decided | Did you decide what matters before you scored anything, or after? | Go to "When you decided what matters" |
| Look at what matters again | You decided what matters after some of the scoring, so the list may favor a product you already liked. Go through it again, then say why it's fine. | Go to "Why that is fine" |
| Score every product | How does Blue do on "Works offline"? | Go to need 2 |
| Show the proof | Blue has a score on "Works offline", but no proof. What did you see, and where? | Go to need 2 |
| Say what decides | Blue has 81 and Green has 78. That is too close to call on points. What decides? | Go to "What decides" |

### R4. Counts

The bottom bar shows, for the open scorecard: the number of needs, how many of them are must-haves ("3 must-haves"), and how many needs have something open ("2 to change"). To change are the needs that would give the scorecard status 2, 3, 8 or 9, each counted once. One is written as "1 need" and "1 must-have". A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The parts of a scorecard

"About this scorecard" has "Product 1" to "Product 4", and then:

| Field | What it is for |
|---|---|
| When you decided what matters | A dropdown with "Before any score" and "After some scores" |
| Why that is fine | Optional. For "After some scores" |
| What decides | Optional. For totals that are too close to call |

"Product 1" and "Product 2" always show. "Product 3" shows when product 2 has a name, and "Product 4" when product 3 has one. One that has a name always shows.

Each need has:

| Column | What it is for |
|---|---|
| Need | What people must be able to do, such as "Works without internet for a day" |
| How much it matters | A dropdown with "Must have", "A lot", "Some" and "A little" |
| Score | For each product with a name, a dropdown with "0, doesn't do it", "1, does part of it", "2, does it" and "3, does it well" |
| Proof | For each product with a name: what you saw, and where, such as "Tried it on June 3" |

On a wide screen, two products fit on a line. On the page, the columns for a product have its name in front, such as "Blue: score" and "Blue: proof". For a product without a name that has scores, they say "Product 3". In a callout, a need is cut at 60 characters, with "..." behind it.

### R8. The points

- "Must have" and "A lot" count 3 times, "Some" 2 times, and "A little" 1 time.
- The points of a product are its scores times how much each need counts, added up. The total is those points as a part of the most it could get, on a scale of 0 to 100, rounded to a whole number. Halves go up.
- A need without text still counts. One without a choice under "How much it matters", or without a score for one of the products, is left out for all products, so that they are compared on the same needs. The page says how many are left out.
- A product misses a must-have when its score there is 1 or 0, also when another product has no score there yet. Doing part of a must-have is not having it. It keeps its total, but it has no place in the ranking, however high the total is.
- Only products with a name take part.

### R9. Too close to call

When the totals of the two best products in the ranking, as they show, are 5 or less apart, they are too close to call. A text under "What decides" closes it, such as "Blue has a store nearby". The totals still say that they are close. The line names every product that is 5 or less behind the first. With fewer than two products in the ranking, nothing is too close.

The number 5 is a rule of thumb. One score that is 1 higher can move a total that much. The page says so.

### R10. A reason

"Why that is fine" closes "After some scores". "What decides" closes a tie. Neither stands in for a part that is empty. A must-have can't be kept with a reason. If you can live without it, it isn't one, and "A lot" is the right choice. The page says so.

### R11. The result

When two products have a name and one need counts, "The result" shows a table with a row for each product: "Place", "Product", "Total" and "Must-haves".

- The ranking is by total, before rounding, with the highest first. Two with exactly the same total have the same place, and stay in the order they were named. Products that fail a must-have come after it, in the order they were named, with "Not in the ranking" as their place.
- "Must-haves" says "Misses 1: Works offline", "Misses 2: Works offline, Exports to Excel", "Not all scored yet" while the product has no score on one, or "Has them all". Without any must-haves, it says "None listed".
- Under it is one line. The first that fits: "No product has every must-have. Look at more products, or ask whether every must-have really is one.", "Only Blue has every must-have.", or "Only Blue hasn't missed a must-have so far." while one isn't scored, "Blue has 81 and Green has 78. That is too close to call on points.", "Blue and Green both have 81. Points can't settle it.", "Blue, Green and Amber all have 81. Points can't settle it.", or "Blue comes first, 12 ahead of Green." The numbers are the totals as they show.
- When needs are left out, one more line says "2 needs don't count yet. Say how much each one matters, and score every product on it.", or "1 need doesn't count yet. Say how much it matters, and score every product on it."
- Always under it: "A total is a percentage of the most a product can get. "Must have" and "A lot" count three times, "Some" twice and "A little" once. Totals that are 5 or less apart count as a tie, which is a rule of thumb. If you can live without a must-have, choose "A lot" instead."

### R12. The summary

When the result shows, "The summary" has what to send:

1. The title, then the lines of the result, without the last one.
2. "What decides", when the totals are too close to call.
3. "Totals", with a point for each product, such as "Blue: 81 of 100. Has every must-have.", "Blue: 81 of 100. Not every must-have is scored yet." and "Red: 90 of 100. Not in the ranking. Misses: Works offline."
4. For each product a heading "Blue: weak points", with a point for each need with a score of 1 or 0: "Works offline: 0, doesn't do it. Tried it on June 3." A product without one is left out.

"Copy summary" copies it as Markdown. "Copy as plain text" copies it without marks.

### R13. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R14. Sample scorecards

- A "See it with sample scorecards" button on the empty state opens `/tools/vendor-scorecard/sample`: the same tool with 14 invented scorecards, some ready and some with something missing.
- A line at the top of that page says "These are sample scorecards. Change anything you like. Your own scorecards are kept separately.", with a "Go to your own scorecards" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's scorecards.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample scorecards" puts them all back.

## Import

### R15. Import

- An "Import scorecards" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a scorecard already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each scorecard found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 scorecards" (the real number).
- CSV: column names may be in any order and any letter case. Required column: scorecard. Ignored, because the tool works them out: missing.
- Rows with the same "scorecard number" belong together. Without that column, neighboring rows with the same title become one scorecard.
- Rows without any text for a need give an empty scorecard. One with a number under "row" is an empty need.
- "how much it matters" is Must have, A lot, Some or A little in any letter case, or also must, high, medium and low.
- "when you decided what matters" is Before any score or After some scores, or also before and after.
- A score is a number from 0 to 3, or the words of the dropdown. Empty is not chosen yet. Anything else is a problem, and the message says what it can be.
- The parts above the needs are on each row of the scorecard in the CSV. They can't differ from row to row.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new scorecard. Code block marks around the text are ignored. Text that is not part of a scorecard is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That scorecard is listed as not imported, with the part that is too long. So is one with more needs than fit.
- Imported scorecards get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported scorecard is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R16. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to compare products the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a vendor scorecard." | Downloads `score-vendors.zip` |

- Both come from one file, `src/tools/vendor-scorecard/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `score-vendors/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open scorecard | The layout below |
| Download CSV | All scorecards | `scorecards.csv`. One row for each need, and one for a scorecard without any. Columns: scorecard, product 1, product 2, product 3, product 4, when you decided what matters, why that is fine, what decides, row, need, how much it matters, score 1, proof 1, score 2, proof 2, score 3, proof 3, score 4, proof 4, missing, scorecard number |
| Download backup | All scorecards | The saved JSON, as a file |
| Restore backup | All scorecards | Reads a backup file. Asks before replacing existing work |

"missing" is the status of the scorecard, or empty when it is Ready.

"Copy as Markdown" is for keeping the work, and can be imported. "Copy summary" is for the people who decide.

```
## Booking software for the clinic

- **Product 1:** Blue
- **Product 2:** Green
- **When you decided what matters:** Before any score

| Need | How much it matters | Score 1 | Proof 1 | Score 2 | Proof 2 | Score 3 | Proof 3 | Score 4 | Proof 4 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Works without internet for a day | Must have | 3, does it well | Unplugged it on June 3 | 2, does it | Unplugged it on June 4 |  |  |  |  |
| Sends a text the day before | A lot | 3, does it well | Got one on my phone | 1, does part of it | Texts an hour before, not the day before |  |  |  |  |
| Shows two weeks on one screen | A little | 1, does part of it | One week at a time | 3, does it well | Seen in the demo |  |  |  |  |
```

An unfinished scorecard exports too. Fields without text are left out. Empty cells stay empty. An empty one says "No needs yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your scorecards" with a New scorecard button, and the editor.

- **Empty state:** "Which one should you buy?", then "List what you need and how much it matters. Then score two to four products, with proof for each score. The tool adds up the points, and flags a score without proof, a product that misses a must-have, and totals that are too close to call.", with "Start your first scorecard", "See it with sample scorecards", "Import scorecards" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, "About this scorecard" with its fields, the table of needs with "Add a need" and "Add several at once", then "The result", then "The summary", then "Duplicate scorecard", "Delete scorecard" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a scorecard shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the scorecard open, and a new visit starts at the list.

## Acceptance criteria

### Scorecards

- **AC-1 (allows)** Given no scorecards, when I choose "Start your first scorecard", then a new scorecard called "Untitled scorecard" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a scorecard, when I choose "New scorecard", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a scorecard, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a scorecard, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled scorecard" again.
- **AC-6 (allows)** Given a scorecard, when I choose "Add a need", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a scorecard with three needs, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a scorecard with 60 needs, then no more can be added, and the tool says so.

### Needs and products

- **AC-11 (refuses)** Given a need without text, then the status is "Write every need". Given text and no choice, then it is "Say how much it matters".
- **AC-12 (refuses)** Given needs and one product, then the status is "Name the products". Given two with the same name, then it is "Rename a product".
- **AC-13 (allows)** Given two products with a name, then "Product 3" shows, and the table has columns for the two, with their names.
- **AC-14 (refuses)** Given "After some scores" without a reason, then the status is "Look at what matters again". Given a reason, then it goes on.
- **AC-15 (refuses)** Given a need without a score for the second product, then the status is "Score every product", and the callout names the product and the need.
- **AC-16 (refuses)** Given a score without proof, then the status is "Show the proof", and the button goes to that proof.

### The result

- **AC-17 (allows)** Given the example under "Exports", then Blue has 90 of 100 and Green has 57 of 100, and Blue comes first, 33 ahead.
- **AC-18 (refuses)** Given a product with the highest total and a 1 on a must-have, then it is not in the ranking, and the result names the must-have.
- **AC-19 (refuses)** Given every product fails a must-have, then the result says that no product has every must-have.
- **AC-20 (edge)** Given two totals that show as 5 apart, then they are too close to call. Given 6, then they are not.
- **AC-21 (refuses)** Given a tie and nothing under "What decides", then the status is "Say what decides". Given a text there, then it is "Ready", and the result still says that it is close.
- **AC-22 (edge)** Given a need without a score for one product, then it counts for none, and the page says how many needs don't count yet.
- **AC-23 (edge)** Given no must-haves, then the result says "None listed", and nobody fails.
- **AC-24 (allows)** Given one product left in the ranking, then the result says that only that one has every must-have.

### The summary

- **AC-25 (allows)** Given a result, then the summary has the lines, the totals and the weak points of each product with their proof.
- **AC-26 (refuses)** Given a product without a weak point, then it has no heading in the summary.
- **AC-27 (allows)** Given the summary, when I choose "Copy summary", then the clipboard holds it as Markdown, and "Copy as plain text" gives it without marks.
- **AC-28 (allows)** Given everything is filled in, then the status is "Ready", no callout shows, and the bottom bar shows "0 to change".

### Saving

- **AC-29 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same scorecard is open.
- **AC-30 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-31 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-32 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-33 (allows)** Given a Ready scorecard, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-34 (allows)** Given scorecards with and without needs, when I download CSV, then it has the columns in the listed order, one row for each need, and one row for a scorecard without any.
- **AC-35 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-36 (refuses)** Given existing scorecards, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-37 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-38 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two scorecards with the same title.
- **AC-39 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that scorecard, and adding it gives the same work.
- **AC-40 (refuses)** Given I have two scorecards, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-41 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-42 (refuses)** Given a CSV with no "scorecard" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-43 (edge)** Given a file with one good scorecard and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-44 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-45 (refuses)** Given a CSV with text after the last column, then that scorecard is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-46 (refuses)** Given pasted text with a note after the needs, when I preview it, then the note is named and is not in any field.
- **AC-47 (refuses)** Given I have just imported three scorecards and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-48 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-49 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-50 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready scorecard with no errors.
- **AC-51 (refuses)** Given `SKILL.md`, then it says never to make up a score, a proof or a price, to ask what matters before asking for scores, that a product without a must-have can't win on points, and never to choose a product for me, and to ask for notes without names.
- **AC-52 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-53 (allows)** Given the row is open, when I choose "Download skill", then I get `score-vendors.zip`, which holds only `score-vendors/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-54 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-55 (allows)** Given only a keyboard, then I can make a scorecard, copy it, delete it and bring it back.
- **AC-56 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a scorecard, then the page does not scroll sideways.

### Sample scorecards

- **AC-57 (allows)** Given no scorecards, when I choose "See it with sample scorecards", then the tool opens with 14 sample scorecards, some "Ready" and some not, and every status is there.
- **AC-58 (refuses)** Given I have scorecards of my own, when I change or delete a sample, then my own scorecards are unchanged, and "Go to your own scorecards" shows them.

## Out of scope

- Sending scorecards to another tool, or importing another tool's files
- Any AI on the site
- Ranking your own ideas or features. The prioritization scorer does that
- Prices and what it costs over the years. The business case does that
- More than four products. Drop the ones without a must-have first
- Looking up products, reviews or prices
- Several people who each give their own scores

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| How many products? | Two to four. With more, the table gets too wide to fill in with care |
| Which scale? | 0 to 3, each with words. A scale of 10 looks more exact than it is |
| Does part of a must-have count? | No. A 1 fails it. If part is enough, write the need that way |
| Can a failed must-have be kept with a reason? | No. It is a rule about points and not a finding that can be wrong. The visitor can change "Must have" to "A lot" |
| When is it too close to call? | 5 or less apart on a scale of 100. A rule of thumb, and the page says so |
| How does the tool know when the weights were set? | It asks. It can't see it |
| Is the kind of proof checked? | No. "The seller said so" is accepted. The guide says that trying it yourself is better |
| Is price in it? | Only as a need, such as "Costs less than $200 a month" |
