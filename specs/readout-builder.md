# Spec: Readout builder

Tool id: `readout-builder`
Status: approved 2026-12-24

## Purpose

Help someone tell the same facts to a sponsor and to a delivery team, each in the shape they can use. The tool's point of view: the shape may differ, the facts may not. So a readout is not ready until every fact says what it means for each group that gets it, at least one fact is a problem, and no problem is told to only one of the two, or it says why.

A sponsor is the person who pays for the work or can stop it. The delivery team does the work.

## What the visitor can do

1. Create, rename, duplicate and delete readouts. One readout is one update, such as a monthly status or the findings of a study.
2. List the facts, one at a time or by pasting several at once, and say which are problems.
3. Say what each fact means for the sponsor and what it means for the team.
4. Say what they need from the sponsor, and by when.
5. See both versions write themselves while they type, and copy each one into an email or a chat.
6. See at a glance which readouts are ready and what each unready one is missing.
7. Export one readout or all of them.
8. Import readouts from a CSV file or pasted text.
9. Copy instructions, or download a skill, that lets their own AI agent shape a readout the same way.

## Data

Saved under the key `aw:readout-builder:v1`.

```
{
  "readouts": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "asOf": "string, up to 60",
      "bottomLine": "string, up to 240",
      "need": "decision, help, nothing or empty",
      "needWhat": "string, up to 240",
      "needBy": "string, up to 60",
      "noProblemReason": "string, up to 240",
      "oneVersionReason": "string, up to 240",
      "facts": [
        {
          "id": "string, unique",
          "text": "string, up to 240",
          "kind": "problem, good, know or empty",
          "goesTo": "both, sponsor or team",
          "sponsor": "string, up to 240",
          "team": "string, up to 240"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

The two versions, the counts, the gaps and the status are worked out and never saved.

## Rules

### R1. Status of a readout

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | The title is still "Untitled readout" | "Name the readout" |
| 2 | No facts | "No facts yet" |
| 3 | A fact has no text or no kind | "Finish the facts" |
| 4 | No fact is a problem, and no reason is given (R4) | "Ask what is going wrong" |
| 5 | One of the two versions has no facts | "Give both some facts" |
| 6 | A problem goes to only one of the two, and no reason is given (R4) | "Tell both about the problem" |
| 7 | A fact doesn't say what it means for a group that gets it, or says the same for both | "Say what it means" |
| 8 | Nothing is chosen for what you need from the sponsor, or a decision or help has no words or no date | "Say what you need" |
| 9 | The bottom line is empty | "Write the bottom line" |
| 10 | "As of" is empty | "Say when it is from" |
| 11 | Otherwise | "Ready" |

Text that is only spaces counts as empty. Ready means that the readout is complete, not that the facts are true. The guide says so.

### R2. Title

The title is the first line of both versions. New readouts are added at the top of the list, titled "Untitled readout", and keep that title until the visitor changes it. Clearing the title brings it back. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list. It has everything except the two reasons (R4), so that the tool asks again.

### R3. The facts

| Column | What the visitor gives |
|---|---|
| Place | The fact's number in the list. Choosing another number moves the fact there |
| Fact | What is true, such as "Two of five stores can't scan the new labels" |
| Kind | Problem, Going well or Worth knowing |
| Who gets it | Both, Sponsor only or Team only |
| What it means for the sponsor | Money, dates, customers or risk, such as "Returns in two stores take a week longer to pay back" |
| What it means for the team | What they do with it, such as "Test the scanner update in one store first" |

- Two lines above the table say: "Write what you can show, with a number if you have one. Put the most important fact first." and "Write a role, not a name. People forward readouts."
- Kind starts empty and says "Choose". The tool never fills it in. It can be changed but not emptied again.
- "Who gets it" starts at "Both". That is the point of the tool, so leaving someone out is a choice the visitor makes.
- A meaning is not asked for a group that doesn't get the fact. Its cell then says "Not in this version" when empty. What was typed there stays in the cell, does not count, is not in that version, and counts again when "Who gets it" is changed back.
- The two meanings are the same if they differ only in letter case or spaces. Then one of the two groups got words meant for the other.
- After a move, the cursor stays in the Place of the fact that moved.
- Every field in this tool holds one line of text, and long text wraps. A pasted line break becomes a space.
- The tool does not judge the words. It only sees if they are there, and if both meanings are the same.

### R4. The two reasons

Two fields appear above the facts only when they are needed. Neither one is ever part of a version.

| Field | Appears when |
|---|---|
| Why there is no problem | There are facts, all of them have text and a kind, and none is a problem |
| Why only one of them hears about a problem | At least one problem goes to only one of the two |

- Work without any problem is rare, and people hold bad news back. So no problem is a question and not an answer. With a reason, the readout can be Ready.
- One reason covers every problem that goes to only one of the two.
- A reason is kept when its field is hidden.

### R5. What you need, the bottom line and the date

Under the facts, because they are easier to write once the facts are there.

| Field | What the visitor gives |
|---|---|
| What you need from the sponsor | A decision, Help with something or Nothing right now |
| What exactly? | Such as "Decide whether we open in all five stores or in three". Only for a decision or help |
| By when? | Such as "May 20". Only for a decision or help |
| Bottom line | The one sentence both should remember |
| As of | When the facts were true, such as "May 14, 2027" |

- The first field starts empty and says "Choose". It can be changed but not emptied again.
- Changing it to "Nothing right now" hides the two fields under it and keeps what was typed.
- The line under Bottom line says "If they read only one sentence, which one? Both versions start with it." The line under "What exactly?" says "The team's version says this too." The line under "By when?" says "Finishes the words 'needed by', such as 'May 20' or 'the end of the month'."
- Both versions have the same bottom line. That is what keeps them one story.

### R6. The two versions

Shown under the fields, and filled in from them as the visitor types. Nothing is typed in them.

| Part | For the sponsor | For the team |
|---|---|---|
| Top | Title, "As of May 14, 2027", then "Bottom line:" | The same |
| What is needed | Next: "Decision needed by May 20: Decide whether we open in all five stores or in three." or "Help needed by ...". For nothing: "Nothing needed from you right now." | At the end: "We asked the sponsor for a decision by May 20: ..." or "We asked the sponsor for help by ...". For nothing it is left out |
| Facts | What it means first, then the fact | The fact first, then what it means |

- The facts are under the headings "Problems", "Going well" and "Worth knowing", in that order in both versions. Under a heading they keep the order of the table. A heading without facts is left out. Facts without a kind come last, under "No kind yet".
- A fact is in a version only if that group gets it. What it means for the other group is never shown.
- If a problem is kept from one of the two, that version doesn't say so. The tool warns the visitor, not the reader.
- Text is shown as typed, apart from spaces at its start and end. A period is added after a fact, a meaning, the bottom line and what is needed, unless it already ends with a period, a question mark, an exclamation mark or "…".
- A fact and its meaning are on one line, with a space between them.
- On screen, what is missing is named, such as "Bottom line: Not given yet", "What it means for you: Not given yet" or "Fact: Not given yet". In the copied text it is left out, together with its label.
- In the copied text, a title that is still "Untitled readout" is left out. So is a fact without words, together with its meaning, and a heading with nothing left under it. Facts without a kind are under "Other facts" there.
- Until a need is chosen, the sponsor's version says "Not given yet" for it on screen, and the team's version has no line for it.
- If "By when?" is empty, "by ..." is left out of the line. If "What exactly?" is empty, the line on screen ends in "Not given yet", and the copied text has no such line. A "by" at the start of the date and a period at its end are left out of the line, so it never says "by By May 20".

An example, as copied for the sponsor:

```
Online returns pilot
As of May 14, 2027

