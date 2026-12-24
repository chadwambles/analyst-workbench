import { test } from '@playwright/test';

// Every criterion in specs/readout-builder.md. When you write one, change test.fixme to
// test and put what it checks after the number.

// Given no readouts, when I choose "Start your first readout", then a readout titled "Untitled readout" is created, selected and open in the editor.
test.fixme('AC-1: to write', async () => {});

// Given two readouts, when I rename one, then only its title changes, in the list and in the editor.
test.fixme('AC-2: to write', async () => {});

// Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted.
test.fixme('AC-3: to write', async () => {});

// Given a renamed readout, when I clear its title, then it is "Untitled readout" again.
test.fixme('AC-4: to write', async () => {});

// Given a readout, when I choose "Add a fact", then an empty row is at the end, the cursor is in its text, its kind says "Choose" and it goes to both.
test.fixme('AC-5: to write', async () => {});

// Given three facts, when I give the third Place 1, then it is the first, and the cursor stays in its Place.
test.fixme('AC-6: to write', async () => {});

// Given a fact with both meanings, when I change it to "Team only" and back to "Both", then both meanings are still there.
test.fixme('AC-7: to write', async () => {});

// Given a fact that is "Team only" without a meaning for the sponsor, then that cell says "Not in this version".
test.fixme('AC-8: to write', async () => {});

// Given rows copied from a spreadsheet with all five cells, when I paste them into "Add several at once", then each fact has all five.
test.fixme('AC-9: to write', async () => {});

// Given a line with three cells, when I paste it, then its two meanings are empty. Given a line with six, then nothing is added and the message says why.
test.fixme('AC-10: to write', async () => {});

// Given three lines with only words, when I paste them, then there are three facts without a kind that go to both.
test.fixme('AC-11: to write', async () => {});

// Given a paste where line 2 has the kind "Risk", when I add it, then nothing is added, the message names line 2 and the words it can be, and the paste is still in the box.
test.fixme('AC-12: to write', async () => {});

// Given a readout with 30 facts, then "Add a fact" is not available and a line says why. When I paste one more, then it is refused with the reason.
test.fixme('AC-13: to write', async () => {});

// Given I have just pasted three facts, when I choose Undo, then all three are removed and nothing else changes.
test.fixme('AC-14: to write', async () => {});

// Given I have just pasted three facts, when I change or move one, then Undo is no longer offered.
test.fixme('AC-15: to write', async () => {});

// Given a new readout, then what I need from the sponsor says "Choose", and I am not asked what exactly or by when.
test.fixme('AC-16: to write', async () => {});

// Given "A decision" or "Help with something", then I am asked what exactly and by when.
test.fixme('AC-17: to write', async () => {});

// Given "What exactly?" is shown, then a line under it says that the team's version says this too.
test.fixme('AC-18: to write', async () => {});

// Given a decision with its words and date, when I choose "Nothing right now" and then "A decision" again, then both are still there.
test.fixme('AC-19: to write', async () => {});

// Given facts that all have words and a kind, and none is a problem, then "Why there is no problem" appears. When I make one a problem, then the field is hidden, and what I typed is back when I change it back.
test.fixme('AC-20: to write', async () => {});

// Given a problem that goes to the team only, then "Why only one of them hears about a problem" appears. When it goes to both, then the field is hidden.
test.fixme('AC-21: to write', async () => {});

// Given a fact that goes to the team only and is not a problem, then no reason is asked for.
test.fixme('AC-22: to write', async () => {});

// Given text with a line break, when I paste it into the bottom line, then the line break is a space.
test.fixme('AC-23: to write', async () => {});

// Given a bottom line of exactly 240 characters, when I type one more, then the extra character is not accepted.
test.fixme('AC-24: to write', async () => {});

// Given a new readout, then the status is "Name the readout" and the callout goes to the title. Given a title and no facts, then it is "No facts yet".
test.fixme('AC-25: to write', async () => {});

// Given a fact without words or without a kind, then the status is "Finish the facts" and the callout names its number and goes to the field that is missing.
test.fixme('AC-26: to write', async () => {});

