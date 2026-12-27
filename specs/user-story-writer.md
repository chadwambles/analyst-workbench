# Spec: User story writer

Tool id: `user-story-writer`
Status: approved 2026-12-21. Import, agent instructions and skill, and sample stories, added 2026-12-22

## Purpose

Help someone write a user story that can be tested. The tool's point of view: a story is not ready until it says what should be allowed, what should be refused, and where the line between them sits.

## What the visitor can do

1. Create, rename, duplicate and delete stories.
2. Write the story sentence by filling three parts: who, what, why.
3. Add checks to a story. Each check has a kind and three parts: Given, When, Then.
4. See at a glance which stories are ready and what each unready one is missing.
5. Export one story or all of them.
6. Import stories from a CSV file or pasted text.
7. Copy instructions, or download a skill, that lets their own AI agent write stories the same way.

## Data

Saved under the key `aw:user-story-writer:v1`.

```
{
  "stories": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "renamed": "true or false, true once the visitor has chosen the title",
      "who": "string, up to 120",
      "what": "string, up to 240",
      "why": "string, up to 240",
      "checks": [
        {
          "id": "string, unique",
          "kind": "allow" | "refuse" | "edge",
          "given": "string, up to 240",
          "when": "string, up to 240",
          "then": "string, up to 240"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

## Rules

### R1. Status of a story

Worked out from its checks, in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | No checks | "No checks yet" |
| 2 | No check of kind refuse | "Nothing refused yet" |
| 3 | No check of kind allow | "Nothing allowed yet" |
| 4 | No check of kind edge | "Needs an edge case" |
| 5 | Otherwise | "Ready" |

A check counts only when Given, When and Then are all filled in. Text that is only spaces counts as empty, here and in the sentence.

"No checks yet" means the story has no checks at all. A story whose checks are all incomplete shows "Nothing refused yet".

### R2. The story sentence

Shown as: "As a [who], I want [what], so that [why]." An empty part shows its prompt in its place ("who is this for?", "what do they want?", "why does it matter?"). A story with any empty part cannot be "Ready" and shows "Finish the sentence" as its status, ahead of every rule in R1.

### R3. Title

New stories are added at the top of the list. A new story is titled "Untitled story". If the visitor has not renamed it, the title follows the first six words of [what], cut at 80 characters. Clearing the title makes it follow [what] again. It shows "Untitled story" while [what] is empty.

A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list. It counts as renamed, so its title does not follow [what].

### R4. The callout

The editor shows one callout, in the bottom bar, naming the single most important thing missing, using the same order as R1 and R2, with a button that adds it ("Add a refusing case", "Add an edge case"). When the story is Ready the callout is not shown.

- For "Finish the sentence", the button puts the cursor in the first empty part.
- For "No checks yet", the button adds an allowing case, to match R8.
- If the story already has an unfinished check of the kind that is missing, the button says "Finish the edge case" (or refusing, or allowing) and goes to its first empty cell. It does not add a second one.

### R5. Counts

The bottom bar shows, for the open story: total complete checks, how many refuse, how many allow, how many are edge cases.

### R6. Deleting

Deleting a story or a check takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R7. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the stories, this tab stops saving and says "Your stories were changed in another tab." The visitor chooses "Load the newer stories" or "Keep what is here", which replaces the other tab's version. Only opening another story does not count as a change.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R8. Adding a check

"Add a check" under the table adds an empty check at the end. Its kind is the first one the story does not have yet, in the order allow, refuse, edge. Once the story has all three, a new check is allow.

### R11. Sample stories

- A "See it with sample stories" button on the empty state opens `/tools/user-story-writer/sample`: the same tool with 12 invented stories, some ready and some with something missing.
- A line at the top of that page says "These are sample stories. Change anything you like. Your own stories are kept separately.", with a "Go to your own stories" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's stories.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample stories" puts all 12 back.

## Import

### R9. Import

- An "Import stories" button sits in the stories column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout.
- Import only ever adds. It never changes or replaces a story already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each story found, its number of checks, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 stories" (the real number).
- The preview names any column it does not recognize. It also says so when there is text under a column with no heading.
- CSV: column names may be in any order and any letter case. "story" and "kind" are required. The status column is ignored, because the tool works it out.
- "Download CSV" gains a last column, "story number", so two stories with the same words stay apart. Rows with the same story number become one story. The column is optional on import. Without it, neighboring rows with the same story, who, what and why become one story.
- "Download CSV" puts an apostrophe in front of text a spreadsheet could run as a formula. Import takes that apostrophe off again. Text where the visitor typed the apostrophe gets a second one on export, so theirs is kept.
- Kind accepts "allow", "refuse", "edge", and the labels "It allows", "It refuses", "Edge case", in any letter case. A row with every check column empty is a story with no checks.
- Pasted text: each heading starts a story. "As a" and "As an" are both accepted. A prompt in brackets, such as "(who is this for?)", counts as empty. Code block marks around the text are ignored.
- Text over the length limits in "Data" is never cut without saying so. That story is listed as not imported, with the part that is too long.
- A story with any problem, such as an unknown kind or text after the last column, is left out as a whole, with the reason. The others can still be added.
- Files saved by Excel are read whether commas, semicolons or tabs separate the columns, and with accents in the older Windows format.
- An imported title counts as renamed, so it does not follow [what]. "Untitled story" still does.
- Imported stories get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds, with any edits made to the imported stories. It replaces an earlier delete's Undo.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R10. Agent instructions and skill

- A collapsed row under the checks, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to write stories the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a story." | Downloads `write-user-stories.zip` |

- Both come from one file, `src/tools/user-story-writer/SKILL.md`, so they can never disagree. The settings block is the part between the two `---` lines.
- The zip holds one folder, `write-user-stories/`, with `SKILL.md` inside. The folder name matches `name` in the file. A `SKILL.md` loose at the top of the zip will not install in Claude.
- The zip is made in the browser by `lib/zip.js`, with no new dependency.
- A "How to add a skill" link opens a short section in the tool's guide. It is added in step 3.1, when the guide is written. It covers uploading the zip, and unzipping it into an agent's skills folder. It links to each agent's own help page, because the steps change.
- The text is the same for everyone and never includes the visitor's stories. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open story | Title as a level two heading (`##`), the sentence, then one line per check: "- **It refuses.** Given ..., when ..., then ..." |
| Download CSV | All stories | One row per check. Columns: story, who, what, why, kind, given, when, then, status, story number |
| Download backup | All stories | The saved JSON, as a file |
| Restore backup | All stories | Reads a backup file. Asks before replacing existing work |

