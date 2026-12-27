# Spec: Stakeholder map

Tool id: `stakeholder-map`
Status: approved 2026-12-23

## Purpose

Help someone see who matters to a piece of work, and find out what those people really think. The tool's point of view: what you think about a person is a belief until you have checked it. So a map is not ready until every person with high influence has a belief written down and a way to test it, and until someone has asked who has to live with the change but has no say in it.

## What the visitor can do

1. Create, rename, duplicate and delete maps. One map is one piece of work and the people it touches.
2. List the people, one at a time or by pasting several at once.
3. Say how much influence and how much interest each one has, and see them in four groups.
4. Write down what they believe about a person, how they will test it, and what they found.
5. Export one map or all of them, or copy only the groups to share.
6. Import maps from a CSV file or pasted text.
7. Copy instructions, or download a skill, that lets their own AI agent map stakeholders the same way.

## Data

Saved under the key `aw:stakeholder-map:v1`.

```
{
  "maps": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "nobodyReason": "string, up to 240",
      "people": [
        {
          "id": "string, unique",
          "name": "string, up to 120",
          "influence": "high, low or empty",
          "interest": "high, low or empty",
          "belief": "string, up to 240",
          "test": "string, up to 240",
          "result": "held, wrong, unclear or empty",
          "found": "string, up to 240"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

An empty result means "Not tested yet". The groups, the gaps and the status are worked out and never saved.

## Rules

### R1. Status of a map

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | No people | "No people yet" |
| 2 | A person has no name | "Finish the people" |
| 3 | Only one person | "Add another person" |
| 4 | A person has no influence or no interest | "Place every person" |
| 5 | Nobody is in "Keep informed", and no reason is given (R4) | "Ask who has no say" |
| 6 | A person with high influence has no belief, or anyone has a test, a result or something found but no belief | "Say what you believe" |
| 7 | A person has a belief but no test | "Say how to test it" |
| 8 | A person has a result but nothing found, or something found but no result | "Finish the results" |
| 9 | Otherwise | "Ready" |

Text that is only spaces counts as empty. A map can be Ready before anything is tested. Ready means that the visitor knows what to find out, not that they have found it out.

### R2. Title

New maps are added at the top of the list, titled "Untitled map", and keep that title until the visitor changes it. Clearing the title brings it back. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The people

| Column | What the visitor gives |
|---|---|
| Person | A role or a group, such as "Front desk manager" or "Night shift" |
| Influence | High or Low. "Can they stop this, or make it happen?" |
| Interest | High or Low. "How much do they care, or how much does it change for them?" |
| What you believe | One belief about them, such as "The new system will slow the team down" |
| How to test it | What would show that it is wrong, such as "Watch two morning shifts" |
| Result | Not tested yet, Held up, Was wrong or Can't tell yet |
| What you found | What showed it, such as "Check-in took four minutes longer" |

- Two lines above the table say: "Influence: can they stop this, or make it happen? Interest: how much do they care, or how much does it change for them?" and "Write a role, not a name, and nothing you would not say to them. Notes like these get passed on."
- Someone in the middle is High if the visitor would regret leaving them out. The guide says so.
- Influence and interest start empty, and then say "Choose". The tool never guesses them.
- Each person has one belief: the one that would hurt most if it were wrong. A person with low influence does not need one.
- If the visitor knows nothing about someone, that is a belief too, and one that can be tested: "They have not heard about this yet". The guide says so.
- "Can't tell yet" is for a test that settled nothing. A belief that is only partly right was wrong, and what was right about it goes under "What you found".
- The result belongs to the belief. If the visitor changes a belief that has a result and leaves the field, the result stays, and a message under the people says "The result for Head of finance is about what you believed before." It has two buttons and stays until one of them is chosen, the result is changed or emptied, or the belief is put back. "Clear the result" empties the result and what was found, keeps the test, and shows "Cleared. Undo" for 8 seconds. "Keep the result" only closes the message, for someone who fixed a typing mistake. Nothing is cleared without asking.
- The tool does not judge the words. It only sees if they are there.

### R4. The map

A grid under the people, worked out from influence and interest. Nothing is dragged. To move someone, the visitor changes their influence or interest.

| Group | Who | Line in the grid |
|---|---|---|
| Manage closely | High influence, high interest | "Decide with them, and talk often." |
| Keep satisfied | High influence, low interest | "Keep it short, and ask before anything that touches them." |
| Keep informed | Low influence, high interest | "Tell them early, and ask what you have missed." |
| Monitor | Low influence, low interest | "Check now and then if anything has changed." |

- High influence is the top row and high interest is the right column. The edges say so in words.
- Inside a group, people are in the order of the list. An empty group says "Nobody".
- Under the name of someone with a belief is its result: "Not tested yet", "Held up", "Was wrong" or "Can't tell yet". People without a belief have only their name.
- People without an influence or an interest are under the grid, after "Not placed yet:", with only their names.
- Someone without a name is called by their place in the list, such as "Person 3".
- The grid is shown once at least one person has a name.
- Nearly every change touches someone who can't stop it. They are the people most often forgotten, so an empty "Keep informed" is a question and not an answer. Once there are two people or more, everyone is placed and nobody is in that group, a "Why nobody to keep informed" field appears above the people. With a reason in it, the map can be Ready. The reason is kept if someone is added to the group, but the field is then hidden.

### R5. Adding people

- "Add a person" adds an empty row to the end of the list and puts the cursor in their name.
- "Add several at once" opens a box to paste into, one person on each line. They go to the end of the list.
- A line copied from a spreadsheet can have the cells of the table, in the order of the columns on screen. A line with one cell is only a name.
- The cells accept what Import accepts (R11).
- A map holds 200 people at most. A paste that would make more is refused, and at 200 "Add a person" is not available, with a line that says why.
- If any line can't be used, nothing is added and a message names the line and the reason. What was pasted stays in the box.
- "Undo" removes all the added people for 8 seconds. Undo goes away as soon as one of them is changed, so typed work is never lost.

### R6. The callout

The editor shows one callout, in the bottom bar, naming the single most important thing missing, in the order of R1, for the first person who has it. When the map is Ready the callout is not shown.

| Status | Example | Button |
|---|---|---|
| No people yet | "Who can stop this, and who has to live with it?" | "Add a person" |
| Finish the people | "Person 3 has no name yet." | "Go to person 3" |
| Add another person | "One person is not a map yet. Who else does this touch?" | "Add a person" |
| Place every person | "Can Front desk manager stop this, or make it happen?" or "How much does Front desk manager care, or how much does it change for them?" | "Go to Front desk manager" |
| Ask who has no say | "Who has to live with this, but can't stop it? Add them. If there is nobody, say why." | "Go to the reason" |
| Say what you believe | "What do you believe about Head of finance?" | "Go to Head of finance" |
| Say how to test it | "What would show that you are wrong about Head of finance?" | "Go to Head of finance" |
| Finish the results | "What showed you the result for Head of finance?" or "Did your belief about Head of finance hold up?" | "Go to Head of finance" |

Each button puts the cursor in the field to change. If both influence and interest are missing, influence comes first. "Go to the reason" goes to "Why nobody to keep informed".

### R7. Counts

The bottom bar shows, for the open map: people, beliefs, how many are tested, and gaps.

- A belief is tested when its result is "Held up" or "Was wrong".
- A gap is a person with at least one of the problems in rows 2, 4, 6, 7 and 8 of R1, plus one if there is only one person, and one if the "Why nobody to keep informed" field is shown and empty.

### R8. Deleting

Deleting a person or a map takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the latest delete, paste, import or cleared result can be undone. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing. Undo of a deleted person goes away if the map has filled up to 200 people.

### R9. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.
- A refresh ends any Undo. Loading the newer work from another tab ends the Undo of a paste or an import.

### R10. Sample maps

- A "See it with sample maps" button on the empty state opens `/tools/stakeholder-map/sample`: the same tool with 12 invented maps, some ready and some with something missing. Every status, every group and every result is there, and at least one map has ten or more people.
- A line at the top of that page says "These are sample maps. Change anything you like. Your own maps are kept separately.", with a "Go to your own maps" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's maps.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample maps" puts them all back.

## Import

### R11. Import

- An "Import maps" button sits in the menu above the items and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a map already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each map found, its number of people, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 maps" (the real number).
- The preview names any column it does not recognize. It also says so when there is text under a column with no heading.
- CSV: column names may be in any order and any letter case. Required columns: map, person. Ignored, because the tool works them out: group, missing.
- Rows with the same map number become one map. The column is optional on import. Without it, neighboring rows with the same map title become one.
- Influence and interest accept "High" and "Low". Result accepts "Not tested yet", "Held up", "Was wrong" and "Can't tell yet". All in any letter case. An empty influence or interest is one that is not given yet, and an empty result is "Not tested yet".
- A person who says "(no name yet)" is one without a name. A row where the person and everything about them are empty is a map with no people.
- Text a spreadsheet could run as a formula, or change, such as a date or the words "true" and "false" on their own, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: each heading starts a map. A line under it can say why there is nobody to keep informed, and each point after that is a person. The table of the groups is skipped, because the tool works it out. Code block marks around the text are ignored. Any other text under a heading is named, never put into a field.
- Text over the length limits in "Data" is never cut without saying so. That map is listed as not imported, with the part that is too long.
- A map with any problem is left out as a whole, with the reason. Problems are an influence, an interest or a result that is not one of the words above, such as "Medium", text after the last column, more than 200 people, and rows with the same map number that differ in title or in "why nobody to keep informed". The others can still be added.
- Imported maps get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. Undo goes away as soon as one of the imported maps is changed, so typed work is never lost.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R12. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to map stakeholders the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a stakeholder map." | Downloads `map-stakeholders.zip` |

- Both come from one file, `src/tools/stakeholder-map/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `map-stakeholders/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.
- The agent never invents a person or a belief. A belief is mine, from what I wrote or said. If one is missing, it asks. It can suggest a way to test one, and lists that under "Please confirm".
- An influence or interest it worked out from the wording goes under "Please confirm". If the wording says nothing, it leaves it out and asks.
- The agent never fills in a result that I did not give.
- It writes about people the way I could show them: roles instead of names, what they do and need at work, and nothing about their character, health or private life. If my notes have something like that, it leaves it out and says so.
- It starts by asking for notes without names and private details, because what is pasted into an AI chat leaves the visitor's device. The guide says the same.
- It always asks who has to live with the change but can't stop it, if nobody like that is in my notes.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open map | Title as a level two heading (`##`), then "Why nobody to keep informed:" if it is filled in, also when the field is hidden, then one line per person, such as "- **Front desk manager.** Influence: High. Interest: High. Belief: The new system will slow the team down. Test: Watch two morning shifts. Result: Held up. Found: Check-in took four minutes longer.", then a table of Group and Person |
| Copy the map | Open map | The table of groups to share: Group, Person and What to do. Without beliefs, tests or results |
| Download CSV | All maps | One row per person. Columns: map, person, influence, interest, belief, test, result, found, why nobody to keep informed, group, missing, map number |
| Download backup | All maps | The saved JSON, as a file |
| Restore backup | All maps | Reads a backup file. Asks before replacing existing work |