Bottom line: Online returns work in three of five stores.

Decision needed by May 20: Decide whether we open in all five stores or in three.

Problems
- Returns in two stores take a week longer to pay back. Two of five stores can't scan the new labels.

Going well
- Fewer customers call about their money. Refunds in the other three stores take two days, down from nine.
```

The same readout, as copied for the team:

```
Online returns pilot
As of May 14, 2027

Bottom line: Online returns work in three of five stores.

Problems
- Two of five stores can't scan the new labels. Test the scanner update in one store first.

Going well
- Refunds in the other three stores take two days, down from nine. Keep the new steps as they are.

We asked the sponsor for a decision by May 20: Decide whether we open in all five stores or in three.
```

### R7. Copying a version

- Each version has its own button, "Copy for the sponsor" and "Copy for the team".
- The copy is plain text without Markdown marks, so it reads the same in an email, a chat and a document. Headings are on a line of their own, and each fact starts with "- ".
- A copy never holds a fact that only the other group gets, what a fact means for the other group, or a reason from R4.
- A button is not available until its version has a fact with words in it. A line beside it says so.
- An unfinished version can be copied. The status and the callout already say what is missing.

### R8. Adding facts

- "Add a fact" adds an empty row to the end of the list and puts the cursor in its text. "Place" then moves it.
- "Add several at once" opens a box to paste into, one fact on each line. They go to the end of the list.
- A line copied from a spreadsheet can have five cells: Fact, Kind, Who gets it, What it means for the sponsor, What it means for the team. A line with one cell is only a fact. Cells that are missing at the end are empty, and a line with text after the fifth cell can't be used.
- The cells accept what Import accepts (R14). Blank lines are skipped.
- A readout holds 30 facts at most. A paste that would make more is refused, and at 30 "Add a fact" is not available, with a line that says why.
- If any line can't be used, nothing is added and a message names the line and the reason. What was pasted stays in the box.
- "Undo" removes all the added facts for 8 seconds. Undo goes away as soon as one of them is changed or moved, so typed work is never lost.

### R9. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, for the first fact that has it. When the readout is Ready the callout is not shown. Its button puts the cursor in the field to fill in or change.

| Status | Example | Button |
|---|---|---|
| Name the readout | "What is this readout about?" | "Name it" |
| No facts yet | "What do you know now that they should know too?" | "Add a fact" |
| Finish the facts | "Fact 3 has no words yet." or "Is fact 3 a problem, going well, or only worth knowing?" | "Go to fact 3" |
| Ask what is going wrong | "Nothing here is a problem. What do you hope nobody asks about? If there is really nothing, say why." | "Go to the reason" |
| Give both some facts | "The sponsor gets no facts. Which one matters to them?" or the same for the team | "Go to fact 1" |
| Tell both about the problem | "Only the team hears about fact 2, and it is a problem. Tell the sponsor too, or say why not." or the other way around | "Go to fact 2" |
| Say what it means | "What does fact 2 mean for the sponsor? Think of money, dates, customers or risk.", "What does the team do with fact 2?" or "Fact 2 says the same to both. What does the team do with it?" | "Go to fact 2" |
| Say what you need | "What do you need from the sponsor? Nothing is an answer too.", "What exactly should the sponsor decide?", "What exactly do you need help with?" or "By when do you need it?" | "Go to what you need" |
| Write the bottom line | "If they read only one sentence, which one?" | "Go to the bottom line" |
| Say when it is from | "When were these facts true? Readouts get forwarded and read later." | "Go to the date" |

"Give both some facts" and "Tell both about the problem" go to "Who gets it". If a fact has neither words nor a kind, the words come first. If both meanings are missing, the sponsor's comes first. If both are the same, the button goes to the team's.

### R10. Counts

The bottom bar shows, for the open readout: facts, problems, words for the sponsor, words for the team, and gaps.

- The words are those of the copied text, headings included. A word is anything between spaces or line breaks, apart from the "-" in front of a fact. The number is 0 while the version can't be copied. There is no limit. A sponsor's version that is longer than the team's is worth a second look, and the guide says so.
- A gap is a fact with at least one of the problems in rows 3 and 7 of R1, plus one for each of the rows 1, 2, 4, 5, 6, 8, 9 and 10 that matches. Rows 4 and 5 are looked at only when rows 2 and 3 are clear.

### R11. Deleting

Deleting a fact or a readout takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the latest delete, paste or import can be undone. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing. Undo of a deleted fact goes away if the readout has filled up to 30 facts.

### R12. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.
- A refresh ends any Undo. Loading the newer work from another tab ends the Undo of a paste or an import.

### R13. Sample readouts

- A "See it with sample readouts" button on the empty state opens `/tools/readout-builder/sample`: the same tool with 14 invented readouts, some ready and some with something missing. Every status, every kind of fact and every kind of need is there, both reasons are used, and at least one readout has ten or more facts.
- A line at the top of that page says "These are sample readouts. Change anything you like. Your own readouts are kept separately.", with a "Go to your own readouts" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's readouts.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample readouts" puts them all back.

## Import

### R14. Import

- An "Import readouts" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files, or the text of one version, because half of the readout is missing there.
- Import only ever adds. It never changes or replaces a readout already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each readout found, its number of facts, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 readouts" (the real number).
- The preview names any column it does not recognize. It also says so when there is text under a column with no heading.
- CSV: column names may be in any order and any letter case. Required columns: readout, fact. Ignored, because the tool works them out: missing.
- Rows with the same readout number become one readout. The column is optional on import. Without it, neighboring rows with the same readout title become one.
- What belongs to the whole readout can be on one row only. An empty cell means the same as the rows that have it. Rows of one readout with different words there are a problem, with or without a readout number.
- Facts keep the order of the file. A line break in a cell becomes a space.
- Kind accepts "Problem", "Going well" and "Worth knowing". Who gets it accepts "Both", "Sponsor only" and "Team only", and also "sponsor" and "team". Needed from the sponsor accepts "A decision", "Help with something" and "Nothing right now", and also "decision", "help" and "nothing". All in any letter case. An empty kind or need is not chosen yet, and an empty "who gets it" is "Both".
- A readout without a title is "Untitled readout". A fact that says "(no words yet)" is one without words. A row where the fact and everything about it are empty is a readout with no facts.
- Text a spreadsheet could run as a formula, or change, such as a date or the words "true" and "false" on their own, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: each heading starts a readout. The lines with a label under it can be in any order and any letter case. Each numbered line is a fact. The facts follow the order of the text, whatever their numbers are. Code block marks around the text are ignored. Any other text under a heading is named, never put into a field.
- Text over the length limits in "Data" is never cut without saying so. That readout is listed as not imported, with the part that is too long.
- A readout with any problem is left out as a whole, with the reason. Problems are a kind, a "who gets it" or a need that is not one of the words above, the same label twice in pasted text, text after the last column, more than 30 facts, and rows of one readout with different words in something that belongs to the whole readout, or a different title with the same readout number. The others can still be added.
- Imported readouts get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. Undo goes away as soon as one of the imported readouts is changed, so typed work is never lost.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R15. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to shape a readout the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a readout." | Downloads `shape-readouts.zip` |

- Both come from one file, `src/tools/readout-builder/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `shape-readouts/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.
- The agent never invents a fact, a number, a date, a need or a reason. If my notes don't say, it leaves the line out and asks.
- It never makes a problem sound smaller for one of the two. If my notes have no problem, it asks what is going wrong and does not write a reason for me.
- It sends every fact to both unless I say otherwise.
- What a fact means for the sponsor or the team often isn't in the notes. The agent then leaves it out of the readout, and lists a suggestion under "Please confirm", after the readout. It adds it once I agree. That part is not in the format.
- It writes roles instead of names, and starts by asking for notes without names and private details, because what is pasted into an AI chat leaves the visitor's device. The guide says the same.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy for the sponsor | Open readout | The sponsor's version as plain text (R7) |
| Copy for the team | Open readout | The team's version as plain text (R7) |
| Copy as Markdown | Open readout | The whole readout, with both meanings: title as a level two heading (`##`), one line per part, such as "- **Bottom line:** Online returns work in three of five stores.", then one numbered line per fact, such as "1. **Two of five stores can't scan the new labels.** Kind: Problem. Who gets it: Both. For the sponsor: Returns in two stores take a week longer to pay back. For the team: Test the scanner update in one store first." |
| Download CSV | All readouts | One row per fact. Columns: readout, fact, kind, who gets it, for the sponsor, for the team, as of, bottom line, needed from the sponsor, what exactly, by when, why there is no problem, why only one hears about a problem, missing, readout number |
| Download backup | All readouts | The saved JSON, as a file |
| Restore backup | All readouts | Reads a backup file. Asks before replacing existing work |

