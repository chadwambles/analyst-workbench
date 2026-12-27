import { randomWork } from '../../lib/sheet/random.js';
import { nextStep, sheet } from '../use-case-writer/logic.js';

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
} = randomWork(sheet, nextStep);
export { nextStep };
