# Spec: Survey checker

Tool id: `survey-checker`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Shows which survey questions will give bad data, before anyone answers them. The tool's point of view: a question that gives the answer away, or asks two things, can't be counted. Answers that lean to one side, ranges that overlap and a missing "other" push people into an answer that isn't theirs.

## What the visitor can do

1. Create, rename, duplicate and delete surveys.
2. Write the questions of a survey and the answers people can choose from.
3. See questions that lead, and questions that ask two things.
4. See a scale with more good answers than bad ones, and number ranges that overlap or leave a gap.
5. See a list of answers without a way out, such as "Other" or "Doesn't apply".
6. Keep something that was flagged, with a reason.
7. Read the survey as people will see it, and copy it.
8. See at a glance which surveys are ready and what each unready one is missing.
9. Export one survey or all of them.
10. Import surveys from a CSV file or pasted text.
11. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:survey-checker:v1`.

```
{
  "surveys": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "questions": [
        {
          "id": "string, unique within the survey",
          "text": "string, up to 300 characters",
          "kind": "one, several, scale or words",
          "answers": "string, up to 1000 characters",
          "keep": "string, up to 200 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the array is display order. A survey holds up to 60 questions.

## Rules

### R1. Status of a survey

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | There are no questions | "Add a question" |
| 2 | A question has no text | "Write every question" |
| 3 | A question that needs answers has fewer than two | "Add the answers" |
| 4 | Two questions are the same, apart from letter case and spaces, and there is no reason to keep the second one. Or two answers of one question are the same | "Remove the duplicate" |
| 5 | A question gives the answer away (R9), and there is no reason to keep it | "Don't give the answer away" |
| 6 | A question asks two things (R10), and there is no reason to keep it | "Split the question" |
| 7 | The number ranges overlap or leave a gap (R11), and there is no reason to keep it | "Fix the ranges" |
| 8 | A scale is uneven (R12), and there is no reason to keep it | "Even out the scale" |
| 9 | There is no way out (R13), and there is no reason to keep it | "Add a way out" |
| 10 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, the first question with the problem counts. Two questions that are the same come before two answers that are the same.

### R2. Title

New surveys are added at the top of the list, titled "Untitled survey". A title can't be empty: clearing it gives "Untitled survey" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the survey is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Add a question | What do you want to know? | Add a question |
| Write every question | Question 2 has no text. What do you want to ask? | Go to question 2 |
| Add the answers | What answers can people choose from in question 2? It needs at least two. | Go to question 2 |
| Remove the duplicate | Questions 1 and 4 are the same. Which one stays? | Go to question 4 |
|  | Question 2 has the answer "Often" twice. Which one stays? | Go to question 2 |
| Don't give the answer away | Question 2 gives the answer away with "how great". How would you ask it if you didn't know? | Go to question 2 |
| Split the question | Question 2 asks two things. What does someone say if their answer is different for each one? | Go to question 2 |
| Fix the ranges | In question 2, 25 fits in both "18-25" and "25-34". Which one should it go in? | Go to question 2 |
|  | In question 2, nothing fits between 24 and 30. What would someone choose if their answer is 27? | Go to question 2 |
| Even out the scale | Question 2 has 3 positive answers and 1 negative one. Can you give both sides the same number? | Go to question 2 |
| Add a way out | What does someone choose in question 2 when none of the answers fit? | Go to question 2 |

### R4. Counts

The bottom bar shows, for the open survey: the number of questions, how many have an open finding ("2 to change"), and how many stay with a reason ("1 kept"). To change are the questions with an open finding of R9 to R13, and those without a text, without enough answers, or with something that is there twice. Kept are those with a finding and a reason, or a reason to be there twice. One is written as "1 question". A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. Questions and answers

Each question has "Question", "Kind", "Answers" and "Keep it because".

| Kind | For | Needs answers |
|---|---|---|
| Choose one | One answer from a list. A new question has this | Yes |
| Choose all that apply | More than one from a list | Yes |
| Scale | From bad to good, or from never to always | Yes |
| In their own words | An open question, or a number they type | No |

- "Answers" has commas between them. When there is a semicolon in the text, the answers are what is between the semicolons, so an answer can have a comma. A comma inside a number, such as 25,000, doesn't split it. Spaces around an answer don't count, and an empty one is skipped.
- Text under "Answers" of an open question is kept and changes nothing.

### R8. What is found

The tool looks for words and numbers. It doesn't understand the question, and says so on the page (R15). The findings of a question are shown in the order of the statuses: gives the answer away, asks two things, ranges, scale, way out. A question without text has no findings.

A finding is open while its question has nothing under "Keep it because" (R14).

### R9. Questions that give the answer away

The words are the same as in the interview planner, R9 of `specs/interview-planner.md`, such as "don't you", "how great", "of course" and "do you agree". Both tools use the same code in `src/lib/`.

For a survey, two starts are fine, because they are common in a scale. "Do you agree" is not found in a question with two answers or more. "How easy", "how difficult", "how hard", "how useful", "how helpful" and "how important" are not found when there is at least one good answer and one bad one (R12). "How satisfied are you?" was always fine, and so is "Do you agree that the store is clean?" with a scale from "Strongly disagree" to "Strongly agree".

### R10. Two questions in one

The words are the same as in the interview planner, R10 of `specs/interview-planner.md`. For a survey, these count as well, because the answers are fixed:

- "and" between two of these words: fast, quick, easy, clear, clean, friendly, helpful, useful, cheap, safe, reliable, simple, accurate, polite, professional, fresh, tasty, good, nice, comfortable, price, prices, quality, service, staff, food, delivery, speed, support, website, app, store. So "How do you rate the price and quality?" asks two things.
- "and/or".

An open question is only looked at with the words of the interview planner.

### R11. Number ranges

An answer is a range in one of these forms, where a number has digits, may have commas in groups of three and a decimal point, and may have "$", "%" or words such as "years old" with it. "K", "M", "million" and "billion" are part of the number. "Ages" in front is skipped:

| Form | Means |
|---|---|
| "18-24", "18 to 24", "from 18 to 24", "18 through 24", "between 18 and 24", "18 or 19" | From 18 up to and with 24 |
| "under 18", "less than 18", "below 18", "fewer than 18", "younger than 18", "before 1980", "<18" | Up to, but without 18 |
| "over 65", "more than 65", "above 65", "older than 65", "after 1999", ">65" | From above 65 |
| "65+", "65 or older", "65 or more", "65 and over", "2000 or later", "at least 65", "since 2000", "≥65" | From 65 on |
| "up to 18", "18 or less", "18 or fewer", "18 or younger", "18 or under", "1980 or earlier", "at most 18", "≤18" | Up to and with 18 |
| "18" | Only 18 |

The rule applies to "Choose one" and "Choose all that apply", when at least two answers are a range and at most one of the others is not a number and not a way out (R13). The ranges are put in order of their lowest number.

- Two ranges overlap when a number fits in both. The callout names the lowest such number, or the highest when there is no lowest, as in "under 18" and "under 20".
- There is a gap when a whole number fits in none of them, between the lowest and the highest. When a number in the answers has decimals, the step is the smallest of its decimals: after 1.5 comes 1.6.
- When the answers have different units, such as minutes and hours, or times of the day, nothing is said about overlaps and gaps. The tool can't compare those.
- When every answer is one number, such as "5, 10, 15", there is no gap. That is a list to choose from.
- With "over 65" and "65 or less" nothing overlaps. With "18-24" and "over 24" there is no gap.
- What is below the lowest or above the highest is not a finding. Asking people under 18 can be left out on purpose.

### R12. Scales

The rule applies to the kind "Scale", and to "Choose one" when at least three of its answers are in the table.

| Side | Answers |
|---|---|
| Good | excellent, outstanding, perfect, amazing, very good, good, great, very satisfied, satisfied, somewhat satisfied, very happy, happy, very easy, easy, somewhat easy, strongly agree, agree, somewhat agree, very likely, likely, somewhat likely, definitely, probably, much better, better, very useful, useful, very important, important, always, often, very often, safe, friendly, helpful, clear |
| Middle | neutral, neither, neither agree nor disagree, neither satisfied nor dissatisfied, average, ok, okay, fair, same, about the same, sometimes, no opinion |
| Bad | terrible, awful, very poor, poor, very bad, bad, very dissatisfied, dissatisfied, somewhat dissatisfied, very unhappy, unhappy, very hard, hard, very difficult, difficult, somewhat difficult, strongly disagree, disagree, somewhat disagree, very unlikely, unlikely, somewhat unlikely, definitely not, probably not, much worse, worse, not useful, not very useful, not at all useful, not important, not very important, never, rarely, seldom, not satisfied, not at all satisfied, not likely, unsatisfied, unsafe, unfriendly, unhelpful, unclear |

- A scale leans when the number of good answers and the number of bad answers differ. Answers in neither are skipped, and so are middle ones.
- A word such as "very", "extremely", "somewhat" or "fairly" in front changes nothing. "Not", "not at all", "not very" or "not so" in front of a good answer makes it a bad one.
- A scale where the tool knows fewer than half of the answers, such as "Daily, Weekly, Monthly, Never", isn't judged.
- A scale of only numbers, such as "1, 2, 3, 4, 5", never leans.

### R13. A way out

The rule applies to "Choose one" and "Choose all that apply". There is a way out when an answer has one of these in it, as whole words: other, none, neither, doesn't apply, does not apply, not applicable, N/A, don't know, do not know, not sure, prefer not, no opinion, something else, never, nothing, no one, nobody, all of them, both.

It is not asked for when one of these is true:

- The answers are only "Yes" and "No", or "Yes", "No" and one more.
- At least two answers are ranges or numbers, and R11 looks at them.
- At least three answers are in the table of R12.

### R14. A reason to keep it

"Keep it because" beside a question takes a reason in the visitor's own words, such as "Everyone we ask has ordered before". With a reason, all findings of that question are closed. They still show, with the reason, and no longer count for the status. It also closes that the question is there twice, such as one you ask before and after. It doesn't stand in for answers that are missing, or for the same answer twice.

The field is there for every question. A reason on a question without findings changes nothing.

### R15. What was found

Under the table, "What was found" shows each question with a finding, in the order of the table: its number, its text, and a line for each finding.

| Kind | Line |
|---|---|
| Gives the answer away | "Gives the answer away: "how great". How would you ask it if you didn't know?" |
| Asks two things | "Asks two things. What does someone say if their answer is different for each one?" |
| Ranges that overlap | "25 fits in two answers: "18-25" and "25-34"." |
| A gap | "Nothing fits between 24 and 30." |
| A scale that leans | "The scale is uneven: 3 positive answers and 1 negative one." |
| No way out | "No way out. What does someone choose when none of the answers fit?" |

- With a reason, one more line says "Kept: " and the reason.
- When nothing is found, it says "No problems found. Try it on three people before you send it."
- While no question has text, or nothing is found while something else is still missing, such as the answers, the part is not shown.
- Under it, always: "This check looks for certain words and numbers. It isn't AI. It can miss things, and it can be wrong. If a finding is wrong, write why under "Keep it because"."

### R16. The survey

When a question has text, "How people will see it" shows the questions as a numbered list in order, each with its answers under it, one on a line. A question that takes more than one answer says "Choose all that apply." under it, and an open question says "Answer in your own words."

"Copy survey" copies it as plain text, for a survey tool or an email.

### R17. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R18. Sample surveys

- A "See it with sample surveys" button on the empty state opens `/tools/survey-checker/sample`: the same tool with 13 invented surveys, some ready and some with something missing.
- A line at the top of that page says "These are sample surveys. Change anything you like. Your own surveys are kept separately.", with a "Go to your own surveys" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's surveys.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample surveys" puts them all back.

## Import

### R19. Import

- An "Import surveys" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a survey already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each survey found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 surveys" (the real number).
- CSV: column names may be in any order and any letter case. Required column: survey. Ignored, because the tool works them out: found, missing.
- Rows with the same "survey number" belong together. Without that column, neighboring rows with the same title become one survey.
- Rows without any text for a question give an empty survey. One with a number under "row" is an empty question.
- "kind" is Choose one, Choose all that apply, Scale or In their own words in any letter case. "one", "several", "choose all that fit" and "open" are read too. Empty is Choose one. Anything else is a problem, and the message says what it can be.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new survey. Code block marks around the text are ignored. Text that is not part of a survey is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That survey is listed as not imported, with the part that is too long. So is one with more questions than fit.
- Imported surveys get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported survey is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R20. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to check a survey the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a check of your survey." | Downloads `check-survey.zip` |

- Both come from one file, `src/tools/survey-checker/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `check-survey/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open survey | The layout below |
| Download CSV | All surveys | `surveys.csv`. One row for each question, and one for a survey without any. Columns: survey, row, question, kind, answers, keep it because, found, missing, survey number |
| Download backup | All surveys | The saved JSON, as a file |
| Restore backup | All surveys | Reads a backup file. Asks before replacing existing work |

"found" holds `Gives the answer away: "how great"`, `Two things`, `Ranges overlap`, `Gap in the ranges`, `Uneven scale` and `No way out`, with "; " between them. "missing" is the status of the survey, or empty when it is Ready.

```
## After a visit to the museum

| Question | Kind | Answers | Keep it because | Found |
| --- | --- | --- | --- | --- |
| How did you get here? | Choose one | On foot, Bike, Car, Bus or train, Other |  |  |
| How old are you? | Choose one | Under 18, 18-34, 35-64, 65 or older |  |  |
| How was the wait at the door? | Scale | Very good, Good, Okay, Bad, Very bad |  |  |
| Which day did you come? | Choose one | Saturday, Sunday | We are only open on those two days | No way out |
| What would have made it better? | In their own words |  |  |  |
```

An unfinished survey exports too. Empty cells stay empty. An empty one says "No questions yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your surveys" with a New survey button, and the editor.

- **Empty state:** "Will the answers tell you anything?", then "Write your questions and the answers people can choose from. The tool finds questions that give the answer away or ask two things, uneven scales, ranges that overlap, and a missing "other".", with "Start your first survey", "See it with sample surveys", "Import surveys" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, the table of questions with "Add a question" and "Add several at once", then "What was found", then "How people will see it", then "Duplicate survey", "Delete survey" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a survey shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the survey open, and a new visit starts at the list.

## Acceptance criteria

### Surveys

- **AC-1 (allows)** Given no surveys, when I choose "Start your first survey", then a new survey called "Untitled survey" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a survey, when I choose "New survey", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a survey, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a survey, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled survey" again.
- **AC-6 (allows)** Given a survey, when I choose "Add a question", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a survey with three questions, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a survey with 60 questions, then no more can be added, and the tool says so.

### Questions and answers

- **AC-11 (refuses)** Given a question with one answer, then the status is "Add the answers". Given the kind "In their own words", then it is not.
- **AC-12 (edge)** Given "Yes, on foot; No", then there are two answers.
- **AC-13 (refuses)** Given the answers "Often, often", then the status is "Remove the duplicate" and the callout names the answer. Given the same question twice, then the status is the same, until the second one has a reason under "Keep it because".

### What is found in a question

- **AC-14 (refuses)** Given "How great was your visit?", then the status is "Don't give the answer away" and the callout names the words.
- **AC-15 (edge)** Given "How satisfied are you with your visit?" with a scale, then it doesn't give the answer away.
- **AC-16 (refuses)** Given "How do you rate the price and quality?", then the status is "Split the question". Given "How do you rate the salt and pepper?", then it is not.

### Ranges

- **AC-17 (refuses)** Given "18-25, 25-34, 35 or older", then the status is "Fix the ranges" and the callout names 25 and both answers.
- **AC-18 (refuses)** Given "Under 18, 18-24, 30-64, 65+", then the callout says that nothing fits between 24 and 30.
- **AC-19 (allows)** Given "Under 18, 18-34, 35-64, 65 or older", then nothing is found, and no way out is asked for.
- **AC-20 (edge)** Given "Less than 1,000; 1,000 to 4,999; 5,000 or more", then nothing is found.

### Scales and a way out

- **AC-21 (refuses)** Given "Excellent, Very good, Good, Poor", then the status is "Even out the scale" and the callout gives both numbers.
- **AC-22 (allows)** Given "Very good, Good, Okay, Bad, Very bad", then nothing is found.
- **AC-23 (refuses)** Given "Bike, Car, Bus" with "Choose one", then the status is "Add a way out". Given "Other" as well, then it is not.
- **AC-24 (edge)** Given "Yes, No", then no way out is asked for.

### Keeping something with a reason

- **AC-25 (allows)** Given a question with findings, when I give a reason under "Keep it because", then they no longer count, and they still show with the reason.
- **AC-26 (refuses)** Given a reason of only spaces, then the findings still count.

### What was found, and the survey

- **AC-27 (allows)** Given a question with two kinds of finding, then there is a line for each.
- **AC-28 (allows)** Given nothing is found, then the page says so, the status is "Ready", no callout shows, and the bottom bar shows "0 to change". The line that it is not AI always shows.
- **AC-29 (allows)** Given a survey, when I choose "Copy survey", then the clipboard holds the numbered questions, each with its answers on their own lines.
- **AC-30 (allows)** Given the words that both tools share, then the survey checker and the interview planner find the same ones.

### Saving

- **AC-31 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same survey is open.
- **AC-32 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-33 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-34 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-35 (allows)** Given a Ready survey, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-36 (allows)** Given surveys with and without questions, when I download CSV, then it has the columns in the listed order, one row for each question, and one row for a survey without any.
- **AC-37 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-38 (refuses)** Given existing surveys, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-39 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-40 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two surveys with the same title.
- **AC-41 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that survey, and adding it gives the same work.
- **AC-42 (refuses)** Given I have two surveys, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-43 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-44 (refuses)** Given a CSV with no "survey" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-45 (edge)** Given a file with one good survey and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-46 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-47 (refuses)** Given a CSV with text after the last column, then that survey is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-48 (refuses)** Given pasted text with a note after the questions, when I preview it, then the note is named and is not in any field.
- **AC-49 (refuses)** Given I have just imported three surveys and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-50 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-51 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-52 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready survey with no errors.
- **AC-53 (refuses)** Given `SKILL.md`, then it says never to write a question that gives the answer away, to ask one thing in each question, and to give every list of answers a way out, and to ask for notes without names.
- **AC-54 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-55 (allows)** Given the row is open, when I choose "Download skill", then I get `check-survey.zip`, which holds only `check-survey/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-56 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-57 (allows)** Given only a keyboard, then I can make a survey, copy it, delete it and bring it back.
- **AC-58 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a survey, then the page does not scroll sideways.

### Sample surveys

- **AC-59 (allows)** Given no surveys, when I choose "See it with sample surveys", then the tool opens with 13 sample surveys, some "Ready" and some not, and every status is there.
- **AC-60 (refuses)** Given I have surveys of my own, when I change or delete a sample, then my own surveys are unchanged, and "Go to your own surveys" shows them.

## Out of scope

- Sending surveys to another tool, or importing another tool's files
- Any AI on the site
- Sending the survey, or collecting answers
- Questions that depend on an earlier answer
- How many people to ask. The experiment planner works with numbers of people
- Languages other than English
- Knowing whether you need the question at all

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| How are the answers written? | In one cell, with commas, or with semicolons when an answer has a comma. It can be copied from most documents |
| Is a flagged question wrong? | Not always. A reason closes everything found in that question |
| Is "fair" a good answer or a bad one? | It is in the middle. Survey makers use it both ways |
| Must a scale have a middle? | No. Both ways are used. Only the two sides must be even |
| Is "Yes, No" without a way out fine? | Yes. Asking for more in every such question would be noise |
| Is it a gap when nobody under 18 can answer? | No. That can be on purpose. Only gaps in between count |
| Do "how satisfied" and "do you agree" lead? | Not in a survey with fixed answers, because the scale has both sides |