- "Copy the map" is for the visitor's own team. It still says who has little influence, so it is not for the people on it. A line beside the button says "For your team. Leaves out what you believe about people. The other exports include it."
- "Copy the map" lists the groups in the order of R4, then people who are not placed, whose group says "Not placed yet". Empty groups are left out. Text that a spreadsheet could run as a formula, or change, has an apostrophe in front.
- In Markdown, anything that is empty is left out, also "Not tested yet". The table lists the groups in the same order.
- In Markdown and the CSV, a person without a name says "(no name yet)", which import reads as empty.
- If the visitor's own text contains one of the labels, such as "Test:", or ends with a period, Markdown marks it so that import reads it back as typed. The same goes for a | in the table.
- Nothing is left out for being unfinished.
- A map without people gets one row in the CSV.

## Screens

Two parts as in `DESIGN.md`: a sidebar with the tool list and "Your maps" with a New map button, and the editor.

- **Empty state:** the heading "Find out what people really think", then "Stakeholders are the people your work touches. Place them by influence and interest, and write down what you believe about them and how to check it.", a "Start your first map" button, "See it with sample maps", "Import maps" and "Restore backup".
- **Editor:** title, with "Export" and a menu with "Duplicate map" and "Delete map" beside it, then "Why nobody to keep informed" when it is needed, the people, the map with "Copy the map", then the agent instructions row. The callout and the counts are in the bottom bar.
- **People:** they use the shared table from the other tools. What has no room in a row waits until the row is unfolded.
- **The map:** a grid of two by two, without color to tell the groups apart. Each group is a list with a heading, so a screen reader hears it in the order of R4.
- **Under 700px:** the four groups are under each other, in the order of R4, and each says its influence and interest in words. The list of maps is the first screen. Opening a map shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the map open, and a new visit starts at the list.
- **Addition to `DESIGN.md`:** the grid of four groups.