- A line beside "Copy as Markdown" says "For your own notes. Holds both versions and your reasons." The CSV and the backup hold them too.
- The labels in Markdown are the CSV columns from "as of" to "why only one hears about a problem", in that order, each starting with a capital letter.
- In Markdown, what is empty is left out, but "Who gets it" is always written. Hidden parts that are filled in are written too, in all three files, so nothing typed is lost.
- In Markdown and the CSV, a fact without words says "(no words yet)", which import reads as empty.
- "Missing" in the CSV holds the status in words, and is empty when the readout is Ready.
- If the visitor's own text contains one of the labels, such as "Kind:", or ends with a period, Markdown marks it so that import reads it back as typed.
- Nothing is left out for being unfinished.
- A readout without facts gets one row in the CSV. In Markdown it says "No facts yet." under its parts, which import reads as no facts.

## Screens

Three columns as in `DESIGN.md`: tool list, "Your readouts" with a New readout button, and the editor.

- **Empty state:** the heading "Tell both the same story", then "A readout is a short update on your work. List the facts once, and get one version for your sponsor, who pays for the work or can stop it, and one for the team that does it.", a "Start your first readout" button, "See it with sample readouts", "Import readouts" and "Restore backup".
- **Editor:** title and export buttons, the callout, the reasons when they are needed, the facts, what you need, the bottom line and the date, the two versions, "Duplicate readout" and "Delete readout", the agent instructions row, the count bar.
- **Facts:** they use the shared table from the other tools, which scrolls in its own box on screens under 1280px.
- **The two versions:** side by side, the sponsor's first, each on `--panel-quiet` with a `--line` border and `--radius-item`, with its name and its copy button on top. Text is 14px. Under each other when there is no room. Long words wrap and are never cut. They differ in words and place, never in color.
- **Under 700px:** the versions are under each other, the sponsor's first. The list is the first screen. Opening a readout shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the readout open, and a new visit starts at the list.
- **Addition to `DESIGN.md`:** the two versions.
- **The rest of the site:** this is the last of the nine tools, so the home page and the tool list no longer say that anything is still to come.

