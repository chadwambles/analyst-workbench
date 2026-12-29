import { randomWork } from '../../lib/sheet/random.js';
import { nextStep, sheet } from '../sql-translator/logic.js';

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
  // The box gives a number of spaces, and none for an empty line.
  lines: one.lines.map((line) => ({
    ...line,
    text: line.text.trim(),
    indent:
      line.text.trim() && line.indent.length > 0
        ? String(line.indent.length)
        : '',
  })),
}));
export { nextStep };
