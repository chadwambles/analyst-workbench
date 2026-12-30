import { randomWork } from '../../lib/sheet/random.js';
import { isFor, valuesOf } from '../conditional-formula/conditions.js';
import { nextStep, sheet } from '../conditional-formula/logic.js';
import { PLACES, readAnswer } from '../conditional-formula/parts.js';

// A rule set as the tool can have it: a condition belongs to a column and goes with its
// kind, what isn't used is empty, and nobody types a space around a value.
const FREE = { op: 'any', a: '', b: '' };
const plain = (text) =>
  text
    .replace(/\band\b/gi, 'or')
    .trim();
const kindOf = (text) => (text === '' ? 'text' : readAnswer(text));

function possible(item) {
  const columns = item.columns
    .map((column) => ({
      ...column,
      name: column.name.trim(),
      cell: column.cell.trim(),
    }))
    .filter(({ name, cell }) => name || cell);
  // The first column is there before it has a name.
  const used = columns.length > 0 ? columns : [{ kind: 'number' }];
  const isTotal = item.kind === 'total';
  const rules = item.rules.map((rule) => {
    const own = { ...rule, answer: plain(rule.answer) };
    own.answerKind = kindOf(own.answer);
    for (const [at, nr] of PLACES.entries()) {
      const op = rule[`op${nr}`];
      const count = used[at] && isFor(used[at].kind, op) ? valuesOf(op) : 0;
      const next = {
        op: used[at] && isFor(used[at].kind, op) ? op : FREE.op,
        a: count > 0 ? plain(rule[`a${nr}`]) : '',
        b: count > 1 ? plain(rule[`b${nr}`]) : '',
      };
      for (const [part, value] of Object.entries(next))
        own[`${part}${nr}`] = value;
    }
    return own;
  });
  const otherwise = plain(item.otherwise);
  return {
    ...item,
    total: isTotal ? item.total : 'sum',
    columns,
    rules,
    otherwise,
    otherwiseKind: otherwise === '' ? 'empty' : kindOf(otherwise),
  };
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
