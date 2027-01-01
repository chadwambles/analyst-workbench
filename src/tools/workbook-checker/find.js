// The 12 things that the tool looks for in a workbook. Rule R10 in
// specs/workbook-checker.md.
import { allNodes, readFormula } from '../../lib/formula/read.js';
import {
  isWithin,
  lettersOf,
  readPlace,
  readRange,
  showSigns,
} from './cells.js';
import { onlyName, withoutFolders, withoutPath } from './folders.js';
import { moved } from './formulas.js';

export const MOST_OF_A_KIND = 60;
export const MOST = 300;
const MOST_LETTERS = 200;

// The names in files, and why each one matters. In the order of the list.
export const KINDS = {
  typed: {
    name: 'A number typed over a formula',
    why: 'It no longer changes with the rest.',
  },
  differs: {
    name: 'A formula that differs from its neighbors',
    why: 'Often a copy that went wrong. Or an exception that nobody wrote down.',
  },
  total: {
    name: 'A total that leaves out rows',
    why: "The last row that was added isn't counted.",
  },
  error: {
    name: 'An error',
    why: 'What uses this cell shows an error too, unless something like IFERROR hides it.',
  },
  text: {
    name: 'Numbers stored as text',
    why: "A SUM of these cells skips them, and a lookup doesn't find them.",
  },
  fixed: {
    name: 'A fixed number in a formula',
    why: 'Nobody sees where it comes from, and it has to be changed in every formula.',
  },
  link: {
    name: 'A link to another file',
    why: 'The number is old when that file changes or moves.',
  },
  sheet: {
    name: 'A hidden sheet',
    why: "A number can come from a place that you don't see.",
  },
  rows: {
    name: 'Hidden rows or columns',
    why: 'SUM counts them too, and SUBTOTAL with 9 counts the ones that were hidden by hand.',
  },
  volatile: {
    name: 'It recalculates all the time',
    why: 'The answer can be another one tomorrow. Many of them make the file slow.',
  },
  macros: {
    name: 'It has macros',
    why: "The tool doesn't read them. Open the file only when you know who made it.",
  },
  manual: {
    name: "It doesn't calculate by itself",
    why: 'The numbers can be old. Press F9 in Excel to calculate them.',
  },
};

const DOWN = { rows: 1, columns: 0 };
const SIDEWAYS = { rows: 0, columns: 1 };
const next = (sheet, { row, column }, way, steps = 1) =>
  sheet.at(row + way.rows * steps, column + way.columns * steps);
// A long formula is cut, and what is said about it stays.
// On one line, as it comes back from a file.
function cut(formula, end = '') {
  const text = withoutFolders(formula.replace(/\r?\n|\r/g, ' '));
  return text.length + end.length <= MOST_LETTERS
    ? text + end
    : `${text.slice(0, Math.max(0, MOST_LETTERS - 1 - end.length))}…${end}`.slice(
        0,
        MOST_LETTERS,
      );
}
const listed = (words) =>
  words.length < 2
    ? words.join('')
    : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;

// ---- What a formula says about itself ----

// Hours, days, months, percentages and thousands.
const ORDINARY = new Set([
  0, 1, 2, 7, 10, 12, 24, 30, 52, 60, 100, 360, 365, 1000, 1440,
]);
const TOTALS = new Set(['SUM', 'AVERAGE', 'COUNT', 'MIN', 'MAX', 'SUBTOTAL']);
const VOLATILE =
  /(?<![\w.\\])(TODAY|NOW|RAND|RANDBETWEEN|RANDARRAY|OFFSET|INDIRECT|CELL|INFO)\s*\(/gi;
// A name in ' ' starts at the first ' of a row of them. A formula with thousands would
// otherwise be read again from each.
const IN_QUOTES = /"(?:[^"]|"")*"/g;
const FROM_FILE =
  /(?<!')'[^'[\]]*\[([^[\]]+)\](?:[^']|'')*'!|(?<![\w.\])])\[([^[\]]+)\][^\s!'"()[\]+*/,;=<>&^]*!/g;
