import { expect, test } from '@playwright/test';

// Every criterion in specs/process-map.md. When you write one, change test.fixme to
// test and put what it checks after the number.

const TOOL = '/tools/process-map';
const isPhone = (page) => page.viewportSize().width < 700;
const list = (page) => page.getByRole('list', { name: 'Your maps' });
const items = (page) => list(page).getByRole('button');
const field = (page, name) => page.getByRole('textbox', { name, exact: true });
const titleField = (page) => field(page, 'Map title');
const press = (page, name) =>
  page.getByRole('button', { name, exact: true }).click();

// On a phone the editor covers the list.
async function showList(page) {
  if (isPhone(page)) await press(page, 'Back to your maps');
  await expect(list(page)).toBeVisible();
}

async function newMap(page) {
  await showList(page);
  await press(page, 'New map');
  await expect(titleField(page)).toHaveValue('Untitled map');
}

async function rename(page, title) {
  await titleField(page).fill(title);
  await titleField(page).press('Enter');
}

test.beforeEach(async ({ page }) => {
  await page.goto(TOOL);
  await press(page, 'Start your first map');
  await expect(titleField(page)).toBeVisible();
});

test('AC-1: the first map is created, selected and open', async ({ page }) => {
  await expect(titleField(page)).toHaveValue('Untitled map');
  // On a phone focus lands on the editor, so its keyboard does not pop up.
  await expect(
    isPhone(page)
      ? page.getByRole('region', { name: 'Editor' })
      : titleField(page),
  ).toBeFocused();
  await showList(page);
  await expect(items(page)).toHaveText(['Untitled mapNo steps yet']);
  await expect(items(page)).toHaveAttribute('aria-current', 'true');
});

test('AC-2: renaming changes only that map', async ({ page }) => {
  await newMap(page);
  await rename(page, 'Ideas for spring');
  await expect(titleField(page)).toHaveValue('Ideas for spring');
  await showList(page);
  await expect(items(page)).toHaveText([
    'Ideas for springNo steps yet',
    'Untitled mapNo steps yet',
  ]);
});

test('AC-3: a title stops at 80 characters', async ({ page }) => {
  await titleField(page).fill('x'.repeat(80));
  await titleField(page).press('End');
  await titleField(page).pressSequentially('y');
  await expect(titleField(page)).toHaveValue('x'.repeat(80));
});

test('AC-4: clearing the title brings the first one back', async ({ page }) => {
  await rename(page, 'Ideas');
  await expect(titleField(page)).toHaveValue('Ideas');
  await rename(page, '');
  await expect(titleField(page)).toHaveValue('Untitled map');
});

// Given an open map, when I choose "Add a step", then an empty row is added at the end, the cursor is in its name, and what comes next is "The next step".
test.fixme('AC-5: to write', async () => {});

// Given a step, when I end its name with a question mark, then its "If no" says "Choose". When I take the question mark away, then it says "Not a question".
test.fixme('AC-6: to write', async () => {});

// Given a question with an "If no", when I take its question mark away, then what I chose for "If no" is still there.
test.fixme('AC-7: to write', async () => {});

// Given four steps, when I set the place of the fourth to 2, then it is second, the others keep their order, and the cursor is still in its place.
test.fixme('AC-8: to write', async () => {});

// Given a step that goes to "4. Pack the order", when I move that step to place 2, then the arrow still goes to it, now as "2. Pack the order".
test.fixme('AC-9: to write', async () => {});

// Given a step that goes to "The next step", when I move another step to the place below it, then it goes to that one.
test.fixme('AC-10: to write', async () => {});

// Given a step, when I open its "Next, or if yes", then the step itself is not offered.
test.fixme('AC-11: to write', async () => {});

// Given rows copied from a spreadsheet with Step, Who does it, Next and If no, when I paste them into "Add several at once", then each step has all four.
test.fixme('AC-12: to write', async () => {});

// Given a map with three steps, when I paste two lines and the first one goes to 2, then it goes to the fifth step of the map.
test.fixme('AC-13: to write', async () => {});

// Given a paste with a blank line between two steps, when the first goes to 2, then it goes to the second step pasted.
test.fixme('AC-14: to write', async () => {});

// Given a paste where line 2 goes to a line that is not there, when I add it, then nothing is added, the message names line 2, and the paste is still in the box.
test.fixme('AC-15: to write', async () => {});

// Given a map with 60 steps, when I paste one more, then it is refused with the reason.
test.fixme('AC-16: to write', async () => {});

