# Spec: [Tool name]

Tool id: `[tool-id]`
Status: draft

> How to use this: copy it to `specs/[tool-id].md`, replace everything in [square brackets], and delete the lines that start with ">". "Item" stands for what the tool holds, such as a story. Keep the Import section and the Agent instructions and skill section. Building does not start without them.

## Purpose

[What it helps someone do, in one sentence.] The tool's point of view: [what it insists on before the work counts as ready].

## What the visitor can do

1. Create, rename, duplicate and delete [items].
2. [Do the main work.]
3. See at a glance which [items] are ready and what each unready one is missing.
4. Export one [item] or all of them.
5. Import [items] from a CSV file or pasted text.
6. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:[tool-id]:v1`.

> Give every text part a length limit. Import checks against these.
> The names in a list of rows are the plural of one row, such as "risks". `/add-tool` reads this block, so keep it valid JSON.

```
{
  "[items]": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "[part]": "string, up to [limit]",
      "[rows]": [
        {
          "id": "string, unique within [an item]",
          "[part]": "string, up to [limit]"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

## Rules

### R1. Status of [an item]

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | [Something is missing] | "[Plain words for it]" |
| 2 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

### R2. Title

New [items] are added at the top of the list, titled "[Untitled item]". [What the title follows until the visitor renames it.] A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one callout, in the bottom bar, naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the [item] is Ready the callout is not shown.

### R4. Counts

The bottom bar shows, for the open [item]: [what is counted].

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

> Add the tool's own rules here, and number on from R6.

> The next rule is the same on every tool. Number it after the tool's own.

### R[n]. Sample [items]

- A "See it with sample [items]" button on the empty state opens `/tools/[tool-id]/sample`: the same tool with about 12 invented [items], some ready and some with something missing.
- A line at the top of that page says "These are sample [items]. Change anything you like. Your own [items] are kept separately.", with a "Go to your own [items]" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's [items].
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample [items]" puts them all back.

## Import

> Required. Fill in the columns and the text layout. The rest is the same on every tool, because the parts are shared.

### R[n]. Import

- An "Import [items]" button sits in the menu above the items and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces [an item] already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each [item] found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 [items]" (the real number).
- CSV: column names may be in any order and any letter case. Required columns: [columns]. Ignored, because the tool works them out: [columns].
- [How rows become items, and what keeps two items with the same words apart.]
- Text a spreadsheet could run as a formula has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: [what starts a new item, and which wordings are accepted]. Code block marks around the text are ignored.
- Text over the length limits in "Data" is never cut without saying so. That [item] is listed as not imported, with the part that is too long.
- Imported [items] get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

> Required. Write `src/tools/[tool-id]/SKILL.md` with the tool: what to do, the rules, the format with one complete example, and what to say afterward.

### R[n]. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to [do the work] the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for [an item]." | Downloads `[skill-name].zip` |

- Both come from one file, `src/tools/[tool-id]/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `[skill-name]/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open [item] | [The layout, with an example line] |
| Download CSV | All [items] | [What one row is.] Columns: [columns, in order] |
| Download backup | All [items] | The saved JSON, as a file |
| Restore backup | All [items] | Reads a backup file. Asks before replacing existing work |

[What happens to incomplete work in each export.]

## Screens

Two parts as in `DESIGN.md`: a sidebar with the tool list and "Your [items]" with a New [item] button, and the editor.

> A tool with one thing to edit leaves out the list. Say so here, and say where "Import" and the backup buttons go.

- **Empty state:** what the tool does in two sentences, a button to start, "See it with sample [items]", "Import [items]" and "Restore backup".
- **Editor:** title, with "Export" and a menu with "Duplicate [item]" and "Delete [item]" beside it, then [the parts, in order], then the agent instructions. The callout and the counts are in the bottom bar.
- **Under 700px:** the list is the first screen. Opening [an item] shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the [item] open, and a new visit starts at the list.

## Acceptance criteria

> Number them AC-1 onward with no gaps. Include cases it allows, cases it refuses and edge cases. Each number must appear in the name of a browser test. To write criteria before their step is built, end the heading with the step, such as "### Import (step 4.6)". The tests wait for them until that step is ticked in `PLAN.md`.

### [Items]

- **AC-[n] (allows)** Given no [items], when I choose the button to start, then a new [item] is created, selected and open in the editor.
- **AC-[n] (allows)** Given [an item], when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-[n] (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted.

### Status

- **AC-[n] (refuses)** Given [something missing], when I look at the list, then the status is "[words]" and not "Ready".
- **AC-[n] (allows)** Given [everything needed], then the status is "Ready" and no callout is shown.
- **AC-[n] (edge)** Given [the closest case to the line], then [which side it falls on].

### Saving and exports

- **AC-[n] (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same [item] is selected.
- **AC-[n] (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-[n] (allows)** Given a Ready [item], when I choose "Copy as Markdown", then the clipboard holds [what], and a confirmation appears.
- **AC-[n] (allows)** Given three [items], when I download CSV, then it opens in Excel with the columns in the listed order.
- **AC-[n] (edge)** Given text containing a comma, a double quote and a line break, when I download CSV, then that cell is intact when opened in Excel.
- **AC-[n] (refuses)** Given existing [items], when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-[n] (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-[n] (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, line breaks, text that starts with "=", and two [items] with the same words.
- **AC-[n] (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that [item].
- **AC-[n] (refuses)** Given I have two [items], when I import three more, then I have five and the first two are unchanged.
- **AC-[n] (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-[n] (refuses)** Given a CSV with no "[required]" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-[n] (edge)** Given a file with one good [item] and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-[n] (edge)** Given a CSV saved by Excel, with columns in a different order, then it imports correctly.
- **AC-[n] (allows)** Given I have just imported three [items], when I choose Undo within 8 seconds, then all three are removed and nothing else changes.

### Agent instructions and skill

- **AC-[n] (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears.
- **AC-[n] (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-[n] (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives [what the example holds] with no errors.
- **AC-[n] (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-[n] (allows)** Given the row is open, when I choose "Download skill", then I get `[skill-name].zip`, and unzipping it on Windows and Mac gives `[skill-name]/SKILL.md`.
- **AC-[n] (refuses)** Given a `SKILL.md` whose name is over 64 characters or not lowercase letters, numbers and hyphens, or whose description is empty or over 200 characters, when the tests run, then they fail.
- **AC-[n] (edge)** Given the copied instructions and the downloaded skill, when I compare them, then the only difference is the settings block.

### Use

- **AC-[n] (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-[n] (allows)** Given a screen 390px wide, when I open [an item], then the page does not scroll sideways, and anything wide scrolls inside its own box.

### Sample [items]

- **AC-[n] (allows)** Given no [items], when I choose "See it with sample [items]", then the tool opens with about 12 sample [items], some "Ready" and some not.
- **AC-[n] (refuses)** Given I have [items] of my own, when I change or delete a sample, then my own [items] are unchanged.
- **AC-[n] (allows)** Given the page with samples is open, when I choose "Go to your own [items]", then I see my own [items] as I left them.

## Out of scope

- Sending [items] to another tool, or importing another tool's files
- Any AI on the site
- [What people may expect that it will not do]

## Decisions by the product owner

| Question | Decision |
|---|---|
| [Question] | [Decision, with the date] |
