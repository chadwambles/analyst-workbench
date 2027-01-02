# Spec: AI feature requirements

Tool id: `ai-requirements`
Status: approved

## Purpose

Goes through what a feature with AI has to do when the AI is wrong, unsure, slow or down, and gives a list of requirements. The tool's point of view: a person can always take over, and someone is named for it.

## What the visitor can do

1. Create, rename, duplicate and delete features.
2. Describe one feature: what it does, for whom, and where its material comes from.
3. Answer what happens in 13 cases that people forget.
4. Go through the risks of the OWASP list for these applications.
5. See an answer that promises too much, has no number, or names nobody.
6. Copy the list of requirements, or download it in a form that other tools import.
7. See at a glance what each feature is still missing.
8. Export one feature or all of them.
9. Import features from a CSV file or pasted text.
10. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:ai-requirements:v1`.

```
{
  "features": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "does": "string, up to 400 characters",
      "who": "string, up to 200 characters",
      "material": "string, up to 400 characters",
      "owner": "string, up to 120 characters",
      "topics": [
        {
          "id": "string, unique within the feature",
          "topic": "one of the 13 topics, or own",
          "name": "string, up to 80 characters",
          "needed": "empty, yes or no",
          "what": "string, up to 500 characters",
          "measure": "string, up to 200 characters",
          "test": "string, up to 200 characters",
          "who": "string, up to 120 characters",
          "why": "string, up to 200 characters"
        }
      ],
      "risks": [
        {
          "id": "string, unique within the feature",
          "risk": "string, up to 20 characters",
          "applies": "empty, yes, no or unknown",
          "what": "string, up to 500 characters",
          "why": "string, up to 500 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

A feature holds up to 40 topics, the 13 and the visitor's own, and up to 20 risks. "risk" is the code of the list, such as LLM01:2026, so an older feature keeps the risks it was made with.

**Saved:** everything that the visitor fills in or chooses, as in the list above. Nothing else.

**Never saved:** the findings and the numbered requirements. They are worked out each time.

## Rules

### R1. Status of a feature

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
| --- | --- | --- |
| 1 | "What it does" or "For whom" is empty | "Describe the feature" |
| 2 | There are no topics | "Add the topics" |
| 3 | A topic has no choice under "Is it needed?", or one of your own has no name | "Look at every topic" |
| 4 | A topic isn't needed and has no reason | "Say why it isn't needed" |
| 5 | A needed topic has nothing under "What should happen?" | "Say what should happen" |
| 6 | "A person takes over" isn't there, or names nobody (R8, 4) | "Name who takes over" |
| 7 | Another finding has no reason | "Look at what was found" |
| 8 | A risk of the list has no answer, is "Yes" without what you do, or "No" without a reason | "Go through the risks" |
| 9 | Otherwise | "Ready to discuss" |

Text that is only spaces counts as empty.

"A person takes over" can't be answered with "No". It is the one topic that every feature needs.

### R2. Title

New features are added at the top of the list, titled "Untitled feature". A title can't be empty: clearing it gives "Untitled feature" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one callout, in the bottom bar, naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the status is "Ready to discuss" the callout is not shown.

| Status | Message | Button |
| --- | --- | --- |
| Describe the feature | What does the AI do, and for whom? | Go to "What it does" |
| Add the topics | Go through 13 things that people forget with AI. For each one, say what should happen, or why it doesn't matter. | Add the 13 topics |
| Look at every topic | What should happen when the AI is wrong? If it doesn't matter here, choose "No" and say why. | Go to that topic |
| Say why it isn't needed | Why doesn't "It is slow" matter here? Someone will ask. | Go to that topic |
| Say what should happen | What should happen when the AI is down? | Go to that topic |
| Name who takes over | Who can step in when it goes wrong? Name a team or a role. | Go to "A person takes over" |
| Look at what was found | "The AI must be accurate" has no number. How often, and how do you measure it? | Go to that topic |
| Go through the risks | 8 of the 10 known risks are left. Then the question of the next one. | Go to "Known risks" |
|  | You said that this risk applies. What do you do about it? | Go to that risk |
|  | Why doesn't this risk apply? | Go to that risk |

### R4. Counts

The bottom bar shows, for the open feature: the number of requirements ("11 requirements"), how many topics have no answer ("2 to answer") and how many findings have no reason ("1 to look at"). A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The topics

"Add the 13 topics" adds them in this order. Each has "Is it needed?", "What should happen?", "How do you measure it?", "How is the number tested?", "Who" and "Why". The last three show when they apply, or have something in them.

| # | Topic | What it asks |
| --- | --- | --- |
| 1 | It is wrong | What does somebody see and do when the answer is wrong? How do they tell you, and who puts it right? What if another system acts on it? |
| 2 | It doesn't know | What does it say when the answer isn't in its material? |
| 3 | It is slow | After how many seconds does what show? |
| 4 | It is down | How does the work go on without it? |
| 5 | The material is old | How old may it be, and how does somebody see that? |
| 6 | Somebody asks for something else | What does it do with a question that it isn't for? |
| 7 | Somebody tries to trick it | What can it reach or do at most when somebody tricks it, or when a text that it reads gives it an order? |
| 8 | A person takes over | Who can correct it, overrule it or switch it off? And when people use it directly, how do they reach a person? |
| 9 | People see that it is AI | Where does it say so, and in which words? Under it: "In some places a law asks for this." |
| 10 | What is kept | What is sent to the AI service, which questions and answers are kept, for how long, and who can read them? |
| 11 | What it may do without asking | Which actions, up to which amount or number? And what could it do that it doesn't need? |
| 12 | How good it must be | How often must it be right, on which questions, and what is the worst mistake? Does it work as well for everybody, such as in another language? |
| 13 | After the launch | Who looks at answers, how often, and when is it switched off? Who tests it again when the model changes? |

- "Add a topic of your own" makes an empty one with a name. A topic of the 13 never becomes one of your own, because there is no way back from that.
- A line under the table says: "Speed, safety and access of any system are in the quality requirements. This only asks what is special about AI."

### R8. What was found

| # | Finding | When | Words |
| --- | --- | --- | --- |
| 1 | No number | The answer promises it: accurate, correct, reliable, good, high quality or fast comes after "must be", "has to be", "needs to be", "should be" or "will be", or after "is" in a sentence about the AI or its answers, or stands before answer or result. Or "accuracy must be high" and "responds quickly". There is no share, no "9 of 10" and no time in it or under "How do you measure it?". A year or the number of testers doesn't count. Not for the verb "to correct", "the correct answer", "good enough", a sentence with "not" or "no", or a part that starts with if, when, unless, whether, which or as long as | "How often, and how do you measure it?" For fast: "Within how many seconds?" |
| 2 | The user will notice | In "It is wrong", "How good it must be" or a topic of your own: a user, customer, visitor, employee, colleague, staff or "people" will notice, will spot, will see it, will report it, will tell us or can check. Not when the same answer says what the feature or a colleague does, such as a source, a link, a button, a form, a flag, a mark, "before it is sent" or a named role | "People often trust an answer that sounds sure, also when it is wrong. What does the feature do to help them see it?" |
| 3 | A promise that it is never wrong | always right, always correct, always gives the right answer, never wrong, never makes mistakes, doesn't make mistakes, no errors allowed, 100% or 100 percent accurate, error-free or guaranteed to be right, in a sentence about the answers or the AI. Under "How good it must be" every sentence is about those. Without "not", "never say", "don't promise", almost, nearly or less than in front, and without a share such as "in 95% of cases" behind it | "Every AI is wrong sometimes. Say how often it may be, and what happens then." |
| 4 | Nobody is named | "A person takes over" or "After the launch" has nothing under "Who", or the whole field is someone, somebody, anyone, everyone, us, team, TBD, to be decided, to be confirmed, AI, the system, the chatbot, the user, nobody or n/a. "The AI team" is fine | "Which team or role?" |
| 5 | An action without a limit | Topic 11 has something that the AI does: refund, pay, order, book, cancel, delete, remove, send, change, update, publish, approve, transfer, block, close or create. And none of: an amount with "up to", "at most" or a currency, a number for each day or week, "only" right beside it, the AI asks first, or somebody decides, approves, clicks or saves. A "not" counts only for what comes behind it in the same part of the sentence. Reading, searching, showing, looking up and making a draft are no action here, and "the order of the list" is no order | "Up to which amount, and how many a day? Or must it ask somebody first?" |
| 6 | A number without a test | Topic 12 has a count such as "19 of 20" or "1 in 50", or a share in a sentence about right, wrong, good, errors, mistakes or answers. And "How is the number tested?" is empty or says only "later" or "we will see", and the topic doesn't say "judged by", "test questions" or "test set" anywhere. Not next to finding 3 | "How will you find out if it gets there? Say on which questions, and who judges them. The AI test set builder can help." |

- Each can be kept with a reason, apart from finding 4 on "A person takes over".
- When nothing is found: "These rules only know some words, and found nothing. Check yourself that each answer says what somebody sees, with a number where it can have one. Then go through it with somebody who has to support it."
- Under "It is slow", quickly, fast, soon or in time without a number is finding 1 too. So is almost always, nearly always, mostly or usually under "How good it must be".
- Always: "These are written rules, not AI. Nothing here is sent anywhere."

### R9. Known risks

The ten risks of the newest OWASP list for applications with large language models, each with its code, its name as OWASP writes it, and one question in our own words. For each: "Yes, and this is what we do", "No, because" or "I don't know".

| Code and name | Our question | The same as a topic |
| --- | --- | --- |
| LLM01:2026 Prompt Injection | Which texts does it read that somebody else wrote, and what is the most that an order hidden in one could make it do? | 7, Somebody tries to trick it |
| LLM02:2026 Sensitive Information Disclosure | Which private or secret things can it get at, and who could see them in an answer or in a log? |  |
| LLM03:2026 Excessive Agency | What can it change, send or delete by itself, and which of those doesn't it need? | 11, What it may do without asking |
| LLM04:2026 Supply Chain | Who makes the model and the other parts, why do you trust them, and how do you hear that one has changed or has a problem? |  |
| LLM05:2026 Data and Model Poisoning | Who can add to or change what it learns from or looks things up in, and who would notice something planted there? |  |
| LLM06:2026 Unbounded Consumption | What stops one person, or a loop, from using so much that it gets very expensive or stops for everybody? |  |
| LLM07:2026 Misinformation | What happens when a wrong answer sounds right and somebody, or another system, acts on it? | 1, It is wrong |
| LLM08:2026 Hidden Context Exposure | If everybody could read its hidden instructions tomorrow, and everything else that it is given, what would go wrong? |  |
| LLM09:2026 Vector and Embedding Weaknesses | When it searches your documents, can somebody get an answer from one that they may not open, or change what it finds by adding one? |  |
| LLM10:2026 Improper Output Handling | Where does its answer go next, and what checks it before a page, a database or a program uses it? |  |

- The page names the list and its year: "From the OWASP Top 10 for LLM Applications 2026." A code is always shown with its year, because the same number means another risk in another year.
- The list is in one file, `owasp.js`, with the address `https://genai.owasp.org/top-10-for-llm-applications-2026/`, the day it was read, and a day to look again, one year later. A test fails when one is missing. That a newer list came out is for a person to see.
- **Credit,** under the list: "Codes and names from the OWASP Top 10 for LLM Applications 2026, by the OWASP GenAI Security Project, CC BY-SA 4.0. The questions are ours. OWASP has not checked or approved this tool." With links to the list and the license, and without a logo.
- `owasp.js` also has the codes and names of the 2025 list, only to show them. New features never get them.
- A risk takes over the answer of its topic only when that topic is needed and has words: "You answered this under "Somebody tries to trick it"". Otherwise it asks its own question. No other risk and topic ask the same.
- A risk has one text. When the answer goes from "Yes" to "No" or back, the text goes with it, so nothing is saved that the page doesn't show.
- A risk with "Yes" and words becomes a requirement. "I don't know" is an answer, and is in the list as an open question.
- When "What it may do without asking" is needed, one line shows: "This feature does things by itself. OWASP has a second list for that, the Top 10 for Agentic Applications 2026. Go through it with whoever builds this."

### R10. The requirements

Each needed topic with words, and each risk with "Yes" and words, becomes one requirement with a number: AI-1, AI-2, in the order of the page. The words are the visitor's own. The tool puts nothing in their mouth, and only adds the topic in front: "When it is down: the form still works, and a person reads it within a day. Measured by: a test each month. Who: support team."

- **Copy the requirements** gives what the feature is, the numbered list, and the open questions under it.
- **Download for the requirement checker** gives a CSV with the columns "list", "requirement" and "reference", which the requirement checker imports. It gets one requirement in each row.
- **Download for the traceability matrix** gives a CSV with "matrix", "kind", "reference" and "text".
- Each file keeps the limits of the tool that takes it: 500 characters for the requirement checker, and 240 for the traceability matrix. A longer requirement is cut between words into as many parts as it needs, with the same number and a letter: AI-3a, AI-3b, AI-3c.
- A topic that is needed or has no choice yet, and has no words, is in the list as an open question with what it asks. So is "A person takes over" when nobody is named.
- A risk with "Yes" and no words is one too: "LLM02:2026 Sensitive Information Disclosure applies, and nothing is written down yet."
- The visitor carries the file over. Nothing is passed on by itself.
- The numbers follow the order, so they can change when a topic is taken out. The page says: "Copy the list last, because its numbers can still change."

### R11. Sample features

- A "See it with sample features" button on the empty state opens `/tools/ai-requirements/sample`: the same tool with 9 invented features, because there are nine statuses, some finished and some with something missing. Every status is there.
- A line at the top of that page says "These are sample features. Change anything you like. Your own features are kept separately.", with a "Go to your own features" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's features.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample features" puts them all back.

## Import

### R12. Import

- An "Import features" button sits in the menu above the items and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a feature already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each feature found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 features" (the real number).
- CSV: column names may be in any order and any letter case. Required column: feature. Ignored, because the tool works them out: number, found and missing.
- Rows with the same "feature number" belong together. Without that column, neighboring rows with the same title become one feature.
- Each row is a topic or a risk. "row kind" says which.
- A risk of the 2025 list keeps its code and name, and a line says that it is from that list. A code that is in neither list is named in the preview, and that feature is not imported.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new feature. Code block marks around the text are ignored. Text that is not part of a feature is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That feature is listed as not imported, with the part that is too long. So is one with more rows than fit.
- Imported features get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported feature is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R13. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to write down what a feature with AI has to do when things go wrong the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
| --- | --- | --- |
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for requirements for a feature with AI." | Downloads `write-ai-requirements.zip` |

- Both come from one file, `src/tools/ai-requirements/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `write-ai-requirements/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
| --- | --- | --- |
| Copy as Markdown | Open feature | The layout below |
| Copy the requirements | Open feature | Text, as in R10 |
| Download for the requirement checker | Open feature | CSV, as in R10 |
| Download for the traceability matrix | Open feature | CSV, as in R10 |
| Download CSV | All features | `ai-features.csv`. One row for each topic and risk, and one for a feature without any. Columns: feature, what it does, for whom, where its material comes from, who owns it, row kind, row, topic or risk, is it needed, what should happen, how you measure it, how the number is tested, who, why, number, found, missing, feature number |
| Download backup | All features | The saved JSON, as a file |
| Restore backup | All features | Reads a backup file. Asks before replacing existing work |

```
## Answers about returns

- **What it does:** Answers questions about returns from our policy
- **For whom:** Customers of the web store
- **Where its material comes from:** The returns policy, updated by the legal team
- **Who owns it:** Head of support

| Topic | Is it needed? | What should happen? | How do you measure it? | How is the number tested? | Who | Why |
| --- | --- | --- | --- | --- | --- | --- |
| It is down | Yes | The form still works, and a person reads it within a day | A test each month | | Support team | |
| The material is old | No | | | | | The policy changes once a year, and the page shows its date |

| Risk | Does it apply? | What we do, or why not |
| --- | --- | --- |
| LLM01:2026 Prompt Injection | Yes | It can only read the policy, and can't change an order |
```

An unfinished feature exports too. Empty cells stay empty.

## Screens

Two parts as in `DESIGN.md`: a sidebar with the tool list and "Your features" with a New feature button, and the editor.

- **Empty state:** "What happens when the AI is wrong?", then "Describe one feature with AI, and go through 13 things that people forget and 10 known risks. You get a list of requirements. These are written rules, not AI. Nothing here is sent anywhere.", with "Start your first feature", "See it with sample features", "Import features" and "Restore backup".
- **Editor:** title, with "Export" and a menu with "Duplicate feature" and "Delete feature" beside it, then "The feature", "What should happen", "What was found", "Known risks" folded, "The requirements", then the agent instructions. The callout and the counts are in the bottom bar.
- **Under 700px:** the list is the first screen. Opening a feature shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the feature open, and a new visit starts at the list.
- **Words that find it:** "requirements for AI", "AI feature", "chatbot requirements", "what if the AI is wrong", "OWASP LLM", "human in the loop".

## Acceptance criteria

### Features (step 87.4)

- **AC-1 (allows)** Given no features, when I choose "Start your first feature", then a new feature called "Untitled feature" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a feature, when I choose "New feature", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a feature, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a feature, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled feature" again.

### The topics and what is found (step 87.1)

- **AC-6 (allows)** Given no topics, when I choose "Add the 13 topics", then all are there in their order, and those I already had aren't doubled.
- **AC-7 (refuses)** Given each of the 6 findings, then it shows at its topic, and three answers like it are left alone.
- **AC-8 (refuses)** Given "A person takes over" with nobody named, or with "the AI", then the status is "Name who takes over", and no reason closes it.

### Known risks (step 87.2)

- **AC-9 (allows)** Given the risks, then the page names the list, its year and where it was found, and each has a question.
- **AC-10 (refuses)** Given `owasp.js` without an address, a day or a year, when the tests run, then they fail.
- **AC-11 (edge)** Given a feature with a risk of the 2025 list, then it opens and exports with that risk as it was.
- **AC-12 (refuses)** Given a risk with "Yes" and nothing written, then the status is "Go through the risks", and the copied list names it as an open question.

### The requirements (step 87.3)

- **AC-13 (allows)** Given a finished feature, then each needed topic and risk is one numbered requirement in my own words, and what isn't needed isn't there.
- **AC-14 (allows)** Given the download for the requirement checker and the one for the traceability matrix, when each is imported there, then all requirements come in with their numbers and no message.
- **AC-15 (edge)** Given a requirement that is too long for a file, then it is cut between words into parts that fit, and the parts together are the whole text.

### Status (step 87.4)

- **AC-16 (refuses)** Given each condition in R1, then the status and the callout say what the tables in R1 and R3 say, and the button goes there.
- **AC-17 (allows)** Given everything that is needed, then the status is "Ready to discuss" and no callout shows.

### Saving (step 87.4)

- **AC-18 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same feature is open.
- **AC-19 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-20 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-21 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports (step 87.5)

- **AC-22 (allows)** Given a feature, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-23 (allows)** Given features with and without rows, when I download CSV, then it has the columns in the listed order, and one row for a feature without any.
- **AC-24 (edge)** Given text containing a comma, a double quote and a formula that starts with "=", when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-25 (refuses)** Given existing features, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-26 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import (step 87.5)

- **AC-27 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two features with the same title.
- **AC-28 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that feature, and adding it gives the same work.
- **AC-29 (refuses)** Given I have two features, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-30 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-31 (refuses)** Given a CSV with no "feature" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-32 (edge)** Given a file with one good feature and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-33 (edge)** Given a CSV saved by Excel with semicolons, Windows accents and columns in a different order, then it imports correctly.
- **AC-34 (refuses)** Given a CSV with text after the last column, then that feature is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-35 (refuses)** Given pasted text with a note after the feature, when I preview it, then the note is named and is not in any field.
- **AC-36 (refuses)** Given I have just imported three features and changed one, then Undo is no longer offered.

### Agent instructions and skill (step 87.5)

- **AC-37 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-38 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-39 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one feature with nothing missing, with no errors.
- **AC-40 (refuses)** Given `SKILL.md`, then it says to ask who takes over, never to promise that an AI is never wrong, never to make up a number, and has the ten codes and names of the OWASP list of 2026 written out, to use in place of the ones it remembers.
- **AC-41 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-42 (allows)** Given the row is open, when I choose "Download skill", then I get `write-ai-requirements.zip`, which holds only `write-ai-requirements/SKILL.md`, with a name and a description that agents accept.

### Use (step 87.4)

- **AC-43 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-44 (allows)** Given only a keyboard, then I can make a feature, copy it, delete it and bring it back.
- **AC-45 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a feature, then the page does not scroll sideways.
- **AC-46 (allows)** Given the live site, when I open this tool, then its page, samples, guide, template and agent instructions are there, and "What do you need to do?" finds it.

### Sample features (step 87.5)

- **AC-47 (allows)** Given no features, when I choose "See it with sample features", then the tool opens with 9 sample features, and every status is there.
- **AC-48 (refuses)** Given I have features of my own, when I change or delete a sample, then my own features are unchanged, and "Go to your own features" shows them.

## Out of scope

- Sending features to another tool, or importing another tool's files
- Any AI on the site
- Requirements that hold for any system. The quality requirements have those
- Legal advice
- Choosing a model or a supplier
- Testing the feature. The AI test set builder helps with that

## Decisions

Chosen as the simplest option that fits the notes, and the one that saves the least. Waiting for the product owner.

| Question | Choice |
| --- | --- |
| Which tools can take the list? | The requirement checker and the traceability matrix. The notes say "the form that the other tools import", and these two take requirements. They don't change |
| Must every risk be answered before it is ready? | Yes, and "I don't know" is an answer |
| Is there a topic for cost? | No. The AI cost estimator has that |
| What is the last status called? | "Ready to discuss" |