## Acceptance criteria

### Readouts and facts (step 11.3)

- **AC-1 (allows)** Given no readouts, when I choose "Start your first readout", then a readout titled "Untitled readout" is created, selected and open in the editor.
- **AC-2 (allows)** Given two readouts, when I rename one, then only its title changes, in the list and in the editor.
- **AC-3 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted.
- **AC-4 (edge)** Given a renamed readout, when I clear its title, then it is "Untitled readout" again.
- **AC-5 (allows)** Given a readout, when I choose "Add a fact", then an empty row is at the end, the cursor is in its text, its kind says "Choose" and it goes to both.
- **AC-6 (allows)** Given three facts, when I give the third Place 1, then it is the first, and the cursor stays in its Place.
- **AC-7 (edge)** Given a fact with both meanings, when I change it to "Team only" and back to "Both", then both meanings are still there.
- **AC-8 (edge)** Given a fact that is "Team only" without a meaning for the sponsor, then that cell says "Not in this version".
- **AC-9 (allows)** Given rows copied from a spreadsheet with all five cells, when I paste them into "Add several at once", then each fact has all five.
- **AC-10 (edge)** Given a line with three cells, when I paste it, then its two meanings are empty. Given a line with six, then nothing is added and the message says why.
- **AC-11 (allows)** Given three lines with only words, when I paste them, then there are three facts without a kind that go to both.
- **AC-12 (refuses)** Given a paste where line 2 has the kind "Risk", when I add it, then nothing is added, the message names line 2 and the words it can be, and the paste is still in the box.
- **AC-13 (refuses)** Given a readout with 30 facts, then "Add a fact" is not available and a line says why. When I paste one more, then it is refused with the reason.
- **AC-14 (allows)** Given I have just pasted three facts, when I choose Undo, then all three are removed and nothing else changes.
- **AC-15 (refuses)** Given I have just pasted three facts, when I change or move one, then Undo is no longer offered.

