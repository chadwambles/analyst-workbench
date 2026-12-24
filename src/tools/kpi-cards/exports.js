// The files and text that leave the tool. See Exports in specs/kpi-cards.md.

import { toMarkdownText } from '../../lib/export.js';
import {
  cardStatus,
  changeWords,
  isSavedWork,
  numberProblem,
  PART_COLUMNS,
  PARTS,
  shownParts,
  STATUS,
} from './logic.js';
import {
  CHOICES,
  choiceWords,
  isFilled,
  readNumber,
  withoutPercent,
} from './values.js';

const upperFirst = (text) => text[0].toUpperCase() + text.slice(1);

// What the parts are called in Markdown. The second part of an average has a
// name of its own.
export const LABELS = Object.fromEntries(
  PARTS.map((part) => [part, upperFirst(PART_COLUMNS[part])]),
);
export const DIVIDED_BY = 'Divided by';
export const CHANGE_LABEL = 'Change';

const labelOf = ({ kind }, part) =>
  part === 'outOf' && kind === 'average' ? DIVIDED_BY : LABELS[part];

const isNumber = (part) => part === 'baseline' || part === 'target';

// Two spaces that were typed stay two.
const keepSpaces = (text) =>
  text
    .trim()
    .replace(/\s*\n\s*/g, ' ')
    .split(/([ \t]{2,})/)
    .map((words, index) => (index % 2 ? words : toMarkdownText(words)))
    .join('');

// A number as Markdown shows it. A negative one needs no mark in front.
function numberText(card, part) {
  const typed = withoutPercent(card.kind, card[part]).trim();
  if (numberProblem(card, part)) return keepSpaces(typed);
  return card.kind === 'share' ? `${typed}%` : typed;
}

function markdownText(card, part) {
  if (part in CHOICES) return choiceWords(part, card[part]);
  return isNumber(part) ? numberText(card, part) : keepSpaces(card[part]);
}

// One card, for the clipboard, also when it is not ready.
export function toMarkdown(card) {
  const lines = shownParts(card)
    .filter((part) => isFilled(card[part]))
    .map((part) => [labelOf(card, part), markdownText(card, part)]);
  const change = changeWords(card);
  if (change) lines.push([CHANGE_LABEL, toMarkdownText(change)]);
  const list = lines.map(([label, text]) => `- **${label}:** ${text}`);
  return `## ${keepSpaces(card.title)}\n${list.length > 0 ? `\n${list.join('\n')}\n` : ''}`;
}

// ".5" would not be a number in a CSV file.
function csvNumber(card, part) {
  const typed = withoutPercent(card.kind, card[part]);
  return readNumber('number', typed)?.problem
    ? typed
    : typed.trim().replace(/^(-?)\./, '$10.');
}

// One row for each card, also with the parts that its kind hides.
export const csvRows = ({ cards }) =>
  cards.map((card) => {
    const status = cardStatus(card);
    const parts = PARTS.map((part) => {
      if (part in CHOICES) return [part, choiceWords(part, card[part])];
      return [part, isNumber(part) ? csvNumber(card, part) : card[part]];
    });
    return {
      title: card.title,
      ...Object.fromEntries(parts),
      change: changeWords(card) ?? '',
      missing: status === STATUS.ready ? '' : status,
    };
  });

export function backupName(date) {
  const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((number) => String(number).padStart(2, '0'))
    .join('-');
  return `cards-backup-${day}.json`;
}

export const toBackup = (data) => JSON.stringify(data, null, 2);

// The work in a backup file, or null if it is not one.
export function readBackup(text) {
  try {
    const data = JSON.parse(text);
    return isSavedWork(data) ? data : null;
  } catch {
    return null;
  }
}

export function restoreQuestion(here, inBackup) {
  const mine = here === 1 ? 'your card' : `your ${here} cards`;
  const theirs = inBackup === 1 ? 'the one' : `the ${inBackup}`;
  return `Replace ${mine} with ${theirs} in this backup?`;
}
