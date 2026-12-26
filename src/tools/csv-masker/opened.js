// The rows of the files and the copies, only while the page is open. For each plan
// { line, table, result, code }. Never saved.
import { createMemory } from '../../lib/pageMemory.js';
import { isFilled } from '../../lib/sheet/work.js';
import { noteProblem } from './mask.js';
import { sheet } from './logic.js';

export const memory = createMemory();

// The table that is open for this plan, or null. After Undo the plan can be about
// another file.
export const tableOf = ({ file }, { line, table }) =>
  table && line === file ? table : null;

// What stands in the way of the copy, or ''. The copy belongs to the check that this
// page did. A plan can come back ready from a backup or another tab.
export function whyNoCopy(plan, opened) {
  if (sheet.status(plan) !== sheet.ready) {
    return 'You can download the copy here when the plan is ready. The next step is at the top of the page.';
  }
  if (!tableOf(plan, opened)) return 'Open the file again to make the copy.';
  if (!opened.result || opened.code !== plan.settings) {
    return 'Press "Check the copy" once more to make the copy.';
  }
  return '';
}

// The same for the note. Only the check of this page knows which values it may not
// have. A plan that never had a file has none.
export function whyNoNote(plan, opened) {
  if (sheet.status(plan) !== sheet.ready || !isFilled(plan.file)) return '';
  if (whyNoCopy(plan, opened)) return 'The note comes with the copy.';
  return noteProblem(plan, opened.result.hiddenValues);
}
