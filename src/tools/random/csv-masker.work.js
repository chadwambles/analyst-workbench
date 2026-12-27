import { randomWork } from '../../lib/sheet/random.js';
import { nextStep, sheet } from '../csv-masker/logic.js';
import { numberOf, withCode } from '../csv-masker/mask.js';

// Import adds a code to a check without one, and leaves out letters that nobody can
// see. So a number with such a letter in it would be one afterwards.
const settled = (item) =>
  withCode({
    ...item,
    unique: numberOf(item.unique) === null ? '' : item.unique,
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
