# Spec: Interview planner

Tool id: `interview-planner`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Turns what you need to learn into questions for a stakeholder. The tool's point of view: a question that gives the answer away, asks two things or asks what someone would do gives you a polite answer, and not a true one. And a question that belongs to nothing you need to learn costs time for nothing.

## What the visitor can do

1. Create, rename, duplicate and delete interviews.
2. Write what you need to learn, before the first question.
3. Write questions, and say what each one is for.
4. See questions that lead, that ask two things, and that ask what someone would do.
5. See what you need to learn and have no question for, and copy the questions for the conversation.
6. See at a glance which interviews are ready and what each unready one is missing.
7. Export one interview or all of them.
8. Import interviews from a CSV file or pasted text.
9. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:interview-planner:v1`.

```
{
  "interviews": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "who": "string, up to 200 characters",
      "goals": [
        {
          "id": "string, unique within the interview",
          "text": "string, up to 200 characters"
        }
      ],
      "questions": [
        {
          "id": "string, unique within the interview",
          "text": "string, up to 300 characters",
          "goal": "the id of a goal, or empty",
          "why": "string, up to 200 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the arrays is display order, and the order to ask in. An interview holds up to 20 goals and 50 questions. "goal" is shown as "For", and "why" as "Keep it because".

## Rules

### R1. Status of an interview

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | "Who you will talk to" is empty | "Say who you will talk to" |
| 2 | There are no goals | "Say what you need to learn" |
| 3 | A goal has no text | "Name every goal" |
| 4 | There are no questions | "Add a question" |
| 5 | A question has no text | "Write every question" |
| 6 | Two goals, or two questions, have the same text | "Say it once" |
| 7 | A question gives the answer away (R9), and has no "Keep it because" | "Don't give the answer away" |
| 8 | A question asks two things (R10), and has no "Keep it because" | "Split the question" |
| 9 | A question asks what someone would do (R11), and has no "Keep it because" | "Ask what they did" |
| 10 | A question has no goal | "Say what it is for" |
| 11 | A goal has no question | "Ask about every goal" |
| 12 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, goals come before questions, and then the first one counts. "Add a question" for a goal without one adds a question that is for that goal. Two texts are the same apart from letter case and spaces. "Go to question 2" for "Say what it is for" goes to "For", and otherwise to the question.

### R2. Title

New interviews are added at the top of the list, titled "Untitled interview". A title can't be empty: clearing it gives "Untitled interview" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the interview is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Say who you will talk to | Who will you talk to, and what do they do all day? | Go to who |
| Say what you need to learn | What do you want to know when you walk out of the room? | Add a goal |
| Name every goal | Goal 2 has no text. What do you need to learn? | Go to goal 2 |
| Add a question | What will you ask first? Something they did last week is a good start. | Add a question |
| Write every question | Question 2 has no text. What do you want to ask? | Go to question 2 |
| Say it once | Goals 1 and 3 are the same. What is the difference? | Go to goal 3 |
|  | Questions 1 and 3 are the same. What is the difference? | Go to question 3 |
| Don't give the answer away | Question 2 gives the answer away with "don't you". How would you ask it if you didn't know? | Go to question 2 |
| Split the question | Question 2 asks two things. People answer only one of them. Which one comes first? | Go to question 2 |
| Ask what they did | Question 2 uses "would you" to ask what someone would do. They don't know either. When did it last happen, and what did they do? | Go to question 2 |
| Say what it is for | What will you learn from question 2? Choose a goal, or leave it out. | Go to question 2 |
| Ask about every goal | No question is for "What goes wrong". How will you find out? | Add a question |

### R4. Counts

The bottom bar shows, for the open interview: the number of goals, of questions, and of questions to look at, such as "3 goals", "8 questions" and "2 to look at". To look at are the questions that lead, ask two things or ask what someone would do, without a "Keep it because", each counted once. One is written as "1 goal", "1 question" and "1 to look at".

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The interview

"Who you will talk to" is one line, such as "The person at the front desk, on a busy Monday".

Each goal is one line under "What you need to learn", such as "What goes wrong on a busy day". Deleting a goal empties "For" in its questions. Undo puts it back.

### R8. Questions

A question has a place, "Question", "For" and "Keep it because".

- The place is the order to ask in. Choosing another place moves the question.
- "For" is a dropdown with the goals, such as "1. What goes wrong". A new question has "Choose". One goal can have many questions, and a question has one goal.
- "Keep it because" is optional. It is for a question that the tool got wrong, or that is asked that way on purpose. It closes R9, R10 and R11 for that question.
- Under the heading it says: "The tool flags questions with a list of words, not with AI. It can miss one or be wrong. If it is wrong, say why you are keeping the question."

### R9. Giving the answer away

A question gives the answer away when it has one of these. Letter case doesn't count, and a curly apostrophe is the same as a straight one. The callout names the words that were found, in small letters.

| Where | Words |
|---|---|
| At the start of a sentence | A word that turns it around: "don't", "doesn't", "didn't", "isn't", "aren't", "wasn't", "weren't", "wouldn't", "won't", "can't", "couldn't", "shouldn't", "haven't" or "hasn't", with the word after it. Not before "worry", "forget", "hesitate", "mind" or "be", as in "Don't worry about names" |
| At the start of a sentence | "would you say" |
| At the end of a sentence, after a comma, with or without a question mark | "right", "correct", "yes", "no", "ok", "agreed", or a tail such as "don't you", "isn't it", "do you" and "is it" |
| Anywhere, as whole words | "do you agree" (not after a word such as "how", as in "How do you agree on a date?"), "would you agree", "of course", "obviously", "surely", "as you know", "everybody knows", "everyone knows" |
| Anywhere, as whole words | "how" and then "annoying", "bad", "better", "difficult", "easy", "faster", "frustrating", "good", "great", "hard", "helpful", "important", "much better", "much easier", "much faster", "slow", "terrible" or "useful". Not when "or" comes after it, as in "how easy or hard" |

These words also count without the apostrophe, as in "isnt it", and "right" or "correct" also as a question of its own: "It is slow. Right?" A sentence starts at the start of the question and after ".", "!" or "?", also in quotes or brackets, and after "and", "but", "so" or "well". A tail is one of do, does, did, is, are, was, were, will, would, can, could, should, have or has, with or without "n't" (and "won't" and "can't"), and then I, you, he, she, it, we, they, this, that or there.

"How hard is it?" tells people that it is hard. "How does it go?" doesn't.

### R10. Two things in one question

A question asks two things when one of these is true.

- It has more than one "?", with a letter or digit in between.
- It has "and", "or" or "but", then maybe "if so", with or without commas, and then what, why, how, when, where, who or which. Or one of do, does, did, is, are, was, were, can, could, will, would, have, has and should, with someone or something after it: I, you, he, she, it, we, they, this, that, there, the, a, an, your, their, his, her, our, my, people, somebody, someone, anybody or anyone. At the start of the question it doesn't count, as in "And who fixes it?" Neither does "and when" after "between", or "or when" after another "when", "when to stop and when to go on", "who gets it and who doesn't", or "Tell me about it, and what happened then". An "&" is the same as "and".

So "What happens, and who fixes it?" asks two things, and "How do you copy and paste them?" and "What is allowed but is never done?" ask one.

### R11. What someone would do

A question asks what someone would do when it has one of these, as whole words and in any letter case.

- "would you", "you would" or "you'd". Not after "did" with a person and think, expect, hope or say, and not after "thought", "expected", "hoped", "said" or "told you", which are about what happened. Not when the next word, or the one after "please", is tell, show, describe, explain, walk, mind, draw or say, because "Would you show me?" only asks politely. The same goes for give and share with "me", "us", "an example" or "your screen". "You'd" doesn't count when it means "you had", as in "you'd sent it". "Would you say" is for R9.
- "will you", "you will" or "you'll", and then use, buy, pay, need, want, like, try or switch.
- "would people", "would they", "would customers", "would users" or "would your".
- "would this", "would that", "would it", "would anyone", "would anybody", "would somebody" or "would someone", and then help, use, buy, pay, want, like, or "be" with better, easier, good, great, helpful, nice or useful.
- "would a", "would an" or "would the", and then a word and "help". And "could you see yourself".
- "if we" (not after a word such as "find out" or "know") and then add, added, build, built, had, made, make, offer or offered.
- "if there was" or "if there were", at the start of a sentence or after "what".

"If you could change one thing, what would you change?" is fine: it is a way to hear a wish, and nobody takes it for a promise. The question has to start with "If you could" or "If you had", and "would you" has to come after "what" or "which" and before ask, change, choose, do, fix, keep, pick, remove, start or take. "If you could order online, would you use it?" is not fine.

A question that fits more than one of R9, R10 and R11 gets the status that comes first.

### R12. What each question is for

When there is a goal with text, "What each question is for" is a table with a row for each of those goals, in order: "What you need to learn" and "Questions".

- "Questions" has the numbers of the questions, such as "1, 4, 5", or "None yet" as a warning.
- Under it, when there are such questions, it says which ones are for nothing: "Not for a goal yet: 2, 6."

### R13. The questions to take along

When there is a question with text, "To take with you" shows the questions as a numbered list in order, under the line "Questions for" and who you will talk to. Without that it is the title of the interview.

- The numbers are 1, 2, 3, also when a question without text is left out.
- "Copy questions" copies the line, an empty line and the list. It is plain text, for a message or a print. Goals and reasons are left out, because the paper can be read across a table.

### R14. Adding several at once

Under the tables, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R15. Sample interviews

- A "See it with sample interviews" button on the empty state opens `/tools/interview-planner/sample`: the same tool with 13 invented interviews, some ready and some with something missing.
- A line at the top of that page says "These are sample interviews. Change anything you like. Your own interviews are kept separately.", with a "Go to your own interviews" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's interviews.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample interviews" puts them all back.

## Import

### R16. Import

- An "Import interviews" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces an interview already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each interview found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 interviews" (the real number).
- CSV: column names may be in any order and any letter case. Required column: interview. Ignored, because the tool works them out: missing.
- Rows with the same "interview number" belong together. Without that column, neighboring rows with the same title become one interview.
- Rows without a goal or a question give an interview without them.
- "For" is the number, or the number and the text of a goal, such as "1. What goes wrong", or only its text when one goal has it. When the number and the text don't fit together, the text counts. Otherwise the interview is not imported, and the message names the row.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new interview. Code block marks around the text are ignored. Text that is not part of an interview is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That interview is listed as not imported, with the part that is too long. So is one with more questions than fit.
- Imported interviews get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported interview is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R17. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to plan interviews the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for interview questions." | Downloads `plan-interview.zip` |

- Both come from one file, `src/tools/interview-planner/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `plan-interview/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open interview | The layout below |
| Download CSV | All interviews | `interviews.csv`. One row for each goal, then one for each question, and one for an interview without any. Columns: interview, who you will talk to, row, goal, question, for, keep it because, missing, interview number |
| Download backup | All interviews | The saved JSON, as a file |
| Restore backup | All interviews | Reads a backup file. Asks before replacing existing work |

"missing" is the status of the interview, or empty when it is Ready. "row" is such as "goal 1" and "question 1".

```
## Front desk of the clinic

- **Who you will talk to:** The person at the front desk, on a busy Monday

### Goals

| Goal |
| --- |
| What makes people call |
| What goes wrong on a busy day |

### Questions

| Question | For | Keep it because |
| --- | --- | --- |
| What was the last call you took about? | 1. What makes people call |  |
| Tell me about the last time the line was too long. What happened? | 2. What goes wrong on a busy day |  |
| Which calls could have been a message, and why? | 1. What makes people call | The second part only asks for an example |
```

An unfinished interview exports too. Fields without text are left out. An empty one says "No questions yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your interviews" with a New interview button, and the editor.

- **Empty state:** "What do you need to learn?", then "Write that first, and then the questions. The tool finds questions that give the answer away, that ask two things, and that ask what someone would do.", with "Start your first interview", "See it with sample interviews", "Import interviews" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, "Who you will talk to", the goals with "Add a goal" and "Add several at once", the questions with "Add a question" and "Add several at once", then "What each question is for", then "To take with you", then "Duplicate interview", "Delete interview" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening an interview shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the interview open, and a new visit starts at the list.

## Acceptance criteria

### Interviews

- **AC-1 (allows)** Given no interviews, when I choose "Start your first interview", then a new interview called "Untitled interview" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given an interview, when I choose "New interview", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given an interview, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given an interview, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled interview" again.
- **AC-6 (allows)** Given an interview, when I choose "Add a question", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given an interview with three questions, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given an interview with 50 questions, then no more can be added, and the tool says so.

### Goals

- **AC-11 (refuses)** Given nothing under "Who you will talk to", then the status is "Say who you will talk to" and the callout goes to it.
- **AC-12 (refuses)** Given an interview without goals, then the status is "Say what you need to learn" and the callout adds one.
- **AC-13 (refuses)** Given a goal without a question, then the status is "Ask about every goal", and the callout adds a question that is for that goal.
- **AC-14 (allows)** Given a goal with questions, when I delete it, then "For" is empty in those questions, and Undo brings back both.

### Questions

- **AC-15 (refuses)** Given a question without a goal, then the status is "Say what it is for" and the callout goes to "For".
- **AC-16 (allows)** Given two goals, then "For" offers both with their numbers, and "Choose" to empty it.
- **AC-17 (allows)** Given three questions, when I choose place 1 for the third, then it is the first, also after a refresh.
- **AC-18 (refuses)** Given two questions with the same text in other letter case, then the status is "Say it once".
- **AC-19 (allows)** Given every goal has a question and every question a goal, then the status is "Ready", no callout shows, and the bottom bar shows "0 to look at".

### Questions to look at

- **AC-20 (refuses)** Given "Don't you hate the long line?", then the status is "Don't give the answer away" and the callout names "don't you".
- **AC-21 (refuses)** Given "It is slow, isn't it?", "How hard is it to find a file?" or "Do you agree that it works?", then the status is "Don't give the answer away".
- **AC-22 (refuses)** Given "What happens then, and who fixes it?" or "What happens? Who fixes it?", then the status is "Split the question".
- **AC-23 (refuses)** Given "Would you use an app for this?" or "How much would people pay?", then the status is "Ask what they did".
- **AC-24 (allows)** Given "How do you copy and paste them?", "Would you show me how you do that?" or "How often does it go wrong?", then nothing is found.
- **AC-25 (allows)** Given a question that was found and a "Keep it because", then the tool leaves it alone.
- **AC-26 (edge)** Given a question that leads and asks two things, then the status is "Don't give the answer away" first.

### What each question is for

- **AC-27 (allows)** Given two goals and three questions, then the table shows the numbers of the questions for each goal, and "None yet" for one without.
- **AC-28 (edge)** Given a question for no goal, then a line says "Not for a goal yet:" with its number.

### To take with you

- **AC-29 (allows)** Given two questions, when I choose "Copy questions", then the clipboard holds who I talk to and both questions as a numbered list, without the goals.
- **AC-30 (edge)** Given a question without text between two others, then it is left out and the numbers stay 1 and 2.

### Saving

- **AC-31 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same interview is open.
- **AC-32 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-33 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-34 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-35 (allows)** Given a Ready interview, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-36 (allows)** Given interviews with and without questions, when I download CSV, then it has the columns in the listed order, one row for each question, and one row for an interview without any.
- **AC-37 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-38 (refuses)** Given existing interviews, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-39 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-40 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two interviews with the same title.
- **AC-41 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that interview, and adding it gives the same work.
- **AC-42 (refuses)** Given I have two interviews, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-43 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-44 (refuses)** Given a CSV with no "interview" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-45 (edge)** Given a file with one good interview and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-46 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-47 (refuses)** Given a CSV with text after the last column, then that interview is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-48 (refuses)** Given pasted text with a note after the questions, when I preview it, then the note is named and is not in any field.
- **AC-49 (refuses)** Given I have just imported three interviews and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-50 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-51 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-52 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready interview with no errors.
- **AC-53 (refuses)** Given `SKILL.md`, then it says to ask what I need to learn before writing a question, never to ask what someone would do, and to link every question to a goal, and to ask for notes without names.
- **AC-54 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-55 (allows)** Given the row is open, when I choose "Download skill", then I get `plan-interview.zip`, which holds only `plan-interview/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-56 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-57 (allows)** Given only a keyboard, then I can make an interview, copy it, delete it and bring it back.
- **AC-58 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open an interview, then the page does not scroll sideways.

### Sample interviews

- **AC-59 (allows)** Given no interviews, when I choose "See it with sample interviews", then the tool opens with 13 sample interviews, some "Ready" and some not, and every status is there.
- **AC-60 (refuses)** Given I have interviews of my own, when I change or delete a sample, then my own interviews are unchanged, and "Go to your own interviews" shows them.

## Out of scope

- Sending interviews to another tool, or importing another tool's files
- Any AI on the site
- Writing down the answers
- Writing the questions by itself
- Surveys, where people answer on their own
- How long the interview takes

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| How does the tool find these questions? | With lists of words, and it says so. It is not AI. It can miss one, or be wrong |
| What if the tool is wrong? | Say why you keep the question. That closes it, and whoever reads the plan sees the reason |
| Is "How hard is it?" really a leading question? | Yes. It says that it is hard. "How does it go?" gets both answers |
| Is a question that can be answered with yes or no found too? | No. The plan names three kinds, and a yes or no is sometimes what you need |
| Can a question be for two goals? | No. Choose the one it is most for. It keeps the table easy to fill in |
| Must there be a "who"? | Yes. The same question is good for one person and useless for another |
| Are the goals on the paper to take along? | No. The other person can read them, and then answers what you hope for |
