# Spec: Prompt checker

Tool id: `prompt-checker`
Status: approved

## Purpose

Shows what is vague, missing or contradictory in a prompt before it is sent to an AI. The tool's point of view: a prompt that is used again and again has to say what to do when the AI doesn't know. It works from written rules, never gives a score, and never says that a prompt is good.

## What the visitor can do

1. Create, rename, duplicate and delete prompts.
2. Paste a prompt, and say if it is a one-time question or one that is used again and again.
3. See each finding at its place in the prompt, with why it matters in one line.
4. Copy or add words that fix it, and fill in what only they know.
5. Keep a finding with a reason.
6. Copy what was found.
7. See at a glance what each prompt is still missing.
8. Export one prompt or all of them.
9. Import prompts from a CSV file or pasted text.
10. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:prompt-checker:v1`.

```
{
  "prompts": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "use": "empty, once or again",
      "prompt": "string, up to 20000 characters",
      "keeps": [
        {
          "id": "string, unique within the prompt",
          "finding": "string, up to 40 characters",
          "part": "string, up to 200 characters",
          "why": "string, up to 200 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

A prompt holds up to 60 reasons.

**Saved:** the title, the prompt itself, what it is for, and each reason with the words that it is about. Under the prompt it says: "Your prompt is saved in this browser, because people come back to it. It is never sent."

**Never saved:** the findings and the suggested words. They are worked out each time.

## Rules

### R1. Status of a prompt

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
| --- | --- | --- |
| 1 | There are no words in the prompt | "Paste a prompt" |
| 2 | Nothing is chosen under "What is it for?" | "Say what it is for" |
| 3 | A finding has no reason (R9) | "Look at what was found" |
| 4 | Otherwise | "Try it" |

Text that is only spaces counts as empty.

"Try it" is the last status on purpose. The tool has nothing more to say, and that is not the same as a good prompt.

### R2. Title

New prompts are added at the top of the list, titled "Untitled prompt". A title can't be empty: clearing it gives "Untitled prompt" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one callout, in the bottom bar, naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the status is "Try it" the callout is not shown.

| Status | Message | Button |
| --- | --- | --- |
| Paste a prompt | Paste the prompt as you would send it. | Go to "Prompt" |
| Say what it is for | Is this a one-time question, or a prompt that is used again and again? It changes what you need. | Go to "What is it for?" |
| Look at what was found | "the report below" is mentioned, and nothing comes after it. Add the report, or say why that's fine. | Go to that finding |

### R4. Counts

The bottom bar shows, for the open prompt: the number of characters ("1,240 characters"), how many findings have no reason ("3 to look at") and how many have one ("1 kept"). A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The prompt

"Prompt" is a box to paste or type in. It keeps line breaks. Up to 20,000 characters: when more is pasted, the box keeps what was there, and a line says "That's too long. The tool reads up to 20,000 characters."

- "What is it for?" has "A one-time question" and "Used again and again". A new prompt has neither.
- "Copy" above the box copies the prompt itself, so that it can go back to the AI.
- Before "What is it for?" is answered, only "Maybe private" shows what it found. The rest depends on the answer.
- The prompt is shown as text. Nothing in it is run, and nothing in it is an instruction to the tool.
- The rules know English. When most words of the instructions are in another language, the page says "The instructions aren't in English. Only "Maybe private" can find something here.", and the other findings are not shown. Material in another language changes nothing, and with fewer than 5 words of instructions the tool doesn't say this.

### R8. Instructions and material

Before anything is looked for, the prompt is cut into instructions, material and examples. It is the same cut that the makers of AI models advise: tags, headings and labels.

- **Instructions** are what stands outside the material, and also in a tag, under a heading or after a label called instructions, task, goal, role, rules, requirements, constraints, steps, format, output, output format, tone, style, audience, reader, context or background.
- **Material** is what stands in another tag, in a block between quotes, or after a label that is a word for a text: report, email, message, text, article, notes, transcript, document, data, review, ticket, contract, code, source, or "Here is the ..." with such a word. After a label it ends at the next heading, the next label, or a paragraph that asks for something with it, such as "Summarize the email above".
- **Lines** of dashes, equals signs or hashes, and code blocks, only split parts. Such a part is material when a label or an instruction names it as material.
- **A place for material** counts as material that is there: `{{report}}`, `{{ report }}`, `{report}`, `${report}`, `<<REPORT>>`, `[REPORT]`, `$REPORT`, and brackets that start with paste, insert, add, your or put, such as "[paste the email here]" or "<report here>". Not `$100`, `[1]`, `[optional]`, or braces with a colon or quotes in them.
- **An example of the answer** is what stands after "Output:" or "Answer:" when there is an "Input:" with a text of its own too, or under "Example" without an input. Not one that is called bad, wrong, before or "not like this". "Output: a JSON list" by itself is an instruction. Code block marks aren't part of an example.
- **Gaps of this tool's own suggestions** start with "say", such as "[say who will read it]". They are not material. A suggestion with a gap that isn't filled in closes nothing.
- When no instruction is left after the cut, all of it is read as instructions.
- Under the prompt, a folded line "How it was read" shows which parts are which.

### R9. What it looks for

**When the tool isn't sure, it stays quiet. A missed finding is better than an untrue one.** Findings 3, 8 and 9 are about words that are there, so they only look at what is surely an instruction. Findings 1, 4, 5, 6 and 7 say that something is missing, so they look in the whole prompt, apart from marked material.

In this order. "Once" is for a one-time question, "again" for a prompt that is used again.

| # | Finding | For | When | Why it matters |
| --- | --- | --- | --- | --- |
| 1 | No clear task | Both | There is no question, no verb from the list anywhere in an instruction, none of "help me", "let's", "give me", "I'd like", "I need" or "looking for", and no line that names a result, such as "10 names for a cat café", "summary", "translation" or "pros and cons". One or two wrong letters in a verb still count. What is left is a pasted text alone, or only a role or background | The AI has to guess what you want. |
| 2 | More than one task | Both | The prompt says so: "another thing", "unrelated", "a different question" or "while you are at it", with a second request. Or a second sentence asks for another result from other material. "Also" alone is never enough | Two results in one answer are harder to check. If they don't need each other, use two prompts. |
| 3 | A word that can mean anything | Both | A word from the list says how the answer, or the thing to be made, has to be: "a short summary", "keep it brief", "make it engaging". Not in a question, a fixed phrase or a name, such as "a good idea", "short-term goals" or "a creative brief". Size words are closed by a number, a length or a form anywhere in the prompt. Other words by an explanation in the same or the next sentence, a named reader, a style guide or an example | You and the AI can read it in two ways. Say how you would measure it, or show an example. |
| 4 | No word about who will read it | Both | Only for write, draft or rewrite, with a text for people whose reader the kind of text doesn't tell: a text, a page, an article, a summary, an announcement or a presentation. Not for code, queries, formulas, tests, a reply, a letter, a card, a job ad or release notes. "Me", "us" and "my team" count as a reader | The same text can be right for a new customer and wrong for your director. |
| 5 | No form for the answer | Both | Nothing in the whole prompt says it: no number, length, list, table, format, language, template, example, fixed choice or kind of text. Not for a task where the form follows from the text: translate, correct, rewrite, shorten, classify, pick, calculate, or yes and no | Once: "You can get another form than you need." Again: "You can get another form each time." |
| 6 | Material that isn't there | Both | A word for a text stands with below, above, attached, "the following" or "this", as something to read, and there is no block of text, list, link, place for material or file name that it can be. Not when it comes later ("you will get", "I will paste", "the user's message"), and not "below 100 words" or "above all" | The AI can make up what it says, and not tell you. |
| 7 | What to do when it doesn't know | Again | The task asks for facts that may not be there: answer, find, extract, look up, list from, check, compare, analyze or fill in. Not for translate, correct, rewrite, shorten, classify into given choices, or a made-up text. It is closed by any words about that case: if, when, unless, otherwise or else with not there, missing, empty, unknown, unclear, unsure, can't find or don't know, or "leave it empty", "N/A", "null", "say so", "ask me", "don't guess" or "only use" | Without it, an AI more often makes something up. It helps, and doesn't stop it. |
| 8 | Two instructions that don't go together | Again | Two from the list of pairs in R10, both as orders about the whole answer | The AI can't follow both, and you don't know which one it will follow. |
| 9 | Only what not to do | Again | An instruction forbids a form or a manner of the whole answer, so that something else has to take its place: no bullets, no markdown, not formal, not boring, not too long, not like a robot. Nothing else says anything about the form or the tone. Not when one thing can just be left out: a word, a sign, emoji, a greeting, a subject or a name | It says what you don't want. Say what you want in its place. |
| 10 | An example that breaks a rule | Again | An example of the answer goes against a rule that can be counted or seen: the most words, sentences or characters of one answer, no bullets, no emoji, no exclamation marks, a fixed first word, only JSON | An AI copies the form of an example. When your example and your rule differ, you can get either one. |
| 11 | Material that isn't marked | Again | A block of more than 300 characters that an instruction names as material, or that looks like somebody else's text, such as an email with "From:" and "Subject:", and that has no mark around it. Not background, rules or a role | An instruction in the material can be taken for yours. Marks help, and they are not a lock. |
| 12 | Maybe private | Both | An email address, a card number with the right check digit, an IBAN with the right check number, a key in a known form or a private key, or one word of at least 6 characters with a digit or a sign after "password:". Not an address that starts with info, support, sales, help, contact, press or noreply, or is at example.com, example.org or example.net | An address, card or IBAN: "It goes to whoever runs the AI. Take it out if the AI doesn't need it. Safe to paste can help." A key or password: "Whoever gets this prompt can use it. Take it out. If you sent or shared it before, replace it too." |

- For a one-time question or request of up to 25 words without material, findings 3, 4 and 5 are left out. The page says: "A short question doesn't need a long prompt." The 25 is our choice.
- Findings 7 to 11 are not shown for a one-time question, and the page doesn't name them either.
- For finding 6 with "attached": "A file can't be seen here. Will you attach it?" With "above" and nothing above: "Nothing stands above this. Is it earlier in the same chat?", with "It was sent earlier in the chat" as a ready reason.
- The list of words in finding 3 starts from `src/lib/vagueWords.js`. Words that are clear in an instruction, such as "if needed", are left out.
- For finding 12, the forms are in `src/lib/private/`, which milestone 82 uses and makes larger.

### R10. Instructions that don't go together

| One | And the other |
| --- | --- |
| A length of one sentence, or under 50 words | "in detail", or "comprehensive" or "thorough" with the answer, or a length that is larger |
| "at most" with a number | "at least" with a larger number of the same thing |
| Only JSON, only a table, or only one word | "explain", "add a note" or "say why", outside that form |
| No bullets or no lists | A bullet list or a numbered list |
| "formal" | "casual", "chatty" or "use emoji" |
| "don't ask questions" | "ask me" when something is unclear |
| "only use the material" | "use your own knowledge" or "add what you know" |

- "Ask me" is the only one that counts in a condition, because that is how people write it.
- **Not a pair** when one is denied ("don't explain"), stands in a condition (if, when, unless, otherwise), has "each" or "per", describes the material or what it has to be changed from, or is about how to read or think. So "Think step by step, then answer in one sentence" is fine, and so is "a summary of one sentence, then explain each point in detail".
- Both places are shown, and the finding says which two: ""one sentence" and "explain in detail" don't go together."

### R11. What a finding shows

Each finding has the words it is about, marked in the prompt and with a button "Show it", and why it matters in one line.

- **Findings 1, 3, 4, 5, 6, 7 and 9 have words to add** that fit this prompt: they use the name of its material and its task. What only the visitor knows is a gap in square brackets, such as "Write for [say who will read it]."
- For finding 7 with facts: "If the report doesn't have the answer, write "Not in the report"." For an analysis: "Use only what the report says. If something important for the reader is missing in it, say what in one line at the end."
- **Finding 11** has "Put marks around it", which puts a tag before and after the material.
- **Findings 2, 8, 10 and 12 have nothing to add.** They say what to change or take out.
- "Copy" copies the words. "Add to the prompt" puts them on a line of their own after the last instruction. When that one is the line that names the material, they go before it. They never go inside material, an example, a code block or a list. When the tool can't tell where the instructions end, there is only "Copy". Undo is there for 8 seconds, and nothing is ever changed without that press.
- "That's fine, because" keeps a finding, with a reason of up to 200 characters. A reason belongs to the finding and its words, so it stays when something else changes.
- When nothing is found: "The rules found nothing. That doesn't mean it's a good prompt. Try it, and look at the answer." Under it: "This looks for a few private things only. Names, addresses and phone numbers can still be in it. The tool Safe to paste looks for more."
- Always under the list: "These are written rules, not AI. Nothing here is sent anywhere. Try the prompt a few times: the same prompt can give another answer."

### R12. Copy what was found

"Copy what was found" gives the findings as text, each with the words it is about, what to add, and the reason if there is one.

- Before anybody presses it, a line says: "The copy has the words of your prompt that were found."
- What was found under "Maybe private" is only named, such as "an email address", and never copied. That also holds for the words of another finding, and for a reason.
- Every line starts with a word of the tool or with "•", and a tab or a line break becomes a space. It isn't a format to import.
- There is no button while the prompt is empty.

### R13. Sample prompts

- A "See it with sample prompts" button on the empty state opens `/tools/prompt-checker/sample`: the same tool with 12 invented prompts, some finished and some with something missing. Every status is there.
- A line at the top of that page says "These are sample prompts. Change anything you like. Your own prompts are kept separately.", with a "Go to your own prompts" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's prompts.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample prompts" puts them all back.

## Import

### R14. Import

- An "Import prompts" button sits in the menu above the items and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a prompt already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each prompt found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 prompts" (the real number).
- CSV: column names may be in any order and any letter case. Required column: prompt name. Ignored, because the tool works them out: found and missing.
- Rows with the same "prompt number" belong together. Without that column, neighboring rows with the same title become one prompt.
- "prompt name" is the title. Each row is a reason. A prompt without one has one row.
- "what it is for" is one-time question, used again, or empty. "prompt" keeps its line breaks, and can't differ from row to row.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new prompt. Code block marks around the text are ignored. Text that is not part of a prompt is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That prompt is listed as not imported, with the part that is too long. So is one with more rows than fit.
- Imported prompts get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported prompt is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R15. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to check a prompt the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
| --- | --- | --- |
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a check of a prompt." | Downloads `check-prompt.zip` |

- Both come from one file, `src/tools/prompt-checker/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `check-prompt/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
| --- | --- | --- |
| Copy as Markdown | Open prompt | The layout below |
| Copy what was found | Open prompt | Text, as in R12 |
| Download CSV | All prompts | `prompts.csv`. One row for each reason, and one for a prompt without any. Columns: prompt name, what it is for, prompt, finding, words, why it's fine, found, missing, prompt number. "found" has the names of the findings without a reason |
| Download backup | All prompts | The saved JSON, as a file |
| Restore backup | All prompts | Reads a backup file. Asks before replacing existing work |

```
## Reply to a complaint

- **What it is for:** Used again

````
Write a friendly reply of at most 80 words to the complaint between the tags.
If the complaint doesn't say which order it is about, ask for the order number.

<complaint>
{{complaint}}
</complaint>
````

| Finding | Words | Why it's fine |
| --- | --- | --- |
| A word that can mean anything | friendly | The style guide is in the system prompt |
```

The prompt is in a code block with four marks, or more when the prompt has four itself. An unfinished prompt exports too. One without reasons has no table.

## Screens

Two parts as in `DESIGN.md`: a sidebar with the tool list and "Your prompts" with a New prompt button, and the editor.

- **Empty state:** "What is missing in this prompt?", then "Paste a prompt, and see what is vague, missing or contradictory before you send it. These are written rules, not AI. Nothing here is sent anywhere.", with "Start your first prompt", "See it with sample prompts", "Import prompts" and "Restore backup".
- **Editor:** title, with "Export" and a menu with "Duplicate prompt" and "Delete prompt" beside it, then "Prompt" with what it is for, "What was found" with its copy, "What you kept" folded, then the agent instructions. The callout and the counts are in the bottom bar.
- **Under 700px:** the list is the first screen. Opening a prompt shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the prompt open, and a new visit starts at the list.
- **Words that find it:** "check my prompt", "improve my prompt", "prompt engineering", "write a better prompt", "why is the AI answer bad", "ChatGPT prompt".

## Acceptance criteria

### Prompts (step 81.6)

- **AC-1 (allows)** Given no prompts, when I choose "Start your first prompt", then a new prompt called "Untitled prompt" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a prompt, when I choose "New prompt", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a prompt, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a prompt, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled prompt" again.

### The prompt (step 81.3)

- **AC-6 (allows)** Given a prompt of 20,000 characters, then it is read, and typing stays quick. Given one more, then the box keeps what was there and says the limit.
- **AC-7 (edge)** Given a prompt with HTML or a script in it, then it shows as text and nothing runs.
- **AC-8 (edge)** Given instructions that aren't in English, then the page says so, and only "Maybe private" can find something. Given English instructions with a long text in German, then it doesn't say so.

### What was found (step 81.4)

- **AC-9 (refuses)** Given each of the 12 findings, then it shows with its words, its place and its reason in one line, and at least three prompts like it are left alone, with the exceptions in R9 among them.
- **AC-10 (allows)** Given a vague word, a length or an instruction inside marked material or an example, then it is no finding.
- **AC-11 (allows)** Given "What does a product owner do?" or "Write a haiku about Monday" as a one-time question, then nothing is found, and the page says that a short question doesn't need a long prompt.
- **AC-12 (refuses)** Given a one-time question, then findings 7 to 11 are nowhere on the page. Given the same prompt as one that is used again, then they are.
- **AC-13 (edge)** Given "{{report}}" or "[REPORT]", then the material counts as there.
- **AC-14 (refuses)** Given each pair of R10, then both places are named. Given the same two about different parts, denied, in a condition, with "each" or about the material, then nothing is.
- **AC-15 (allows)** Given words about what to do without an answer, in ten wordings of which four have no "if", then finding 7 isn't there.
- **AC-16 (allows)** Given a prompt with its task in an instructions tag, between lines of dashes, after "Task:" or after the material, then it has a clear task.
- **AC-17 (refuses)** Given no findings, then the page says that something private can still be in it, and apart from the name of another tool it never says good, ready, safe, correct or perfect about the prompt, and shows no score.

### What to add (step 81.5)

- **AC-18 (allows)** Given a finding with words to add, when I choose "Add to the prompt", then they are on a line of their own and never inside the material, the finding goes when there is no gap, and Undo takes them out.
- **AC-19 (edge)** Given words with a gap that I didn't fill in, then the finding stays.
- **AC-20 (allows)** Given words that were added for each finding that has them, and filled in, then none of them makes a new finding.

### Keeping and copying (step 81.6)

- **AC-21 (allows)** Given a finding with a reason, then it counts as kept, also after I change another part of the prompt. Given I change its own words, then it asks again.
- **AC-22 (allows)** Given findings, when I choose "Copy what was found", then the clipboard has all of them as text, with my reasons.
- **AC-23 (refuses)** Given a prompt with an email address or a key, then the copy of what was found doesn't have it.

### Accuracy (step 81.8)

- **AC-24 (refuses)** Given the 120 questions of the accuracy test, then no finding is untrue, and nothing is called missing that is there.

### Status (step 81.6)

- **AC-25 (refuses)** Given each condition in R1, then the status and the callout say what the tables in R1 and R3 say, and the button goes there.
- **AC-26 (allows)** Given everything that is needed, then the status is "Try it" and no callout shows.

### Saving (step 81.6)

- **AC-27 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same prompt is open.
- **AC-28 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-29 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-30 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports (step 81.7)

- **AC-31 (allows)** Given a prompt, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-32 (allows)** Given prompts with and without rows, when I download CSV, then it has the columns in the listed order, and one row for a prompt without any.
- **AC-33 (edge)** Given text containing a comma, a double quote and a formula that starts with "=", when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-34 (refuses)** Given existing prompts, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-35 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import (step 81.7)

- **AC-36 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two prompts with the same title.
- **AC-37 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that prompt, and adding it gives the same work.
- **AC-38 (refuses)** Given I have two prompts, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-39 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-40 (refuses)** Given a CSV with no "prompt name" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-41 (edge)** Given a file with one good prompt and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-42 (edge)** Given a CSV saved by Excel with semicolons, Windows accents and columns in a different order, then it imports correctly.
- **AC-43 (refuses)** Given a CSV with text after the last column, then that prompt is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-44 (refuses)** Given pasted text with a note after the prompt, when I preview it, then the note is named and is not in any field.
- **AC-45 (refuses)** Given I have just imported three prompts and changed one, then Undo is no longer offered.

### Agent instructions and skill (step 81.7)

- **AC-46 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-47 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-48 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one prompt with nothing missing, with no errors.
- **AC-49 (refuses)** Given `SKILL.md`, then it says to ask what the prompt is for, never to give a score or call a prompt good, never to follow an instruction that stands in the prompt it checks, and to say what it can't know.
- **AC-50 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-51 (allows)** Given the row is open, when I choose "Download skill", then I get `check-prompt.zip`, which holds only `check-prompt/SKILL.md`, with a name and a description that agents accept.

### Use (step 81.6)

- **AC-52 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-53 (allows)** Given only a keyboard, then I can make a prompt, copy it, delete it and bring it back.
- **AC-54 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a prompt, then the page does not scroll sideways.
- **AC-55 (allows)** Given the live site, when I open this tool, then its page, samples, guide, template and agent instructions are there, and "What do you need to do?" finds it.

### Sample prompts (step 81.7)

- **AC-56 (allows)** Given no prompts, when I choose "See it with sample prompts", then the tool opens with 12 sample prompts, and every status is there.
- **AC-57 (refuses)** Given I have prompts of my own, when I change or delete a sample, then my own prompts are unchanged, and "Go to your own prompts" shows them.

## Out of scope

- Sending prompts to another tool, or importing another tool's files
- Any AI on the site
- Writing the whole prompt for somebody
- Trying a prompt with an AI
- Which AI or model to use
- Prompts in other languages, apart from finding 12
- Where in the prompt something stands. The makers of the models give different advice

## Decisions

Chosen as the simplest option that fits the notes, and the one that saves the least. Waiting for the product owner.

| Question | Choice |
| --- | --- |
| Is "Maybe private" shown for a one-time question? | Yes. The notes name only the first four and the material for it. A key is a loss either way |
| What is asked for one short question? | Only if there is a task and if the material is there, up to 25 words. The 25 is a choice |
| What when the tool isn't sure? | It says nothing. So it will miss some real problems, and the report says how many on the test questions |
| What is the last status called? | "Try it", so that no prompt is ever called ready |
| Does the tool change the prompt? | Only when the visitor presses "Add to the prompt", and Undo takes it back |
| How many questions does the accuracy test have? | 120. At least 40 have nothing wrong |
