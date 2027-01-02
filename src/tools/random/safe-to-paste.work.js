import { randomWork } from '../../lib/sheet/random.js';
import { nextStep, sheet } from '../safe-to-paste/logic.js';

const work = randomWork(sheet, nextStep);

export const {
  columns,
  csvRows,
  fromCsv,
  fromText,
  isSavedWork,
  keptInText,
  key,
  status,
  toMarkdown,
} = work;
// A list only leaves the page with words in it when it keeps them. See savedOf.
export const item = work.item.map(sheet.settle);
// The CSV has no column for it, so a list without words comes back without it.
export const keptInCsv = (one) => ({
  ...work.keptInCsv(one),
  keep: one.words.length > 0 ? 'yes' : '',
});
export { nextStep };
