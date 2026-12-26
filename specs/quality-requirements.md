# Spec: Quality requirements

Tool id: `quality-requirements`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Goes through speed, uptime, security, access for everyone, privacy and the rest, and asks for each what is needed, or why it isn't. The tool's point of view: these get forgotten because nobody asks for them, "not needed" is a good answer when it comes with a reason, and a need without a number can't be tested.

## What the visitor can do

1. Create, rename, duplicate and delete products.
2. Add ten topics at once, each with a question to answer.
3. Write what is needed for each, or why nothing is.
4. Say how it gets measured, and who asked for it.
5. See a need with no number, a number that is very hard to reach, and a topic that nobody has looked at.
6. Keep something that was flagged, with a reason.
7. Copy the requirements to send.
8. See at a glance which products are ready and what each unready one is missing.
9. Export one product or all of them.
10. Import products from a CSV file or pasted text.
11. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:quality-requirements:v1`.

```
{
  "products": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "topics": [
        {
          "id": "string, unique within the product",
          "topic": "empty, speed, load, uptime, recovery, security, privacy, access, ease, devices, upkeep or other",
          "needed": "empty, yes or no",
          "need": "string, up to 200 characters",
          "measure": "string, up to 200 characters",
          "who": "string, up to 80 characters",
          "why": "string, up to 200 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the array is display order. A product holds up to 40 topics.

## Rules

### R1. Status of a product

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | There are no topics | "Add the topics" |
| 2 | A row has no topic chosen | "Choose every topic" |
| 3 | A topic has nothing chosen under "Is it needed?" | "Decide what is needed" |
| 4 | A topic isn't needed, and there is no reason | "Say why it isn't needed" |
| 5 | A needed topic has nothing under "What is needed" | "Say what is needed" |
| 6 | A need has no number (R9), and there is no reason | "Add a number" |
| 7 | A need has a number that is very hard to reach (R10), and there is no reason | "Check the number" |
| 8 | A needed topic has nothing under "How to measure it" | "Say how to measure it" |
| 9 | A needed topic has nobody under "Who asked for it" | "Say who asked for it" |
| 10 | One of the ten topics of R8 is not in the table | "Look at every topic" |
| 11 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, the first topic with the problem counts.

### R2. Title

New products are added at the top of the list, titled "Untitled product". A title can't be empty: clearing it gives "Untitled product" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the status is "Ready" the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Add the topics | Go through ten topics that people often forget. For each one, say what is needed, or why nothing is. | Add the 10 topics |
| Choose every topic | Row 2 has no topic. What is it about? | Go to topic 2 |
| Decide what is needed | Speed: how long can someone wait for a page before it's a problem? If it doesn't matter here, choose "No" and say why. | Go to topic 2 |
| Say why it isn't needed | Why doesn't speed matter here? Someone will ask. | Go to topic 2 |
| Say what is needed | Speed: how long can someone wait for a page before it's a problem? | Go to topic 2 |
| Add a number | "The page opens fast" has no number, so it's hard to test. How much, how long or how many? If it doesn't need one, say why under "Reason". | Go to topic 2 |
| Check the number | "100 percent" is very hard to reach, and it costs a lot. Does someone really need it? If so, say why under "Reason". | Go to topic 2 |
| Say how to measure it | How will you find out whether "The page opens in 2 seconds" is true? | Go to topic 2 |
| Say who asked for it | Who asked for "The page opens in 2 seconds"? If it was your own idea, check it with someone who needs it. | Go to topic 2 |
| Look at every topic | Nobody has looked at recovery yet. When something breaks, how much work can you afford to lose, and how soon must it be working again? | Add recovery |

### R4. Counts

The bottom bar shows, for the open product: the number of topics, how many are needed ("6 needed"), and how many have something open ("2 to change"). To change are the topics that would give the product one of the statuses 2 to 9, each counted once. One is written as "1 topic". A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The parts of a topic

Each row has:

| Column | What it is for |
|---|---|
| Topic | A dropdown with the ten topics of R8 and "Something else". A new row has "Choose" |
| Is it needed? | "Yes" or "No". A new row has "Choose", and it can go back to that |
| What is needed | Such as "The search page opens in 2 seconds, with 200 people on it" |
| How to measure it | Such as "A test with 200 made-up users, every week" |
| Who asked for it | A role, such as "Head of the call center" |
| Reason | Why it isn't needed, or why something that was flagged is right |

A topic can be in the table more than once, such as speed for two pages. What is filled in for a topic that isn't needed stays, and is not asked about or shown in "The requirements". In a callout, a need is cut at 60 characters, with "..." behind it.

### R8. The ten topics

They are plain words for parts of the product quality model in ISO/IEC 25010, a published standard. Privacy is not a part of its own there. It is added because laws ask for it.

| Topic | Question | In the model |
|---|---|---|
| Speed | How long can someone wait for a page before it's a problem? | Performance efficiency |
| Load | How many people use it at the same time, on the busiest day? | Performance efficiency |
| Uptime | How long can it be down in a month, and when must it never be down? | Reliability |
| Recovery | When something breaks, how much work can you afford to lose, and how soon must it be working again? | Reliability |
| Security | Who is allowed to see or change what, and what happens after too many wrong passwords? | Security |
| Privacy | Which personal details do you keep, and when do you delete them? | Security, in part |
| Access for everyone | Can people use it with a screen reader, with only a keyboard, or with large text? | Interaction capability |
| Ease of use | How quickly should someone new get the main thing done without help? | Interaction capability |
| Devices | Which phones, browsers and screen sizes does it have to work on? | Compatibility and flexibility |
| Upkeep | How soon must a bug be fixed, and who does it after the project ends? | Maintainability |

While "Go through the topics" has something to show, it stands above an empty table, and under one with rows, so that it never pushes a row away: each of the ten topics that is not in the table, with its question. "Add the 10 topics", or "Add the other 3 topics" when some are there, or "Add recovery" for one, adds a row for each, in the order above, with the topic chosen and the rest empty. The focus goes to "Is it needed?" of the first new one. When all ten are there, the part is gone. When they don't all fit in the 40, the button is gone and a line says to delete a few rows first. "Something else" is never asked for. For it, the callouts of statuses 3 and 5 ask "What does this product have to be good at?" and "Something else" is written as "this topic" in a sentence.

### R9. A need with a number

A need has a number when it has a digit, or one of these as a whole word, in any letter case: "zero", "one" to "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety", "hundred", "thousand", "million", "half", "once", "twice", "daily", "hourly", "weekly", "monthly", "every", "all", "no", "none", "never", "always" and "only". The last seven can be tested too: "Only managers see salaries" is clear without a digit.

A reason closes it.

### R10. A number that is very hard to reach

A need is flagged when it has one of these. This counts before R9. The first one in the text is named, as it was typed:

1. "100", "100.0", "99.99" or more nines, with "percent", "per cent" or "%" behind it.
2. "zero downtime", "no downtime", "never down", "never be down", "never goes down", "always available", "always on", "always up", "24/7", "24x7" and "around the clock".
3. "zero", "no" or "0" with "bugs", "errors", "defects" or "data loss" behind it.
4. "instant", "instantly", "immediately", "real time", "real-time" and "realtime".

A "-" between the words counts as a space. The second and third don't count when a limit follows, such as "no downtime of more than 2 hours", "never down between 9 and 5" or "never down on a weekday". This only counts for speed, load, uptime, recovery and "Something else". "100 percent of the pages work with a keyboard" is fine under "Access for everyone". A reason closes it.

### R11. What was found

Under the table, "What was found" shows each needed topic with a finding of R9 or R10, in the order of the table: its number, the need, and the line: "There's no number in it." or ""100 percent" is very hard to reach."

- With a reason, one more line says "Kept: " and the reason.
- When nothing is found, it says "Every need can be tested, and no number looks out of reach."
- Under it: that the check looks for certain words, isn't AI, can miss things and can be wrong, and that a reason goes under "Reason".
- While no needed topic has a need, the part is not shown.

### R12. The requirements

When a topic has a need, or isn't needed and has a reason, "The requirements" shows what to send:

1. The title.
2. A heading for each topic with a need, in the order of the table, with a point for each need: "The search page opens in 2 seconds. How to measure it: A test every week. Who asked for it: Head of the call center." A topic that is there twice has one heading. "Something else" is a heading too.
3. "Still to write", with the topics that are needed and have no need yet, such as "Load".
4. "Not needed", with a point for each topic that isn't, and its reason: "Load: Only eight people use it."
5. "Not looked at yet", with the topics of R8 that aren't in the table or have nothing chosen, such as "Recovery".

- What is empty is left out, with the words in front of it. A topic that isn't needed and has no reason is only its name. A need without a topic isn't shown, and a line under it says how many there are. A text without a ".", "?" or "!" at the end gets a ".".
- "Copy requirements" copies it as Markdown. "Copy as plain text" copies it without marks.

### R13. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-", "- [ ]" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R14. Sample products

- A "See it with sample products" button on the empty state opens `/tools/quality-requirements/sample`: the same tool with 18 invented products, some ready and some with something missing.
- A line at the top of that page says "These are sample products. Change anything you like. Your own products are kept separately.", with a "Go to your own products" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's products.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample products" puts them all back.

## Import

### R15. Import

- An "Import products" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a product already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each product found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 products" (the real number).
- CSV: column names may be in any order and any letter case. Required column: product. Ignored, because the tool works them out: found and missing.
- Rows with the same "product number" belong together. Without that column, neighboring rows with the same title become one product.
- Rows without any text and without anything chosen give an empty product. One with a number under "row" is an empty topic.
- "topic" is one of the topics of R8 or Something else, in any letter case, or also access and ease. "is it needed?" is Yes or No. Empty is not chosen yet. Anything else is a problem, and the message says what it can be.
- The column "found" is read past, because the tool works it out.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new product. Code block marks around the text are ignored. Text that is not part of a product is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That product is listed as not imported, with the part that is too long. So is one with more topics than fit.
- Imported products get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported product is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R16. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to write quality requirements the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for the quality requirements." | Downloads `write-quality-requirements.zip` |

- Both come from one file, `src/tools/quality-requirements/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `write-quality-requirements/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open product | The layout below |
| Download CSV | All products | `quality-requirements.csv`. One row for each topic, and one for a product without any. Columns: product, row, topic, is it needed?, what is needed, how to measure it, who asked for it, reason, found, missing, product number |
| Download backup | All products | The saved JSON, as a file |
| Restore backup | All products | Reads a backup file. Asks before replacing existing work |

"found" has "No number" or "Very hard to reach". "missing" is the status of the product, or empty when it is Ready.

"Copy as Markdown" is for keeping the work, and can be imported. "Copy requirements" is for the people who build and test it.

```
## Library search

| Topic | Is it needed? | What is needed | How to measure it | Who asked for it | Reason | Found |
| --- | --- | --- | --- | --- | --- | --- |
| Speed | Yes | The search shows results in 2 seconds | A test every week | Head librarian |  |  |
| Load | Yes | 300 people search at the same time in exam week | A test with 300 made-up users | Head librarian |  |  |
| Uptime | Yes | Down for 4 hours a month at most, never on a weekday | The hosting company's monthly report | Head librarian |  |  |
| Recovery | Yes | It's working again within 1 day, with last night's data | A practice run twice a year | IT manager |  |  |
| Security | Yes | Only staff can change a book | A tester tries it without staff rights | IT manager |  |  |
| Privacy | Yes | Search history is deleted after 30 days | Someone checks the database once a month | Privacy officer |  |  |
| Access for everyone | Yes | Every page works with only a keyboard | A tester goes through 10 pages | Student council |  |  |
| Ease of use | Yes | 8 of 10 new students find a book in 3 minutes | A test with 10 students | Head librarian |  |  |
| Devices | Yes | Phones and laptops from the last 5 years | A test on 6 devices | Student council |  |  |
| Upkeep | No |  |  |  | The company we buy it from does that |  |
```

An unfinished product exports too. Empty cells stay empty. An empty one says "No topics yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your products" with a New product button, and the editor.

- **Empty state:** "What has nobody asked for yet?", then "Write down how good your product has to be. Go through speed, uptime, security, privacy and six more topics. For each one, write what is needed, or why nothing is. The tool flags a need with no number, a number that's very hard to reach, and a topic nobody has looked at.", with "Start your first product", "See it with sample products", "Import products" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, "Go through the topics" while some are missing, the table of topics with "Add a topic" and "Add several at once", then "What was found", then "The requirements", then "Duplicate product", "Delete product" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a product shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the product open, and a new visit starts at the list.

## Acceptance criteria

### Products

- **AC-1 (allows)** Given no products, when I choose "Start your first product", then a new product called "Untitled product" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a product, when I choose "New product", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a product, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a product, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled product" again.
- **AC-6 (allows)** Given a product, when I choose "Add a topic", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a product with three topics, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a product with 40 topics, then no more can be added, and the tool says so.

### The topics

- **AC-11 (allows)** Given a new product, when I choose "Add the 10 topics", then there are ten rows in the order of R8, and the focus is in "Is it needed?" of the first.
- **AC-12 (allows)** Given seven of the ten topics, then "Go through the topics" shows the other three with their questions, and one button adds them. Given all ten, then it is gone.
- **AC-13 (refuses)** Given everything filled in but no row about recovery, then the status is "Look at every topic", and the button adds it.
- **AC-14 (refuses)** Given a row without a topic, then the status is "Choose every topic". Given a topic and nothing chosen, then it is "Decide what is needed", and the callout asks the question of that topic.
- **AC-15 (edge)** Given speed twice, then nothing is flagged, and "The requirements" has one heading for it.

### Needed, or not

- **AC-16 (refuses)** Given "No" and no reason, then the status is "Say why it isn't needed". Given a reason, then nothing else is asked about that topic.
- **AC-17 (refuses)** Given "Yes" and nothing else, then the tool asks, one after the other, what is needed, how to measure it and who asked for it.
- **AC-18 (edge)** Given a need and then "No", then the text stays in the table, and is not in "The requirements".

### The numbers

- **AC-19 (refuses)** Given "The page opens fast", then the status is "Add a number". Given "in two seconds" or "Only managers see salaries", then it is fine.
- **AC-20 (refuses)** Given "100 percent uptime", "99.999%", "zero downtime" or "Results come instantly" for speed or uptime, then the status is "Check the number", and the callout names the words.
- **AC-21 (edge)** Given "100 percent of the pages" under "Access for everyone", or "99.9 percent" under "Uptime", then nothing is flagged.
- **AC-22 (allows)** Given a reason, then a finding no longer counts, and its line stays with "Kept: ".

### What was found, and the requirements

- **AC-23 (allows)** Given a need without a number, then "What was found" has its line. Given nothing found, then it says so, and says that the check isn't AI.
- **AC-24 (allows)** Given needs, topics that aren't needed and topics nobody looked at, then "The requirements" has them under the headings of R12.
- **AC-25 (refuses)** Given empty parts, then "The requirements" leaves them out, also the words in front.
- **AC-26 (allows)** Given the requirements, when I choose "Copy requirements", then the clipboard holds them as Markdown, and "Copy as plain text" gives them without marks.
- **AC-27 (allows)** Given everything is filled in, then the status is "Ready", no callout shows, and the bottom bar shows "0 to change".

### Saving

- **AC-28 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same product is open.
- **AC-29 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-30 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-31 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-32 (allows)** Given a Ready product, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-33 (allows)** Given products with and without topics, when I download CSV, then it has the columns in the listed order, one row for each topic, and one row for a product without any.
- **AC-34 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-35 (refuses)** Given existing products, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-36 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-37 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two products with the same title.
- **AC-38 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that product, and adding it gives the same work.
- **AC-39 (refuses)** Given I have two products, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-40 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-41 (refuses)** Given a CSV with no "product" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-42 (edge)** Given a file with one good product and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-43 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-44 (refuses)** Given a CSV with text after the last column, then that product is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-45 (refuses)** Given pasted text with a note after the topics, when I preview it, then the note is named and is not in any field.
- **AC-46 (refuses)** Given I have just imported three products and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-47 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-48 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-49 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready product with no errors.
- **AC-50 (refuses)** Given `SKILL.md`, then it says to go through all ten topics, never to make up a number, to ask who asked for each one, to take "not needed" as an answer when there is a reason, and to ask how each need gets measured, and to ask for notes without names.
- **AC-51 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-52 (allows)** Given the row is open, when I choose "Download skill", then I get `write-quality-requirements.zip`, which holds only `write-quality-requirements/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-53 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-54 (allows)** Given only a keyboard, then I can make a product, copy it, delete it and bring it back.
- **AC-55 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a product, then the page does not scroll sideways.

### Sample products

- **AC-56 (allows)** Given no products, when I choose "See it with sample products", then the tool opens with 18 sample products, some "Ready" and some not, and every status is there.
- **AC-57 (refuses)** Given I have products of my own, when I change or delete a sample, then my own products are unchanged, and "Go to your own products" shows them.

## Out of scope

- Sending products to another tool, or importing another tool's files
- Any AI on the site
- The wording of a requirement. The requirement checker does that
- What the product does. The user story writer is for that
- Doing the measuring
- Advice about laws, or saying that a product follows one
- The whole ISO/IEC 25010 model, or its words

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| Which published model do the topics come from? | ISO/IEC 25010, the product quality model. The page uses plain words, and the guide names it once |
| Why ten topics, and not all of the model? | Ten can be done in one meeting. "Something else" is there for the rest, such as safety |
| Does every need have to have a number? | Yes, or a word that can be tested such as "only" or "every", or a reason |
| Is 99.9 percent too high? | No. From 99.99 percent on, the tool asks |
| Must every topic be in the table? | Yes. "Not needed" with a reason is enough |
| One column for two kinds of reasons? | Yes. A topic has one or the other, never both |
| Do the ten topics come by themselves? | No, with one press. An example with rows that nobody added would look like work that is done |