// Given a map with 60 steps, then "Add a step" is not available and a line says why.
test.fixme('AC-17: to write', async () => {});

// Given I have just pasted three steps, when I choose Undo, then all three are removed and nothing else changes.
test.fixme('AC-18: to write', async () => {});

// Given I have just pasted three steps, when I change one, move one, or send another step to one, then Undo is no longer offered.
test.fixme('AC-19: to write', async () => {});

// Given no steps, then the status is "No steps yet". Given one named step, then it is "Add another step".
test.fixme('AC-20: to write', async () => {});

// Given a step without a name, then the status is "Finish the steps" and the callout names its number.
test.fixme('AC-21: to write', async () => {});

// Given a step without anyone who does it, then the status is "Say who does it" and the callout goes to that field.
test.fixme('AC-22: to write', async () => {});

// Given a question without an "If no", then the status is "Finish the questions" and the callout goes to that field.
test.fixme('AC-23: to write', async () => {});

// Given a question whose answers both go to the same step, one as "The next step" and one by its name, then the status is "Finish the questions".
test.fixme('AC-24: to write', async () => {});

// Given a question as the last step, with "The next step" for yes and "The end" for no, then the status is "Finish the questions".
test.fixme('AC-25: to write', async () => {});

// Given a step that is not a question and has an "If no", then the status is "Finish the questions".
test.fixme('AC-26: to write', async () => {});

// Given a step that goes to "The end" and nothing that goes to the step below it, then the status is "Connect every step", and the callout names the step below, says that it can also be an "If no" further up, and goes to what comes after the one above.
test.fixme('AC-27: to write', async () => {});

// Given two steps that only go to each other, then the status is "Give every path an end".
test.fixme('AC-28: to write', async () => {});

// Given step 1 goes to 2, 2 to 3, and 3 back to 2, then the callout names step 3, and when I choose "The end" there, nothing else is cut off and the status moves on.
test.fixme('AC-29: to write', async () => {});

// Given work that never ends and the step named is a question, then the callout goes to its "If no".
test.fixme('AC-30: to write', async () => {});

// Given a question whose no goes back to an earlier step and whose yes gets to the end, then going back is not a gap.
test.fixme('AC-31: to write', async () => {});

// Given nothing else is missing and no step is a question, then the status is "Ask what can go wrong" and the field for the reason is shown.
test.fixme('AC-32: to write', async () => {});

// Given that field, when I fill in why, then the status is "Ready".
test.fixme('AC-33: to write', async () => {});

// Given a reason why nothing can go wrong, when I add a question and take it out again, then the reason is still there.
test.fixme('AC-34: to write', async () => {});

// Given a map with nothing missing, then the status is "Ready" and no callout is shown.
test.fixme('AC-35: to write', async () => {});

// Given a name that is only spaces, then it counts as empty. Given a question mark with a space after it, then the step is still a question.
test.fixme('AC-36: to write', async () => {});

// Given three steps by Sales, Warehouse and Sales, one after the other, then there are two lanes and two handoffs.
test.fixme('AC-37: to write', async () => {});

// Given "Sales" and "sales " as who does two steps, then there is one lane and no handoff between them. Given "Ware house" and "Warehouse", then there are two lanes.
test.fixme('AC-38: to write', async () => {});

// Given a question whose answers both go to the same step in another lane, then that is one handoff. Given an "If no" on a step that is not a question, then it is none.
test.fixme('AC-39: to write', async () => {});

// Given a map with two steps that have gaps, when I complete one of them, then the count of gaps goes down by one.
test.fixme('AC-40: to write', async () => {});

// Given several steps that nothing leads to, then they are one gap together.
test.fixme('AC-41: to write', async () => {});

// Given three steps by two teams, then the diagram has two lanes in the order they first appear, each step is in its own lane, and each one is lower than the one before.
test.fixme('AC-42: to write', async () => {});

// Given a question, then it has two arrows that say "Yes" and "No", each to the step I chose, and its shape is not that of a step.
test.fixme('AC-43: to write', async () => {});

// Given a step that goes to "The end" and one that goes back to step 1, then the arrows go to "End" and to step 1.
test.fixme('AC-44: to write', async () => {});

// Given two steps that go to "The end", then there is one "End", in the lane of the later one. Given no step leads to the end, then there is no "End".
test.fixme('AC-45: to write', async () => {});

// Given an "If no" on a step that is not a question, then it has no arrow.
test.fixme('AC-46: to write', async () => {});

// Given no step has a name, then there is no diagram. When I name one, then it appears.
test.fixme('AC-47: to write', async () => {});