### The need, the bottom line and the reasons (step 11.4)

- **AC-16 (allows)** Given a new readout, then what I need from the sponsor says "Choose", and I am not asked what exactly or by when.
- **AC-17 (allows)** Given "A decision" or "Help with something", then I am asked what exactly and by when.
- **AC-18 (allows)** Given "What exactly?" is shown, then a line under it says that the team's version says this too.
- **AC-19 (edge)** Given a decision with its words and date, when I choose "Nothing right now" and then "A decision" again, then both are still there.
- **AC-20 (allows)** Given facts that all have words and a kind, and none is a problem, then "Why there is no problem" appears. When I make one a problem, then the field is hidden, and what I typed is back when I change it back.
- **AC-21 (allows)** Given a problem that goes to the team only, then "Why only one of them hears about a problem" appears. When it goes to both, then the field is hidden.
- **AC-22 (refuses)** Given a fact that goes to the team only and is not a problem, then no reason is asked for.
- **AC-23 (edge)** Given text with a line break, when I paste it into the bottom line, then the line break is a space.
- **AC-24 (edge)** Given a bottom line of exactly 240 characters, when I type one more, then the extra character is not accepted.

### Status, callout and counts (step 11.5)

In these criteria, everything earlier in R1 is in order, unless the criterion says otherwise.