Incomplete checks are left out of Markdown and marked "incomplete" in the CSV status column.

- **Before a restore:** a message in the page asks, for example "Replace your 3 stories with the 5 in this backup?", with "Replace my stories" and "Cancel". With no stories yet, the backup is restored at once.
- **Stories without checks** get one row in the CSV, with the check columns empty.
- **CSV wording:** complete checks show their story's status, such as "Ready". The kind uses the words on screen, such as "It refuses".
- **Gaps in the sentence:** Markdown shows an empty part as its prompt in brackets, such as "As a (who is this for?)".

## Screens

Two parts as in `DESIGN.md`: a sidebar with the tool list and "Your stories" with a New story button, and the editor.

- **Empty state:** when there are no stories, the page shows only this: what the tool does in two sentences, a "Write your first story" button, and a "See it with sample stories" button.
- **Editor:** title, with "Export" and a menu with "Duplicate story" and "Delete story" beside it, then the sentence builder, the checks table, then the agent instructions row. The callout and the counts are in the bottom bar.
- **Under 700px:** the stories list is the first screen. Opening a story shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the story open, and a new visit starts at the list.

## Acceptance criteria

### Stories

- **AC-1 (allows)** Given no stories, when I choose "Write your first story", then a story titled "Untitled story" is created, selected and open in the editor.
- **AC-2 (allows)** Given a story with [what] filled in and the title never renamed, when I change [what], then the title becomes the first six words of [what].
- **AC-3 (refuses)** Given a story I have renamed, when I change [what], then the title does not change.
- **AC-4 (allows)** Given a story, when I delete it and choose Undo within 8 seconds, then it returns in its original position with all its checks.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted.

### Status

- **AC-6 (refuses)** Given a story with an empty [why], when it has complete allow, refuse and edge checks, then its status is "Finish the sentence" and not "Ready".
- **AC-7 (refuses)** Given a complete sentence and one allow check, when I look at the list, then the status is "Nothing refused yet".
- **AC-8 (refuses)** Given a complete sentence, one allow and one refuse check, then the status is "Needs an edge case".
- **AC-9 (allows)** Given a complete sentence and one complete check of each kind, then the status is "Ready" and no callout is shown.
- **AC-10 (edge)** Given a refuse check with Given and When filled and Then empty, then it does not count, and the status is "Nothing refused yet".

