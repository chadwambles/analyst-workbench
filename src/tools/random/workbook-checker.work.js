import { randomWork } from '../../lib/sheet/random.js';
import { nextStep, sheet } from '../workbook-checker/logic.js';

// What only the page writes doesn't go into files.
const ONLY_SAVED = Object.entries(sheet.fields)
  .filter(([, { isOnlySaved }]) => isOnlySaved)
  .map(([part]) => [part, '']);
// In an item that came from a file, settle has done its work.
const possible = (item) =>
  sheet.settle({
    ...item,
    ...Object.fromEntries(ONLY_SAVED),
    findings: item.findings.map((one) => ({ ...one, print: '' })),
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
} = randomWork(sheet, nextStep, possible);
export { nextStep };