- **AC-25 (refuses)** Given a new readout, then the status is "Name the readout" and the callout goes to the title. Given a title and no facts, then it is "No facts yet".
- **AC-26 (refuses)** Given a fact without words or without a kind, then the status is "Finish the facts" and the callout names its number and goes to the field that is missing.
- **AC-27 (refuses)** Given facts without a problem and no reason, then the status is "Ask what is going wrong" and the callout goes to the reason. Given a reason, then the status moves on.
- **AC-28 (refuses)** Given facts that all go to the team only, then the status is "Give both some facts" and the callout names the sponsor.
- **AC-29 (refuses)** Given both get at least one fact, a problem goes to only one of them and there is no reason, then the status is "Tell both about the problem" and the callout says who doesn't hear about it. Given a reason, then the status moves on.
- **AC-30 (refuses)** Given a fact for both without a meaning for the sponsor or for the team, then the status is "Say what it means" and the callout goes to that cell.
- **AC-31 (edge)** Given a fact for the team only, then a missing meaning for the sponsor is not a gap.
- **AC-32 (refuses)** Given a fact whose two meanings differ only in letter case or spaces, then the status is "Say what it means", and the callout says that it says the same to both and goes to the team's cell. Given the fact goes to one of them only, then it is not a gap.
- **AC-33 (refuses)** Given no choice for what I need, or a decision without its words or its date, then the status is "Say what you need".
- **AC-34 (allows)** Given "Nothing right now", then nothing more is asked about the need.
- **AC-35 (refuses)** Given no bottom line, then the status is "Write the bottom line". Given no date after that, then it is "Say when it is from".
- **AC-36 (allows)** Given a readout with nothing missing, then the status is "Ready" and no callout is shown.
- **AC-37 (edge)** Given a bottom line that is only spaces, then it counts as empty.
- **AC-38 (allows)** Given a new readout, then the counts say 0 facts, 0 problems, 0 words for each and 5 gaps. When I choose "Nothing right now", then there are 4 gaps.
- **AC-39 (edge)** Given one fact with no words, no kind and no meanings, then it is one gap and not several.

### The two versions (step 11.6)

- **AC-40 (edge)** Given a version, when I copy it and count the words, then the number is the one in the bottom bar.
- **AC-41 (allows)** Given a Ready readout, then both versions show the same title, date and bottom line.
- **AC-42 (allows)** Given a fact for both, then the sponsor's version says what it means first and then the fact, and the team's version says the fact first and then what it means for them.
- **AC-43 (refuses)** Given a fact for the team only, then the sponsor's version has neither the fact nor its meanings. Given one for the sponsor only, then the same goes for the team's version.
- **AC-44 (refuses)** Given both reasons are filled in, then neither version shows them.
- **AC-45 (allows)** Given facts of all three kinds, with a problem last in the table, then both versions start with "Problems", then "Going well", then "Worth knowing".
- **AC-46 (edge)** Given no fact that is going well, then that heading is left out.
- **AC-47 (allows)** Given a decision with a date, then the sponsor's version asks for it above the facts, and the team's version says under the facts that it was asked for.
- **AC-48 (edge)** Given "Nothing right now", then the sponsor's version says so and the team's version says nothing about it, also when a decision was typed before.
- **AC-49 (allows)** Given help with a date, then the sponsor's version says "Help needed by" and the team's says that help was asked for.
- **AC-50 (edge)** Given a decision without a date, then neither version says "by". Given one without its words, then the copied texts have no line for it.
- **AC-51 (edge)** Given "By May 20." as the date, then both versions say "by May 20:".
- **AC-52 (edge)** Given a fact that ends with a period, one that ends with a question mark and one without either, then each ends with one mark.
- **AC-53 (edge)** Given a fact without a kind or a meaning, then it is under "No kind yet", and what is missing says "Not given yet".
- **AC-54 (allows)** Given both versions, when I change a fact, then both follow without another click.
- **AC-55 (allows)** Given a readout, when I choose "Copy for the sponsor", then the clipboard holds the sponsor's version as plain text without Markdown marks, and a confirmation appears. The same goes for the team.
- **AC-56 (refuses)** Given a readout with team-only facts, meanings for the team and both reasons, when I copy for the sponsor, then none of them is in the text. The same goes the other way around.
- **AC-57 (edge)** Given an unfinished readout, when I copy a version, then what is missing is left out with its label, and "Not given yet" and "No kind yet" are nowhere in the text.
- **AC-58 (edge)** Given an untitled readout with one good fact without a kind and one meaning without a fact, when I copy a version, then it has no title and not that meaning, and the good fact is under "Other facts".
- **AC-59 (refuses)** Given a version without a fact that has words, then its copy button is not available and a line says why.
- **AC-60 (edge)** Given a fact of 240 characters without a space, then all of it is inside both versions.

### Saving and deleting (step 11.7)