## Acceptance criteria

### Maps (step 8.3)

- **AC-1 (allows)** Given no maps, when I choose "Start your first map", then a map titled "Untitled map" is created, selected and open in the editor.
- **AC-2 (allows)** Given two maps, when I rename one, then only its title changes, in the list and in the editor.
- **AC-3 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted.
- **AC-4 (edge)** Given a renamed map, when I clear its title, then it is "Untitled map" again.

### People (step 8.4)

- **AC-5 (allows)** Given an open map, when I choose "Add a person", then an empty row is added at the end, the cursor is in its name, and influence and interest say "Choose".
- **AC-6 (allows)** Given rows copied from a spreadsheet in the order on screen, when I paste them into "Add several at once", then each person has their influence, interest, belief, test, result and what was found.
- **AC-7 (refuses)** Given a paste where line 2 has the influence "Medium", when I add it, then nothing is added, the message names line 2, and the paste is still in the box.
- **AC-8 (edge)** Given a map with 200 people, when I paste one more, then it is refused with the reason.
- **AC-9 (refuses)** Given a map with 200 people, then "Add a person" is not available and a line says why.
- **AC-10 (allows)** Given I have just pasted three people, when I choose Undo, then all three are removed and nothing else changes.
- **AC-11 (refuses)** Given I have just pasted three people and changed one, then Undo is no longer offered.

