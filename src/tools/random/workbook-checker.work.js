import { randomWork } from '../../lib/sheet/random.js';
import { nextStep, sheet } from '../workbook-checker/logic.js';

// What only the page writes doesn't go into files.
const ONLY_SAVED = Object.entries(sheet.fields)
  .filter(([, { isOnlySaved }]) => isOnlySaved)
  .map(([part]) => [part, '']);
const possible = (item) => ({ ...item, ...Object.fromEntries(ONLY_SAVED) });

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
} = randomWork(sheet, nextStep, possible);
export { nextStep };
