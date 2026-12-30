// What the page shows of a conversion: the result, or why there is none, and what will
// differ. R7 to R13 in specs/formula-converter.md.
import { readFormula, sayProblem } from '../../lib/formula/read.js';
import { isSheetProgram } from './cells.js';
import { toDatabase } from './database.js';
import { differencesOf } from './differences.js';
import { toSheet } from './sheets.js';

const WHERE = {
  total: 'This is a measure. In Power BI: Modeling, New measure.',
  row: 'This is a calculated column. In Power BI: Modeling, New column.',
};
const NOTHING = {
  problem: null,
  refused: null,
  missing: '',
  text: '',
  result: '',
  shape: '',
  differs: [],
  where: '',
};

const sayUnread = (problem) =>
  problem.kind === 'empty'
    ? 'Paste the formula you want to take somewhere else.'
    : sayProblem(problem).replace(', so nothing is explained yet.', '.');

// Signs without a width, and those that turn the direction of the letters around.
const HIDDEN =
  /[\u00ad\u061c\u180e\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/;
const withHidden = (found, texts) =>
  texts.some((text) => HIDDEN.test(text))
    ? new Set([...found, 'hidden'])
    : found;

function work(item) {
  const { formula, from, to } = item;
  const { tree, problem, decimalComma } = readFormula(formula, {
    program: from,
  });
  if (problem)
    return {
      ...NOTHING,
      problem: { message: sayUnread(problem), at: problem.at },
    };
  if (to === '') return NOTHING;
  try {
    if (isSheetProgram(to)) {
      if (to === from) return { ...NOTHING, text: '', result: '' };
      const made = toSheet({ tree, text: formula, to, decimalComma });
      return {
        ...NOTHING,
        text: made.text,
        result: made.text,
        shape: 'sheet',
        differs: differencesOf(
          withHidden(made.found, [formula]),
          made.version,
          made.isByColumn,
        ),
      };
    }
    const made = toDatabase({ tree, text: formula, item, decimalComma });
    if (made.missing) return { ...NOTHING, missing: made.missing };
    return {
      ...NOTHING,
      text: made.text,
      result: made.result,
      shape: made.shape,
      differs: differencesOf(
        withHidden(made.found, [
          formula,
          item.table,
          ...item.refs.flatMap(({ table, column, value }) => [
            table,
            column,
            value,
          ]),
        ]),
      ),
      where: to === 'dax' ? (WHERE[made.shape] ?? WHERE.row) : '',
    };
  } catch (error) {
    if (!error.place) throw error;
    const { from: start, to: end, why } = error.place;
    // Without the spaces around it.
    const piece = formula.slice(start, end);
    const at = start + piece.length - piece.trimStart().length;
    const part = piece.trim();
    return {
      ...NOTHING,
      refused: { part, from: at, to: at + part.length, why },
    };
  }
}

// The screen asks for the same one many times.
const known = new Map();
export function convert(item) {
  const { formula, from, to, table, refs } = item;
  const key = JSON.stringify([
    ...[formula, from, to, table],
    refs.map(({ ref, table: own, column, kind, value, empties }) => [
      ...[ref, own, column, kind, value, empties],
    ]),
  ]);
  if (!known.has(key)) {
    if (known.size >= 200) known.delete(known.keys().next().value);
    known.set(key, work(item));
  }
  return known.get(key);
}