### The map, status and counts (step 8.5)

- **AC-12 (allows)** Given four people with each combination of influence and interest, then each one is in the group of R4.
- **AC-13 (allows)** Given a person in "Monitor", when I change their influence to High, then they are in "Keep satisfied", and the order of the list is the same.
- **AC-14 (edge)** Given a person with an influence but no interest, then they are under the grid after "Not placed yet:", and in none of the groups.
- **AC-15 (allows)** Given a person with a belief, when I set the result to "Was wrong", then the grid says so under their name.
- **AC-16 (edge)** Given a group without people, then it says "Nobody".
- **AC-17 (refuses)** Given no people, then the status is "No people yet". Given one named person, then it is "Add another person".
- **AC-18 (refuses)** Given a person without a name, then the status is "Finish the people" and the callout names their place in the list.
- **AC-19 (refuses)** Given a person without an interest, then the status is "Place every person" and the callout goes to that field.
- **AC-20 (refuses)** Given everyone is placed and nobody is in "Keep informed", then the status is "Ask who has no say" and the field for the reason is shown.
- **AC-21 (allows)** Given nobody is in "Keep informed" and nothing else is missing, when I fill in why, then the status is "Ready".
- **AC-22 (edge)** Given a reason for nobody to keep informed, when I add someone to that group and take them out again, then the reason is still there.
- **AC-23 (refuses)** Given a person with high influence and no belief, then the status is "Say what you believe", for "Manage closely" and for "Keep satisfied".
- **AC-24 (allows)** Given a person with low influence and no belief, test, result or finding, then nothing is missing for them.
- **AC-25 (refuses)** Given a person with low influence who has a test but no belief, then the status is "Say what you believe".
- **AC-26 (refuses)** Given a belief without a test, also for a person with low influence, then the status is "Say how to test it".
- **AC-27 (refuses)** Given a result without what was found, or the other way around, for each of the three results, then the status is "Finish the results" and the callout goes to the empty one.
- **AC-28 (allows)** Given a map with nothing missing and nothing tested, then the status is "Ready" and no callout is shown.
- **AC-29 (edge)** Given a belief that is only spaces, then it counts as empty.
- **AC-30 (allows)** Given a map with two beliefs, when I give one a result, then the count of tested beliefs goes up by one and the count of beliefs stays the same.
- **AC-31 (edge)** Given a belief with the result "Can't tell yet" and what was found, then nothing is missing for that person, and it does not count as tested.
- **AC-32 (allows)** Given a map with two people who have gaps, when I complete one of them, then the count of gaps goes down by one.
- **AC-33 (edge)** Given two people who are not placed, then there are two gaps, and the question about who has no say is not one of them.
- **AC-34 (edge)** Given a person without an influence and an interest, then the callout asks about influence first.
- **AC-35 (refuses)** Given a belief with a result, when I change the belief, then the result is still there and a message offers to clear it.
- **AC-36 (allows)** Given that message, when I choose "Clear the result" and then Undo, then the result and what was found are back.
- **AC-37 (allows)** Given that message, when I choose "Keep the result", then the message is gone, and the result and what was found are unchanged.

