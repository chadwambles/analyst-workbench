// The files and text that leave the tool. See Exports in specs/process-map.md.

import { toMarkdownText } from '../../lib/export.js';
import { isFilled, isQuestion, NEXT } from './flow.js';
import {
  isNoName,
  isSavedWork,
  listProblems,
  NO_NAME,
  STATUS,
} from './logic.js';
import { NOT_CHOSEN, placeWords } from './places.js';

// What the parts are called in Markdown. "Next" and "If yes" are the same part.
export const LABELS = ['Who', 'Next', 'If yes', 'If no'];
export const NO_STEPS = `${STATUS.noSteps}.`;
export const REASON_LABEL = 'Why nothing can go wrong';
const TYPED_LABEL = new RegExp(
  `(${[REASON_LABEL, ...LABELS].join('|')}):`,
  'gi',
);

// Two spaces that were typed stay two.
const keepSpaces = (text) =>
  text
    .trim()
    .replace(/\s*\n\s*/g, ' ')
    .split(/([ \t]{2,})/)
    .map((words, index) => (index % 2 ? words : toMarkdownText(words)))
    .join('');

// Text for one line of Markdown. A label, a period at the end or the words for
// no name get a mark if a visitor typed them. Markdown does not show the mark,
// and import can tell them from the real ones.
const markTyped = (text) => {
  const words = keepSpaces(text)
    .replace(TYPED_LABEL, '$1\\:')
    .replace(/(?<!\\)((?:\\\\)*)\.$/, '$1\\.');
  return isNoName(words) ? `\\${words}` : words;
};

const withPeriod = (words) =>
  /[!?\uFF1F\u061F]$/.test(words) ? words : `${words}.`;

// "3. **Is it in stock?** Who: Warehouse. If yes: Step 4. If no: Step 6."
function stepLine(step, index, steps) {
  const { name, who, next, ifNo } = step;
  const asks = isQuestion(step);
  const parts = [
    `${index + 1}. **${withPeriod(isFilled(name) ? markTyped(name) : NO_NAME)}**`,
  ];
  if (isFilled(who)) parts.push(`Who: ${withPeriod(markTyped(who))}`);
  // Going on to the next step needs no words, except after a question.
  if (asks || next !== NEXT) {
    const place = placeWords(steps, index, 'next', 'Step ') || NOT_CHOSEN;
    parts.push(`${asks ? 'If yes' : 'Next'}: ${place}.`);
  }
  if (ifNo) {
    parts.push(`If no: ${placeWords(steps, index, 'ifNo', 'Step ')}.`);
  }
  return parts.join(' ');
}

// One map, for the clipboard, also when it is not ready.
export function toMarkdown({ title, noQuestionReason, steps }) {
  const blocks = [`## ${keepSpaces(title)}`];
  if (isFilled(noQuestionReason)) {
    blocks.push(`${REASON_LABEL}: ${withPeriod(markTyped(noQuestionReason))}`);
  }
  // A title alone could be any heading, so import would leave it out.
  blocks.push(steps.length > 0 ? steps.map(stepLine).join('\n') : NO_STEPS);
  return `${blocks.join('\n\n')}\n`;
}

// What is missing from the whole map is on each of its rows.
const missingWords = (words) =>
  words.length > 0 ? words.map((text) => `${text}.`).join(' ') : 'None';

// One row for each step. A map without any gets a row of its own. The number
// keeps two with the same title apart when they come back.
export const csvRows = ({ maps }) =>
  maps.flatMap((map, index) => {
    const { steps } = map;
    const shared = {
      map: map.title,
      'why nothing can go wrong': map.noQuestionReason,
      'map number': index + 1,
    };
    const problems = listProblems(map);
    if (steps.length === 0) {
      return [{ ...shared, missing: missingWords(problems.whole) }];
    }
    return steps.map((step, place) => ({
      ...shared,
      'step number': place + 1,
      step: isFilled(step.name) ? step.name : NO_NAME,
      'who does it': step.who,
      next: placeWords(steps, place, 'next') || NOT_CHOSEN,
      'if no': placeWords(steps, place, 'ifNo'),
      missing: missingWords([...problems.whole, ...problems.steps[place]]),
    }));
  });

export function backupName(date) {
  const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((number) => String(number).padStart(2, '0'))
    .join('-');
  return `process-maps-backup-${day}.json`;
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
  const mine = here === 1 ? 'your map' : `your ${here} maps`;
  const theirs = inBackup === 1 ? 'the one' : `the ${inBackup}`;
  return `Replace ${mine} with ${theirs} in this backup?`;
}
