import { randomWork } from '../../lib/sheet/random.js';
import { nextStep, sheet } from '../safe-to-paste/logic.js';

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
