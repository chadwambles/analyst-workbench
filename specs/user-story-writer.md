# Spec: User story writer

Tool id: `user-story-writer`
Status: approved 2026-12-21

## Purpose

Help someone write a user story that can be tested. The tool's point of view: a story is not ready until it says what should be allowed, what should be refused, and where the line between them sits.

## What the visitor can do

1. Create, rename, duplicate and delete stories.
2. Write the story sentence by filling three parts: who, what, why.
3. Add checks to a story. Each check has a kind and three parts: Given, When, Then.
4. See at a glance which stories are ready and what each unready one is missing.
5. Export one story or all of them.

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

The editor shows one dark callout naming the single most important thing missing, using the same order as R1 and R2, with a button that adds it ("Add a refusing case", "Add an edge case"). When the story is Ready the callout is not shown.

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

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open story | Title as a heading, the sentence, then one line per check: "- **It refuses.** Given ..., when ..., then ..." |
| Download CSV | All stories | One row per check. Columns: story, who, what, why, kind, given, when, then, status |
| Download backup | All stories | The saved JSON, as a file |
| Restore backup | All stories | Reads a backup file. Asks before replacing existing work |

Incomplete checks are left out of Markdown and marked "incomplete" in the CSV status column.

- **Before a restore:** a message in the page asks, for example "Replace your 3 stories with the 5 in this backup?", with "Replace my stories" and "Cancel". With no stories yet, the backup is restored at once.
- **Stories without checks** get one row in the CSV, with the check columns empty.
- **CSV wording:** complete checks show their story's status, such as "Ready". The kind uses the words on screen, such as "It refuses".
- **Gaps in the sentence:** Markdown shows an empty part as its prompt in brackets, such as "As a (who is this for?)".

## Screens

Three columns as in `DESIGN.md`: tool list, "Your stories" with a New story button, and the editor.

- **Empty state:** when there are no stories, the middle and right columns are replaced by one panel: what the tool does in two sentences, and a "Write your first story" button.
- **Editor:** title, export buttons, the sentence builder, the checks table, the callout, the count bar.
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
- **AC-23 (allows)** Given a screen 390px wide, when I open a story, then the page does not scroll sideways and the checks table scrolls inside its own box.

## Out of scope

- Sending stories to another tool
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
