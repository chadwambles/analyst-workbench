# Spec: Story map

Tool id: `story-map`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Lays out what people do from start to finish, the steps in it, and the stories under each step, cut into releases. The tool's point of view: a first release that skips a part of the way is not a release, because nobody can get to the end. And a step without a story is a hole that someone will fall into.

## What the visitor can do

1. Create, rename, duplicate and delete maps.
2. List the activities, from the first thing people do to the last, and the steps in each.
3. Put stories under each step, and each story in a release.
4. See the whole map, and on a phone one list for each activity.
5. Move a story to another step or release, with a dropdown and no dragging.
6. See whether people can use the first release from start to finish.
7. Leave a step or an activity out on purpose, with a reason.
8. See at a glance which maps are ready and what each unready one is missing.
9. Export one map or all of them.
10. Import maps from a CSV file or pasted text.
11. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:story-map:v1`.

```
{
  "maps": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "activities": [
        { "id": "string, unique within the map", "text": "string, up to 80 characters", "keep": "string, up to 200 characters" }
      ],
      "steps": [
        { "id": "string, unique within the map", "text": "string, up to 80 characters", "activity": "the id of an activity, or empty", "keep": "string, up to 200 characters" }
      ],
      "releases": [
        { "id": "string, unique within the map", "text": "string, up to 80 characters" }
      ],
      "stories": [
        { "id": "string, unique within the map", "text": "string, up to 200 characters", "step": "the id of a step, or empty", "release": "the id of a release, or empty" }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Order in the array is display order. A map holds up to 15 activities, 60 steps, 10 releases and 200 stories.

## Rules

### R1. Status of a map

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | There are no activities | "Add an activity" |
| 2 | An activity, a step, a release or a story has no text | "Fill in every name" |
| 3 | An activity has no step, and there is no reason to leave it out | "Give every activity a step" |
| 4 | A step has no activity, or a story has no step | "Say where it goes" |
| 5 | There are no releases | "Add a release" |
| 6 | A step has no story, and there is no reason to leave it or its activity out | "Give every step a story" |
| 7 | A story has no release | "Choose a release" |
| 8 | An activity has no story in the first release (R9), and there is no reason to leave it, or each of its steps, out | "Finish the first release" |
| 9 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, the order is activities, steps, releases, stories, and then the first one counts.

### R2. Title

New maps are added at the top of the list, titled "Untitled map". A title can't be empty: clearing it gives "Untitled map" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one dark callout naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the map is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Add an activity | What is the first thing people come to do? | Add an activity |
| Fill in every name | Activity 2 has no name. What do people do there? | Go to activity 2 |
|  | Step 2 has no name. What do people do there? | Go to step 2 |
|  | Release 2 has no name. What will you call it? | Go to release 2 |
|  | Story 2 has no text. What can people do with it? | Go to story 2 |
| Give every activity a step | What do people do first in "Pay"? | Add a step |
| Say where it goes | Which activity is "Choose a time" a part of? | Go to step 2 |
|  | Which step is "Pay with a card" for? | Go to story 2 |
| Add a release | What should people get first? | Add a release |
| Give every step a story | Nothing is planned for "Choose a time". What do people need there? If it can wait, write why under "Leave it out because". | Add a story |
| Choose a release | Which release does "Pay with a card" go in? | Go to story 2 |
| Finish the first release | With "First version", people get stuck at "Pay". What is the least they need there? If it can wait, write why under "Leave it out because". | Add a story |

### R4. Counts

The bottom bar shows, for the open map: the number of activities, of steps, of stories, and how many stories are in the first release, such as "4 activities", "9 steps", "21 stories" and "8 in the first release". One is written as "1 activity", "1 step" and "1 story". A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. Activities, steps, releases and stories

| Table | Columns |
|---|---|
| Activities | "Activity" and "Leave it out because" |
| Steps | "Step", "Activity" and "Leave it out because" |
| Releases | "Release" |
| Stories | "Story", "Step" and "Release" |

- "Activity", "Step" and "Release" in the last columns are dropdowns with the rows of that table, with their numbers. A new row has "Choose". They can be emptied again.
- Each table has "Place", so a row can be moved up or down by keyboard. The order of the activities is the order in which people do them. The first release is the one at the top.
- Deleting an activity, a step or a release empties the dropdowns that pointed to it. Undo puts them back.

### R8. The callout fills in what it knows

"Add a step" for an activity adds a step with that activity chosen. "Add a story" for a step adds a story with that step chosen. "Add a story" for the first release adds one with the first release chosen, and the first step of that activity that was not left out.

### R9. The first release

The first release works from start to finish when every activity has at least one story in it, in any of its steps. An activity with a reason under "Leave it out because" is skipped, such as "People pay at the desk for now".

Steps without an activity and stories without a step or a release don't count.

### R10. The map

When there is an activity with a name, "The map" shows everything that has its place:

- **From 700px wide:** the activities next to each other, in order, each with its steps under it as columns, and a row for each release with its stories under their step. It scrolls sideways in its own box when it is wider than the page. The page itself never does.
- **Under 700px:** one list for each activity, with its steps, and under each step its stories with the name of their release. Nothing scrolls sideways.

Each story in the map is a button that goes to its row, at the dropdown for its release. There it can be moved.

- In both, a step without a story says "No story yet", or "Left out: " and the reason. An activity without a story in the first release says "Nothing in the first release", or "Left out of the first release: " and the reason.
- A story with a step and no release is in a last row, "No release yet". Stories and steps without a place are named under the map: "Not on the map yet: stories 2, 6 and step 3."

### R11. Copy map

"Copy map" copies the map as a list in Markdown: a heading for each release, and under it each activity with its steps and stories. Activities and steps without a story in that release are left out. Stories without a release come last, under "No release yet". The button is there once the map has a story.

### R12. Adding several at once

Under the tables, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R13. Sample maps

- A "See it with sample maps" button on the empty state opens `/tools/story-map/sample`: the same tool with 13 invented maps, some ready and some with something missing.
- A line at the top of that page says "These are sample maps. Change anything you like. Your own maps are kept separately.", with a "Go to your own maps" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's maps.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample maps" puts them all back.

## Import

### R14. Import

- An "Import maps" button sits in the items column and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a map already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each map found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 maps" (the real number).
- CSV: column names may be in any order and any letter case. Required column: map. Ignored, because the tool works them out: missing.
- Rows with the same "map number" belong together. Without that column, neighboring rows with the same title become one map.
- Rows without an activity, a step, a release or a story give an empty map.
- "part of activity", "part of step" and "in release" are the number, or the number and the name, such as "2. Pay", or only the name when one row has it. When the number and the name don't fit together, the name counts. Otherwise the map is not imported, and the message names the row.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new map. Code block marks around the text are ignored. Text that is not part of a map is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That map is listed as not imported, with the part that is too long. So is one with more stories than fit.
- Imported maps get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported map is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R15. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to build a story map the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a story map." | Downloads `build-story-map.zip` |

- Both come from one file, `src/tools/story-map/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `build-story-map/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open map | The layout below |
| Download CSV | All maps | `story-maps.csv`. One row for each activity, then for each step, each release and each story, and one for a map without any. Columns: map, row, activity, leave it out because, step, part of activity, release, story, part of step, in release, missing, map number |
| Download backup | All maps | The saved JSON, as a file |
| Restore backup | All maps | Reads a backup file. Asks before replacing existing work |

"row" is such as "activity 1", "step 1", "release 1" and "story 1". "missing" is the status of the map, or empty when it is Ready.

```
## Book a class at the gym

### Activities

| Activity | Leave it out because |
| --- | --- |
| Find a class |  |
| Book it |  |
| Pay | People pay at the desk for now |

### Steps

| Step | Part of activity | Leave it out because |
| --- | --- | --- |
| See the class schedule | 1. Find a class |  |
| Choose a time | 2. Book it |  |
| Pay with a card | 3. Pay |  |

### Releases

| Release |
| --- |
| First version |
| Summer |

### Stories

| Story | Part of step | In release |
| --- | --- | --- |
| See every class with its time | 1. See the class schedule | 1. First version |
| Show only yoga | 1. See the class schedule | 2. Summer |
| Take an open spot | 2. Choose a time | 1. First version |
| Pay in the app | 3. Pay with a card | 2. Summer |
```

An unfinished map exports too. Empty cells stay empty. An empty one says "No stories yet."

## Screens

Three columns as in `DESIGN.md`: tool list, "Your maps" with a New map button, and the editor.

- **Empty state:** "What do people do with your product, from start to finish?", then "List the big things people do, the steps in each one, and the user stories for each step. Then split them into releases. The tool shows whether the first release works from start to finish.", with "Start your first map", "See it with sample maps", "Import maps" and "Restore backup".
- **Editor:** title and exports, the callout when something is missing, "The map", then the activities, the steps, the releases and the stories, each with its button to add one and "Add several at once", then "Duplicate map", "Delete map" and the agent instructions.
- **Under 700px:** the list is the first screen. Opening a map shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the map open, and a new visit starts at the list.

## Acceptance criteria

### Maps

- **AC-1 (allows)** Given no maps, when I choose "Start your first map", then a new map called "Untitled map" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a map, when I choose "New map", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a map, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a map, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled map" again.
- **AC-6 (allows)** Given a map, when I choose "Add a story", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a map with three stories, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a map with 200 stories, then no more can be added, and the tool says so.

### Activities, steps and releases

- **AC-11 (allows)** Given a map, when I choose "Add an activity", then a new row is at the end of the activities, ready to type in.
- **AC-12 (refuses)** Given an activity without a step, then the status is "Give every activity a step". When I choose "Add a step" in the callout, then the new step has that activity.
- **AC-13 (allows)** Given a step with stories, when I delete it, then "Step" is empty in those stories, and Undo brings back both.
- **AC-14 (refuses)** Given a step without a story, then the status is "Give every step a story". Given a reason under "Leave it out because", then it is not.

### Stories

- **AC-15 (refuses)** Given a story without a step, then the status is "Say where it goes". Given a step and no release, then it is "Choose a release".
- **AC-16 (allows)** Given a story, when I choose another release with only the keyboard, then the map shows it there.
- **AC-17 (allows)** Given three stories, when I give the third the place 1, then it is at the top, and before the others in the map.

### The first release

- **AC-18 (refuses)** Given an activity without a story in the first release, then the status is "Finish the first release" and the callout names the release and the activity.
- **AC-19 (allows)** Given that callout, when I choose "Add a story", then the new story has the first release and the first step of that activity that was not left out.
- **AC-20 (allows)** Given a reason under "Leave it out because" of that activity, then the status is "Ready", no callout shows, and the map says why.
- **AC-21 (edge)** Given another release is moved to the top, then that is the first release from then on.

### The map

- **AC-22 (allows)** Given activities, steps, releases and stories at 1280px, then each story is under its step and in the row of its release.
- **AC-23 (allows)** Given the same map at 390px, then it is one list for each activity, and nothing scrolls sideways.
- **AC-24 (allows)** Given a story in the map, when I press it, then the focus is on its release in the table.
- **AC-25 (allows)** Given a story without a step, then a line under the map names it with its number.
- **AC-26 (allows)** Given a map, when I choose "Copy map", then the clipboard holds a list with a heading for each release.

### Saving

- **AC-27 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same map is open.
- **AC-28 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-29 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-30 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-31 (allows)** Given a Ready map, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-32 (allows)** Given maps with and without stories, when I download CSV, then it has the columns in the listed order, one row for each story, and one row for a map without any.
- **AC-33 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-34 (refuses)** Given existing maps, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-35 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-36 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two maps with the same title.
- **AC-37 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that map, and adding it gives the same work.
- **AC-38 (refuses)** Given I have two maps, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-39 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-40 (refuses)** Given a CSV with no "map" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-41 (edge)** Given a file with one good map and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-42 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-43 (refuses)** Given a CSV with text after the last column, then that map is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-44 (refuses)** Given pasted text with a note after the stories, when I preview it, then the note is named and is not in any field.
- **AC-45 (refuses)** Given I have just imported three maps and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-46 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-47 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-48 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready map with no errors.
- **AC-49 (refuses)** Given `SKILL.md`, then it says never to make up an activity or a story, to ask for the least people need for each activity in the first release, and to keep the order in which people do things, and to ask for notes without names.
- **AC-50 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-51 (allows)** Given the row is open, when I choose "Download skill", then I get `build-story-map.zip`, which holds only `build-story-map/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-52 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-53 (allows)** Given only a keyboard, then I can make a map, copy it, delete it and bring it back.
- **AC-54 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a map, then the page does not scroll sideways.

### Sample maps

- **AC-55 (allows)** Given no maps, when I choose "See it with sample maps", then the tool opens with 13 sample maps, some "Ready" and some not, and every status is there.
- **AC-56 (refuses)** Given I have maps of my own, when I change or delete a sample, then my own maps are unchanged, and "Go to your own maps" shows them.

## Out of scope

- Sending maps to another tool, or importing another tool's files
- Any AI on the site
- Dragging stories
- Points, sizes and dates
- Writing the story in full. The user story writer does that
- Knowing whether a story is small enough

## Decisions to confirm

Chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| How is a story moved? | With the dropdowns for its step and its release, and with "Place". It works the same with a mouse, by keyboard and on a phone |
| When does a first release work from start to finish? | When every activity has a story in it. Every step would be too strict, because some steps can wait |
| Can an activity or a step be left out? | Yes, with a reason. People can pay at the desk for a while |
| Where do stories go that have no release? | Each needs one. Make a release called "Later" for the rest |
| Is there one status for a missing name? | Yes, for all four tables. The callout says which one it is |
| What does a story have? | One line of text. Its checks belong in the user story writer |
| Do later releases have to work from start to finish? | No. They add to the first one |
