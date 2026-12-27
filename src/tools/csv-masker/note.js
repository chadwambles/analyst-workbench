// R13 in specs/csv-masker.md: what to send along with the copy.
import { isFilled } from '../../lib/sheet/work.js';
import { toMarkdownResult, toPlainResult } from '../../lib/textResult.js';
import { withEnd } from '../../lib/words.js';
import { sheet } from './logic.js';
import { hidesNothingIn, numberOf, wordOf } from './mask.js';
import { USES } from './sheet.js';

const MASKED =
  "This file is masked. That's not the same as anonymous. Someone who already knows a few facts could still work out who a row is about. Please don't try to find out who is in it.";

const reasonIn = (text) =>
  isFilled(text) ? `. Our reason: ${withEnd(text, '.')}` : '';

function doneWith(column) {
  const { name, use, why } = column;
  const done = {
    keep: 'kept',
    mask: `made-up values, such as ${wordOf(column)} 1`,
    remove: 'removed',
    tens: 'rounded down to 10s',
    hundreds: 'rounded down to 100s',
    thousands: 'rounded down to 1,000s',
  }[use];
  const words = done ?? USES[use][0].toLowerCase() + USES[use].slice(1);
  // A reason to keep something says nothing about a column that is gone.
  const isShown = use !== 'mask' && use !== 'remove';
  return `${name.trim()}: ${words}${isShown ? reasonIn(why) : ''}`;
}

function standOut({ unique, whyUnique }) {
  const count = numberOf(unique) ?? 0;
  if (count === 0) return '';
  const words =
    count === 1
      ? '1 row has a mix of kept values that no other row has.'
      : `${count.toLocaleString('en-US')} rows have a mix of kept values that no other row has.`;
  return words + reasonIn(whyUnique).replace(/^\./, '');
}

// Only what is in the file, and not a heading that is itself a value to hide. Such a
// column is always one that is removed.
function columnsOf({ columns }, result) {
  if (!result) return columns.map(doneWith);
  const inFile = columns.filter(
    ({ name }) => !result.check.notInFile.includes(name.trim()),
  );
  // The heading of a column that stays is in the copy too, and was looked at there.
  const canName = ({ name, use }) =>
    use !== 'remove' || hidesNothingIn(name, result.hiddenValues);
  const others = inFile.filter((column) => !canName(column)).length;
  return [
    ...inFile.filter(canName).map(doneWith),
    others > 0 &&
      (others === 1
        ? '1 more column: removed'
        : `${others} more columns: removed`),
  ].filter(Boolean);
}

// For TextResult, or null as long as something is missing. result: what mask.js gave
// for the file that is open, or nothing for a plan without a file.
export function noteOf(plan, result) {
  if (sheet.status(plan) !== sheet.ready) return null;
  return {
    title: plan.title,
    parts: [
      { text: MASKED },
      { heading: 'What was done', items: columnsOf(plan, result) },
      { heading: 'Good to know', items: [standOut(plan)] },
    ],
  };
}

const written = (write) => (plan, result) => {
  const note = noteOf(plan, result);
  return note ? write(note) : '';
};
export const notePlain = written(toPlainResult);
export const noteText = written(toMarkdownResult);
