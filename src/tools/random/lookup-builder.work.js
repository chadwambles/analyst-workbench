import { randomWork } from '../../lib/sheet/random.js';
import { createItem } from '../../lib/sheet/work.js';
import { nextStep, sheet } from '../lookup-builder/logic.js';

// A lookup as the tool can have it: the columns belong to a table, and no name is there
// twice. What only the page knows doesn't go into files.
function possible(item) {
  const names = new Set();
  const trimmed = item.columns.map((column) => ({
    ...column,
    name: column.name.trim(),
  }));
  const own = trimmed.filter(({ name }) => {
    const isNew = !names.has(name);
    names.add(name);
    return isNew;
  });
  const { rows, secondRows, noMatch, twice, other } = createItem(sheet, '', '');
  const one = {
    ...item,
    ...{ rows, secondRows, noMatch, twice, other },
    ...{ find: item.find.trim(), match: item.match.trim() },
    ...{ firstPaste: '', secondPaste: '', findAt: '', matchAt: '' },
    columns: own.map((column) => ({ ...column, at: '' })),
  };
  return sheet.settle(one);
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