// Given facts without a problem and no reason, then the status is "Ask what is going wrong" and the callout goes to the reason. Given a reason, then the status moves on.
test.fixme('AC-27: to write', async () => {});

// Given facts that all go to the team only, then the status is "Give both some facts" and the callout names the sponsor.
test.fixme('AC-28: to write', async () => {});

// Given both get at least one fact, a problem goes to only one of them and there is no reason, then the status is "Tell both about the problem" and the callout says who doesn't hear about it. Given a reason, then the status moves on.
test.fixme('AC-29: to write', async () => {});

// Given a fact for both without a meaning for the sponsor or for the team, then the status is "Say what it means" and the callout goes to that cell.
test.fixme('AC-30: to write', async () => {});

// Given a fact for the team only, then a missing meaning for the sponsor is not a gap.
test.fixme('AC-31: to write', async () => {});

// Given a fact whose two meanings differ only in letter case or spaces, then the status is "Say what it means", and the callout says that it says the same to both and goes to the team's cell. Given the fact goes to one of them only, then it is not a gap.
test.fixme('AC-32: to write', async () => {});

// Given no choice for what I need, or a decision without its words or its date, then the status is "Say what you need".
test.fixme('AC-33: to write', async () => {});

// Given "Nothing right now", then nothing more is asked about the need.
test.fixme('AC-34: to write', async () => {});

// Given no bottom line, then the status is "Write the bottom line". Given no date after that, then it is "Say when it is from".
test.fixme('AC-35: to write', async () => {});

// Given a readout with nothing missing, then the status is "Ready" and no callout is shown.
test.fixme('AC-36: to write', async () => {});

// Given a bottom line that is only spaces, then it counts as empty.
test.fixme('AC-37: to write', async () => {});

// Given a new readout, then the counts say 0 facts, 0 problems, 0 words for each and 5 gaps. When I choose "Nothing right now", then there are 4 gaps.
test.fixme('AC-38: to write', async () => {});

// Given one fact with no words, no kind and no meanings, then it is one gap and not several.
test.fixme('AC-39: to write', async () => {});

// Given a version, when I copy it and count the words, then the number is the one in the bottom bar.
test.fixme('AC-40: to write', async () => {});

// Given a Ready readout, then both versions show the same title, date and bottom line.
test.fixme('AC-41: to write', async () => {});

// Given a fact for both, then the sponsor's version says what it means first and then the fact, and the team's version says the fact first and then what it means for them.
test.fixme('AC-42: to write', async () => {});

// Given a fact for the team only, then the sponsor's version has neither the fact nor its meanings. Given one for the sponsor only, then the same goes for the team's version.
test.fixme('AC-43: to write', async () => {});

// Given both reasons are filled in, then neither version shows them.
test.fixme('AC-44: to write', async () => {});

// Given facts of all three kinds, with a problem last in the table, then both versions start with "Problems", then "Going well", then "Worth knowing".
test.fixme('AC-45: to write', async () => {});

// Given no fact that is going well, then that heading is left out.
test.fixme('AC-46: to write', async () => {});

// Given a decision with a date, then the sponsor's version asks for it above the facts, and the team's version says under the facts that it was asked for.
test.fixme('AC-47: to write', async () => {});

// Given "Nothing right now", then the sponsor's version says so and the team's version says nothing about it, also when a decision was typed before.
test.fixme('AC-48: to write', async () => {});

// Given help with a date, then the sponsor's version says "Help needed by" and the team's says that help was asked for.
test.fixme('AC-49: to write', async () => {});

// Given a decision without a date, then neither version says "by". Given one without its words, then the copied texts have no line for it.
test.fixme('AC-50: to write', async () => {});

// Given "By 20 May." as the date, then both versions say "by 20 May:".
test.fixme('AC-51: to write', async () => {});

// Given a fact that ends with a period, one that ends with a question mark and one without either, then each ends with one mark.
test.fixme('AC-52: to write', async () => {});

// Given a fact without a kind or a meaning, then it is under "No kind yet", and what is missing says "Not given yet".
test.fixme('AC-53: to write', async () => {});

// Given both versions, when I change a fact, then both follow without another click.
test.fixme('AC-54: to write', async () => {});