const NAME_IN_FILE =
  /(?<!')'((?:[^'[\]]|'')+\.xl\w{1,2})'!|(?<![\w.'\]])([\w.]+\.xl\w{1,2})!/gi;

function fixedNumbers(tree, formula) {
  const nodes = [...allNodes(tree)];
  if (!nodes.some(({ type }) => ['ref', 'name', 'table'].includes(type)))
    return [];
  const found = new Map();
  for (const node of nodes) {
    if (node.type !== 'sign' || !'*/+-'.includes(node.sign)) continue;
    for (const side of [node.left, node.right]) {
      // 1.05 in A2*1.05^3 stands beside the * too.
      let own = side.sign === '^' ? side.left : side;
      let isPercentage = false;
      while (['group', 'before', 'percent'].includes(own.type)) {
        if (own.type === 'percent') isPercentage = true;
        own = own.of;
        if (own.sign === '^') own = own.left;
      }
      if (own.type !== 'number') continue;
      if (!isPercentage && ORDINARY.has(own.value)) continue;
      const words = formula.slice(own.from, own.to).trim();
      found.set(own.from, isPercentage ? `${words}%` : words);
    }
  }
  return [
    ...new Set([...found].sort(([a], [b]) => a - b).map(([, own]) => own)),
  ];
}
function filesIn(formula) {
  const own = formula.replace(IN_QUOTES, '""');
  const files = [...own.matchAll(FROM_FILE), ...own.matchAll(NAME_IN_FILE)].map(
    ([, quoted, plain]) => onlyName((quoted ?? plain).replaceAll("''", "'")),
  );
  return [...new Set(files)];
}
function lookInto(formula) {
  const { tree } = readFormula(formula);
  const plain = formula
    .replace(IN_QUOTES, '""')
    .replace(/(?<!')'(?:[^']|'')*'!/g, "''!");
  const names = [...plain.matchAll(VOLATILE)].map(([, name]) =>
    name.toUpperCase(),
  );
  return {
    fixed: tree ? fixedNumbers(tree, formula) : [],
    volatile: [...new Set(names)],
    files: filesIn(formula),
    hasLostCell: plain.includes('#REF!'),
    isTotal:
      tree !== undefined &&
      [...allNodes(tree)].some(
        ({ type, name }) => type === 'call' && TOTALS.has(name),
      ),
  };
}

// ---- One sheet ----

class Finder {
  constructor(sheet, known) {
    this.sheet = sheet;
    this.known = known;
    this.found = [];
    this.cells = [];
    this.owners = new Map();
    this.count = 0;
  }
  // The page gets a turn now and then. A long formula takes long too, so it is often.
  isTurn() {
    this.count += 1;
    return this.count % 10 === 0;
  }
  // The cells from top to bottom, one column after the other.
  *start() {
    const columns = new Map();
    for (const cell of this.sheet.all()) {
      if (this.isTurn()) yield;
      if (!columns.has(cell.column)) columns.set(cell.column, []);
      columns.get(cell.column).push(cell);
    }
    for (const column of [...columns.keys()].sort((a, b) => a - b)) {
      const own = columns.get(column);
      if (own.some((cell, index) => index > 0 && cell.row < own[index - 1].row))
        own.sort((one, two) => one.row - two.row);
      for (const cell of own) this.cells.push(cell);
      yield;
    }
    this.owners = this.#ownersOf(this.sheet);
    yield;
  }
  // For each cell that an array formula or a spill fills: the cell with the formula.
  #ownersOf(sheet) {
    const owners = new Map();
    for (const range of sheet.arrays) {
      const area = readRange(range);
      if (!area) continue;
      const owner = sheet.at(area.top, area.left);
      const { top, left, bottom, right } = area;
      const size = (bottom - top + 1) * (right - left + 1);
      if (!owner || size === 1) continue;
      if (size > this.cells.length) {
        for (const cell of this.cells)
          if (isWithin(cell, area)) owners.set(cell, owner);
        continue;
      }
      for (let row = top; row <= bottom; row += 1)
        for (let column = left; column <= right; column += 1) {
          const cell = sheet.at(row, column);
          if (cell) owners.set(cell, owner);
        }
    }
    return owners;
  }
  about(cell) {
    const { key } = cell;
    let about = this.known.get(key);
    if (!about) {
      about = lookInto(cell.formula);
      this.known.set(key, about);
    }
    return about;
  }
  // Cells that have the same "same" and are next to each other are one finding.
  say(kind, cell, same, detail, value = '') {
    this.found.push({ kind, cell, same: `${kind} ${same}`, detail, value });
  }
  isCopied(cell) {
    return Boolean(cell?.hasFormula) && !this.owners.has(cell);
  }
  isTyped(cell) {
    return (
      Boolean(cell?.isNumber) && !cell.hasFormula && !this.owners.has(cell)
    );
  }
  isTotal(cell) {
    return Boolean(cell?.hasFormula) && this.about(cell).isTotal;
  }
  // How many cells before this one, in this way, have the same formula.
  countSame(cell, way, steps, most = Infinity) {
    let count = 0;
    for (let at = cell; count < most && this.isCopied(at); count += 1) {
      if (at.key !== cell.key) break;
      at = next(this.sheet, at, way, steps);
    }
    return count;
  }
  // Cells on from this one for which isOne is true.
  runFrom(cell, way, isOne) {
    const run = [];
    for (let at = cell; at && isOne(at); at = next(this.sheet, at, way))
      run.push(at);
    return run;
  }
}

const INSTEAD = ', in place of ';
function inPlaceOf(formula, usual) {
  const room = Math.floor((MOST_LETTERS - INSTEAD.length) / 2);
  const isLong = (formula + usual).length > room * 2;
  const short = (text) =>
    isLong && text.length > room ? `${text.slice(0, room - 1)}…` : text;
  return `${short(formula)}${INSTEAD}${short(usual)}`;
}

// The cells that a formula names in its own sheet, one by one.
const ONE_CELL = /(?<![\w.!:$])\$?([A-Z]{1,3})\$?(\d+)(?![\w.!:(])/g;
const cellsNamed = (formula) =>
  [
    ...formula
      .replace(IN_QUOTES, '""')
      .replace(/(?<!')'(?:[^']|'')*'!\S*/g, '')
      .matchAll(ONE_CELL),
  ].map(([, letters, row]) => readPlace(letters + row));
// Shipping under the lines of an invoice: the formula would only have empty cells of its
// own row, and the ones around it don't.
function needsNothing(sheet, cell, formula, way) {
  const line = way === DOWN ? 'row' : 'column';
  const own = cellsNamed(formula).filter((at) => at?.[line] === cell[line]);
  return (
    own.length > 0 && own.every(({ row, column }) => !sheet.at(row, column))
  );
}

// 1. Between cells with the same formula, or right after them. There have to be more
// formulas than typed numbers, or it isn't clear which of them is the exception.
function* findTyped(finder, way, isDone) {
  const { sheet, cells } = finder;
  const across = way === DOWN ? SIDEWAYS : DOWN;
  for (const cell of cells) {
    if (finder.isTurn()) yield;
    if (!finder.isTyped(cell) || isDone(cell)) continue;
    const before = next(sheet, cell, way, -1);
    if (!finder.isCopied(before)) continue;
    const above = finder.countSame(before, way, -1);
    const run = finder.runFrom(cell, way, (one) => finder.isTyped(one));
    const after = next(sheet, run.at(-1), way);
    const isBetween = finder.isCopied(after) && after.key === before.key;
    const isLast = !after || !finder.isCopied(after) || finder.isTotal(after);
    if (!isBetween && !isLast) continue;
    const count = above + (isBetween ? finder.countSame(after, way, 1) : 0);
    if (count < 3 || run.length >= count) continue;
    // A column of its own next to formulas that run sideways.
    const isInput = (one) =>
      way === SIDEWAYS &&
      [-1, 1].some((step) => {
        const beside = next(sheet, one, across, step);
        return (
          finder.isTyped(beside) &&
          finder.isCopied(next(sheet, beside, way, -1))
        );
      });
    if (run.some(isInput)) continue;
    run.forEach((one, index) => {
      const steps = index + 1;
      const formula = moved(
        before.formula,
        way.rows * steps,
        way.columns * steps,
      );
      if (
        needsNothing(sheet, one, formula, way) &&
        !needsNothing(sheet, before, before.formula, way)
      )
        return;
      finder.say('typed', one, before.key, formula, String(one.value));
    });
  }
}

// A subtotal with plus signs, such as =D2+D3+D4: cells of its own column or row, and
// nothing else.
function isAdded(cell, way) {
  if (!/^=[\s$A-Z\d+]+$/.test(cell.formula)) return false;
  const line = way === DOWN ? 'column' : 'row';
  const own = cellsNamed(cell.formula);
  return (
    own.length > 1 &&
    own.length === cell.formula.split('+').length &&
    own.every((at) => at?.[line] === cell[line])
  );
}

// 2. With more of the same on both sides than there are of these.
function* findDiffering(finder, way, isDone) {
  const { sheet, cells } = finder;
  const across = way === DOWN ? SIDEWAYS : DOWN;
  for (const cell of cells) {
    if (finder.isTurn()) yield;
    if (!finder.isCopied(cell) || isDone(cell)) continue;
    const before = next(sheet, cell, way, -1);
    if (!finder.isCopied(before) || before.key === cell.key) continue;
    const run = finder.runFrom(
      cell,
      way,
      (one) => finder.isCopied(one) && one.key === cell.key,
    );
    const after = next(sheet, run.at(-1), way);
    if (!finder.isCopied(after) || after.key !== before.key) continue;
    const least = Math.max(2, run.length + 1);
    if (
      finder.countSame(before, way, -1, least) < least ||
      finder.countSame(after, way, 1, least) < least
    )
      continue;
    if (finder.isTotal(cell) || isAdded(cell, way)) continue;
    // Its column has a formula of its own, and isn't a copy of the ones beside it.
    const isOwnColumn = (one) =>
      way === SIDEWAYS &&
      [-1, 1].some((step) => {
        const beside = next(sheet, one, across, step);
        return finder.isCopied(beside) && beside.key === one.key;
      });
    if (run.some(isOwnColumn)) continue;
    run.forEach((one, index) => {
      const steps = index + 1;
      const usual = moved(
        before.formula,
        way.rows * steps,
        way.columns * steps,
      );
      finder.say(
        'differs',
        one,
        `${one.key} ${before.key}`,
        inPlaceOf(one.formula, usual),
        valueOf(one),
      );
    });
  }
}
const valueOf = ({ value, error }) =>
  error || value === undefined
    ? ''
    : typeof value === 'boolean'
      ? String(value).toUpperCase()
      : String(value);

// 3. The rows between the range and the total, or next to the range on its other side.
// =B1+1 beside 2026, or beside week 1: typed or not, it is the next one.
const isTyped = ({ hasFormula, formula }) =>
  !hasFormula || /^=\$?[a-z]{1,3}\$?\d+[+-]1$/i.test(formula);
const isYear = (cell) =>
  isTyped(cell) &&
  Number.isInteger(cell.value) &&
  cell.value >= 1900 &&
  cell.value <= 2100;
const runsOf = (numbers) => {
  const runs = [];
  for (const number of [...numbers].sort((one, two) => one - two)) {
    if (runs.at(-1)?.[1] === number - 1) runs.at(-1)[1] = number;
    else runs.push([number, number]);
  }
  return runs;
};
function leftOut(words, numbers, name) {
  const runs = runsOf(numbers).map(([from, to]) =>
    from === to ? name(from) : `${name(from)} to ${name(to)}`,
  );
  return `${words}${numbers.length > 1 ? 's' : ''} ${listed(runs)}`;
}
// A column with this above it has names for the rows, and no amounts.
const NAMES_ROWS =
  /^#|^(customer|client|invoice|account|employee|staff|store|room|item|product|article|sku|ticket|case)$|^(nr|no|id|row|line|year|month|week|day|number|code|order|key)\b|\b(id|nr|no|number|code|key)\.?$/i;
function headingOf(finder, column) {
  if (!finder.firstTexts) {
    finder.firstTexts = new Map();
    for (const { column: own, text, hasFormula } of finder.cells)
      if (text && !hasFormula && !finder.firstTexts.has(own))
        finder.firstTexts.set(own, text.trim());
  }
  return finder.firstTexts.get(column) ?? '';
}
// Profit is =B2-B5: a formula that uses the number and the total apart from each other, so
// the number isn't one that the total forgot.
function isUsedWith(finder, number, total) {
  if (!finder.usedIn) {
    finder.usedIn = new Map();
    for (const { hasFormula, formula } of finder.cells) {
      if (!hasFormula) continue;
      const own = new Set(
        cellsNamed(formula).flatMap((at) =>
          at ? [`${at.row} ${at.column}`] : [],
        ),
      );
      if (own.size < 2) continue;
      for (const at of own) {
        if (!finder.usedIn.has(at)) finder.usedIn.set(at, []);
        finder.usedIn.get(at).push(own);
      }
    }
  }
  const at = ({ row, column }) => `${row} ${column}`;
  return (finder.usedIn.get(at(total)) ?? []).some((own) =>
    own.has(at(number)),
  );
}
// Weeks, days or rooms above their columns: the first of its column, with one more or one
// less beside it.
const isCounter = (sheet, cell) =>
  isTyped(cell) &&
  Number.isInteger(cell.value) &&
  !sheet.at(cell.row - 1, cell.column) &&
  (NAMES_ROWS.test(sheet.at(cell.row, cell.column - 1)?.text.trim() ?? '') ||
    [-1, 1].some((step) => {
      const beside = sheet.at(cell.row, cell.column + step);
      return beside?.isNumber && beside.value === cell.value + step;
    }));
// A subtotal that the total counts has these rows in it already.
function inSubtotals(finder, places) {
  const areas = [];
  for (const { start, end } of places) {
    const rows = [start.row, end.row].sort((one, two) => one - two);
    const columns = [start.column, end.column].sort((one, two) => one - two);
    if ((rows[1] - rows[0] + 1) * (columns[1] - columns[0] + 1) > 5000)
      continue;
    for (let row = rows[0]; row <= rows[1]; row += 1)
      for (let column = columns[0]; column <= columns[1]; column += 1) {
        const cell = finder.sheet.at(row, column);
        if (finder.isTotal(cell))
          areas.push(...cellsIn(cell).filter(isHere).map(areaOf));
      }
  }
  return areas;
}
const cellsIn = ({ formula }) => [...allNodes(readFormula(formula).tree)];
const areaOf = ({ start, end }) => ({
  top: Math.min(start.row, end.row),
  bottom: Math.max(start.row, end.row),
  left: Math.min(start.column, end.column),
  right: Math.max(start.column, end.column),
});
const isHere = ({ type, kind, sheet, file }) =>
  type === 'ref' && ['cell', 'range'].includes(kind) && !sheet && !file;
function* findShortTotals(finder) {
  const { sheet, cells } = finder;
  for (const cell of cells) {
    if (finder.isTurn()) yield;
    if (!cell.hasFormula || !finder.about(cell).isTotal) continue;
    const nodes = cellsIn(cell);
    const refs = nodes.filter(isHere);
    const inTotals = nodes
      .filter(({ type, name }) => type === 'call' && TOTALS.has(name))
      .flatMap(({ parts }) => parts.filter(isHere));
    const missed = { rows: new Set(), columns: new Set() };
    let subtotals = null;
    for (const { start, end } of inTotals) {
      const isDown = start.column === cell.column && end.column === cell.column;
      const isAcross = start.row === cell.row && end.row === cell.row;
      if (isDown === isAcross) continue;
      const own = isDown ? 'row' : 'column';
      const way = isDown ? DOWN : SIDEWAYS;
      const from = Math.min(start[own], end[own]);
      const to = Math.max(start[own], end[own]);
      const isCounted = (at) =>
        refs.some((one) => isWithin(at, areaOf(one))) ||
        (subtotals ??= inSubtotals(finder, refs)).some((one) =>
          isWithin(at, one),
        );
      for (const [first, step] of [
        [to, 1],
        [from, -1],
      ]) {
        const edge = { row: cell.row, column: cell.column, [own]: first };
        const run = [];
        for (
          let at = next(sheet, edge, way, step);
          at?.isNumber &&
          at !== cell &&
          (!at.isDate || cell.isDate) &&
          !finder.isTotal(at) &&
          !isCounted(at) &&
          !isUsedWith(finder, at, cell);
          at = next(sheet, at, way, step)
        )
          run.push(at);
        // 2027 on top of a column, or in front of a row.
        if (
          step === -1 &&
          run.length > 0 &&
          (isYear(run.at(-1)) || (isDown && isCounter(sheet, run.at(-1))))
        )
          run.pop();
        if (
          step === -1 &&
          !isDown &&
          run.length > 0 &&
          NAMES_ROWS.test(headingOf(finder, run.at(-1).column))
        )
          run.pop();
        for (const one of run)
          missed[isDown ? 'rows' : 'columns'].add(one[own]);
      }
    }
    const words = [
      missed.rows.size > 0 && leftOut('row', [...missed.rows], String),
      missed.columns.size > 0 &&
        leftOut('column', [...missed.columns], lettersOf),
    ].filter(Boolean);
    if (words.length > 0)
      finder.say(
        'total',
        cell,
        `${cell.key} ${words}`,
        cut(cell.formula, `, without ${words.join(' and ')}`),
        valueOf(cell),
      );
  }
}

// 4. An answer of a spill has the formula of its first cell.
function* findErrors(finder) {
  for (const cell of finder.cells) {
    if (finder.isTurn()) yield;
    const owner = finder.owners.get(cell);
    const isLost = cell.hasFormula && finder.about(cell).hasLostCell;
    if (!cell.error && !isLost) continue;
    const error = cell.error || '#REF!';
    const from = cell.hasFormula ? cell : owner;
    if (from?.hasFormula)
      finder.say(
        'error',
        cell,
        `${error} ${owner ? owner.place : cell.key}`,
        `${error} in ${from.formula}`,
      );
    else finder.say('error', cell, error, error);
  }
}

// 5. 007 is a code. Over 15 digits a real number loses the last ones. "1,250", "$40", "12%"
// and "(500)" are numbers to Excel too.
const NUMBER =
  /^(?:[-+]?[$€£¥]?|[$€£¥]-)(?:(?:0|[1-9]\d*|[1-9]\d{0,2}(?:,\d{3})+)(?:\.\d*)?|\.\d+)%?$/;
const isNumberText = (cell) =>
  Boolean(cell?.text) &&
  !cell.hasFormula &&
  NUMBER.test(cell.text.trim().replace(/^\(([^-+].*)\)$/, '$1')) &&
  cell.text.replace(/\D/g, '').length <= 15;
// 02139, 10235B or AB-1023: then the others in that column are codes as well.
const CODE = /^(0\d+|\d{4,}[a-z]|[a-z]{1,4}-?\d{2,})$/i;
function* findTexts(finder) {
  const { sheet, cells } = finder;
  const columns = new Map();
  for (const cell of cells) {
    if (finder.isTurn()) yield;
    let own = columns.get(cell.column);
    if (!own) columns.set(cell.column, (own = { texts: [] }));
    if (CODE.test(cell.text.trim())) own.hasCode = true;
    if (cell.isNumber) own.hasNumber = true;
    else if (isNumberText(cell) && !finder.owners.has(cell)) {
      const isHeading =
        sheet.headings.has(cell.place) ||
        (!sheet.at(cell.row - 1, cell.column) &&
          !isNumberText(sheet.at(cell.row + 1, cell.column)) &&
          // Below numbers and an empty cell, only a year can be a new heading.
          (!own.hasNumber || /^(?:19|20)\d\d$/.test(cell.text.trim())));
      if (!isHeading) own.texts.push(cell);
    }
  }
  for (const { hasNumber, hasCode, texts } of columns.values())
    if (!hasCode && (hasNumber || texts.length >= 3))
      for (const cell of texts)
        finder.say('text', cell, '', '', cell.text.trim());
}

// 6, 7 and 10. What is in the formula itself.
function* findInFormulas(finder, used) {
  for (const cell of finder.cells) {
    if (finder.isTurn()) yield;
    if (!cell.hasFormula) continue;
    const { fixed, volatile, files } = finder.about(cell);
    if (fixed.length > 0)
      finder.say(
        'fixed',
        cell,
        cell.key,
        `${listed(fixed)} in ${cell.formula}`,
        valueOf(cell),
      );
    if (volatile.length > 0)
      finder.say(
        'volatile',
        cell,
        cell.key,
        `${listed(volatile)} in ${cell.formula}`,
        valueOf(cell),
      );
    for (const file of files) {
      used.add(file.toLowerCase());
      finder.say('link', cell, `${file} ${cell.key}`, file);
    }
  }
}

// 9. Rows without anything in them don't matter.
const BY_FILTER = 'Probably hidden by the filter';
function hiddenIn(sheet, cells) {
  if (sheet.hiddenRows.length + sheet.hiddenColumns.length === 0) return [];
  const rows = [...new Set(cells.map(({ row }) => row))];
  const columns = [...new Set(cells.map(({ column }) => column))];
  const areas = sheet.filters.map(readRange).filter(Boolean);
  // The heading of a filter always shows.
  const byFilter = (row) =>
    areas.some(({ top, bottom }) => row > top && row <= bottom);
  const found = [];
  const add = (from, to, one, name, detail = '') =>
    found.push({
      place:
        from === to
          ? `${one} ${name(from)}`
          : `${one}s ${name(from)} to ${name(to)}`,
      count: String(to - from + 1),
      detail,
      value: '',
    });
  // Where the range of a filter starts or stops, a run of rows is cut in two.
  const cuts = [
    ...new Set(areas.flatMap(({ top, bottom }) => [top + 1, bottom + 1])),
  ].sort((one, two) => one - two);
  for (const [from, to] of sheet.hiddenRows) {
    const starts = [from, ...cuts.filter((row) => row > from && row <= to)];
    starts.forEach((start, index) => {
      const end = index + 1 < starts.length ? starts[index + 1] - 1 : to;
      if (rows.some((row) => row >= start && row <= end))
        add(start, end, 'Row', String, byFilter(start) ? BY_FILTER : '');
    });
  }
  for (const [from, to] of sheet.hiddenColumns)
    if (columns.some((column) => column >= from && column <= to))
      add(from, to, 'Column', lettersOf);
  return found;
}

// ---- All of it ----

// Tells two long formulas apart when what is kept of them is the same.
const CUT = '…';
function printOf(text) {
  let one = 5381;
  let two = 52711;
  for (let at = 0; at < text.length; at++) {
    const code = text.charCodeAt(at);
    one = Math.imul(one, 33) ^ code;
    two = Math.imul(two, 31) ^ code;
  }
  return `${(one >>> 0).toString(36)}-${(two >>> 0).toString(36)}`;
}
// First under each other, and then what is left next to each other.
function* joined(finder) {
  const { found } = finder;
  const at = new Map();
  const idOf = ({ same }, row, column) => `${row}:${column} ${same}`;
  for (const one of found) {
    if (finder.isTurn()) yield;
    at.set(idOf(one, one.cell.row, one.cell.column), one);
  }
  const groups = [];
  const isUsed = new Set();
  const runFrom = (one, way) => {
    const run = [];
    let { row, column } = one.cell;
    for (let own = one; own && !isUsed.has(own);) {
      run.push(own);
      row += way.rows;
      column += way.columns;
      own = at.get(idOf(one, row, column));
    }
    return run;
  };
  const take = (run) => {
    for (const one of run) isUsed.add(one);
    groups.push(run);
  };
  // As they were found: down a column, or from left to right.
  for (const way of [DOWN, SIDEWAYS])
    for (const one of found) {
      if (finder.isTurn()) yield;
      if (isUsed.has(one)) continue;
      const run = runFrom(one, way);
      if (run.length > 1 || way === SIDEWAYS) take(run);
    }
  yield;
  const byKind = new Map();
  for (const run of groups) {
    const { kind } = run[0];
    if (!byKind.has(kind)) byKind.set(kind, []);
    byKind.get(kind).push(run);
  }
  const all = [];
  for (const runs of byKind.values()) {
    yield;
    runs.sort(
      ([{ cell: one }], [{ cell: two }]) =>
        one.row - two.row || one.column - two.column,
    );
    // The rest is only counted.
    const { kind } = runs[0][0];
    const kept = runs.slice(0, MOST_OF_A_KIND).map((run) => {
      const [first] = run;
      return {
        place:
          run.length > 1
            ? `${first.cell.place} to ${run.at(-1).cell.place}`
            : first.cell.place,
        count: String(run.length),
        detail: cut(first.detail),
        ...(cut(first.detail).includes(CUT) && { print: printOf(first.same) }),
        value: first.value.slice(0, 80),
      };
    });
    all.push({ kind, kept, count: runs.length });
  }
  return all;
}

function* findInSheet(sheet, known, used) {
  const finder = new Finder(sheet, known);
  yield* finder.start();
  const seen = new Set();
  const isDone = (cell) => seen.has(cell);
  for (const way of [DOWN, SIDEWAYS]) {
    yield* findTyped(finder, way, isDone);
    for (const { cell } of finder.found) seen.add(cell);
  }
  for (const way of [DOWN, SIDEWAYS]) {
    yield* findDiffering(finder, way, isDone);
    for (const { cell } of finder.found) seen.add(cell);
  }
  yield* findShortTotals(finder);
  yield* findErrors(finder);
  yield* findTexts(finder);
  yield* findInFormulas(finder, used);
  const found = yield* joined(finder);
  yield;
  const hidden = hiddenIn(sheet, finder.cells);
  return [...found, { kind: 'rows', kept: hidden, count: hidden.length }];
}

const HIDDEN = { hidden: 'Hidden', veryHidden: 'Very hidden' };
const whole = (kind, detail, sheet = '') => ({
  kind,
  sheet,
  place: '',
  count: '',
  detail: cut(detail),
  value: '',
});

// Gives { findings, more } at its end. more says how many of a kind were left out.
export function* findSteps(book) {
  const known = new Map();
  const used = new Set();
  // How many there are of a kind that aren't in all.
  const many = {};
  const all = Object.fromEntries(Object.keys(KINDS).map((kind) => [kind, []]));
  for (const sheet of book.sheets) {
    for (const { kind, kept, count } of yield* findInSheet(
      sheet,
      known,
      used,
    )) {
      const { name } = sheet;
      all[kind].push(...kept.map((one) => ({ ...one, kind, sheet: name })));
      many[kind] = (many[kind] ?? 0) + count - kept.length;
    }
    if (HIDDEN[sheet.state])
      all.sheet.push(whole('sheet', HIDDEN[sheet.state], sheet.name));
    if (sheet.isMacro)
      all.macros.push(whole('macros', 'Excel 4.0 macros', sheet.name));
  }
  for (const { name, formula } of book.names)
    for (const file of filesIn(formula)) {
      used.add(file.toLowerCase());
      all.link.push(whole('link', `${file} in the name ${name}`));
    }
  for (const file of new Set(book.links))
    if (!used.has(file.toLowerCase())) all.link.push(whole('link', file));
  if (book.hasMacros) all.macros.unshift(whole('macros', 'Macros'));
  if (book.isManual) all.manual.push(whole('manual', ''));

  const findings = [];
  const more = {};
  for (const [kind, ones] of Object.entries(all)) {
    const room = Math.min(MOST_OF_A_KIND, MOST - findings.length);
    const kept = ones.slice(0, room);
    const left = ones.length - kept.length + (many[kind] ?? 0);
    if (left > 0) more[kind] = left;
    findings.push(...kept);
  }
  return {
    findings: findings.map((one) => ({
      ...one,
      sheet: showSigns(one.sheet),
      detail: showSigns(one.detail),
      value: withoutPath(showSigns(one.value)),
    })),
    more,
  };
}
// All of it at once.
export function findIn(book) {
  const steps = findSteps(book);
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}
