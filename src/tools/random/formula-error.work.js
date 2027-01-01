import { randomWork } from '../../lib/sheet/random.js';
import { nextStep, sheet } from '../formula-error/logic.js';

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
} = randomWork(sheet, nextStep, (one) => ({
  ...one,
  // The tool has one answer for each cause.
  checks: one.checks.filter(
    ({ cause }, index, all) =>
      all.findIndex((other) => other.cause === cause) === index,
  ),
}));
export { nextStep };
