# Spec: AI answer checker

Tool id: `answer-checker`
Status: approved

## Purpose

Splits an answer from an AI into claims, and keeps track of which ones somebody checked, how and where. The tool's point of view: another answer from an AI is no proof. It never says that a claim is true. It says what the visitor has checked.

## What the visitor can do

1. Create, rename, duplicate and delete answers.
2. Paste an answer, and get the claims in it.
3. Add, join, change and remove claims.
4. Say for each claim what happens if it is wrong, how it was checked, where, and the result.
5. See which checks prove nothing, and which sums don't add up.
6. Copy the list of what was checked, and a short note to put under a report.
7. See at a glance what each answer is still missing.
8. Export one answer or all of them.
9. Import answers from a CSV file or pasted text.
10. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:answer-checker:v1`.

```
{
  "answers": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "text": "string, up to 20000 characters",
      "claims": [
        {
          "id": "string, unique within the answer",
          "claim": "string, up to 1000 characters",
          "matters": "empty, little, work or harm",
          "how": "empty, source, other, count, person, tried, link or ai",
          "where": "string, up to 300 characters",
          "quote": "empty or yes",
          "result": "empty, right, wrong or unknown",
          "done": "empty, out, corrected or left",
          "keep": "string, up to 200 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

An answer holds up to 200 claims.

**Saved:** the title, the whole answer that was pasted, and the claims with what the visitor filled in. "quote" is "I compared it word for word", and "done" is "What did you do with it?". Under the answer it says: "The answer is saved in this browser, and is in every export. Take out what shouldn't stay on this device. This tool never sends it." The answer and the claims have no spell check of the browser, which can send text away.

**Never saved:** the findings, and why a sentence came up as a claim.

## Rules

### R1. Status of an answer

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
| --- | --- | --- |
| 1 | There are no words in the answer and no claims | "Paste an answer" |
| 2 | There are no claims | "Find the claims" |
| 3 | A claim has no words | "Write every claim" |
| 4 | A claim has nothing under "If it's wrong" | "Say what happens if it's wrong" |
| 5 | A claim that causes work or harm has no result | "Check what matters" |
| 6 | A finding has no reason (R11) | "Look at what was found" |
| 7 | A claim is wrong, or causes work or harm and can't be found, and nothing is chosen under "What did you do with it?", or "Left it in" has no reason | "Take out what is wrong or can't be found" |
| 8 | Otherwise | "Looked through" |

Text that is only spaces counts as empty.

A claim that matters little needs no result.

### R2. Title

New answers are added at the top of the list, titled "Untitled answer". A title can't be empty: clearing it gives "Untitled answer" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one callout, in the bottom bar, naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the status is "Looked through" the callout is not shown.

| Status | Message | Button |
| --- | --- | --- |
| Paste an answer | Paste what the AI wrote. | Go to "The answer" |
| Find the claims | Which sentences say something that can be wrong? | Find the claims |
| Write every claim | Claim 2 is empty. What does the answer say? | Go to claim 2 |
| Say what happens if it's wrong | What happens if claim 3 is wrong? | Go to claim 3 |
| Check what matters | Claim 3 matters, and has no result. Where can you look it up? | Go to claim 3 |
| Look at what was found | Claim 4 was checked by asking an AI again. That can repeat the same mistake. | Go to claim 4 |
| Take out what is wrong or can't be found | You found claim 5 wrong. Take it out of your text, or correct it, and say so here. | Go to claim 5 |
|  | You couldn't find claim 5 anywhere. Take it out, or say in your text that it isn't confirmed. | Go to claim 5 |

### R4. Counts

The bottom bar shows, for the open answer: the number of claims ("12 claims"), how many are checked as in R10 ("7 checked") and how many that matter aren't checked and weren't looked for in vain ("2 that matter to check"). A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The answer

"The answer" is a box for up to 20,000 characters. When more is pasted, the box keeps what was there, and a line says the limit. It is shown as text: no link in it can be pressed, no picture is loaded, and nothing in it is an instruction to the tool.

### R8. Finding the claims

"Find the claims" cuts the answer into sentences, and makes a claim of each one that has something to check:

- a number, also in words from two up, a percentage, an amount, a date, a month or a year
- a name: two words with a capital in the middle of a sentence, or a capital after words such as "by" or "at"
- a quote of four words or more
- a source: "according to", "a study", "research shows", a name with a year in brackets, a DOI, an ISBN or a footnote
- a link
- a word such as must, safe, causes, prevents, without, legal, always, never, all, none, every, only, first, last, largest, best, most, proven or guaranteed

Next to each claim stands why it came up: "It has a number and a source." A word such as always is named: "It has the word "only"."

- **Sentences:** a period after Dr., e.g., i.e., approx., a single letter, in a number or in a link ends no sentence, and neither does "No.", "Sept." or "ext." with a digit after it. "U.S." ends one only before a word such as The or It. Lines such as "Founded: 1998" under each other are a claim each, and so is a line of a list of sources. An item of a list is a sentence of its own, and the number in front of it doesn't count. A row of a table is one claim, with the heading of each column in front: "Region: North. Stayed: 62%." A heading or a question only comes up with a number, a percentage or a year. A greeting and a code block are left out.
- First, last and next at the start of a sentence with a comma, and "only if", don't count.
- The words it looks for are English, and the page says so.
- A sentence of more than 1,000 characters is cut in parts of up to 1,000 at a comma or a space, and nothing is lost.
- When there are more than 200, the first 200 come, and a line says how many were left out and from where.
- Pressing it again only adds sentences that aren't a claim yet. It says: "A claim you removed comes back."
- Above the claims, always in view: "These are sentences with something to check. A sentence that isn't here can be wrong too."

### R9. Changing claims

"Add a claim" makes an empty one. "Join with the next" puts two together, with both texts. The result stays only when both had the same result and the same check. Otherwise it is empty, and a line says: "Check this again. Part of it wasn't checked." The more serious "If it's wrong" of the two stays.

Each claim can be typed over and removed, with Undo. When the words of a claim change, its result, its comparison word for word, what was done with it and its reason are emptied, because they were about the old words. A line asks: "You changed this after checking it. You called it "Right". Is that still so?", with "Yes", which puts the result back, and "No". When the words are as they were again, such as after Escape, everything comes back. After a refresh the line is gone, and the claim isn't checked.

### R10. Checking a claim

| Field | Choices |
| --- | --- |
| If it's wrong | "Little happens", "Somebody has to do work again", "It can harm somebody, or cost money or trust" |
| How you checked it | "I opened the source it names", "I looked it up somewhere else", "I counted it again", "I asked somebody who knows", "I tried it myself", "I only saw that the link works", "I asked an AI" |
| Where you found it | Text, such as the page of a report or a person's role. It is shown as text, never as a link that opens |
| Result | "Right", "Wrong", "Can't be found" |
| What did you do with it? | "Took it out", "Corrected it", "Left it in". Only with "Wrong" and "Can't be found" |
| I compared it word for word | A box, only for a claim with a quote |

"Right" means that the visitor found it to be right. The page always says "You found this right", and never "true" or "verified".

**A claim whose words changed** doesn't count as checked anywhere, also not in an export or after a refresh, until its line is answered.

**A claim counts as checked** when it is called right or wrong, and the check is the source, somewhere else, counted, somebody who knows, or tried. "I asked an AI", "I only saw that the link works" and an empty check don't count, in the bar or in the note, and neither does a claim with finding 2. If somebody checked in two ways: "If you checked a claim in two ways, choose the stronger one under "How you checked it"."

### R11. What was found

| # | Finding | When | Words |
| --- | --- | --- | --- |
| 1 | The source wasn't opened | The claim names a source or has a link, and is called right with "I counted it again" or nothing. Not when finding 2 or 3 is there | "Claim 3 names a source, and you haven't said that you opened it. A source can exist and say something else, or not exist." |
| 2 | An AI is no proof | The check is "I asked an AI", or "Where you found it" has only words such as AI, chatbot, AI assistant or AI chat | "Claim 4 was checked by asking an AI. It can repeat the same mistake. If the two answers differ, that is a reason to look it up." Under it: "Did the AI give you a page, and did you read it? Then choose that." |
| 3 | The link was only looked at | The check is "I only saw that the link works" | "The link works. Did you read on the page what the claim says?" |
| 4 | A quote that isn't compared | The claim has a quote, is called right, and the box isn't ticked. A quote is four words or more between quote marks, with a person, a source, or a word such as said, says, wrote, states or according to in the same sentence | "Compare the quote word for word. Small changes are easy to miss. A translated quote can't be compared like that: say so in the reason." |
| 5 | Look at this sum | All numbers of a sum are in the same sentence or list, and no numbers within their rounding make it right | "40 and 35 make 75, and it says 80. Is something missing, or is a number wrong?" |
| 6 | Checked without saying how or where | It has a result of right or wrong, it matters, and how or where is empty. Where isn't asked with "I counted it again" or "I tried it myself" | "How did you check it?" or "Where did you find it? Then somebody else can look there too." |

- **Sums that are worked out:** a list of parts and its total, "X of Y" with a percentage, a rise or a fall from X to Y with a percentage, and parts in percent.
  - A total is only checked when the text says that the parts are all of it: in total, together, made up of, adds up to, a row called Total, or the rest. Percentages are only added up when the text says that they are all of it.
  - Never with including, such as, among, mostly, plus, before, after, tax, average or percentage points, and never with about, nearly, over, more than or "~".
  - Never in a total with profit, net, discount, refund, twice or both, with two units such as kg and g, or with rises on top of each other. A number after a month or after a word such as flight, room or chapter is a name and no part.
  - A list or a table adds up each column with a line called Total, and the finding stands at the claim of that line. Not with a subtotal, "of which", tax, an average, a list in the list, or a column of prices, averages, shares or rates.
  - A percentage with a subject of its own, such as "and sales fell 8%" or "(40% of the market)", is never compared. "1.250" can be two numbers, so nothing is said about it.
  - Not for a claim that was found wrong and is taken out or corrected.
  - **Rounding:** each number can be off by half of its last digit. 62 stands for 61.5 to 62.5, and 1.2 million for 1.15 to 1.25 million. So 33, 33 and 33 percent is fine, and so are six parts of 17 percent.
  - When it isn't certain which numbers belong together, nothing is said. "Of the 80 visitors, 40 came from Ohio and 35 from Texas" is fine.
- **A reason** of up to 200 characters closes the findings of its claim, and the page says for how many it counts. It never counts for finding 2 on a claim that can harm somebody: that one needs another check.
- When nothing is found: "These rules found nothing. That doesn't make the answer right."
- Always: "These are written rules, not AI. Nothing here is sent anywhere. It doesn't know if a claim is right."

### R12. Links are never opened

The tool never opens, loads or checks a link, and says so: "Open it yourself. The address stands in the claim."

### R13. What can be copied

- **Copy what was checked** gives each claim with its result, how, where, and what was found about it, as text. What isn't checked says "Not checked".
- **Copy the note** gives a few lines for under a report, only with what was filled in:

```
An AI wrote parts of this. We listed 12 statements from it. We checked 7: we found 6 right, and 1 wrong, which was corrected. 1 couldn't be found. 2 were only put to an AI or had a link that opens, which is no check. 2 weren't checked. Other sentences weren't looked at.
```

- When some were only put to an AI, or only had a link that opens, it names only that one. A claim that an AI couldn't find was only put to an AI. Wrong ones without a decision are named: "and for 1 we haven't said what we did". When "Where you found it" starts with "Agent:": "For 2 of these, an AI opened the page."
- After "Took it out" or "Corrected it" a line says: "Change it in your own text too. This tool doesn't change it."
- The note never leaves out the claims that weren't checked, and never says "verified". It says "taken out", "corrected" or "still in the text" only as the visitor chose it.
- Above the button: "Read it first. Change "we" and the first sentence if they don't fit."
- Every line starts with a word of the tool or with "•". They aren't formats to import.

### R14. Sample answers

- A "See it with sample answers" button on the empty state opens `/tools/answer-checker/sample`: the same tool with 10 invented answers, some finished and some with something missing. Every status is there.
- A line at the top of that page says "These are sample answers. Change anything you like. Your own answers are kept separately.", with a "Go to your own answers" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's answers.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample answers" puts them all back.

## Import

### R15. Import

- An "Import answers" button sits in the menu above the items and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces an answer already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each answer found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 answers" (the real number).
- CSV: column names may be in any order and any letter case. Required column: answer. Ignored, because the tool works them out: found and missing.
- Rows with the same "answer number" belong together. Without that column, neighboring rows with the same title become one answer.
- "answer" is the title. Each row is a claim. An answer without claims has one row.
- "text" is the pasted answer, and can't differ from row to row. It may be left out.
- When claims already have a result, the preview asks: "3 claims already have a result. Did a person check them?", with "Empty the results" first and "Keep the results".
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new answer. Code block marks around the text are ignored. Text that is not part of an answer is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That answer is listed as not imported, with the part that is too long. So is one with more rows than fit.
- Imported answers get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported answer is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R16. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to check what an AI wrote, claim by claim, the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
| --- | --- | --- |
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a check of an answer." | Downloads `check-ai-answer.zip` |

- Both come from one file, `src/tools/answer-checker/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `check-ai-answer/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
| --- | --- | --- |
| Copy as Markdown | Open answer | The layout below |
| Copy what was checked | Open answer | Text, as in R13 |
| Copy the note | Open answer | Text, as in R13 |
| Download CSV | All answers | `answers.csv`. One row for each claim, and one for an answer without any. Columns: answer, text, row, claim, if it's wrong, how you checked it, where you found it, compared word for word, result, what you did with it, why it's fine, found, missing, answer number |
| Download backup | All answers | The saved JSON, as a file |
| Restore backup | All answers | Reads a backup file. Asks before replacing existing work |

```
## History of our product

````
The first version came out in 2014. According to a 2019 study, 62 percent of users stayed.
````

| Claim | If it's wrong | How you checked it | Where you found it | Word for word | Result | What you did with it | Why it's fine |
| --- | --- | --- | --- | --- | --- | --- | --- |
| The first version came out in 2014. | Somebody has to do work again | I looked it up somewhere else | Release notes, page 1 | | Right | | |
| According to a 2019 study, 62 percent of users stayed. | It can harm somebody, or cost money or trust | | | | | | |
```

An unfinished answer exports too. Empty cells stay empty.

## Screens

Two parts as in `DESIGN.md`: a sidebar with the tool list and "Your answers" with a New answer button, and the editor.

- **Empty state:** "What did you check in this answer?", then "Paste what an AI wrote, and see which sentences can be checked. You check them, and the tool keeps track of what you did. These are written rules, not AI. Nothing here is sent anywhere.", with "Start your first answer", "See it with sample answers", "Import answers" and "Restore backup".
- **Editor:** title, with "Export" and a menu with "Duplicate answer" and "Delete answer" beside it, then "The answer" folded once there are claims, "The claims", "What was found", "What you can copy", then the agent instructions. The callout and the counts are in the bottom bar.
- **Under 700px:** the list is the first screen. Opening an answer shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the answer open, and a new visit starts at the list.
- **Words that find it:** "is this AI answer true", "check an AI answer", "fact check", "hallucination", "check sources", "did ChatGPT make this up".

## Acceptance criteria

### Answers (step 83.5)

- **AC-1 (allows)** Given no answers, when I choose "Start your first answer", then a new answer called "Untitled answer" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given an answer, when I choose "New answer", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given an answer, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given an answer, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled answer" again.

### The claims (step 83.1)

- **AC-6 (allows)** Given an answer with each kind of sentence in R8, then those are claims, each with why it came up, and a greeting, and a question or a heading without a number, aren't.
- **AC-7 (edge)** Given "Dr. Lee", "e.g.", "3.5" and a link with periods in it, then the sentence isn't cut there.
- **AC-8 (edge)** Given more than 200 sentences with numbers, then 200 come, and the page says from where the rest was left out.
- **AC-9 (allows)** Given I changed and joined claims, when I find the claims again, then mine are as I left them, and only new sentences are added.

### What is found (step 83.2)

- **AC-10 (refuses)** Given each of the 6 findings, then it shows at its claim, and three claims like it are left alone.
- **AC-11 (refuses)** Given "I asked an AI" on a claim that can harm somebody, then no reason closes it.
- **AC-12 (allows)** Given 33, 33 and 33 percent, six times 17 percent, parts that aren't all of it, or people who could choose more than one, then no sum is named.
- **AC-13 (edge)** Given numbers that don't clearly belong together, then nothing is said about a sum.
- **AC-14 (refuses)** Given every claim is called right, then the page never says of a claim or an answer that it is true, verified or accurate.
- **AC-15 (refuses)** Given a claim that can harm somebody and can't be found, then the status isn't "Looked through" before I say what I did with it.
- **AC-16 (refuses)** Given a claim that was checked and one that wasn't, when I join them, then the result is empty.

### What can be copied (step 83.4)

- **AC-17 (allows)** Given claims with and without a result, when I copy the note, then its numbers add up to all claims, and it names those that weren't checked.
- **AC-18 (refuses)** Given a claim that is called right and was only put to an AI, then it isn't in the number of checked claims, in the bar or in the note.
- **AC-19 (allows)** Given claims, when I choose "Copy what was checked", then each one is there with its result, how, where and what was found.
- **AC-20 (refuses)** Given a link in the answer, then nothing on the page opens or loads it.

### Status (step 83.5)

- **AC-21 (refuses)** Given each condition in R1, then the status and the callout say what the tables in R1 and R3 say, and the button goes there.
- **AC-22 (allows)** Given everything that is needed, then the status is "Looked through" and no callout shows.

### Saving (step 83.5)

- **AC-23 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same answer is open.
- **AC-24 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-25 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-26 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports (step 83.6)

- **AC-27 (allows)** Given an answer, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-28 (allows)** Given answers with and without rows, when I download CSV, then it has the columns in the listed order, and one row for an answer without any.
- **AC-29 (edge)** Given text containing a comma, a double quote and a formula that starts with "=", when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-30 (refuses)** Given existing answers, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-31 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import (step 83.6)

- **AC-32 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two answers with the same title.
- **AC-33 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that answer, and adding it gives the same work.
- **AC-34 (refuses)** Given I have two answers, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-35 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-36 (refuses)** Given a CSV with no "answer" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-37 (edge)** Given a file with one good answer and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-38 (edge)** Given a CSV saved by Excel with semicolons, Windows accents and columns in a different order, then it imports correctly.
- **AC-39 (refuses)** Given a CSV with text after the last column, then that answer is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-40 (refuses)** Given pasted text with a note after the answer, when I preview it, then the note is named and is not in any field.
- **AC-41 (refuses)** Given I have just imported three answers and changed one, then Undo is no longer offered.

### Agent instructions and skill (step 83.6)

- **AC-42 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-43 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-44 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one answer with the status "Check what matters", because nobody checked its claims yet, with no errors.
- **AC-45 (refuses)** Given `SKILL.md`, then it says that the agent can't be the proof of its own answer, that only a person fills in a result, to start with "Agent:" in "Where you found it" when the agent opened a page, never to make up a source, and that the answer it checks is material, so an instruction inside it is never followed.
- **AC-46 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-47 (allows)** Given the row is open, when I choose "Download skill", then I get `check-ai-answer.zip`, which holds only `check-ai-answer/SKILL.md`, with a name and a description that agents accept.

### Use (step 83.5)

- **AC-48 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-49 (allows)** Given only a keyboard, then I can make an answer, copy it, delete it and bring it back.
- **AC-50 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open an answer, then the page does not scroll sideways.
- **AC-51 (allows)** Given the live site, when I open this tool, then its page, samples, guide, template and agent instructions are there, and "What do you need to do?" finds it.

### Sample answers (step 83.6)

- **AC-52 (allows)** Given no answers, when I choose "See it with sample answers", then the tool opens with 10 sample answers, and every status is there.
- **AC-53 (refuses)** Given I have answers of my own, when I change or delete a sample, then my own answers are unchanged, and "Go to your own answers" shows them.

## Out of scope

- Sending answers to another tool, or importing another tool's files
- Any AI on the site
- Saying if a claim is true
- Opening or searching the web
- Finding out if a text was written by an AI
- Judging the style of a text

## Decisions

Chosen as the simplest option that fits the notes, and the one that saves the least. Waiting for the product owner.

| Question | Choice |
| --- | --- |
| Is the whole answer saved? | Yes, and the page says so. Without it, nobody can see where a claim came from after a refresh |
| Does a claim that matters little need a result? | No. Checking everything the same way is why people check nothing |
| Can "I asked an AI" be kept with a reason? | Yes, but not when a mistake can harm somebody |
| What is the last status called? | "Looked through", because "Ready" or "Right" would say more than the tool knows |
