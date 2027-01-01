import { randomWork } from '../../lib/sheet/random.js';
import { nextStep, sheet } from '../prompt-checker/logic.js';

// The reasons here are for findings that the random prompts don't have. Files and
// an import leave those out, and this is about getting everything back that is in a file.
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
} = randomWork({ ...sheet, forFiles: undefined, settle: undefined }, nextStep);
export { nextStep };