- **AC-61 (allows)** Given I have filled in a readout, when I refresh the page after one second, then everything is still there and the same readout is open.
- **AC-62 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-63 (allows)** Given a readout, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it. The same goes for a fact.
- **AC-64 (edge)** Given I have deleted a fact from a readout of 30, when I add another one, then Undo is no longer offered.
- **AC-65 (allows)** Given a readout, when I duplicate it, then "Copy of" it is at the top with everything except the two reasons, and changing the copy leaves the first as it was.
- **AC-66 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-67 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports (step 11.8)

- **AC-68 (allows)** Given a Ready readout, when I choose "Copy as Markdown", then the clipboard holds the title, every part and every fact with both meanings, and a confirmation appears.
- **AC-69 (edge)** Given an unfinished readout with hidden parts, when I copy it as Markdown, then the empty parts are left out and the hidden ones are there.
- **AC-70 (allows)** Given three readouts, one of them without facts, when I download CSV, then it has one row per fact and one for the readout without facts, and opens in Excel with the columns in the listed order.
- **AC-71 (edge)** Given text containing a comma and a double quote, when I download CSV, then that cell is intact when opened in Excel.
- **AC-72 (refuses)** Given existing readouts, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-73 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import (step 11.9)

- **AC-74 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then every readout matches the original, including hidden parts, both reasons, commas, quotes, text that starts with "=", and two facts with the same words.
- **AC-75 (edge)** Given "As of" is "May 14", "By when?" is "5/20" and a fact is "007", when I download CSV, save it in Excel and import it, then they are unchanged.
- **AC-76 (edge)** Given a readout without facts, and one with a fact without words between two others, when I export them as CSV or Markdown and import that, then both come back the same.
- **AC-77 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that readout, and adding it gives the same parts and facts in the same order.
- **AC-78 (edge)** Given a fact that contains "Kind:" and ends with a period, when I copy the readout as Markdown and import it, then it comes back unchanged.
- **AC-79 (allows)** Given a CSV with only the columns readout and fact, when I import it, then neighboring rows with the same title are one readout, and its facts go to both and have no kind.
- **AC-80 (allows)** Given a CSV with the bottom line on the first row of a readout only, when I import it, then it is one readout with that bottom line.
- **AC-81 (allows)** Given "PROBLEM", "team" and "decision" in their columns, when I import the CSV, then the fact is a problem for the team only and a decision is needed.
- **AC-82 (refuses)** Given a CSV with the kind "Risk", then that readout is left out, with the row number and the words it can be.
- **AC-83 (refuses)** Given two rows with the same readout number but another title or another bottom line, then that readout is left out with the reason.
- **AC-84 (refuses)** Given two neighboring rows with the same title, no readout number and different bottom lines, then that readout is left out with the reason.
- **AC-85 (refuses)** Given I have two readouts, when I import three more, then I have five and the first two are unchanged.
- **AC-86 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-87 (refuses)** Given a CSV with no "fact" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-88 (edge)** Given a file with one good readout and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-89 (refuses)** Given a CSV with a readout of 31 facts, or with text after the last column, then that readout is left out with the reason. Given text under a column with no heading, then the preview says that text will not be imported.
- **AC-90 (edge)** Given a CSV saved by Excel, with columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-91 (refuses)** Given pasted text with a note after the facts, when I preview it, then the note is named and is not in any field.
- **AC-92 (refuses)** Given the copied text of one version, when I paste it into Import, then nothing is added and a message says why.
- **AC-93 (refuses)** Given a CSV with a column it does not know, then the preview names it. Given a file over 1 MB, then it is refused.
- **AC-94 (refuses)** Given a pasted readout with two lines for "Bottom line", then it is left out with the reason.
- **AC-95 (allows)** Given I have just imported three readouts, when I choose Undo within 8 seconds, then all three are removed and nothing else changes.
- **AC-96 (refuses)** Given I have just imported three readouts and changed one, then Undo is no longer offered.

### Agent instructions and skill (step 11.10)