### Saving and deleting (step 8.6)

- **AC-38 (allows)** Given I have typed people and beliefs, when I refresh the page after one second, then they are still there and the same map is open.
- **AC-39 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-40 (allows)** Given a map, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-41 (allows)** Given a person between two others, when I delete them and choose Undo, then they return between them with everything about them.
- **AC-42 (allows)** Given a map, when I duplicate it, then "Copy of" it is at the top with the same people, and changing the copy leaves the first as it was.
- **AC-43 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-44 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports (step 8.7)

- **AC-45 (allows)** Given a map, when I choose "Copy as Markdown", then the clipboard holds the title, every person with everything about them, and the groups, and a confirmation appears.
- **AC-46 (refuses)** Given people with beliefs, tests, results and findings, when I choose "Copy the map", then the clipboard holds the groups, the people and what to do, and none of those.
- **AC-47 (edge)** Given people who are not placed or have no name, and an empty group, when I choose "Copy the map", then those people are in it, last or by their place in the list, and the empty group is not.
- **AC-48 (allows)** Given a map, when I choose "Copy the map" and paste into Excel, then every row and column is in its own cell.
- **AC-49 (allows)** Given three maps, when I download CSV, then it has one row per person and opens in Excel with the columns in the listed order.
- **AC-50 (edge)** Given text containing a comma, a double quote and a line break, when I download CSV, then that cell is intact when opened in Excel.
- **AC-51 (refuses)** Given existing maps, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-52 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import (step 8.8)

- **AC-53 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then every map matches the original, including commas, quotes, line breaks, text that starts with "=", and two maps with the same words.
- **AC-54 (edge)** Given a person called "mar2" and a finding "DEC-1", when I download CSV, save it in Excel and import it, then they are unchanged.
- **AC-55 (edge)** Given a map with no people, and one with an empty person between two others, when I download CSV and import it, then both come back the same.
- **AC-56 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that map, and adding it gives the same people with everything about them, and the reason for nobody to keep informed, also when that field was hidden.
- **AC-57 (edge)** Given a belief that contains "Test:" and ends with a period, when I copy it as Markdown and import it, then it comes back unchanged.
- **AC-58 (refuses)** Given I have two maps, when I import three more, then I have five and the first two are unchanged.
- **AC-59 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-60 (refuses)** Given a CSV with no "person" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-61 (edge)** Given a file with one good map and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-62 (refuses)** Given a CSV with the interest "Medium", then that map is left out, with the row number and the words it can be.
- **AC-63 (refuses)** Given two rows with the same map number but another title, or another reason for nobody to keep informed, then that map is left out with the reason.
- **AC-64 (refuses)** Given a CSV with a map of 201 people, or with text after the last column, then that map is left out with the reason.
- **AC-65 (edge)** Given a CSV saved by Excel, with columns in a different order, then it imports correctly.
- **AC-66 (refuses)** Given a CSV with text under a column with no heading, when I choose it, then the preview says that text will not be imported.
- **AC-67 (refuses)** Given pasted text with a note after the people, when I preview it, then the note is named and is not in any field.
- **AC-68 (allows)** Given I have just imported three maps, when I choose Undo within 8 seconds, then all three are removed and nothing else changes.
- **AC-69 (refuses)** Given I have just imported three maps and changed one, then Undo is no longer offered.