### Checks

- **AC-11 (allows)** Given the callout says "Add an edge case", when I press its button, then a new edge check is added and its Given cell has focus.
- **AC-12 (allows)** Given a check, when I change its kind, then the status and counts update at once.
- **AC-13 (edge)** Given a story with no checks, then the counts read 0 checks, 0 refuse, 0 allow, 0 edge cases.

### Saving and exports

- **AC-14 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same story is selected.
- **AC-15 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-16 (allows)** Given a Ready story, when I choose "Copy as Markdown", then the clipboard holds the title, the sentence and one line per check, and a confirmation appears.
- **AC-17 (refuses)** Given a story with one incomplete check, when I copy as Markdown, then the incomplete check is left out.
- **AC-18 (allows)** Given three stories, when I download CSV, then the file has one row per check and opens in Excel with the columns in the listed order.
- **AC-19 (edge)** Given text containing a comma, a double quote and a line break, when I download CSV, then that cell is intact when opened in Excel.
- **AC-20 (refuses)** Given existing stories, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-21 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Use

- **AC-22 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and edit every sentence part, every check cell and every button.
- **AC-23 (allows)** Given a screen 390px wide, when I open a story, then the page and the checks table do not scroll sideways.

### Import (step 2.13)

- **AC-24 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then every story and check matches the original, including commas, quotes, line breaks, text that starts with "=", and two stories with the same words.
- **AC-25 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that story with its checks.
- **AC-26 (refuses)** Given I have two stories, when I import three more, then I have five and the first two are unchanged.
- **AC-27 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-28 (refuses)** Given a CSV with no "kind" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-29 (edge)** Given a file with one good story and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-30 (edge)** Given a CSV saved by Excel, with columns in a different order, then it imports correctly.
- **AC-31 (allows)** Given I have just imported three stories, when I choose Undo within 8 seconds, then all three are removed and nothing else changes.
- **AC-42 (refuses)** Given a CSV row with text after its last column, when I import it, then that story is left out, with the row number and the reason, and the others can be added.

### Agent instructions and skill (step 2.14)

- **AC-32 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears.
- **AC-33 (refuses)** Given I have stories saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-34 (edge)** Given the example story inside `SKILL.md`, when it goes through the import code, then it gives one story with three checks and the status "Ready".
- **AC-35 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-36 (allows)** Given the row is open, when I choose "Download skill", then I get `write-user-stories.zip`, and unzipping it on Windows and Mac gives `write-user-stories/SKILL.md`.
- **AC-37 (refuses)** Given a `SKILL.md` whose name is over 64 characters or not lowercase letters, numbers and hyphens, or whose description is empty or over 200 characters, when the tests run, then they fail.
- **AC-38 (edge)** Given the copied instructions and the downloaded skill, when I compare them, then the only difference is the settings block.

### Sample stories (step 3.8)

- **AC-39 (allows)** Given no stories, when I choose "See it with sample stories", then the tool opens with 12 sample stories, some "Ready" and some not.
- **AC-40 (refuses)** Given I have stories of my own, when I change or delete a sample story, then my own stories are unchanged.
- **AC-41 (allows)** Given the page with samples is open, when I choose "Go to your own stories", then I see my own stories as I left them.

## Out of scope

- Sending stories to another tool, or importing another tool's files
- Any AI on the site
- Linking a story to requirements
- Story points, priorities or owners
- More than one set of stories
- Sharing a story by link

## Decisions by the product owner

| Question | Decision |
|---|---|
| Should checks be reorderable by dragging? | Not yet. Checks stay in the order they were added |
| Is 8 seconds the right length for Undo? | Yes. Adjust it later if it feels short in use |
| Should "Copy as Markdown" offer a second layout (a table)? | Not yet. One layout, as described under Exports |
| Can stories be imported? | Yes, from CSV or pasted text. Import adds and never replaces. Decided 2026-12-22 |
| Can visitors try it with sample stories? | Yes, on a page of its own, so samples never mix with their work. Decided 2026-12-22 |
| Can people use this with their own agent? | Yes. Instructions to copy, or a skill to download. No AI on the site. Decided 2026-12-22 |
