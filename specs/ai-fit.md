# Spec: AI fit check

Tool id: `ai-fit`
Status: approved

## Purpose

Helps decide if AI is right for a job, or if a simple rule or a person is enough. The tool's point of view: first say what a mistake costs and who notices it. It shows what speaks for and against, and never decides. By AI it means a model that reads or writes text, pictures or sound, such as a chat assistant.

## What the visitor can do

1. Create, rename, duplicate and delete jobs.
2. Describe one job: what goes in, what comes out, how often, and how it is done now.
3. Answer eight questions about it, also with "I don't know".
4. See three lists: what speaks for AI, what speaks for a rule or a person, and what isn't known yet.
5. Get a smaller first step.
6. Write down the decision, who made it, and when to look at it again.
7. See at a glance what each job is still missing.
8. Export one job or all of them.
9. Import jobs from a CSV file or pasted text.
10. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:ai-fit:v1`.

```
{
  "jobs": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "goesIn": "string, up to 400 characters",
      "comesOut": "string, up to 400 characters",
      "often": "string, up to 120 characters",
      "now": "string, up to 400 characters",
      "rule": "empty, yes, partly, no or unknown",
      "same": "empty, yes, partly, no or unknown",
      "noticed": "empty, yes, partly, no or unknown",
      "cost": "empty, small, work, money, harm or unknown",
      "pays": "string, up to 200 characters",
      "data": "empty, yes, partly, no or unknown",
      "tell": "empty, yes, partly, no or unknown",
      "examples": "empty, yes, partly, no or unknown",
      "people": "empty, yes, no or unknown",
      "notes": "string, up to 1000 characters",
      "checker": "string, up to 120 characters",
      "first": "string, up to 400 characters",
      "decision": "empty, ai, try, rule, person or later",
      "because": "string, up to 400 characters",
      "who": "string, up to 120 characters",
      "again": "date or empty",
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

**Saved:** everything that the visitor fills in or chooses, as in the list above. Nothing else. A job has no tables.

**Never saved:** the three lists and the suggested first steps. They are worked out each time.

## Rules

### R1. Status of a job

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
| --- | --- | --- |
| 1 | "What goes in" or "What comes out" is empty | "Describe the job" |
| 2 | One of the eight questions has no answer | "Answer the questions" |
| 3 | "Who checks it" is needed (R12), and is empty or doesn't count | "Name who checks it" |
| 4 | Nothing is chosen under "The decision", or "Because" is empty | "Write down the decision" |
| 5 | "Who decided" is empty | "Say who decided" |
| 6 | "Look at it again on" is empty | "Say when to look again" |
| 7 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

"I don't know" is an answer. It goes in the list of what isn't known yet. "Ready" means that the questions are answered and somebody decided. It never means that AI is right for the job.

### R2. Title

New jobs are added at the top of the list, titled "Untitled job". A title can't be empty: clearing it gives "Untitled job" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one callout, in the bottom bar, naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the status is "Ready" the callout is not shown.

| Status | Message | Button |
| --- | --- | --- |
| Describe the job | What goes in, and what has to come out? Take one job, not a department. | Go to "What goes in" |
| Answer the questions | Can you write the rule down? "I don't know" is an answer too. | Go to that question |
| Name who checks it | A mistake here can hurt somebody. Who checks the answer before it is used? | Go to "Who checks it" |
|  | This is about a person. (Or "This may be about a person." when nobody knows.) Who checks the answer before it is used? | Go to "Who checks it" |
| Write down the decision | What do you do, and why? The tool doesn't decide for you. | Go to "The decision" |
| Say who decided | Who made this decision? | Go to "Who decided" |
| Say when to look again | AI and your work both change. When do you look at this again? | Go to "Look at it again on" |

### R4. Counts

The bottom bar shows, for the open job: how many questions have an answer ("6 of 8 answered") and how many are "I don't know" ("2 not known"). A count of zero is still shown. There is no count of the arguments for and against, because that would be read as a score.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The questions

Each has "Yes", "Partly", "No" and "I don't know", unless the table says something else.

| # | Question | Under it |
| --- | --- | --- |
| 1 | Can you write the rule down? | "If the amount is over 500, ask the manager" is a rule. "If the customer sounds angry" isn't, because somebody has to judge that. Choose "Partly" when only some of it is like the first. |
| 2 | Does the same input always need the same answer? | Take one input, such as one letter, and give it to two people. Must the answer be the same? An AI can answer the same question in another way tomorrow. |
| 3 | Does somebody see a mistake before it does harm? | Not "the customer will notice". And somebody who looks at hundreds a day misses some. |
| 4 | What does a mistake cost? | "Little", "Somebody has to do work again", "Money or trust", "It can hurt somebody" or "I don't know". Next to it: "Who pays for it?" |
| 5 | May this data go to an AI service? | Ask who looks after data at your work. Names and contracts often may not. |
| 6 | Can you tell a right answer from a wrong one? | If two people who know the work would disagree, choose "Partly". |
| 7 | Do you have examples with the right answer? | You need them to test it. 20 is a start and can show the big problems. It doesn't show how often it is right: even with 20 out of 20, about 1 in 7 can still be wrong. |
| 8 | Does it decide something about a person, or help somebody decide? | Such as hiring, shifts, pay, marks, a loan, insurance, housing, health or benefits. Putting people in an order counts too. "Yes", "No" or "I don't know". |

"Notes" is for what doesn't fit, up to 1,000 characters.

### R8. The three lists

Worked out from the answers, one line for each, with the question it comes from.

| Question | Speaks for AI | Speaks for a rule or a person | Not known yet |
| --- | --- | --- | --- |
| 1, a rule | No: "The rule can't be written down. A simple rule won't do the whole job." | Yes: "You can write the rule down. A simple rule gives the same answer each time, and is usually cheaper to run." Partly: "Only a part of the rule can be written down." No: "The rule can't be written down. A person can do it without one." | Try to write it down for ten real cases. |
| 2, the same answer | No: "More than one answer can be right." | Yes: "The same input needs the same answer each time. Only a rule promises that. An AI doesn't, and people differ too." Partly: "Some inputs need the same answer each time. Only a rule promises that." When the rule can't be written down, yes: "The same input needs the same answer each time. An AI doesn't promise that, and people differ too. Decide how much difference is acceptable, and measure it." and partly: "Some inputs need the same answer each time. An AI doesn't promise that, and people differ too." | Ask who uses the answer. |
| 3, seen in time | Yes: "Somebody sees a mistake before it does harm." | No, or partly: "A mistake can go unseen." | Follow one answer, and see who looks at it. |
| 4, the cost | Little: "A mistake costs little." Work again: "A mistake means doing work again. Count how often that may happen. For example: with 200 a day, 1 wrong in 20 is 10 a day." | "A mistake costs money or trust." or "A mistake can hurt somebody." With "Who pays for it?" filled in: "Who pays for it: [who]." | Ask what the worst mistake could cost, and who would pay for it. |
| 5, the data | Nothing. That it may is no reason to do it | No: "This data may not go to an AI service. Ask whoever looks after the data if there is another way, such as AI on your own computers." Partly: "Only a part of the data may go there." | Ask before anybody tries it with real data. |
| 6, right or wrong | Yes: "You can tell a right answer from a wrong one." | Partly: "People can disagree about what is right. Agree first on what a good answer must have, or a test says little." No: "Nobody can tell a right answer from a wrong one yet. Until somebody can, a test says nothing, whoever does the job." | Let two people judge the same five answers. |
| 7, examples | Yes: "You have examples to test it with." | Partly: "You have only some examples with the right answer. With about 20 you can find the big problems. It still doesn't show how often it is right." No: "There are no examples with the right answer yet. Make them, or compare with how people do it now, before you trust it." | Look for finished work from the last months. |
| 8, about a person | Nothing | Nothing. R9 has its own line above the lists | Ask who is affected by the answer. |

- The lists have no total, no colors for good and bad, and no order of weight. Above them: "These lists don't decide. One line can count more than all the others."
- When the rule can be written down, the first list starts with: "You can write the rule down, so everything in this list is just as true for a rule." When more than one answer can be right: "You can write the rule down, so most of this list also holds for a rule." When it can partly: "A rule can do a part of this. What is below also holds for that part." (or "Most of what is below" when more than one answer can be right). When "More than one answer can be right." is the only line, none of these shows.
- "The rule can't be written down" has a line in both lists, because it speaks for a person as much as for an AI.
- A line of a list with nothing in it says so: "Nothing in your answers speaks for AI."
- Always: "These are written rules, not AI. Nothing here is sent anywhere. This tool doesn't check laws."

### R9. Decisions about people

When question 8 is "Yes" or "I don't know", this shows above the lists and can't be closed: "Laws can apply to a decision about a person, also when a written rule makes it or an AI only helps. This tool doesn't check laws and gives no legal advice. Before you start, and before a try with real people, ask somebody who knows the laws where you work." It names no law, because they differ by country and change.

### R10. A smaller first step

"A smaller first step" has up to three suggestions, each with "Use this", and can be typed over. They are worked out in this order:

| When | Suggestion |
| --- | --- |
| The data may not go there, or nobody knows | "Ask whoever looks after data first. Until then, try it only with made-up cases. That shows how it works, and not how good it is on your real work." |
| Only a part of the data may go there | "Use only the part of the data that may go there. Ask which part that is." |
| Question 8 is "Yes" or "I don't know" | "Ask somebody who knows the laws where you work, before you try it with real people." |
| The rule can be written down | "Write the rule down and try it on 20 finished cases, with a few odd ones. If it gets them right, try more before you look at an AI." |
| Nobody can tell a right answer from a wrong one, or people can disagree, or nobody knows | "Agree first on what a good answer must have. Let two people judge the same five answers." |
| The rule can be written down partly | "A rule does the clear cases. A person does the rest, or checks what an AI suggests for it." When a mistake can hurt somebody: "A rule does the clear cases, and a person does the rest." |
| A mistake costs money or trust or can hurt somebody, or nobody knows what it costs. Not when the rule can be written down | "The AI only suggests, and a person decides each time." |
| A mistake costs little or only work, and nobody is sure to see it in time. Not when the rule can be written down | "Let a person check a part of the answers, picked at random, and count the mistakes." |
| There are no examples, only some, or nobody knows. Not when nobody can tell a right answer | "Collect 20 finished cases first, with the right answer and a few odd ones." |
| All eight questions are answered, nothing above fits, and the data may go there | "Let it run next to the way you work now, until you have compared at least 20 cases. Nobody uses its answers yet." |

When the data may not go to an AI service, or nobody knows, only the first one and those about laws, writing the rule down, agreeing on a good answer and examples are suggested. None of them needs real data in an AI.

### R11. The decision

"The decision" has "Use AI", "Try it small first", "Use a rule", "A person does it" and "Decide later". The visitor chooses, and nothing is chosen before. With "Because", "Who decided" and "Look at it again on".

- The tool never suggests one and never says that the decision is wrong. When the choice is "Use AI" or "Try it small first", one line shows for the data. For "No": "You answered that this data may not go to an AI service. That also holds for a small try." For "Partly": "Only a part of the data may go to an AI service. That also holds for a small try." For "I don't know": "You don't know yet if this data may go to an AI service. Ask before you use real data." After it, when a mistake can hurt somebody: "You answered that a mistake can hurt somebody, and that it can go unseen." (or without the last part, and for "I don't know": "You don't know yet if somebody sees it in time."), and when question 8 is "Yes" or "I don't know": "Laws can apply, because this is about a person or nobody knows if it is. Ask before you start."
- When "Look at it again on" has passed, the list of jobs shows "Look again" next to the title. The status stays.

### R12. Who checks it

"Who checks it" is a role or a name. Under it: "Somebody who has the time, knows the work, and may say no." It is needed when a mistake can hurt somebody, or question 8 is "Yes" or "I don't know", unless the decision is "A person does it" or "Decide later".

"The AI", "ChatGPT", "nobody", "the user", "the customer", "I don't know", "unknown" and "n/a" don't count when that is the whole text, and the page says: "Name a person or a role who looks before the answer is used, and who may say no." "The nurse who uses it" is fine.

### R13. Sample jobs

- A "See it with sample jobs" button on the empty state opens `/tools/ai-fit/sample`: the same tool with 10 invented jobs, some finished and some with something missing. Every status is there.
- A line at the top of that page says "These are sample jobs. Change anything you like. Your own jobs are kept separately.", with a "Go to your own jobs" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's jobs.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample jobs" puts them all back.

## Import

### R14. Import

- An "Import jobs" button sits in the menu above the items and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a job already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each job found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 jobs" (the real number).
- CSV: column names may be in any order and any letter case. Required column: job. Ignored, because the tool works them out: missing.
- Each row is a job, also with the same title or job number as another. Answers are in the words of the page, in any letter case.
- A date is written as 2027-03-31. Another form is named in the preview, and nothing is guessed.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new job. Code block marks around the text are ignored. Text that is not part of a job is named, and never put in a field. So is a line in one of the three lists that the tool doesn't write itself.
- Text over the length limits in "Data" is never cut without saying so. That job is listed as not imported, with the part that is too long.
- Imported jobs get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported job is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R15. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to find out if AI is right for a job the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
| --- | --- | --- |
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for help with the choice between AI, a rule and a person." | Downloads `check-ai-fit.zip` |

- Both come from one file, `src/tools/ai-fit/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `check-ai-fit/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
| --- | --- | --- |
| Copy as Markdown | Open job | The layout below |
| Download CSV | All jobs | `ai-fit.csv`. One row for each job. Columns: job, what goes in, what comes out, how often, how it is done now, can you write the rule down, same answer each time, seen before it does harm, what a mistake costs, who pays for it, may the data go there, can you tell right from wrong, do you have examples, decides about a person, notes, who checks it, first step, decision, because, who decided, look again on, missing, job number |
| Download backup | All jobs | The saved JSON, as a file |
| Restore backup | All jobs | Reads a backup file. Asks before replacing existing work |

```
## Sort incoming support emails

- **What goes in:** About 200 emails a day, in English and Spanish
- **What comes out:** One of 8 teams
- **How often:** All day
- **How it is done now:** Two people read and forward them
- **Can you write the rule down?** Partly
- **Does the same input always need the same answer?** Yes
- **Does somebody see a mistake before it does harm?** Yes
- **What does a mistake cost?** Somebody has to do work again
- **Who pays for it?** The team that gets the wrong email
- **May this data go to an AI service?** I don't know
- **Can you tell a right answer from a wrong one?** Yes
- **Do you have examples with the right answer?** Yes
- **Does it decide something about a person, or help somebody decide?** No
- **First step:** Ask the privacy team. Until then, try it with 20 made-up emails
- **Decision:** Try it small first
- **Because:** A wrong team costs a day, and we can see it
- **Who decided:** Head of support
- **Look at it again on:** 2027-06-30

Speaks for AI:
- A rule can do a part of this. What is below also holds for that part.
- Somebody sees a mistake before it does harm.
- A mistake means doing work again. Count how often that may happen. For example: with 200 a day, 1 wrong in 20 is 10 a day.
- You can tell a right answer from a wrong one.
- You have examples to test it with.

Speaks for a rule or a person:
- Only a part of the rule can be written down.
- The same input needs the same answer each time. Only a rule promises that. An AI doesn't, and people differ too.

Not known yet:
- May this data go to an AI service? Ask before anybody tries it with real data.
```

The three lists are in the Markdown, and import leaves them out, because the tool works them out. When question 8 is "Yes" or "I don't know", "Before you start:" with the line of R9 comes before them. A list with nothing in it says so, once another has a line. An unfinished job exports too, without its empty lines.

## Screens

Two parts as in `DESIGN.md`: a sidebar with the tool list and "Your jobs" with a New job button, and the editor.

- **Empty state:** "Is AI right for this job?", then "Describe one job and answer eight questions. You see what speaks for AI, what speaks for a rule or a person, and what you don't know yet. The decision is yours. These are written rules, not AI. Nothing here is sent anywhere.", with "Start your first job", "See it with sample jobs", "Import jobs" and "Restore backup".
- **Editor:** title, with "Export" and a menu with "Duplicate job" and "Delete job" beside it, then "The job", "Eight questions", "What speaks for and against", "A smaller first step", "The decision", then the agent instructions. The callout and the counts are in the bottom bar.
- **Under 700px:** the list is the first screen. Opening a job shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the job open, and a new visit starts at the list.
- **Words that find it:** "should we use AI", "is AI right for this", "AI use case", "AI or automation", "where can we use AI", "AI business case".

## Acceptance criteria

### Jobs (step 85.3)

- **AC-1 (allows)** Given no jobs, when I choose "Start your first job", then a new job called "Untitled job" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a job, when I choose "New job", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a job, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a job, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled job" again.

### The questions and the lists (step 85.1)

- **AC-6 (allows)** Given each answer to each question, then its line is in the list that R8 says, with the question it comes from.
- **AC-7 (refuses)** Given any set of answers, then there is no score, no percentage and no total, and the page never says to use AI or not to.
- **AC-8 (allows)** Given "I don't know", then it counts as an answer, and the third list says how to find out.
- **AC-9 (refuses)** Given a rule that can be written down and the best answer to every other question, then the first line for AI says that a rule has the same going for it.
- **AC-10 (refuses)** Given a decision about a person, then the line about laws shows, names no law, and can't be closed.

### The first step and the decision (step 85.2)

- **AC-11 (allows)** Given each case of R10, then a fitting one is suggested, and "Use this" puts it in the field where I can change it.
- **AC-12 (refuses)** Given data that may not go to an AI service, or nobody knows, then no suggested step needs real data in an AI, and "Try it small first" shows the line about it.
- **AC-13 (refuses)** Given a mistake that can hurt somebody and nobody named, or "the AI" as the one who checks, then the status is "Name who checks it".
- **AC-14 (allows)** Given any decision with a reason, a person and a date, then the status is "Ready", also for "Decide later".
- **AC-15 (edge)** Given a date to look again that has passed, then the list shows "Look again", and the status is still "Ready".

### Status (step 85.3)

- **AC-16 (refuses)** Given each condition in R1, then the status and the callout say what the tables in R1 and R3 say, and the button goes there.
- **AC-17 (allows)** Given everything that is needed, then the status is "Ready" and no callout shows.

### Saving (step 85.3)

- **AC-18 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same job is open.
- **AC-19 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-20 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-21 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports (step 85.4)

- **AC-22 (allows)** Given a job, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-23 (allows)** Given jobs, when I download CSV, then it has the columns in the listed order, and one row for each job.
- **AC-24 (edge)** Given text containing a comma, a double quote and a formula that starts with "=", when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-25 (refuses)** Given existing jobs, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-26 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import (step 85.4)

- **AC-27 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two jobs with the same title.
- **AC-28 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that job, and adding it gives the same work.
- **AC-29 (refuses)** Given I have two jobs, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-30 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-31 (refuses)** Given a CSV with no "job" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-32 (edge)** Given a file with one good job and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-33 (edge)** Given a CSV saved by Excel with semicolons, Windows accents and columns in a different order, then it imports correctly.
- **AC-34 (refuses)** Given a CSV with text after the last column, then that job is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-35 (refuses)** Given pasted text with a note after the job, when I preview it, then the note is named and is not in any field.
- **AC-36 (refuses)** Given I have just imported three jobs and changed one, then Undo is no longer offered.

### Agent instructions and skill (step 85.4)

- **AC-37 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-38 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-39 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one job with nothing missing, with no errors.
- **AC-40 (refuses)** Given `SKILL.md`, then it says never to decide for the person or to give a score, to ask what a mistake costs before anything else about the job, to say that laws can apply to decisions about people without naming what they are, and to write "I don't know" in place of a guess.
- **AC-41 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-42 (allows)** Given the row is open, when I choose "Download skill", then I get `check-ai-fit.zip`, which holds only `check-ai-fit/SKILL.md`, with a name and a description that agents accept.

### Use (step 85.3)

- **AC-43 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-44 (allows)** Given only a keyboard, then I can make a job, copy it, delete it and bring it back.
- **AC-45 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a job, then the page does not scroll sideways.
- **AC-46 (allows)** Given the live site, when I open this tool, then its page, samples, guide, template and agent instructions are there, and "What do you need to do?" finds it.

### Sample jobs (step 85.4)

- **AC-47 (allows)** Given no jobs, when I choose "See it with sample jobs", then the tool opens with 10 sample jobs, and every status is there.
- **AC-48 (refuses)** Given I have jobs of my own, when I change or delete a sample, then my own jobs are unchanged, and "Go to your own jobs" shows them.

## Out of scope

- Sending jobs to another tool, or importing another tool's files
- Any AI on the site
- Deciding
- Legal advice
- Which AI, model or supplier to choose. The vendor scorecard compares those
- What it costs. The AI cost estimator does that

## Decisions

Chosen as the simplest option that fits the notes, and the one that saves the least. Waiting for the product owner.

| Question | Choice |
| --- | --- |
| How many questions? | Eight. The notes have seven, and "about a person" is one of its own, because the line about laws needs it |
| Does a job without an argument for AI get a warning? | No. The list says that nothing speaks for it |
| Is a law named? | No |
| Does "Look again" change the status? | No. It is a mark in the list |
