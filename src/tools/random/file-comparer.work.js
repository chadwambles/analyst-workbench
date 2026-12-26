import { randomWork } from '../../lib/sheet/random.js';
import { numberOf, withCode } from '../file-comparer/compare.js';
import { nextStep, sheet } from '../file-comparer/logic.js';

// Import adds a code to counts without one, and leaves out letters that nobody can
// see. So a number with such a letter in it would be one afterwards.
const settled = (item) =>
  withCode({
    ...item,
    both: numberOf(item.both) === null ? '' : item.both,
    settings: '',
  });

export const {
  columns,
  csvRows,
  fromCsv,
  fromText,
  isSavedWork,
  item,
  keptInCsv,
  keptInText,
  key,
  status,
  toMarkdown,
} = randomWork(sheet, nextStep, settled);
export { nextStep };
