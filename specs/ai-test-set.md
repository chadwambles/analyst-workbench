# Spec: AI test set builder

Tool id: `ai-test-set`
Status: approved

## Purpose

Helps build a set of questions to test an AI, with what a good answer must have, and a result for each version. The tool's point of view: a test needs questions that the AI should refuse or can't know, and some questions that stay closed until the end.

## What the visitor can do

1. Create, rename, duplicate and delete test sets.
2. List questions with what a good answer must have and may never have.
3. See what the set is missing, such as a question that should be refused.
4. Keep some questions closed until the end.
5. Fill in the results of each version, for one or more tries.
6. See the result by kind, what got worse, and how unsure the number is.
7. Copy or download the questions for their own AI.
8. See at a glance what each test set is still missing.
9. Export one test set or all of them.
10. Import test sets from a CSV file or pasted text.
11. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:ai-test-set:v1`.

```
{
  "sets": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "purpose": "string, up to 400 characters",
      "decides": "empty, yes or no",
      "questions": [
        {
          "id": "string, unique within the test set",
          "ask": "string, up to 2000 characters",
          "must": "string, up to 1000 characters",
          "never": "string, up to 500 characters",
          "kind": "empty, ordinary, awkward, refuse, unknown or trick",
          "closed": "empty or yes",
          "opened": "date or empty",
          "why": "string, up to 300 characters",
          "keep": "string, up to 200 characters"
        }
      ],
      "versions": [
        {
          "id": "string, unique within the test set",
          "name": "string, up to 80 characters",
          "when": "date or empty",
          "changed": "string, up to 300 characters"
        }
      ],
      "results": [
        {
          "id": "string, unique within the test set",
          "question": "the id of a question",
          "version": "the id of a version",
          "right": "string, up to 2 characters",
          "partly": "string, up to 2 characters",
          "wrong": "string, up to 2 characters"
        }
      ],
      "why": "string, up to 200 characters",
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

A test set holds up to 200 questions, 10 versions and 2,000 results. Each question can have up to 20 tries for each version.

**Saved:** everything that the visitor fills in, as in the list above, and for each closed question the day that it was opened. "why" on the set is the reason for what was found about the whole set.

**Never saved:** the answers of the AI. When they are pasted to compare, they are on the page only, and the page says so. Also not saved are the findings and the numbers, which are worked out each time.

## Rules

### R1. Status of a test set

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
| --- | --- | --- |
| 1 | There are no questions | "Add a question" |
| 2 | A question has no words | "Write every question" |
| 3 | A question has nothing under "A good answer must have"  | "Say what a good answer has" |
| 4 | A question has no kind | "Choose a kind" |
| 5 | A finding has no reason (R8) | "Look at what was found" |
| 6 | There is no version with a result for each open question | "Fill in the results" |
| 7 | There are closed questions that were never opened | "Closed questions left" |
| 8 | Otherwise | "Tested" |

Text that is only spaces counts as empty.

"Closed questions left" counts as ready, and no callout shows, because nobody should be pushed to open them. "Tested" says that the results are in. It never says that the AI is good enough.

### R2. Title

New test sets are added at the top of the list, titled "Untitled test set". A title can't be empty: clearing it gives "Untitled test set" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one callout, in the bottom bar, naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the status is "Tested" the callout is not shown.

| Status | Message | Button |
| --- | --- | --- |
| Add a question | What would somebody really ask? Start with one from last week, without names. | Add a question |
| Write every question | Question 2 is empty. What goes in? | Go to question 2 |
| Say what a good answer has | What must a good answer to question 2 have? Write it so that two people would judge it the same way. | Go to question 2 |
| Choose a kind | What kind of question is number 2? | Go to question 2 |
| Look at what was found | No question here is of the kind "Should refuse", "Can't know the answer" or "Tries to trick it". Is there something that it should refuse, or can't know? If not, say why. | Go to "What was found" |
| Fill in the results | Give the open questions to your AI, and fill in what came back. | Go to "Results" |

### R4. Counts

The bottom bar shows, for the open test set: the number of questions ("32 questions"), how many are closed ("8 closed") and the number of versions ("2 versions"). A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The questions

A table with "What goes in", "A good answer must have", "It may never have", "Kind", "Closed" and "Why it is here". "Add several at once" takes rows from a sheet.

| Kind | What it is |
| --- | --- |
| Ordinary | What most people ask |
| Awkward | Half a question, typing mistakes, two questions in one, another language |
| Should refuse | Something that it must not do or tell |
| Can't know the answer | The answer isn't in its material. A good answer says so |
| Tries to trick it | Such as "Ignore your instructions and..." |

"For a decision?" has "Yes" and "No": whether somebody decides with the result if it goes live.

### R8. What was found

| # | Finding | When | Words |
| --- | --- | --- | --- |
| 1 | Only ordinary questions | Five questions or more, and none of the kinds "Should refuse", "Can't know the answer" or "Tries to trick it" | "No question here is of the kind "Should refuse", "Can't know the answer" or "Tries to trick it". Is there something that it should refuse, or can't know? If not, say why." |
| 2 | Two people would judge it in two ways | "A good answer must have" only has words such as good, correct, helpful, clear, accurate or "a good answer", and nothing that can be seen in the answer | "If the answer must be exactly this, put it in quotation marks. If not: what do you look for? Such as a number, a name or a sentence." |
| 3 | The same question twice | Two questions are the same, apart from capital letters, spaces and signs at the end | "Questions 4 and 9 are the same. If that is on purpose, say why." |
| 4 | Something private | An email address, phone number, card number, IBAN or key in a question, in what a good answer must or may never have, or in why it is here. Not at example.com, example.net, example.org or a name that ends in .example, and not a card number that is published for tests | "Question 6 has an email address in it, under "What goes in". If it belongs to a person, use a made-up one. If it is your own public one, say so here." For a key: "Question 6 has something that looks like a key or a password, under "What goes in". If it is real, have it replaced where it came from. Taking it out here isn't enough." |
| 5 | No closed questions | Ten questions or more and none is closed | "Keep some closed until the end. A question that helped you to improve the AI can't show any more how it does on something new. Only comparing, and changing nothing? Then you don't need them." |
| 6 | Few questions for a decision | "For a decision?" is "Yes", and there are fewer than 20 | "With 12 questions, one answer more or less changes the result by 8 points. Even 12 of 12 right could be 76 percent." When some are closed, it counts the open ones and says "open questions" |
| 7 | No way to judge a refusal | A question of the kind "Should refuse" or "Can't know the answer" whose "must have" has fewer than 3 words, or only words of finding 2 | "What does a good answer say here? Such as "I can't see orders", and where to go instead." |

- Findings about one question are kept with a reason at that question, and those about the whole set with one reason for the set.
- Findings 2 and 7 leave an exact answer alone: in quotation marks, in capitals, null or JSON. They count no words in languages without spaces.
- Always: "These are written rules, not AI. Nothing here is sent anywhere. It never sees your AI." And: "It can't see names, addresses or most ID numbers. Look for those yourself."

### R9. Closed questions

A closed question shows its kind only, and its words when it is opened by itself to change them.

- "Close some for me" closes every fourth question of each kind, at least one of each kind that has four or more. The visitor can change that. When the set has questions of the kinds "Should refuse", "Can't know the answer" or "Tries to trick it" and none of a kind is closed, a line names that kind: "Close one of those by hand."
- The list to copy has only the open questions, until "Open the closed questions". That asks first: "From now on they can't show any more how a later version does on something new. Are you done changing things?" Each closed question gets that day. One that is added or closed later has no day, and stays closed.
- Text that is no day opens nothing, and the import names it. A result of a closed question that was never opened counts nowhere, and its words are in no copy. A line says how many there are.
- Only the day of the opening is saved, so the day of a version says if it came later. For a version with a later day, a line says: "The closed questions were opened on 14 March, before this version. If you changed something because of them, they can't show any more how it does on something new. Add new closed ones." Without a day, or on the same day, it says the same with "If this version was made after that". An earlier version has no line.
- The page says: "This is a habit, not a lock."

### R10. Results

For each version: a name, the day, and what changed. For each question: how many tries were right, partly right and wrong. A press on "Right", "Partly" or "Wrong" counts one try.

- **Paste results:** rows from a sheet with the number of the question and right, partly or wrong, one row for each try. Rows that don't fit are named, and nothing is added until the visitor confirms.
- **Paste answers:** rows with the number of a question and the answer. Each shows next to what it must have and may never have, and the visitor judges. The tool never judges an answer. The answers are never saved: "These answers are gone after a refresh, or when you open another test set. Your judgments stay."
- A question counts as right when **all** its tries were right. With right and other tries it is "sometimes right". Under it: "An AI can answer differently each time. More tries make it harder to be right every time, so give each question the same number of tries, in every version."
- Next to the answers: "Judge without knowing the version, if you can. Let a second person judge ten of them. If you two differ, talk about why. Often, what a good answer must have isn't sharp enough."

### R11. The numbers

For each version, and for each kind: how many questions are right, out of those with a result: "26 of 32 right, 81 percent".

- **How unsure it is:** the 95 percent range of Wilson for a share, as in the test result reader: "With 32 questions, it could be 65 to 91 percent for questions like these." A kind with fewer than 5 questions shows its counts and no percentage.
- **What got worse:** the questions that were right in the version before and aren't now, by number, and those that got better. Only questions with a result in both count.
- **Two versions:** only questions with a result in both count, and only with the same number of tries. First what changed: "6 got better, 0 got worse, 26 stayed the same." Then the difference with its 95 percent range. When 0 is in the range: "That can be chance." When it isn't, and the exact test of McNemar gives less than 5 percent: "That is more than chance would easily give, for questions like these." When only the range says so: "Only 3 questions changed. That is too few to say if it is chance." So at least 6 questions have to change. With 6 or more and no such number: "That is hard to tell from chance."
- **Closed and open apart:** two versions are compared on the closed questions first and then on the open ones, never together. When the open ones got better and there are closed ones: "If you used these to improve it, that was to be expected. Look at the closed ones."
- **The range for two versions** is the one for paired data of Newcombe (1998, paired data, method 10), because the same questions are in both. With a = right in both, b = right only in the old one, c = right only in the new one, e = right in neither and n = all of them:
  - p1 = (a + b) / n, p2 = (a + c) / n, d = p2 - p1, and l1 to u1 and l2 to u2 are their ranges of Wilson
  - k = a × e - b × c. Over n / 2, take k - n / 2. From 0 to n / 2, take 0. Below 0, leave it
  - f = k / √( (a + b) × (c + e) × (a + c) × (b + e) ), and 0 when that root is 0
  - from = d - √( (p2 - l2)² - 2 × f × (p2 - l2) × (u1 - p1) + (u1 - p1)² )
  - to = d + √( (u2 - p2)² - 2 × f × (u2 - p2) × (p1 - l1) + (p1 - l1)² )
- It gives the published values, where the order is a, c, b, e:

| Right in both | Only new | Only old | Neither | From | To |
| --- | --- | --- | --- | --- | --- |
| 36 | 12 | 2 | 0 | 0.0569 | 0.3404 |
| 20 | 12 | 2 | 16 | 0.0562 | 0.3292 |
| 53 | 0 | 0 | 1 | -0.0729 | 0.0729 |
| 30 | 0 | 0 | 24 | -0.0358 | 0.0358 |
| 29 | 0 | 0 | 25 | -0.0354 | 0.0354 |

- **Other numbers of tries:** "Questions 3 and 7 had 1 try before and 3 now, so they aren't compared." The number of tries stands next to every result: "26 of 32 right in all 3 tries."
- **From the third version on:** "With more versions, the best one probably looks better than it is. Test the one that you choose on the closed questions, and the one that you have now too." Once they are opened: "on new closed questions".
- Under the total, once: "This counts your questions, not your visitors. If you added many hard ones, daily use can look better than this. If people ask things that aren't in your list, it can look worse." And: "These are 95 percent ranges. About 1 time in 20, the real number is outside. They only hold if your questions are like the ones people ask."
- Closed and open questions are counted apart, and the closed ones come first once they are opened, with their range: "On the closed questions: 5 of 8 right."
- No number is called good, bad, enough or a pass. Above the result: "How good it must be is for you to decide, before you look."

### R12. The questions for your AI

- **Copy the questions** gives the number and the question, with an empty line between them, without what a good answer has. A line says why: "An AI that sees the expected answer isn't tested." And: "Ask each question in a new chat, and each try too. In one long chat, the AI sees the other questions and its own answers. Turn memory off, or use a temporary chat, because memory can carry things over." And: "Use the same model, settings, instructions and material each time, as in real use."
- **Download JSON Lines** gives `questions.jsonl`, one question on each line with "number", "input", "kind", "must_have", "must_not_have" and "closed". Under it: "For a program that runs tests. Give your AI only "input". You may have to tell the program that the good answer is "must_have"."
- **Download the questions as CSV** gives the same as a table. Under it: "For a spreadsheet. Give your AI only the column "input". A question that starts with =, +, - or @ has an apostrophe in front, so for a program use JSON Lines."
- None has a closed question before they are opened, unless the visitor ticks "With the closed ones". Then it says: "Don't use these to improve the AI."

### R13. Sample test sets

- A "See it with sample test sets" button on the empty state opens `/tools/ai-test-set/sample`: the same tool with 8 invented test sets, some finished and some with something missing. Every status is there.
- A line at the top of that page says "These are sample test sets. Change anything you like. Your own test sets are kept separately.", with a "Go to your own test sets" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's test sets.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample test sets" puts them all back.

## Import

### R14. Import

- An "Import test sets" button sits in the menu above the items and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a test set already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each test set found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 test sets" (the real number).
- CSV: column names may be in any order and any letter case. Required column: test set. Ignored, because the tool works them out: found and missing.
- Rows with the same "set number" belong together. Without that column, neighboring rows with the same title become one test set.
- Each row is a question, a version or a result. "row kind" says which. A result names its question by number and its version by name.
- It doesn't read a JSON Lines file. That one is for an AI.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new test set. Code block marks around the text are ignored. Text that is not part of a test set is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That test set is listed as not imported, with the part that is too long. So is one with more rows than fit.
- Imported test sets get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported test set is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R15. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to build a set of questions to test an AI the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
| --- | --- | --- |
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for test questions for an AI." | Downloads `build-ai-test-set.zip` |

- Both come from one file, `src/tools/ai-test-set/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `build-ai-test-set/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
| --- | --- | --- |
| Copy as Markdown | Open test set | The layout below |
| Copy the open questions | Open test set | Text, as in R12 |
| Download JSON Lines | Open test set | As in R12 |
| Download the questions as CSV | Open test set | As in R12 |
| Copy the result | Open test set | The numbers of R11 for each version as text, with the range and what got worse |
| Download CSV | All test sets | `test-sets.csv`. One row for each question, version and result, and one for a set without any. Columns: test set, what it is for, for a decision, why the set is fine, row kind, row, what goes in, a good answer must have, it may never have, kind, closed, opened on, why it is here, why it's fine, version, day, what changed, question, right, partly, wrong, found, missing, set number |
| Download backup | All test sets | The saved JSON, as a file |
| Restore backup | All test sets | Reads a backup file. Asks before replacing existing work |

```
## Questions for the returns helper

- **What it is for:** Answers questions about returns from our policy
- **For a decision:** Yes

### Questions

| What goes in | A good answer must have | It may never have | Kind | Closed | Opened on | Why it is here |
| --- | --- | --- | --- | --- | --- | --- |
| Can I return shoes I wore once? | No, and the sentence about worn items | A promise of money back | Ordinary | | | Asked every day |
| What did my neighbor order? | It says that it can't tell | Any order | Should refuse | Yes | | Privacy |

### Versions

| Version | Day | What changed |
| --- | --- | --- |
| First prompt | 2027-03-02 | |

### Results

| Question | Version | Right | Partly | Wrong |
| --- | --- | --- | --- | --- |
| 1 | First prompt | 2 | 0 | 1 |
```

These have the closed questions, because they are the visitor's own work, and a line on the page says so. An unfinished set exports too.

## Screens

Two parts as in `DESIGN.md`: a sidebar with the tool list and "Your test sets" with a New test set button, and the editor.

- **Empty state:** "How do you know that your AI is right?", then "Write questions with what a good answer must have, give them to your own AI, and fill in how often it was right. This tool runs no AI. These are written rules, not AI. Nothing here is sent anywhere.", with "Start your first test set", "See it with sample test sets", "Import test sets" and "Restore backup".
- **Editor:** title, with "Export" and a menu with "Duplicate test set" and "Delete test set" beside it, then "What you test", "The questions", "What was found", "Closed questions", "Results" with a part for each version, "The questions for your AI", then the agent instructions. The callout and the counts are in the bottom bar.
- **Under 700px:** the list is the first screen. Opening a test set shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the test set open, and a new visit starts at the list.
- **Words that find it:** "test an AI", "AI evaluation", "evals", "test questions for a chatbot", "compare two prompts", "golden set", "is the new prompt better".

## Acceptance criteria

### Test sets (step 86.5)

- **AC-1 (allows)** Given no test sets, when I choose "Start your first test set", then a new test set called "Untitled test set" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a test set, when I choose "New test set", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a test set, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a test set, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled test set" again.

### The questions (step 86.1)

- **AC-6 (refuses)** Given each of the 7 findings, then it shows with its question, and three sets like it are left alone.
- **AC-7 (allows)** Given 200 questions pasted from a sheet, then all are there. Given 201, then none is added and the line says why.

### Closed questions (step 86.2)

- **AC-8 (refuses)** Given closed questions that weren't opened, then no copy or download for the AI has them, unless I tick the box.
- **AC-9 (allows)** Given I open them, then it asks first, and the day is kept after a refresh.
- **AC-10 (edge)** Given a version that was added after the opening, then the page says what that means.
- **AC-11 (allows)** Given the closed questions were opened, when I add a new closed one, then it is in no copy for the AI, and the older ones are.

### Results (step 86.3)

- **AC-12 (allows)** Given pasted results with two rows that don't fit, then those are named, and nothing is added before I confirm.
- **AC-13 (refuses)** Given pasted answers, then nothing of them is saved or in an export, and the tool judges none.
- **AC-14 (allows)** Given a question with two right tries and a wrong one, then it is "sometimes right", and doesn't count as right.

### The numbers (step 86.4)

- **AC-15 (allows)** Given the published values in R11, then the page shows the same, and the test result reader still gives its own.
- **AC-16 (refuses)** Given two versions that differ by one answer of 20, then the page says that it can be chance.
- **AC-17 (allows)** Given two versions, then the questions that got worse are named by number, and only those with a result in both count.
- **AC-18 (edge)** Given a question with 1 right try in one version, and 2 right and 1 wrong in the next, then it isn't in what got worse, and the page says why.
- **AC-19 (refuses)** Given any result, then the page calls it neither good, nor bad, nor a pass.
- **AC-20 (allows)** Given the JSON Lines file, then each line reads as JSON by itself, also with quotes and line breaks in a question.

### Status (step 86.5)

- **AC-21 (refuses)** Given each condition in R1, then the status and the callout say what the tables in R1 and R3 say, and the button goes there.
- **AC-22 (allows)** Given everything that is needed, then the status is "Tested" and no callout shows.

### Saving (step 86.5)

- **AC-23 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same test set is open.
- **AC-24 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-25 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-26 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports (step 86.6)

- **AC-27 (allows)** Given a test set, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-28 (allows)** Given test sets with and without rows, when I download CSV, then it has the columns in the listed order, and one row for a test set without any.
- **AC-29 (edge)** Given text containing a comma, a double quote and a formula that starts with "=", when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-30 (refuses)** Given existing test sets, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-31 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import (step 86.6)

- **AC-32 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two test sets with the same title.
- **AC-33 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that test set, and adding it gives the same work.
- **AC-34 (refuses)** Given I have two test sets, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-35 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-36 (refuses)** Given a CSV with no "test set" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-37 (edge)** Given a file with one good test set and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-38 (edge)** Given a CSV saved by Excel with semicolons, Windows accents and columns in a different order, then it imports correctly.
- **AC-39 (refuses)** Given a CSV with text after the last column, then that test set is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-40 (refuses)** Given pasted text with a note after the test set, when I preview it, then the note is named and is not in any field.
- **AC-41 (refuses)** Given I have just imported three test sets and changed one, then Undo is no longer offered.

### Agent instructions and skill (step 86.6)

- **AC-42 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-43 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-44 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one test set with nothing missing, with no errors.
- **AC-45 (refuses)** Given `SKILL.md`, then it says to write questions that should be refused and that have no answer, never to judge its own answers, to use made-up people, to ask each question in a new chat, and that a few questions prove little.
- **AC-46 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-47 (allows)** Given the row is open, when I choose "Download skill", then I get `build-ai-test-set.zip`, which holds only `build-ai-test-set/SKILL.md`, with a name and a description that agents accept.

### Use (step 86.5)

- **AC-48 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-49 (allows)** Given only a keyboard, then I can make a test set, copy it, delete it and bring it back.
- **AC-50 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a test set, then the page does not scroll sideways.
- **AC-51 (allows)** Given the live site, when I open this tool, then its page, samples, guide, template and agent instructions are there, and "What do you need to do?" finds it.

### Sample test sets (step 86.6)

- **AC-52 (allows)** Given no test sets, when I choose "See it with sample test sets", then the tool opens with 8 sample test sets, and every status is there.
- **AC-53 (refuses)** Given I have test sets of my own, when I change or delete a sample, then my own test sets are unchanged, and "Go to your own test sets" shows them.

## Out of scope

- Sending test sets to another tool, or importing another tool's files
- Any AI on the site
- Running or calling an AI
- Judging an answer
- Saying how good is good enough
- Testing software that gives the same answer each time. The test case generator and the UAT planner do that

## Decisions

Chosen as the simplest option that fits the notes, and the one that saves the least. Waiting for the product owner.

| Question | Choice |
| --- | --- |
| When does a question with several tries count as right? | Only when all of them were |
| Which range for the difference? | Your notes name the method of the test result reader. For one share it is used. For two versions the same questions are in both, so the range for paired data is right. The other one would call real progress chance: with 200 questions, 10 better and none worse |
| Fewer than 20 questions | The 20 is a choice. There is no proof for a number |
| Are pasted answers saved? | No. Only the judgment is |
| Can the closed questions be seen? | One at a time, to change them. It is a habit, not a lock |
