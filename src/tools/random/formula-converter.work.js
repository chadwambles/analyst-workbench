import { randomWork } from '../../lib/sheet/random.js';
import { withCells } from '../formula-converter/cells.js';
import { nextStep, sheet } from '../formula-converter/logic.js';

// A conversion as the tool can have it: a line for each cell of the formula, once.
function possible(item) {
  const refs = item.refs.filter(
    ({ ref }, index) =>
      item.refs.findIndex((one) => one.ref.trim() === ref.trim()) === index,
  );
  // What the page doesn't show isn't in a file.
  return sheet.forFiles(withCells({ ...item, refs }));
}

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
