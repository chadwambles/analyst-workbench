import { randomWork } from '../../lib/sheet/random.js';
import { nextStep, sheet } from '../field-mapping/logic.js';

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