- **AC-97 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears.
- **AC-98 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-99 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready readout with no errors and at least one problem.
- **AC-100 (refuses)** Given `SKILL.md`, then it says to use roles, never to invent a fact, a number, a date, a need or a reason, never to make a problem sound smaller for one of the two, to ask what is going wrong if there is no problem, to leave a suggested meaning out of the readout and put it under "Please confirm", and to ask for notes without names.
- **AC-101 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-102 (allows)** Given the row is open, when I choose "Download skill", then I get `shape-readouts.zip`, and unzipping it on Windows and Mac gives `shape-readouts/SKILL.md`.
- **AC-103 (refuses)** Given a `SKILL.md` whose name is over 64 characters or not lowercase letters, numbers and hyphens, or whose description is empty or over 200 characters, when the tests run, then they fail.
- **AC-104 (edge)** Given the copied instructions and the downloaded skill, when I compare them, then the only difference is the settings block.

### Use (step 11.11)

- **AC-105 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button, and move a fact.
- **AC-106 (allows)** Given a screen 390px wide, when I open a readout, then the page does not scroll sideways, the facts scroll inside their own box, and both versions are in view without scrolling sideways.

### Sample readouts (step 11.13)

- **AC-107 (allows)** Given no readouts, when I choose "See it with sample readouts", then the tool opens with 14 sample readouts, some "Ready" and some not. Every status, every kind of fact and every kind of need is there, both reasons are used, and one readout has ten or more facts.
- **AC-108 (refuses)** Given I have readouts of my own, when I change or delete a sample, then my own readouts are unchanged.
- **AC-109 (allows)** Given the page with samples is open, when I choose "Go to your own readouts", then I see my own readouts as I left them.
- **AC-110 (allows)** Given I have deleted every sample, when I choose "Bring back the sample readouts", then all 14 are back.
- **AC-111 (allows)** Given the home page and the tool list, then all nine tools can be opened and none says "Coming soon".

## Out of scope

- Sending readouts to another tool, or importing another tool's files, such as KPI cards
- Any AI on the site, including rewriting the visitor's words for a group
- Sending the email or the message
- Slides, charts, pictures, and red, amber and green
- More than two groups, or other names for them
- Keeping track of what was sent, or comparing with the last readout
- Judging if a fact is true, or if a meaning is a good one
- Working on a readout together

## Where the method comes from

| Part | Source |
|---|---|
| One set of facts with a version for each group. Sponsors need risks and decisions, teams need next steps and what blocks them. A decision says who must act and by when | [ITU Online, a training company](https://www.ituonline.com/blogs/how-to-communicate-project-status-to-different-stakeholder-groups/) |
| The main point first | "Bottom line up front", from the United States Army's rules for letters (Army Regulation 25-50), as described on [Wikipedia](https://en.wikipedia.org/wiki/BLUF_(communication)). The regulation was not read while writing this |
| Asking for the problem, because people hold bad news back | "The Pitfalls of Project Status Reporting" by Keil, Smith, Iacovou and Thompson, [MIT Sloan Management Review, 2014](https://sloanreview.mit.edu/article/the-pitfalls-of-project-status-reporting). In a study of 56 software project managers that it describes, about 60% of the reports were biased, more often too bright than too dark |
| Not Ready without a problem, or when only one of the two hears about it | This tool's own point of view |
| Meaning first for the sponsor, fact first for the team | This tool's own choice, from putting the main point first for each reader |

## Decisions by the product owner

| Question | Decision |
|---|---|
| Must a readout have at least one problem, or a reason why not? | Yes. It is the question a plain status template lets you skip. The cost: a short piece of good news needs one more sentence, which only you see. Decided 2026-12-24 |
| Must a problem go to both, or have a reason why not? | Yes. Some things can't be told to everyone, so a reason is enough, and neither version shows it. Decided 2026-12-24 |
| Does the team see what you asked the sponsor for? | Yes, at the end of their version. They then know what they are waiting for. The cost: a request the team should not see can't go in this tool. Decided 2026-12-24 |
| Do both versions have the same bottom line? | Yes. Two bottom lines soon become two stories. What differs is under each fact. Decided 2026-12-24 |
| Is the copied version plain text? | Yes. It pastes the same into email, chat and documents. The cost: headings are not bold. Decided 2026-12-24 |
| Is there a limit on how long the sponsor's version is? | No. The bottom bar counts the words of both, and the guide says to look again if the sponsor's is the longer one. A limit would push people to drop a problem. Decided 2026-12-24 |
| Only a sponsor and a team, or groups you name yourself? | Only these two in the first version. More groups would need a wider table and a longer check for each fact. Decided 2026-12-24 |
| Can a version be downloaded as a slide or a picture? | Not in the first version. Text can be pasted into a slide. Decided 2026-12-24 |
| Does a duplicate keep the two private reasons? | No. A copy of last month's status should ask about this month's problems. Decided 2026-12-24 |