// Given maps of 2 to 60 steps with arrows forward and back, when each is drawn, then no arrow runs behind a box, no boxes overlap, and arrows share a line only when they go to the same place.
test.fixme('AC-48: to write', async () => {});

// Given a name of 120 characters without a space, then all of it is inside its box.
test.fixme('AC-49: to write', async () => {});

// Given a step without a name, one without anyone who does it, and one with nothing chosen for what comes next, then the diagram shows "Step" with its number, a lane "Nobody yet", and no arrow.
test.fixme('AC-50: to write', async () => {});

// Given a diagram, when I change what comes next, then the diagram follows without another click.
test.fixme('AC-51: to write', async () => {});

// Given I am typing in "Who does it", then the lanes stay as they are until I leave the field.
test.fixme('AC-52: to write', async () => {});

// Given a diagram with a screen reader, then it has a name with the title of the map and says that the table has the same in words.
test.fixme('AC-53: to write', async () => {});

// Given I have typed steps, when I refresh the page after one second, then they are still there and the same map is open.
test.fixme('AC-54: to write', async () => {});

// Given I am still typing in "Who does it", when I refresh the page after one second, then what I typed is still there.
test.fixme('AC-55: to write', async () => {});

// Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
test.fixme('AC-56: to write', async () => {});

// Given a map, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
test.fixme('AC-57: to write', async () => {});

// Given a map with four steps and nothing missing, where a step goes to another by name, when I delete that other step, then what comes after the first is empty and the status is "Say what comes next".
test.fixme('AC-58: to write', async () => {});

// Given a question whose "If no" goes to a step by name, when I delete that step, then the "If no" is empty and the status is "Finish the questions". When I choose Undo, then it goes there again.
test.fixme('AC-59: to write', async () => {});

// Given a step that goes to "The next step", when I delete the step below it, then it goes to the one after that.
test.fixme('AC-60: to write', async () => {});

// Given a step that another step goes to by name is deleted, when I choose Undo, then it is back in its place and the arrow goes to it again.
test.fixme('AC-61: to write', async () => {});

// Given that step is deleted and I have chosen another next step, when I choose Undo, then the step is back and my new choice is unchanged.
test.fixme('AC-62: to write', async () => {});

// Given I have just deleted a step from a map of 60, when I add another, then Undo is no longer offered.
test.fixme('AC-63: to write', async () => {});

// Given a map, when I duplicate it, then "Copy of" it is at the top with the same steps and arrows, and changing the copy leaves the first as it was.
test.fixme('AC-64: to write', async () => {});

// Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
test.fixme('AC-65: to write', async () => {});

// Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.
test.fixme('AC-66: to write', async () => {});

// Given a map, when I choose "Download picture", then I get a PNG file named after the map that shows the title and the whole diagram, also the part that was out of view.
test.fixme('AC-67: to write', async () => {});

// Given a map of 60 steps with 10 lanes, when I choose "Download picture", then the picture is whole and at most 16 million pixels.
test.fixme('AC-68: to write', async () => {});

// Given no step has a name, then "Download picture" is not available. Given the browser can't make the picture, then a message says so and nothing is lost.
test.fixme('AC-69: to write', async () => {});

// Given a downloaded picture, then the file holds no text beside the image, such as an author or a program.
test.fixme('AC-70: to write', async () => {});

// Given a map, when I choose "Copy as Markdown", then the clipboard holds the title and every step with who does it and where it goes, and a confirmation appears.
test.fixme('AC-71: to write', async () => {});

// Given three maps, when I download CSV, then it has one row per step and opens in Excel with the columns in the listed order.
test.fixme('AC-72: to write', async () => {});

// Given text containing a comma, a double quote and a line break, when I download CSV, then that cell is intact when opened in Excel.
test.fixme('AC-73: to write', async () => {});

// Given existing maps, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
test.fixme('AC-74: to write', async () => {});

// Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.
test.fixme('AC-75: to write', async () => {});

// Given a CSV downloaded from this tool, when I import it into an empty tool, then every map matches the original, including its arrows, commas, quotes, line breaks, text that starts with "=", and two steps with the same words.
test.fixme('AC-76: to write', async () => {});

// Given a step called "mar2" and a team called "DEC-1", when I download CSV, save it in Excel and import it, then they are unchanged.
test.fixme('AC-77: to write', async () => {});

// Given a map with no steps, and one with an empty step between two others and one with nothing chosen for what comes next, when I download CSV and import it, then all come back the same.
test.fixme('AC-78: to write', async () => {});

// Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that map, and adding it gives the same steps and arrows, and the reason why nothing can go wrong, also when that field was hidden.
test.fixme('AC-79: to write', async () => {});

// Given a step that contains "Who:" and ends with a period, when I copy it as Markdown and import it, then it comes back unchanged.
test.fixme('AC-80: to write', async () => {});

// Given a step that is not a question and still has an "If no", when I export it as CSV or Markdown and import it, then its "If no" comes back.
test.fixme('AC-81: to write', async () => {});

// Given a CSV with only the columns map and step, when I import it, then each step goes to the next one.
test.fixme('AC-82: to write', async () => {});

// Given a CSV with step numbers 10, 20 and 30 and a step that goes to 30, when I import it, then it goes to the third step.
test.fixme('AC-83: to write', async () => {});

// Given a step that goes to a number no step has, to a number two steps have, or to itself, then that map is left out, with the row number and the reason.
test.fixme('AC-84: to write', async () => {});

// Given a CSV with the next step "Later", then that map is left out, with the row number and the words it can be.
test.fixme('AC-85: to write', async () => {});

// Given pasted steps numbered 1, 2 and 4, then that map is left out with the reason.
test.fixme('AC-86: to write', async () => {});

// Given I have two maps, when I import three more, then I have five and the first two are unchanged.
test.fixme('AC-87: to write', async () => {});

// Given the preview is open, when I cancel, then nothing is added.
test.fixme('AC-88: to write', async () => {});

// Given a CSV with no "step" column, when I choose it, then nothing is added and the message names the missing column.
test.fixme('AC-89: to write', async () => {});

// Given a file with one good map and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
test.fixme('AC-90: to write', async () => {});

// Given two rows with the same map number but another title, or another reason why nothing can go wrong, then that map is left out with the reason.
test.fixme('AC-91: to write', async () => {});

// Given a CSV with a map of 61 steps, or with text after the last column, then that map is left out with the reason.
test.fixme('AC-92: to write', async () => {});

// Given a CSV saved by Excel, with columns in a different order, then it imports correctly.
test.fixme('AC-93: to write', async () => {});

// Given a CSV with text under a column with no heading, when I choose it, then the preview says that text will not be imported.
test.fixme('AC-94: to write', async () => {});

// Given pasted text with a note after the steps, when I preview it, then the note is named and is not in any field.
test.fixme('AC-95: to write', async () => {});

// Given I have just imported three maps, when I choose Undo within 8 seconds, then all three are removed and nothing else changes.
test.fixme('AC-96: to write', async () => {});

// Given I have just imported three maps and changed one, then Undo is no longer offered.
test.fixme('AC-97: to write', async () => {});

// Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears.
test.fixme('AC-98: to write', async () => {});

// Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
test.fixme('AC-99: to write', async () => {});

// Given the example inside `SKILL.md`, when it goes through the import code, then it gives one map with no errors and at least one question.
test.fixme('AC-100: to write', async () => {});

// Given `SKILL.md`, then it says to use roles, never to invent a step, who does it or what happens after a no, to map what happens now, to ask where the process can go another way, and to ask for notes without names.
test.fixme('AC-101: to write', async () => {});

// Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
test.fixme('AC-102: to write', async () => {});

// Given the row is open, when I choose "Download skill", then I get `map-processes.zip`, and unzipping it on Windows and Mac gives `map-processes/SKILL.md`.
test.fixme('AC-103: to write', async () => {});

// Given a `SKILL.md` whose name is over 64 characters or not lowercase letters, numbers and hyphens, or whose description is empty or over 200 characters, when the tests run, then they fail.
test.fixme('AC-104: to write', async () => {});

// Given the copied instructions and the downloaded skill, when I compare them, then the only difference is the settings block.
test.fixme('AC-105: to write', async () => {});

// Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button, move a step, and scroll the diagram.
test.fixme('AC-106: to write', async () => {});

// Given a screen 390px wide, when I open a map, then the page does not scroll sideways, and the steps and the diagram scroll inside their own boxes.
test.fixme('AC-107: to write', async () => {});

// Given no maps, when I choose "See it with sample maps", then the tool opens with 12 sample maps, some "Ready" and some not. Every status is there, everyone who does a step is a role or a team, and each diagram is drawn without an arrow behind a box.
test.fixme('AC-108: to write', async () => {});

// Given I have maps of my own, when I change or delete a sample, then my own maps are unchanged.
test.fixme('AC-109: to write', async () => {});

// Given the page with samples is open, when I choose "Go to your own maps", then I see my own maps as I left them.
test.fixme('AC-110: to write', async () => {});
