import * as fc from 'fast-check';
import { csvRows, toMarkdown } from '../kpi-cards/exports.js';
import { cardsFromCsv, cardsFromText } from '../kpi-cards/import.js';
import * as logic from '../kpi-cards/logic.js';
import { CHOICES } from '../kpi-cards/values.js';
import { line, oneOf, title } from './work.js';

const { LIMITS } = logic;
const number = (limit) =>
  fc.oneof(
    oneOf([
      '',
      '3',
      '-250.5',
      '007',
      '1.50',
      '1,000',
      '9%',
      '1/2',
      "'5",
      'lots',
    ]),
    line(limit),
  );
export const key = 'cards';
export const item = fc
  .record({
    title: title(logic.TITLE_LIMIT),
    ...Object.fromEntries(
      Object.entries(LIMITS).map(([part, limit]) => [
        part,
        ['baseline', 'target'].includes(part) ? number(limit) : line(limit),
      ]),
    ),
    ...Object.fromEntries(
      Object.keys(CHOICES).map((part) => [
        part,
        oneOf(['', ...Object.keys(CHOICES[part])]),
      ]),
    ),
  })
  // The page settles a number when the visitor leaves its field.
  .map((parts) =>
    ['baseline', 'target'].reduce(logic.settleNumber, {
      ...logic.createCard('x', ''),
      ...parts,
    }),
  );
export const columns = logic.CSV_COLUMNS;
export const { isSavedWork, nextStep } = logic;
export const status = logic.cardStatus;
export { csvRows, toMarkdown };
export const fromCsv = cardsFromCsv;
export const fromText = cardsFromText;
// The spec leaves the parts that this kind hides out of Markdown.
export const keptInText = (card) => {
  const shown = ['title', ...logic.shownParts(card)];
  return Object.fromEntries(
    Object.entries(card).map(([part, words]) => [
      part,
      shown.includes(part) ? words : '',
    ]),
  );
};