### Agent instructions and skill (step 8.9)

- **AC-70 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears.
- **AC-71 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-72 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one map with no errors, and its groups are the ones the example shows.
- **AC-73 (refuses)** Given `SKILL.md`, then it says to use roles, to leave out character, health and private life, never to invent a person, a belief or a result, and to ask for notes without names.
- **AC-74 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-75 (allows)** Given the row is open, when I choose "Download skill", then I get `map-stakeholders.zip`, and unzipping it on Windows and Mac gives `map-stakeholders/SKILL.md`.
- **AC-76 (refuses)** Given a `SKILL.md` whose name is over 64 characters or not lowercase letters, numbers and hyphens, or whose description is empty or over 200 characters, when the tests run, then they fail.
- **AC-77 (edge)** Given the copied instructions and the downloaded skill, when I compare them, then the only difference is the settings block.

### Use (step 8.10)

- **AC-78 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-79 (allows)** Given a screen 390px wide, when I open a map, then the page and the people do not scroll sideways, and the four groups are under each other.

### Sample maps (step 8.12)

- **AC-80 (allows)** Given no maps, when I choose "See it with sample maps", then the tool opens with 12 sample maps, some "Ready" and some not. Every status, every group and every result is there, and every person is a role or a group.
- **AC-81 (refuses)** Given I have maps of my own, when I change or delete a sample, then my own maps are unchanged.
- **AC-82 (allows)** Given the page with samples is open, when I choose "Go to your own maps", then I see my own maps as I left them.

## Out of scope

- Sending maps to another tool, or importing another tool's files
- Any AI on the site, including suggesting people or beliefs
- Dragging people around the grid
- A scale with more steps than High and Low
- Several beliefs about one person
- A picture of the map
- Contact details, reminders and a plan of who to talk to when
- Working on a map together

## Where the method comes from

| Part | Source |
|---|---|
| Influence and interest, and the four groups | Usually credited to Aubrey Mendelow, and often called the power and interest grid. Described by the [Open University](https://www.open.edu/openlearn/digital-computing/successful-it-systems/content-section-4.4) and on [Wikipedia](https://en.wikipedia.org/wiki/Stakeholder_analysis). The original paper was not read while writing this |
| Beliefs and tests | This tool's own point of view. No source for it was found |

## Decisions by the product owner

| Question | Decision |
|---|---|
| High and Low, or a scale such as 1 to 5? | High and Low. The four groups need no more than that. Someone in the middle is High if you would regret leaving them out. Decided 2026-12-23 |
| One belief about each person, or several? | One: the one that would hurt most if it were wrong. It keeps this to one table and makes the visitor choose. Decided 2026-12-23 |
| Who needs a belief before a map is Ready? | Everyone with high influence. For the others it is optional. That includes "Keep informed", where the tool makes sure they are on the map at all. Decided 2026-12-23 |
| Does an empty "Keep informed" stop a map from being Ready? | Yes, until the visitor says why. The people who can't stop a change are the ones most often forgotten. Decided 2026-12-23 |
| What if a test settles nothing? | A fourth result, "Can't tell yet". Without it, people would have to claim an answer they don't have. Decided 2026-12-23 |
| What happens to a result when the belief is changed? | It stays, and a message offers to clear it or keep it. Clearing it without asking could lose work, and saying nothing would leave a result on a belief that was never tested. Decided 2026-12-23 |
| Does interest mean caring about the work, or being affected by it? | Either one. A sponsor who follows every step and a team whose day changes both need to hear from you. Decided 2026-12-23 |
| Does a map need test results to be Ready? | No. Ready means you know what to find out. The counts show how much is tested. Decided 2026-12-23 |
| Should there be a picture of the map to download? | Not yet. "Copy the map" gives a table. The process map is next and can't do without pictures, so build it there and then add it here. Decided 2026-12-23 |
| Should the tool stop people from typing names? | No. It can't tell a name from a role. It asks for roles above the people, warns beside the exports that they include beliefs, and the agent asks for notes without names. Decided 2026-12-23 |