// Given a readout, when I choose "Copy for the sponsor", then the clipboard holds the sponsor's version as plain text without Markdown marks, and a confirmation appears. The same goes for the team.
test.fixme('AC-55: to write', async () => {});

// Given a readout with team-only facts, meanings for the team and both reasons, when I copy for the sponsor, then none of them is in the text. The same goes the other way around.
test.fixme('AC-56: to write', async () => {});

// Given an unfinished readout, when I copy a version, then what is missing is left out with its label, and "Not given yet" and "No kind yet" are nowhere in the text.
test.fixme('AC-57: to write', async () => {});

// Given an untitled readout with one good fact without a kind and one meaning without a fact, when I copy a version, then it has no title and not that meaning, and the good fact is under "Other facts".
test.fixme('AC-58: to write', async () => {});

// Given a version without a fact that has words, then its copy button is not available and a line says why.
test.fixme('AC-59: to write', async () => {});

// Given a fact of 240 characters without a space, then all of it is inside both versions.
test.fixme('AC-60: to write', async () => {});

// Given I have filled in a readout, when I refresh the page after one second, then everything is still there and the same readout is open.
test.fixme('AC-61: to write', async () => {});

// Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
test.fixme('AC-62: to write', async () => {});

// Given a readout, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it. The same goes for a fact.
test.fixme('AC-63: to write', async () => {});

// Given I have deleted a fact from a readout of 30, when I add another one, then Undo is no longer offered.
test.fixme('AC-64: to write', async () => {});

// Given a readout, when I duplicate it, then "Copy of" it is at the top with everything except the two reasons, and changing the copy leaves the first as it was.
test.fixme('AC-65: to write', async () => {});

// Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
test.fixme('AC-66: to write', async () => {});

// Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.
test.fixme('AC-67: to write', async () => {});

// Given a Ready readout, when I choose "Copy as Markdown", then the clipboard holds the title, every part and every fact with both meanings, and a confirmation appears.
test.fixme('AC-68: to write', async () => {});

// Given an unfinished readout with hidden parts, when I copy it as Markdown, then the empty parts are left out and the hidden ones are there.
test.fixme('AC-69: to write', async () => {});

// Given three readouts, one of them without facts, when I download CSV, then it has one row per fact and one for the readout without facts, and opens in Excel with the columns in the listed order.
test.fixme('AC-70: to write', async () => {});

// Given text containing a comma and a double quote, when I download CSV, then that cell is intact when opened in Excel.
test.fixme('AC-71: to write', async () => {});

// Given existing readouts, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
test.fixme('AC-72: to write', async () => {});

// Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.
test.fixme('AC-73: to write', async () => {});

// Given a CSV downloaded from this tool, when I import it into an empty tool, then every readout matches the original, including hidden parts, both reasons, commas, quotes, text that starts with "=", and two facts with the same words.
test.fixme('AC-74: to write', async () => {});

// Given "As of" is "14 May", "By when?" is "5/20" and a fact is "007", when I download CSV, save it in Excel and import it, then they are unchanged.
test.fixme('AC-75: to write', async () => {});

// Given a readout without facts, and one with a fact without words between two others, when I export them as CSV or Markdown and import that, then both come back the same.
test.fixme('AC-76: to write', async () => {});

// Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that readout, and adding it gives the same parts and facts in the same order.
test.fixme('AC-77: to write', async () => {});

// Given a fact that contains "Kind:" and ends with a period, when I copy the readout as Markdown and import it, then it comes back unchanged.
test.fixme('AC-78: to write', async () => {});

// Given a CSV with only the columns readout and fact, when I import it, then neighboring rows with the same title are one readout, and its facts go to both and have no kind.
test.fixme('AC-79: to write', async () => {});

// Given a CSV with the bottom line on the first row of a readout only, when I import it, then it is one readout with that bottom line.
test.fixme('AC-80: to write', async () => {});

// Given "PROBLEM", "team" and "decision" in their columns, when I import the CSV, then the fact is a problem for the team only and a decision is needed.
test.fixme('AC-81: to write', async () => {});

// Given a CSV with the kind "Risk", then that readout is left out, with the row number and the words it can be.
test.fixme('AC-82: to write', async () => {});

