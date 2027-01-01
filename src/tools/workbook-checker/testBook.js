// A workbook for the tests, as openWorkbook in book.js gives it.
import { makeCell, readPlace, Sheet } from './cells.js';

function partsOf(what) {
  if (typeof what === 'string' && what.startsWith('='))
    return { formula: what, value: 1 };
  if (typeof what !== 'object') return { value: what };
  const { text, ...parts } = what;
  return text === undefined ? parts : { ...parts, value: text };
}

export function bookFrom(sheets, more = {}) {
  const { sheets: about = {}, ...rest } = more;
  const all = Object.entries(sheets).map(([name, cells]) => {
    const sheet = new Sheet(name, about[name]);
    for (const [place, what] of Object.entries(cells))
      sheet.add(makeCell({ ...readPlace(place), ...partsOf(what) }));
    return sheet;
  });
  return {
    sheets: all,
    names: [],
    links: [],
    hasMacros: false,
    isManual: false,
    formulas: all.reduce(
      (sum, sheet) =>
        sum + [...sheet.all()].filter(({ hasFormula }) => hasFormula).length,
      0,
    ),
    unsaved: 0,
    partly: null,
    ...rest,
  };
}
