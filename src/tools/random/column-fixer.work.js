import { randomWork } from '../../lib/sheet/random.js';
import { nextStep, sheet } from '../column-fixer/logic.js';

// A column as the tool can have it. An answer for numbers isn't there for dates, and only
// the tool writes the ways of writing. What only the page knows doesn't go into files.
const FORMS = ['dm.4.h24:300', 'iso.4.:12', '+s', '?order', 'np...g.d..:9'];
const possible = (item) =>
  sheet.settle({
    ...item,
    markFrom: item.kind === 'date' ? '' : item.orderFrom,
    forms: FORMS.slice(0, item.forms.length % (FORMS.length + 1)).join(' '),
    cell: item.cell.trim(),
    reasons: item.reasons.map((row) => ({
      ...row,
      reason: row.reason.trim(),
      count: row.count.trim(),
    })),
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
