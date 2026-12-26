// R12 and R13 in specs/file-comparer.md: what changed, for other people.
import { toCsv } from '../../lib/export.js';
import { isFilled } from '../../lib/sheet/work.js';
import { toMarkdownResult, toPlainResult } from '../../lib/textResult.js';
import { withEnd } from '../../lib/words.js';
import { isOutOfDate, keysOf, numberOf } from './compare.js';
import { leftOutWords } from './logic.js';

const inWords = (count) => count.toLocaleString('en-US');
const rowsOf = (count) => `${inWords(count)} ${count === 1 ? 'row' : 'rows'}`;
const nameIn = ({ name }) => name.trim();

// "a", "a and b" or "a, b and c".
const inList = (names) =>
  [names.slice(0, -1).join(', '), names.at(-1)].filter(Boolean).join(' and ');

function countsIn(comparison) {
  const [both, changed, added, removed] = [
    'both',
    'changed',
    'added',
    'removed',
  ].map((part) => numberOf(comparison[part]) ?? 0);
  const change =
    both === 1
      ? changed > 0
        ? 'it changed'
        : "it didn't change"
      : `${changed === 0 ? 'none' : inWords(changed)} of them changed`;
  return [
    both === 0
      ? 'No rows are in both files.'
      : `${rowsOf(both)} ${both === 1 ? 'is' : 'are'} in both files, and ${change}.`,
    `${added === 0 ? 'No rows were' : `${rowsOf(added)} ${added === 1 ? 'was' : 'were'}`} added, and ${removed === 0 ? 'none were' : `${inWords(removed)} ${removed === 1 ? 'was' : 'were'}`} removed.`,
  ].join(' ');
}

const reasonIn = (text) =>
  isFilled(text) ? ` Our reason: ${withEnd(text, '.')}` : '';

const WHERE = {
  old: 'is only in the old file.',
  new: 'is only in the new file.',
  none: 'is in neither file.',
};

function goodToKnow(comparison) {
  const { columns, letters, numbers, notCompared, whyNot } = comparison;
  const left = numberOf(notCompared) ?? 0;
  const skipped = columns.filter(({ use }) => use === 'skip').map(nameIn);
  return [
    left > 0 && leftOutWords(left) + reasonIn(whyNot),
    ...columns
      .filter(({ use, where }) => use !== 'skip' && Object.hasOwn(WHERE, where))
      .map((own) => `${nameIn(own)} ${WHERE[own.where]}${reasonIn(own.why)}`),
    skipped.length > 0 &&
      `${skipped.length === 1 ? 'This column was' : 'These columns were'} left out: ${skipped.join(', ')}.`,
    letters === 'same' && '"Paid" and "paid" count as the same.',
    numbers === 'same' && '"1.0" and "1" count as the same.',
  ].filter(Boolean);
}

// For TextResult, or null without counts that fit the settings.
export function summaryOf(comparison) {
  const keys = keysOf(comparison).map(nameIn);
  if (isOutOfDate(comparison) || keys.length === 0) return null;
  const changed = comparison.columns
    .map((own) => ({ name: nameIn(own), count: numberOf(own.changes) ?? 0 }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count);
  return {
    title: comparison.title,
    parts: [
      { heading: 'From', text: comparison.oldFile },
      { heading: 'To', text: comparison.newFile },
      { text: countsIn(comparison) },
      {
        text: `Rows were matched by ${inList(keys)}.`,
      },
      {
        heading: 'Columns that changed',
        items: changed.map(({ name, count }) => `${name}: ${rowsOf(count)}`),
      },
      { heading: 'Good to know', items: goodToKnow(comparison) },
    ],
  };
}

const written = (write) => (comparison) => {
  const summary = summaryOf(comparison);
  return summary ? write(summary) : '';
};
export const summaryPlain = written(toPlainResult);
export const summaryText = written(toMarkdownResult);

// Excel would show 1.0 as 1, and 1-2 as a date. A plain number such as 5 stays.
const isChangedByExcel = (text) => String(Number(text)) !== text;

// lines: from compare.js.
export const changesCsv = (comparison, lines) =>
  toCsv(
    [
      { key: 'what', label: 'what' },
      ...keysOf(comparison).map((own, index) => ({
        key: index,
        label: nameIn(own),
        isReference: isChangedByExcel,
      })),
      { key: 'column', label: 'column' },
      { key: 'old', label: 'old value', isReference: isChangedByExcel },
      { key: 'new', label: 'new value', isReference: isChangedByExcel },
    ],
    lines.map(({ key, ...line }) => ({ ...line, ...key })),
  );