// Given two rows with the same readout number but another title or another bottom line, then that readout is left out with the reason.
test.fixme('AC-83: to write', async () => {});

// Given two neighboring rows with the same title, no readout number and different bottom lines, then that readout is left out with the reason.
test.fixme('AC-84: to write', async () => {});

// Given I have two readouts, when I import three more, then I have five and the first two are unchanged.
test.fixme('AC-85: to write', async () => {});

// Given the preview is open, when I cancel, then nothing is added.
test.fixme('AC-86: to write', async () => {});

// Given a CSV with no "fact" column, when I choose it, then nothing is added and the message names the missing column.
test.fixme('AC-87: to write', async () => {});

// Given a file with one good readout and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
test.fixme('AC-88: to write', async () => {});

// Given a CSV with a readout of 31 facts, or with text after the last column, then that readout is left out with the reason. Given text under a column with no heading, then the preview says that text will not be imported.
test.fixme('AC-89: to write', async () => {});

// Given a CSV saved by Excel, with columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
test.fixme('AC-90: to write', async () => {});

// Given pasted text with a note after the facts, when I preview it, then the note is named and is not in any field.
test.fixme('AC-91: to write', async () => {});

// Given the copied text of one version, when I paste it into Import, then nothing is added and a message says why.
test.fixme('AC-92: to write', async () => {});

// Given a CSV with a column it does not know, then the preview names it. Given a file over 1 MB, then it is refused.
test.fixme('AC-93: to write', async () => {});

// Given a pasted readout with two lines for "Bottom line", then it is left out with the reason.
test.fixme('AC-94: to write', async () => {});

// Given I have just imported three readouts, when I choose Undo within 8 seconds, then all three are removed and nothing else changes.
test.fixme('AC-95: to write', async () => {});

// Given I have just imported three readouts and changed one, then Undo is no longer offered.
test.fixme('AC-96: to write', async () => {});

// Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears.
test.fixme('AC-97: to write', async () => {});

// Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
test.fixme('AC-98: to write', async () => {});

// Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready readout with no errors and at least one problem.
test.fixme('AC-99: to write', async () => {});

// Given `SKILL.md`, then it says to use roles, never to invent a fact, a number, a date, a need or a reason, never to make a problem sound smaller for one of the two, to ask what is going wrong if there is no problem, to leave a suggested meaning out of the readout and put it under "Please confirm", and to ask for notes without names.
test.fixme('AC-100: to write', async () => {});

// Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
test.fixme('AC-101: to write', async () => {});

// Given the row is open, when I choose "Download skill", then I get `shape-readouts.zip`, and unzipping it on Windows and Mac gives `shape-readouts/SKILL.md`.
test.fixme('AC-102: to write', async () => {});

// Given a `SKILL.md` whose name is over 64 characters or not lowercase letters, numbers and hyphens, or whose description is empty or over 200 characters, when the tests run, then they fail.
test.fixme('AC-103: to write', async () => {});

// Given the copied instructions and the downloaded skill, when I compare them, then the only difference is the settings block.
test.fixme('AC-104: to write', async () => {});

// Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button, and move a fact.
test.fixme('AC-105: to write', async () => {});

// Given a screen 390px wide, when I open a readout, then the page does not scroll sideways, the facts scroll inside their own box, and both versions are in view without scrolling sideways.
test.fixme('AC-106: to write', async () => {});

// Given no readouts, when I choose "See it with sample readouts", then the tool opens with 14 sample readouts, some "Ready" and some not. Every status, every kind of fact and every kind of need is there, both reasons are used, and one readout has ten or more facts.
test.fixme('AC-107: to write', async () => {});

// Given I have readouts of my own, when I change or delete a sample, then my own readouts are unchanged.
test.fixme('AC-108: to write', async () => {});

// Given the page with samples is open, when I choose "Go to your own readouts", then I see my own readouts as I left them.
test.fixme('AC-109: to write', async () => {});

// Given I have deleted every sample, when I choose "Bring back the sample readouts", then all 14 are back.
test.fixme('AC-110: to write', async () => {});

// Given the home page and the tool list, then all nine tools can be opened and none says "Coming soon".
test.fixme('AC-111: to write', async () => {});
