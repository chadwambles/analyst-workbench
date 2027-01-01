// From a formula to SQL and DAX. R8 to R11 in specs/formula-converter.md.
// A value is { kind, text, tight }: what it is, how it is written, and how tightly its
// parts hold together, so parentheses only come where they are needed. canFail: whether
// a sheet can show an error for it. isInt: a whole number that every program writes the
// same way. isExact: SQL Server compares it with its capital letters.
import { allNodes, inside } from '../../lib/formula/read.js';
import { bare, typedValue } from '../../lib/formula/tree.js';
import {
  cellsOf,
  isCell,
  isFixed,
  isRange,
  isRef,
  keyOf,
  lookupsIn,
  plainRef,
} from './cells.js';
import { conditionOf, dateIn, isRealDate } from './conditions.js';
import { reasonOf, refuse, twoKinds, WHY } from './refuse.js';
import { isDaxWord, writerFor } from './writers.js';

const ATOM = 9;
const NEGATIVE = 4;
const TIMES = 3;
const PLUS = 2;
const JOIN = 1;
const COMPARE = 0;
const NOT = -1;
const AND = -2;
const OR = -3;
const ANY = -9;
const LONGEST = 40000;

const COMPARES = ['=', '<>', '<', '<=', '>', '>='];
const isNumeric = (kind) => kind === 'whole' || kind === 'number';
const isDate = (kind) => kind === 'date' || kind === 'datetime';
const isTruth = (kind) => kind === 'yesno' || kind === 'condition';

// What stands in for a column that isn't named yet: the rest is still looked at, because
// something that can't be converted comes first.
const UNKNOWN = '?';

const SIMPLE_TOTALS = ['SUM', 'AVERAGE', 'MIN', 'MAX', 'COUNT', 'COUNTA'];
// The total, where its range is, and where the first range with a condition is.
const WITH_CONDITIONS = {
  SUMIF: ['SUM', null, 0],
  SUMIFS: ['SUM', 0, 1],
  COUNTIF: ['ROWS', null, 0],
  COUNTIFS: ['ROWS', null, 0],
  AVERAGEIF: ['AVERAGE', null, 0],
  AVERAGEIFS: ['AVERAGE', 0, 1],
  MINIFS: ['MIN', 0, 1],
  MAXIFS: ['MAX', 0, 1],
};
const LOOKUPS = ['VLOOKUP', 'XLOOKUP', 'INDEX'];
const CONVERTED = [
  ...['IF', 'IFS', 'SWITCH', 'AND', 'OR', 'NOT', 'ISBLANK', 'IFERROR', 'IFNA'],
  ...['LET', 'ROUND', 'INT', 'ABS', 'SQRT', 'POWER', 'MOD', 'LEFT', 'RIGHT'],
  ...['MID', 'LEN', 'UPPER', 'LOWER', 'TRIM', 'SUBSTITUTE', 'CONCATENATE'],
  ...['TODAY', 'DATE', 'YEAR', 'MONTH', 'DAY', 'WEEKDAY', 'EDATE', 'EOMONTH'],
  ...['DAYS', 'ROWS', 'COUNTUNIQUE', 'SUMPRODUCT', 'HLOOKUP'],
  ...SIMPLE_TOTALS,
  ...Object.keys(WITH_CONDITIONS),
  ...LOOKUPS,
];

const isCall = (node, name) => node?.type === 'call' && node.name === name;
const isLeftOut = (node) => !node || bare(node).type === 'empty';

// What is refused whatever the cells are: from left to right.
function checkParts(tree) {
  let deepest = [[tree, 0]];
  while (deepest.length > 0) {
    const [node, depth] = deepest.pop();
    if (depth > 400) refuse(tree, WHY.tooDeep);
    for (const part of inside(node)) deepest.push([part, depth + 1]);
  }
  // What a function is directly in, for the two that only go inside another one.
  const around = new Map();
  for (const node of allNodes(tree)) {
    for (const part of inside(node)) around.set(bare(part), node);
    const { type } = node;
    if (type === 'apply') {
      const { what } = node;
      refuse(what, WHY.unseen, { name: Boolean(what.name) });
    }
    if (type === 'array' || type === 'list') refuse(node, WHY.list);
    if (type === 'error')
      refuse(node, 'There is an error in the formula itself. Repair it first.');
    if (type === 'name' && !node.isOwn) refuse(node, WHY.unseen);
    if (isRef(node) && node.file) refuse(node, WHY.unseen);
    if (type === 'ref' && node.kind === 'spill') refuse(node, WHY.list);
    if (type === 'before' && node.sign === '@')
      refuse(node, 'It takes one value of a range. Type that cell.');
    if (type === 'number' && !Number.isFinite(node.value))
      refuse(node, WHY.tooLarge);
    // Two words are no ranges that share a cell.
    if (type === 'sign' && node.sign === ' ' && bare(node.left).type === 'name')
      refuse(node, WHY.unseen);
    if (type === 'sign' && [':', ' ', ','].includes(node.sign))
      refuse(node, WHY.place);
    if (type !== 'call') continue;
    if (node.isOwn) refuse(node, WHY.unseen, { name: true });
    const outer = around.get(node);
    if (node.name === 'UNIQUE' && isCall(outer, 'ROWS')) continue;
    if (node.name === 'MATCH' && isCall(outer, 'INDEX')) continue;
    if (!CONVERTED.includes(node.name))
      refuse(node, reasonOf(node.name), { name: true });
  }
}

// The smallest part of a formula with cells of two rows.
const withTwoRows = (tree, cells) =>
  allNodes(tree)
    .filter((part) => {
      const rows = allNodes(part)
        .filter((one) => cells.includes(one))
        .map(({ start }) => start.row);
      return new Set(rows).size > 1;
    })
    .at(-1);

// Every total and lookup in the formula has to be about the same rows.
export function toDatabase({ tree, text, item, decimalComma }) {
  const { from: source, to } = item;
  const write = writerFor(to);
  checkParts(tree);

  const cells = cellsOf(tree, text);
  if (cells.length > 40) refuse(tree, WHY.tooMany);
  const rows = new Map(item.refs.map((row) => [plainRef(row.ref), row]));
  const lookups = lookupsIn(tree);
  const known = new Map();
  let missing = '';
  for (const { key, ref, needs } of cells) {
    const row = rows.get(plainRef(ref)) ?? {
      ...{ table: '', column: '', kind: '', value: '', empties: '' },
    };
    // The second table of a lookup is never the first one without somebody saying so.
    const table =
      row.table.trim() || (lookups.has(key) ? '' : item.table.trim());
    const isValue = row.kind === 'value';
    const isOpen = isValue
      ? row.value.trim() === ''
      : row.kind === '' || row.column.trim() === '' || table === '';
    // A cell with $ stays the same for all rows, so it is no column.
    const isWrong = needs === 'value' && ref.includes('$') && !isValue;
    if ((isOpen || isWrong) && missing === '') missing = ref;
    known.set(key, { ...row, table, isValue, isOpen: isOpen || isWrong });
  }

  // Cells of two rows. One value is no row.
  let row = null;
  const byRow = [];
  for (const node of allNodes(tree)) {
    if (node.type !== 'ref' || !isCell(node) || isFixed(node)) continue;
    if (known.get(keyOf(node))?.isValue) continue;
    row ??= node.start.row;
    byRow.push(node);
    if (row !== node.start.row) refuse(withTwoRows(tree, byRow), WHY.above);
  }

  const setting = { source, write, to, text, known, tree, decimalComma };
  // Once to see what is in it, and once to write it that way.
  const seen = pass(setting, { mode: 'where', hasRow: false });
  const isBoth = seen.hasRow && seen.totals.length > 0;
  const sets = new Set(seen.totals);
  let made = seen;
  let where = '';
  if (isBoth) made = pass(setting, { mode: 'over', hasRow: true });
  else if (sets.size > 1) made = pass(setting, { mode: 'case', hasRow: false });
  else [where = ''] = sets;

  if (missing) return { missing };
  if (made.late) throw made.late;

  const shape = isBoth ? 'both' : seen.totals.length > 0 ? 'total' : 'row';
  const found = made.found;
  if (
    cells.some(
      ({ key }) =>
        !known.get(key).isValue &&
        known.get(key).empties !== 'no' &&
        (write.isSql || !lookups.has(key)),
    )
  )
    found.add('empty');
  if (shape !== 'total') {
    if (made.moves) found.add('moving');
  } else if (!write.isSql) found.add('filters');
  const table = made.table || item.table.trim();
  const from = write.isSql && table ? `\nFROM ${write.table(table)}` : '';
  const filter = write.isSql && where ? `\nWHERE ${where}` : '';
  const result = write.isSql
    ? `SELECT\n  ${made.text} AS result${from}${made.joins.join('')}${filter}`
    : made.text;
  return { missing: '', text: made.text, result, shape, found };
}

// One time through the formula. mode: how a total with conditions is written: with a
// WHERE behind it, with a CASE in it, or with OVER for each row.
function pass(setting, { mode, hasRow: wasRow }) {
  const { write, source, to, text, known, tree, decimalComma } = setting;
  const found = new Set();
  // PostgreSQL counts the spaces at the end, as a sheet does.
  const note = (id) => {
    if (id !== 'spaces' || to !== 'postgresql') found.add(id);
  };
  const totals = [];
  const joins = [];
  const aliases = new Map();
  // The rows of the first range of each table.
  const rowsByTable = new Map();
  const names = new Map();
  const taken = new Set();
  let hasRow = false;
  let moves = false;
  let table = '';
  let tableNode = null;
  let late = null;
  const hasJoin =
    write.isSql &&
    allNodes(tree).some(
      ({ type, name }) => type === 'call' && LOOKUPS.includes(name),
    );

  const made = (kind, words, tight, more) => {
    if (words.length > LONGEST) refuse(tree, WHY.tooLong);
    return { kind, text: words, tight, ...more };
  };
  const held = (value, least) =>
    value.tight >= least ? value.text : `(${value.text})`;
  // The tables may still be changed, so this only counts once everything is named.
  const later = (node, why) => {
    try {
      refuse(node, why);
    } catch (error) {
      late ??= error;
    }
  };

  // The name of LET that a node is, or the node itself.
  const look = (node) => {
    let one = bare(node);
    while (one.type === 'name' && names.has(one.name.toLowerCase())) {
      const to = names.get(one.name.toLowerCase());
      if (!to.node) break;
      one = bare(to.node);
    }
    return one;
  };

  function addTable(node, name, isOpen) {
    if (isOpen) return;
    if (!table) {
      table = name;
      tableNode = node;
    } else if (table.toLowerCase() !== name.toLowerCase() && tableNode)
      later(node, WHY.twoTables);
  }
  const written = ({ table: own, column, isOpen }, alias) => {
    if (isOpen && (column.trim() === '' || own === '')) return UNKNOWN;
    const name = write.column(column);
    if (!write.isSql) return `${write.table(own)}${name}`;
    if (alias) return `${alias}.${name}`;
    return hasJoin ? `${write.table(own)}.${name}` : name;
  };
  const kindOf = ({ kind, isOpen }) => (isOpen && kind === 'value' ? '' : kind);
  const canBeEmpty = ({ empties }) => empties !== 'no';

  // One value for all rows, as it is typed under "What each cell is".
  function oneValue(info) {
    const typed = info.value;
    const plain = typed.trim();
    if (plain === '') return { kind: '', typed: undefined };
    // With a decimal comma this is a thousand, and never 1.
    if (decimalComma && /^-?[1-9]\d{0,2}(?:\.\d{3})+$/.test(plain))
      return { kind: 'text', typed };
    const number = decimalComma ? plain.replace(',', '.') : plain;
    if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(number))
      return {
        kind: Number.isInteger(Number(number)) ? 'whole' : 'number',
        typed: Number(number),
      };
    if (/^(?:true|false)$/i.test(plain))
      return { kind: 'yesno', typed: /^true$/i.test(plain) };
    const day = dateIn(plain);
    if (day) return { kind: 'date', day };
    return { kind: 'text', typed };
  }
  function typedAs({ kind, typed, day }) {
    if (day) return made('date', write.date(...day), ATOM);
    if (typed === undefined) return made(kind, UNKNOWN, ATOM);
    if (typeof typed === 'number')
      return made(
        Number.isInteger(typed) ? 'whole' : 'number',
        write.number(typed),
        typed < 0 ? NEGATIVE : ATOM,
        { typed, isInt: Number.isInteger(typed) },
      );
    if (typeof typed === 'boolean')
      return made('yesno', typed ? write.yes : write.no, ATOM, { typed });
    return made('text', write.text(typed), ATOM, { typed });
  }

  const infoOf = (node) => known.get(keyOf(node));
  // A cell of the row that is a column, and not one value.
  const columnCell = (node) => {
    const one = look(node);
    if (!isRef(one) || !isCell(one)) return null;
    const info = infoOf(one);
    return info.isValue ? null : info;
  };
  function addRow(node, info) {
    hasRow = true;
    addTable(node, info.table, info.isOpen);
  }

  // fallback: what an empty yes or no counts as.
  function cellValue(node) {
    const info = infoOf(node);
    if (info.isValue) return typedAs(oneValue(info));
    addRow(node, info);
    const x = written(info);
    const kind = kindOf(info);
    if (!canBeEmpty(info))
      return made(kind, x, ATOM, { isInt: kind === 'whole' });
    if (isDate(kind)) refuse(node, WHY.emptyDate);
    const instead = isNumeric(kind)
      ? '0'
      : kind === 'yesno'
        ? write.no
        : write.text('');
    if (kind === '') return made('', x, ATOM);
    return made(kind, `COALESCE(${x}, ${instead})`, ATOM, {
      ...(kind === 'whole' && { raw: x }),
      isInt: kind === 'whole',
    });
  }

  const memo = new Map();
  function value(node) {
    if (!memo.has(node)) memo.set(node, work(node));
    return memo.get(node);
  }

  function number(node) {
    return asNumber(value(node), node);
  }
  function asNumber(one, node) {
    if (one.kind === '' || isNumeric(one.kind)) return one;
    if (isTruth(one.kind))
      return made(
        'whole',
        write.choose([[asCondition(one, node).text, '1']], '0'),
        ATOM,
        { isInt: true, canFail: one.canFail },
      );
    if (one.kind === 'text') return refuse(node, twoKinds('number', 'text'));
    return refuse(node, WHY.dates);
  }
  function words(node) {
    const one = value(node);
    if (one.kind === '' || one.kind === 'text') return one;
    return refuse(node, twoKinds(one.kind, 'text'));
  }
  function asCondition(one, node) {
    if (one.kind === 'condition') return one;
    if (typeof one.typed === 'boolean')
      return made(
        'condition',
        one.typed ? write.always : write.never,
        write.always === '1 = 1' ? COMPARE : ATOM,
        { typed: one.typed },
      );
    if (one.kind === 'yesno') {
      const isAlone = write.isTrue('') === '';
      return made(
        'condition',
        write.isTrue(held(one, JOIN)),
        isAlone ? one.tight : COMPARE,
        { canFail: one.canFail },
      );
    }
    if (one.kind === '') return made('condition', one.text, ATOM);
    if (isNumeric(one.kind))
      return made('condition', `${held(one, JOIN)} <> 0`, COMPARE, {
        canFail: one.canFail,
      });
    return refuse(node, WHY.yesnoOnly);
  }
  // isIn: the function it is in. AND and OR leave an empty cell out.
  function condition(node, isIn = '') {
    const info = columnCell(node);
    if (isIn === 'AND' && info && !info.isOpen && canBeEmpty(info)) {
      const kind = kindOf(info);
      if (kind === 'yesno' || isNumeric(kind)) {
        addRow(look(node), info);
        const x = `COALESCE(${written(info)}, ${kind === 'yesno' ? write.yes : '1'})`;
        return asCondition(made(kind, x, ATOM), node);
      }
    }
    return asCondition(value(node), node);
  }

  // What shows, or what comes behind THEN.
  function answer(node) {
    return asAnswer(value(node));
  }
  function asAnswer(one) {
    if (one.kind !== 'condition') return one;
    const isPlain = write.asAnswer('') === '';
    if (typeof one.typed === 'boolean')
      return typedAs({ kind: 'yesno', typed: one.typed });
    return made('yesno', write.asAnswer(one.text), isPlain ? one.tight : ATOM, {
      canFail: one.canFail,
    });
  }
  // The answers of one IF have to be of one kind.
  function together(node, answers) {
    let kind = '';
    answers.forEach((one) => {
      if (one.kind === '' || one.kind === kind) return;
      if (kind === '') kind = one.kind;
      else if (isNumeric(kind) && isNumeric(one.kind)) kind = 'number';
      else if (isDate(kind) && isDate(one.kind)) kind = 'datetime';
      else refuse(node, twoKinds(kind, one.kind));
    });
    return {
      kind,
      isInt: answers.every(({ isInt }) => isInt),
      canFail: answers.some(({ canFail }) => canFail),
      isExact: answers.some(({ isExact }) => isExact),
    };
  }

  const typedText = (node) => {
    const one = look(node);
    return one.type === 'text' ? one.value : undefined;
  };

  function isEmptyText(node, sign, other) {
    const isNot = sign === '<>';
    if (!isNot && sign !== '=')
      refuse(node, 'This condition compares with nothing.');
    const info = columnCell(other);
    if (info) {
      const kind = kindOf(info);
      const x = written(info);
      addRow(look(other), info);
      if (kind !== 'text')
        return made(
          'condition',
          isNot ? write.isFilled(x) : write.isEmpty(x),
          write.isSql ? COMPARE : isNot ? NOT : ATOM,
        );
      if (!write.isSql)
        return made('condition', `${x} ${sign} ${write.text('')}`, COMPARE);
      note('spaces');
      return made(
        'condition',
        `COALESCE(${x}, ${write.text('')}) ${sign} ${write.text('')}`,
        COMPARE,
      );
    }
    const one = value(other);
    if (one.kind !== '' && one.kind !== 'text')
      refuse(node, twoKinds(one.kind, 'text'));
    note('spaces');
    return made(
      'condition',
      `${held(one, JOIN)} ${sign} ${write.text('')}`,
      COMPARE,
      { canFail: one.canFail },
    );
  }

  function compare(node, sign, left, right) {
    if (typedText(right) === '') return isEmptyText(node, sign, left);
    if (typedText(left) === '') return isEmptyText(node, sign, right);
    const [one, two] = [value(left), value(right)];
    const canFail = one.canFail || two.canFail;
    const pair = (a, b) =>
      made('condition', `${a} ${sign} ${b}`, COMPARE, { canFail });
    if (isTruth(one.kind) && isTruth(two.kind)) {
      // x=TRUE is x itself.
      for (const [typed, other, at] of [
        [two, one, left],
        [one, two, right],
      ]) {
        if (typeof typed.typed !== 'boolean' || !['=', '<>'].includes(sign))
          continue;
        const words = asCondition(other, at);
        return typed.typed === (sign === '=') ? words : not(words);
      }
      const [a, b] = [asNumber(one, left), asNumber(two, right)];
      return pair(a.text, b.text);
    }
    const isSame =
      one.kind === '' ||
      two.kind === '' ||
      one.kind === two.kind ||
      (isNumeric(one.kind) && isNumeric(two.kind)) ||
      (isDate(one.kind) && isDate(two.kind));
    if (!isSame) refuse(node, twoKinds(one.kind, two.kind));
    if (one.kind === 'text' || two.kind === 'text') {
      note('case');
      note('spaces');
    }
    const side = (value_) =>
      value_.isExact ? write.compared(held(value_, ATOM)) : held(value_, JOIN);
    return pair(side(one), side(two));
  }
  const not = (one) =>
    made('condition', `NOT ${held(one, ATOM)}`, NOT, {
      canFail: one.canFail,
    });

  function math(node, sign) {
    if (sign === '/') return divide(node, node.left, node.right);
    if (sign === '^') return power(node, node.left, node.right);
    const [one, two] = [value(node.left), value(node.right)];
    if (isDate(one.kind) || isDate(two.kind))
      return dates(node, sign, one, two);
    const [a, b] = [asNumber(one, node.left), asNumber(two, node.right)];
    const tight = sign === '*' ? TIMES : PLUS;
    const kind =
      a.kind === '' || b.kind === ''
        ? ''
        : a.kind === 'whole' && b.kind === 'whole'
          ? 'whole'
          : 'number';
    return made(
      kind,
      `${held(a, tight)} ${sign} ${held(b, tight + 1)}`,
      tight,
      {
        isInt: a.isInt && b.isInt,
        canFail: a.canFail || b.canFail,
      },
    );
  }

  function dates(node, sign, one, two) {
    const canFail = one.canFail || two.canFail;
    if (sign === '-' && isDate(one.kind) && isDate(two.kind))
      return between(node, one, two);
    if (one.kind === '' || two.kind === '') return made('', UNKNOWN, ATOM);
    if (
      sign === '*' ||
      (sign === '-' && !isDate(one.kind)) ||
      (isDate(one.kind) && isDate(two.kind))
    )
      return refuse(node, WHY.dates);
    const [day, count] = isDate(one.kind) ? [one, two] : [two, one];
    if (!isNumeric(count.kind)) refuse(node, twoKinds(day.kind, count.kind));
    if (count.kind !== 'whole') refuse(node, WHY.wholeDays);
    const isTyped = count.typed !== undefined;
    const isSmall = to === 'postgresql' || to === 'dax';
    const days = write.wholeNumber(
      isTyped ? count.text : held(count, isSmall ? ATOM : TIMES),
    );
    const how = sign === '-' ? 'takeDays' : 'addDays';
    if (day.kind === 'datetime' && write.addTimeDays) {
      const n = sign === '-' ? `(-${held(count, ATOM)})` : held(count, TIMES);
      return made(day.kind, write.addTimeDays(held(day, PLUS), n), PLUS, {
        canFail,
      });
    }
    return made(
      day.kind,
      write[how](isSmall ? held(day, PLUS) : day.text, days),
      isSmall ? PLUS : ATOM,
      { canFail },
    );
  }
  function between(node, later_, earlier) {
    for (const one of [later_, earlier]) {
      if (one.kind !== '' && !isDate(one.kind))
        refuse(node, twoKinds(one.kind, 'date'));
      if (one.kind === 'datetime') refuse(node, WHY.times);
    }
    const isSign = to === 'postgresql';
    return made(
      'whole',
      write.between(
        isSign ? held(later_, PLUS) : later_.text,
        isSign ? held(earlier, TIMES) : earlier.text,
      ),
      isSign ? PLUS : ATOM,
      {
        isInt: true,
        canFail: later_.canFail || earlier.canFail,
      },
    );
  }

  // How tightly the first part of a division has to hold together.
  const DIVIDED = { postgresql: ATOM, sqlserver: ANY, mysql: TIMES, dax: ANY }[
    to
  ];
  const CASTED = to === 'postgresql' ? ATOM : ANY;
  const noteZero = (b) => {
    if (typeof b.typed !== 'number' || b.typed === 0) note('zero');
  };
  function noteDivision(b) {
    noteZero(b);
    if (to === 'postgresql' || to === 'sqlserver') note('whole');
  }
  function divide(node, first, second) {
    const [a, b] = [number(first), number(second)];
    noteDivision(b);
    const by = write.isSql ? `NULLIF(${b.text}, 0)` : b.text;
    return made(
      'number',
      write.divide(held(a, DIVIDED), by),
      write.isSql ? TIMES : ATOM,
      { canFail: true },
    );
  }
  function power(node, first, second) {
    const [a, b] = [number(first), number(second)];
    if (write.isSql) note('badrow');
    else if (!Number.isInteger(b.typed)) note('root');
    return made('number', write.power(held(a, CASTED), b.text), ATOM, {
      canFail: true,
    });
  }

  // a&b, and CONCATENATE.
  function joinTexts(nodes) {
    const all = [];
    const left = nodes.toReversed();
    while (left.length > 0) {
      const node = left.pop();
      const one = bare(node);
      if (one.type === 'sign' && one.sign === '&')
        left.push(one.right, one.left);
      else all.push(node);
    }
    let canFail = false;
    let isExact = false;
    const parts = all.map((node) => {
      const info = columnCell(node);
      const kind = info ? kindOf(info) : value(node).kind;
      if (!['', 'text', 'whole'].includes(kind)) refuse(node, WHY.joined);
      if (info) {
        addRow(look(node), info);
        const x = written(info);
        return to === 'mysql' && canBeEmpty(info) ? `COALESCE(${x}, '')` : x;
      }
      const one = value(node);
      // While a cell has no kind yet, it can still become a whole number.
      if (one.kind === 'whole' && !one.isInt) later(node, WHY.joinedWhole);
      canFail ||= one.canFail;
      isExact ||= one.isExact;
      if (one.raw) return to === 'mysql' ? `COALESCE(${one.raw}, '')` : one.raw;
      return write.isSql ? one.text : held(one, JOIN);
    });
    return made('text', write.joined(parts), write.isSql ? ATOM : JOIN, {
      canFail,
      isExact,
    });
  }

  function typedCount(node, part, least, why = WHY.typedNumber) {
    const typed = typedValue(look(part));
    if (typeof typed !== 'number') return refuse(node, why);
    if (!Number.isInteger(typed) || typed < least) refuse(node, WHY.noEqual);
    return typed;
  }
  const textCall = (node, name, ...more) => {
    const one = words(node);
    return made('text', `${name}(${[one.text, ...more].join(', ')})`, ATOM, {
      isExact: one.isExact,
      canFail: one.canFail,
    });
  };
  function dateOf(node) {
    const one = value(node);
    if (one.kind !== '' && !isDate(one.kind))
      refuse(node, twoKinds(one.kind, 'date'));
    return one;
  }
  // A whole number of months.
  function monthsOf(node, part) {
    const one = number(part);
    if (one.kind !== '' && one.kind !== 'whole') refuse(node, WHY.noEqual);
    return held(
      one,
      write.isSql ? (to === 'postgresql' ? NEGATIVE : TIMES) : ANY,
    );
  }

  // raw: the same without the 0 for an empty number. In a text an empty cell is empty.
  const rawOf = ({ raw, text: own }) => raw ?? own;
  // several: IFS and SWITCH, which DAX writes as SWITCH, also with one case.
  function choose(node, pairs, last, several = false) {
    const answers = [
      ...pairs.map(([, then]) => then),
      ...(last ? [last] : []),
    ].map(answer);
    const more = together(node, answers);
    if (!last) note('norule');
    const withTexts = (texts) =>
      write.choose(
        pairs.map(([when], at) => [when.text, texts[at]]),
        last ? texts.at(-1) : null,
        several,
      );
    return made(
      more.kind,
      withTexts(answers.map(({ text: own }) => own)),
      ATOM,
      {
        ...more,
        ...(answers.some(({ raw }) => raw) && {
          raw: withTexts(answers.map(rawOf)),
        }),
        canFail: more.canFail || !last || pairs.some(([when]) => when.canFail),
      },
    );
  }

  function call(node) {
    const { name, parts } = node;
    const [first, second, third] = parts;
    if (name in WITH_CONDITIONS || SIMPLE_TOTALS.includes(name))
      return total(node);
    switch (name) {
      case 'IF': {
        if (parts.length < 3) refuse(node, WHY.otherwise);
        return choose(node, [[condition(first), second]], third);
      }
      case 'IFS': {
        const pairs = [];
        for (let at = 0; at < parts.length; at += 2) {
          if (typedValue(parts[at]) === true)
            return pairs.length > 0
              ? choose(node, pairs, parts[at + 1], true)
              : answer(parts[at + 1]);
          pairs.push([condition(parts[at]), parts[at + 1]]);
        }
        return choose(node, pairs, null, true);
      }
      case 'SWITCH':
        return switchOf(node);
      case 'AND':
      case 'OR': {
        const all = parts.map((part) => condition(part, name));
        const isMaybeEmpty = (part) => {
          const info = columnCell(part);
          return info && !info.isOpen && canBeEmpty(info);
        };
        if (parts.every(isMaybeEmpty)) note('onlyempty');
        const tight = name === 'AND' ? AND : OR;
        if (all.length === 1) return all[0];
        const sign = name === 'AND' ? write.and : write.or;
        return made(
          'condition',
          all.map((one) => held(one, tight + 1)).join(sign),
          tight,
          { canFail: all.some(({ canFail }) => canFail) },
        );
      }
      case 'NOT':
        return not(condition(first));
      case 'ISBLANK': {
        const info = columnCell(first);
        if (!info)
          refuse(node, 'Only a cell with a column of its own can be empty.');
        addRow(look(first), info);
        return made(
          'condition',
          write.isEmpty(written(info)),
          write.isSql ? COMPARE : ATOM,
        );
      }
      case 'IFERROR':
        return ifError(node);
      case 'IFNA': {
        const one = look(first);
        if (one.type === 'call' && LOOKUPS.includes(one.name))
          return lookup(one, second);
        return refuse(node, 'IFNA only has an equal around a lookup.');
      }
      case 'LET':
        return letOf(node);
      case 'ROUND': {
        const one = number(first);
        note('rounding');
        const typed = isLeftOut(second) ? 0 : typedValue(look(second));
        if (typeof typed === 'number' && !Number.isInteger(typed))
          refuse(node, WHY.noEqual);
        let places = String(typed);
        if (typeof typed !== 'number') {
          const own = number(second);
          if (own.kind !== '' && own.kind !== 'whole')
            refuse(node, WHY.noEqual);
          places = write.wholeNumber(held(own, CASTED));
        }
        return made(
          'number',
          write.round(held(one, CASTED), places),
          ATOM,
          one.canFail && { canFail: true },
        );
      }
      case 'INT': {
        const one = number(first);
        if (one.kind === 'number') note('decimals');
        return made('whole', write.int(one.text), ATOM, {
          isInt: one.isInt,
          canFail: one.canFail,
        });
      }
      case 'ABS': {
        const one = number(first);
        return made(one.kind, `ABS(${one.text})`, ATOM, {
          isInt: one.isInt,
          canFail: one.canFail,
        });
      }
      case 'SQRT':
        note(write.isSql && to !== 'mysql' ? 'badrow' : 'root');
        return made('number', `SQRT(${number(first).text})`, ATOM, {
          canFail: true,
        });
      case 'POWER':
        return power(node, first, second);
      case 'MOD':
        return mod(first, second);
      case 'LEFT':
      case 'RIGHT':
        return textCall(
          first,
          name,
          second && !isLeftOut(second)
            ? typedCount(node, second, 0)
            : second
              ? 0
              : 1,
        );
      case 'MID': {
        const one = words(first);
        const from = typedCount(node, second, 1);
        const count = typedCount(node, third, 0);
        return made(
          'text',
          write.part(one.text, from, count),
          ATOM,
          one.kind && { isExact: one.isExact, canFail: one.canFail },
        );
      }
      case 'LEN': {
        const one = words(first);
        return made(
          'whole',
          write.length(to === 'sqlserver' ? held(one, PLUS) : one.text),
          to === 'sqlserver' ? PLUS : ATOM,
          { isInt: true, canFail: one.canFail },
        );
      }
      case 'UPPER':
      case 'LOWER':
        return textCall(first, name);
      case 'TRIM': {
        const one = words(first);
        return made('text', write.trim(one.text), ATOM, {
          isExact: one.isExact,
          canFail: one.canFail,
        });
      }
      case 'SUBSTITUTE': {
        if (parts.length > 3) refuse(node, WHY.noEqual);
        const [one, old, next] = parts.map(words);
        return made(
          'text',
          write.substitute(
            to === 'sqlserver' ? held(one, ATOM) : one.text,
            old.text,
            next.text,
          ),
          ATOM,
          {
            isExact: to === 'sqlserver',
            canFail: one.canFail,
          },
        );
      }
      case 'CONCATENATE':
        return joinTexts(parts);
      case 'TODAY':
        note('today');
        return made('date', write.today, ATOM);
      case 'DATE': {
        const day = parts.map((part) => typedValue(look(part)));
        if (parts.some(isLeftOut) || !isRealDate(...day))
          refuse(node, WHY.noEqual);
        if (source === 'excel' && day[0] === 1900 && day[1] < 3)
          note('olddates');
        return made('date', write.date(...day), ATOM);
      }
      case 'YEAR':
      case 'MONTH':
      case 'DAY': {
        const one = dateOf(first);
        return made('whole', write.datePart(name, one.text), ATOM, {
          isInt: true,
          canFail: one.canFail,
        });
      }
      case 'WEEKDAY': {
        const type = second ? typedValue(look(second)) : 1;
        if (type !== 1 && type !== 2) refuse(node, WHY.noEqual);
        const one = dateOf(first);
        note('weekday');
        const isSum =
          to === 'sqlserver' ||
          (to === 'mysql' && type === 2) ||
          (to === 'postgresql' && type === 1);
        return made(
          'whole',
          write.weekday(one.text, type),
          isSum ? PLUS : ATOM,
          { isInt: true, canFail: one.canFail },
        );
      }
      case 'EDATE':
      case 'EOMONTH': {
        const one = dateOf(first);
        if (one.kind === 'datetime') refuse(node, WHY.noEqual);
        const months = monthsOf(node, second);
        return made(
          'date',
          name === 'EDATE'
            ? write.addMonths(
                to === 'postgresql' ? held(one, PLUS) : one.text,
                months,
              )
            : write.endOfMonth(one.text, months),
          ATOM,
          { canFail: one.canFail },
        );
      }
      case 'DAYS':
        return between(node, dateOf(first), dateOf(second));
      case 'ROWS':
      case 'COUNTUNIQUE':
      case 'SUMPRODUCT':
        return total(node);
      case 'HLOOKUP': {
        const near = parts[3] && typedValue(parts[3]);
        return refuse(
          node,
          near === false || (near === 0 && !isLeftOut(parts[3]))
            ? 'It looks for a name in the first row. In a database that is the name of a column, so type that column.'
            : WHY.near,
        );
      }
      default:
        return lookup(node, null);
    }
  }

  function switchOf(node) {
    const [what, ...rest] = node.parts;
    const last = rest.length % 2 === 1 ? rest.at(-1) : null;
    const isTrue = typedValue(what) === true;
    const cell = columnCell(what);
    if (cell && !cell.isOpen && canBeEmpty(cell))
      for (let at = 0; at + 1 < rest.length; at += 2)
        if (['', false].includes(typedValue(look(rest[at]))))
          refuse(node, WHY.emptySwitch);
    const cases = [];
    for (let at = 0; at + 1 < rest.length; at += 2)
      cases.push([rest[at], rest[at + 1]]);
    const isPlain =
      !write.isSql && !isTrue && cases.every(([one]) => typedText(one) !== '');
    const pairs = cases.map(([one, then]) => [
      isTrue ? condition(one) : compare(node, '=', what, one),
      then,
    ]);
    const all = choose(node, pairs, last, true);
    if (!isPlain) return all;
    // SWITCH of DAX compares by itself.
    const answers = [
      ...cases.map(([, then]) => then),
      ...(last ? [last] : []),
    ].map((one) => answer(one).text);
    const list = [
      answer(what).text,
      ...cases.flatMap(([one], at) => [answer(one).text, answers[at]]),
      ...(last ? [answers.at(-1)] : []),
    ];
    return { ...all, text: `SWITCH(${list.join(', ')})` };
  }

  function mod(first, second) {
    const [a, b] = [number(first), number(second)];
    note('zero');
    if (a.kind === 'number' || b.kind === 'number') note('decimals');
    const kind = a.kind === 'whole' && b.kind === 'whole' ? 'whole' : 'number';
    if (!write.isSql)
      return made(
        kind,
        `IF(${held(b, JOIN)} = 0, BLANK(), MOD(${a.text}, ${b.text}))`,
        ATOM,
        { canFail: true },
      );
    const times = write.divide(held(a, DIVIDED), `NULLIF(${b.text}, 0)`);
    return made(
      kind,
      `${held(a, PLUS)} - ${held(b, TIMES)} * FLOOR(${times})`,
      PLUS,
      { canFail: true },
    );
  }

  function ifError(node) {
    const [first, second] = node.parts;
    const one = look(first);
    if (one.type === 'call' && LOOKUPS.includes(one.name))
      return lookup(one, second ?? null);
    if (one.type !== 'sign' || one.sign !== '/' || !second)
      return refuse(node, WHY.hides);
    const [a, b] = [number(one.left), number(one.right)];
    // Another error in one of the two would come through.
    if (a.canFail || b.canFail) refuse(node, WHY.hides);
    if (to === 'postgresql' || to === 'sqlserver') note('whole');
    const instead = answer(second);
    const divided = write.isSql
      ? write.divide(held(a, DIVIDED), held(b, NEGATIVE))
      : `${held(a, TIMES)} / ${held(b, NEGATIVE)}`;
    const result = made('number', divided, TIMES);
    const more = together(node, [instead, result]);
    return made(
      more.kind,
      write.choose([[`${held(b, JOIN)} = 0`, instead.text]], divided),
      ATOM,
      { ...more, isInt: false },
    );
  }

  function letOf(node) {
    const last = node.parts.at(-1);
    const variables = [];
    for (let at = 0; at + 2 < node.parts.length; at += 2) {
      const [name, own] = [node.parts[at], node.parts[at + 1]];
      const key = name.name.toLowerCase();
      if (names.has(key))
        refuse(name, 'This name is there twice. Give each its own.');
      const one = look(own);
      if (isRef(one)) {
        names.set(key, { node: one, isOfRow: isOfRow(one) });
        continue;
      }
      const own_ = value(own);
      if (write.isSql || mode === 'case') {
        names.set(key, { value: own_, isOfRow: isOfRow(own) });
        continue;
      }
      let short = name.name.replace(/\W/g, '_');
      if (
        !/^[A-Za-z_]/.test(short) ||
        isDaxWord(short) ||
        short.toLowerCase() === table.toLowerCase()
      )
        short = `_${short}`;
      while (taken.has(short.toLowerCase())) short += '_';
      taken.add(short.toLowerCase());
      variables.push(`VAR ${short} = ${asAnswer(own_).text}`);
      names.set(key, {
        value: {
          ...asAnswer(own_),
          ...{ text: short, tight: ATOM, typed: undefined },
        },
        isOfRow: isOfRow(own),
      });
    }
    const result = asAnswer(value(last));
    if (variables.length === 0) return value(last);
    return {
      ...result,
      text: `${variables.join('\n')}\nRETURN ${result.text}`,
      tight: ANY,
      isLong: true,
    };
  }

  // One column of a sheet, with what is known of it.
  function rangeOf(node, part, why = null) {
    const one = look(part);
    if (one.type === 'sign') return refuse(node, WHY.byColumn);
    if (['number', 'text', 'yesno'].includes(one.type))
      return refuse(
        node,
        'This takes a column, such as B2:B500, and not one value.',
      );
    if (!isRef(one)) return refuse(node, WHY.list);
    if (isCell(one)) {
      const isSum =
        why === 'SUM' &&
        node.parts.every((own) => isRef(look(own)) && isCell(look(own)));
      return refuse(
        node,
        isSum && node.parts.length === 1
          ? `This adds up one cell, so ${text.slice(one.from, one.to)} by itself is the same.`
          : isSum
            ? `This adds up more than one column. Add them one by one: ${node.parts.map((own) => text.slice(look(own).from, look(own).to)).join('+')}.`
            : 'This takes a column, such as B2:B500, and not one cell.',
      );
    }
    if (one.type === 'table') {
      if (one.items.length > 0 || one.columns.length !== 1)
        refuse(
          node,
          'This takes one column of a table, such as Sales[Amount].',
        );
    } else {
      const { start, end } = one;
      if (!start.column || !end.column) refuse(node, WHY.place);
      if (start.rowFixed !== end.rowFixed)
        refuse(one, why === 'LOOKUP' ? WHY.halfFixed : WHY.running);
      if (start.column !== end.column) refuse(node, manyColumns(node, one));
      if (!start.rowFixed && start.row !== null) moves = true;
    }
    const info = infoOf(one);
    checkOthers(one, info);
    return { info, node: one };
  }
  // SUM(B2:B9)-SUM(B10:B20): both would be all rows of the table here.
  function checkOthers(one, { table: own, isOpen }) {
    if (one.type !== 'ref' || isOpen) return;
    const rows = [one.start.row, one.end.row].sort((a, b) => a - b);
    if (rows.includes(null)) return;
    const name = own.trim().toLowerCase();
    const were = rowsByTable.get(name) ?? rows;
    rowsByTable.set(name, were);
    if (were.join() !== rows.join()) later(one, WHY.otherRows);
  }
  function manyColumns(node, { start, end }) {
    const columns = Math.abs(end.column - start.column) + 1;
    const letters = (column) => {
      let found_ = '';
      for (let rest = column; rest > 0; rest = Math.floor((rest - 1) / 26))
        found_ = String.fromCharCode(65 + ((rest - 1) % 26)) + found_;
      return found_;
    };
    const isOneRow = start.row !== null && start.row === end.row;
    const lowest = Math.min(start.column, end.column);
    const each = Array.from({ length: Math.min(columns, 6) }, (_, at) => {
      const letter = letters(lowest + at);
      const [from, to_] = [start.row ?? '', end.row ?? ''];
      return isOneRow
        ? `${letter}${from}`
        : `SUM(${letter}${from}:${letter}${to_})`;
    });
    const start_ = 'This adds up more than one column.';
    if (node.name !== 'SUM')
      return 'This takes more than one column. Take one column at a time.';
    return columns > 6
      ? `${start_} Add up each column by itself.`
      : `${start_} Add them one by one: ${each.join('+')}.`;
  }
  // SUMIFS(C3:C9,A2:A8,...) adds up the row under the one that fits.
  function checkRows(node, ranges) {
    const rows = ranges
      .filter(({ type }) => type === 'ref')
      .map(({ start, end }) => `${start.row}:${end.row}`);
    if (new Set(rows).size > 1) refuse(node, WHY.sizes);
  }

  // A:A and A1:A500 have the heading in them.
  const hasHeading = ({ type, start }) =>
    type === 'ref' && (start.row === null || start.row === 1);

  function addTotal(node, info, condition_ = '') {
    addTable(node, info.table, info.isOpen);
    totals.push(condition_);
    if (
      hasJoin ||
      (!write.isSql &&
        allNodes(tree).some(
          ({ type, name }) => type === 'call' && LOOKUPS.includes(name),
        ))
    )
      later(node, WHY.lookupAndTotal);
  }

  // over: the columns behind PARTITION BY, or null when it is one total.
  function totalWords(what, x, kind, conditions, over, own) {
    const isCase = mode === 'case' && conditions;
    const of = isCase
      ? `CASE WHEN ${conditions} THEN ${what === 'ROWS' ? '1' : x} END`
      : x;
    let words;
    if (!write.isSql) {
      const inner =
        what === 'ROWS'
          ? `COUNTROWS(${write.table(own.table || table || UNKNOWN)})`
          : `${what}(${x})`;
      if (over?.length > 0)
        words = `CALCULATE(${inner}, ALLEXCEPT(${write.table(own.table || UNKNOWN)}, ${over.join(', ')}))`;
      else words = conditions ? `CALCULATE(${inner}, ${conditions})` : inner;
    } else if (what === 'ROWS') words = isCase ? `COUNT(${of})` : 'COUNT(*)';
    else if (what === 'COUNTA' || what === 'COUNT') words = `COUNT(${of})`;
    else if (what === 'AVERAGE') words = write.average(of);
    else if (what === 'SUM')
      words = kind === 'whole' ? write.wholeSum(of) : write.sum(of);
    else words = `${what}(${of})`;
    if (over && write.isSql)
      words += ` OVER (${over.length > 0 ? `PARTITION BY ${over.join(', ')}` : ''})`;
    const isCount = ['ROWS', 'COUNT', 'COUNTA'].includes(what);
    const isZero =
      what !== 'AVERAGE' &&
      (isCount || !isDate(kind)) &&
      (write.isSql ? !isCount : true) &&
      (!over || (canBeEmpty(own) && !isCount));
    return isZero ? `COALESCE(${words}, 0)` : words;
  }

  // The text that a condition starts with, also in "<>"&T3 and in a cell with one value.
  function startOf(given) {
    const one = look(given);
    if (one.type === 'sign' && one.sign === '&')
      return startOf(one.left)?.startsWith('<>') ? '<>' : undefined;
    if (isRef(one) && isCell(one)) {
      const info = infoOf(one);
      return info.isValue ? info.value.trim() || 'x' : undefined;
    }
    return typedText(one);
  }
  function total(node) {
    const { name, parts } = node;
    if (wasRow && !SIMPLE_TOTALS.includes(name) && !(name in WITH_CONDITIONS))
      refuse(node, WHY.bothOnly);
    if (name === 'ROWS') return rowsOf(node);
    if (name === 'SUMPRODUCT') return productOf(node);
    if (parts.length > 1 && !(name in WITH_CONDITIONS)) {
      for (const part of parts) rangeOf(node, part, name);
      refuse(
        node,
        'This takes more than one column. Take one column at a time.',
      );
    }
    if (name === 'COUNTUNIQUE') {
      const { info, node: range } = rangeOf(node, parts[0]);
      const x = written(info);
      addTotal(node, info);
      note('rows');
      if (hasHeading(range)) note('heading');
      if (kindOf(info) === 'text') {
        note('case');
        note('spaces');
      }
      return made(
        'whole',
        write.isSql
          ? `COUNT(DISTINCT ${x})`
          : `COALESCE(DISTINCTCOUNTNOBLANK(${x}), 0)`,
        ATOM,
        { isInt: true },
      );
    }
    let what = name;
    let info;
    let conditions = '';
    let over = null;
    let own;
    // With a condition such as "North" the heading doesn't fit.
    let countsHeading = true;
    if (name in WITH_CONDITIONS) {
      const [kindOfTotal, range, first] = WITH_CONDITIONS[name];
      what = kindOfTotal;
      const isOne = !name.endsWith('IFS');
      const tests = [];
      for (let at = first; at < (isOne ? 2 : parts.length); at += 2)
        tests.push([parts[at], parts[at + 1]]);
      const columns = tests.map(([part]) => rangeOf(node, part, name));
      countsHeading = tests.every(([, given]) =>
        /^(?:<>.*|=?)$/s.test(startOf(given) ?? 'x'),
      );
      const place =
        range === null
          ? isOne && !isLeftOut(parts[2])
            ? parts[2]
            : null
          : parts[range];
      own = place ? rangeOf(node, place, name) : columns[0];
      checkRows(node, [own.node, ...columns.map(({ node: one }) => one)]);
      info = own.info;
      for (const { info: one } of columns)
        addTable(node, one.table, one.isOpen);
      ({ conditions, over } = testsOf(node, tests, columns));
    } else {
      own = rangeOf(node, parts[0], name);
      info = own.info;
      if (wasRow) over = [];
    }
    if (wasRow && over === null) refuse(node, WHY.bothOnly);
    const kind = kindOf(info);
    const isCount = what === 'COUNTA' || what === 'ROWS';
    if (!isCount && (kind === 'text' || kind === 'yesno'))
      refuse(
        node,
        what === 'COUNT'
          ? `${WHY.onlyNumbers} Did you mean COUNTA?`
          : WHY.onlyNumbers,
      );
    if ((what === 'SUM' || what === 'AVERAGE') && isDate(kind))
      refuse(node, WHY.dates);
    addTotal(node, info, write.isSql ? conditions : '');
    note('rows');
    if (what === 'AVERAGE') note('norows');
    if (['MIN', 'MAX'].includes(what) && isDate(kind)) note('nodate');
    if (isCount && countsHeading && hasHeading(own.node)) note('heading');
    const isNumber = isCount || what === 'COUNT';
    return made(
      isNumber ? 'whole' : what === 'AVERAGE' ? kind && 'number' : kind,
      totalWords(what, written(info), kind, conditions, over, info),
      ATOM,
      {
        isInt: isNumber || kind === 'whole',
        canFail: what === 'AVERAGE',
      },
    );
  }

  // The conditions of a total, or the columns that take theirs from the row.
  function testsOf(node, tests, columns) {
    const over = [];
    const all = tests.map(([, given], at) => {
      const { info } = columns[at];
      const cell = columnCell(given);
      if (cell) {
        addRow(look(given), cell);
        const isSame =
          cell.column.trim().toLowerCase() ===
            info.column.trim().toLowerCase() &&
          cell.table.toLowerCase() === info.table.toLowerCase();
        const isNever = !canBeEmpty(cell) && !canBeEmpty(info);
        if (!cell.isOpen && !info.isOpen && !(isSame && isNever))
          refuse(node, WHY.rowCondition);
        if (kindOf(info) === 'text') {
          note('case');
          note('spaces');
          note('codes');
        }
        over.push(written(info));
        return '';
      }
      const own = givenOf(node, given);
      if (!own) return UNKNOWN;
      return conditionOf({
        x: written(info),
        kind: kindOf(info),
        given: own,
        node: given,
        to,
        write,
        decimalComma,
        note,
      });
    });
    if (over.length > 0) {
      if (over.length < all.length) refuse(node, WHY.rowCondition);
      return { conditions: '', over };
    }
    const conditions = write.isSql
      ? all.join(mode === 'where' ? '\n  AND ' : ' AND ')
      : all.map((one) => `KEEPFILTERS(${one})`).join(', ');
    return { conditions, over: null };
  }

  // What a condition is: ">=100", 100, ">="&F1 or ">="&DATE(2027,3,4).
  function givenOf(node, part) {
    const pieces = [];
    const left = [look(part)];
    while (left.length > 0) {
      const one = look(left.pop());
      if (one.type === 'sign' && one.sign === '&')
        left.push(one.right, one.left);
      else pieces.push(one);
    }
    const all = pieces.map((one) => {
      const typed = typedValue(one);
      if (typed !== undefined && one.type !== 'empty') return { typed };
      if (isRef(one)) {
        if (isRange(one)) refuse(node, WHY.list);
        const info = infoOf(one);
        // The condition comes from the row, and isn't "the same as".
        if (!info.isValue) {
          addRow(one, info);
          if (info.isOpen) return { isOpen: true };
          refuse(node, WHY.rowCondition);
        }
        if (info.isOpen) return { isOpen: true };
        const own = oneValue(info);
        return own.day
          ? { date: write.date(...own.day) }
          : { typed: own.typed ?? '' };
      }
      const found_ = value(one);
      if (isDate(found_.kind) && !hasRow) return { date: found_.text };
      return refuse(
        node,
        'The tool can only read a typed condition, one value, or a day.',
      );
    });
    // Without that value nothing can be said about the condition.
    if (all.some(({ isOpen }) => isOpen)) return null;
    const day = all.findIndex(({ date }) => date);
    if (day >= 0) {
      const sign = all[0].typed ?? '=';
      const isRead =
        all.length <= 2 && day === all.length - 1 && COMPARES.includes(sign);
      if (!isRead)
        refuse(
          node,
          'The tool can only read a typed condition, one value, or a day.',
        );
      return { sign, date: all[day].date };
    }
    if (all.length === 1) {
      const [{ typed }] = all;
      if (typeof typed === 'number') return { number: typed };
      if (typeof typed === 'boolean') return { yesno: typed };
      return { text: typed };
    }
    return {
      text: all
        .map(({ typed }) =>
          typeof typed === 'boolean'
            ? String(typed).toUpperCase()
            : typeof typed === 'number' && decimalComma
              ? String(typed).replace('.', ',')
              : String(typed),
        )
        .join(''),
    };
  }

  function rowsOf(node) {
    const part = look(node.parts[0]);
    const isUnique = part.type === 'call';
    if (isUnique && part.parts.length > 1) refuse(node, WHY.list);
    const { info, node: range } = rangeOf(
      node,
      isUnique ? part.parts[0] : part,
    );
    if (!isUnique && range.type === 'ref' && range.kind !== 'range')
      refuse(node, WHY.wholeRows);
    addTotal(node, info);
    note('rows');
    if (hasHeading(range)) note('heading');
    const x = written(info);
    const more = { isInt: true };
    if (!isUnique)
      return made(
        'whole',
        write.isSql
          ? 'COUNT(*)'
          : `COALESCE(COUNTROWS(${write.table(info.table || UNKNOWN)}), 0)`,
        ATOM,
        more,
      );
    if (kindOf(info) === 'text') {
      note('case');
      note('spaces');
    }
    return write.isSql
      ? made(
          'whole',
          `COUNT(DISTINCT ${x}) + COALESCE(MAX(CASE WHEN ${x} IS NULL THEN 1 ELSE 0 END), 0)`,
          PLUS,
          more,
        )
      : made('whole', `DISTINCTCOUNT(${x})`, ATOM, more);
  }

  function productOf(node) {
    if (node.parts.length !== 2)
      refuse(node, 'The tool can only take SUMPRODUCT of two columns.');
    const both = node.parts.map((part) => rangeOf(node, part));
    checkRows(
      node,
      both.map(({ node: one }) => one),
    );
    for (const { info } of both) {
      if (!['', 'whole', 'number'].includes(kindOf(info)))
        refuse(node, WHY.onlyNumbers);
      addTable(node, info.table, info.isOpen);
    }
    const [{ info }] = both;
    addTotal(node, info);
    note('rows');
    const [x, y] = both.map(({ info: one }) => written(one));
    const isWhole = both.every(({ info: one }) => kindOf(one) === 'whole');
    const first = isWhole && to === 'sqlserver' ? `CAST(${x} AS bigint)` : x;
    const words = write.isSql
      ? `SUM(${first} * ${y})`
      : `SUMX(${write.table(info.table || UNKNOWN)}, ${x} * ${y})`;
    return made(isWhole ? 'whole' : 'number', `COALESCE(${words}, 0)`, ATOM, {
      isInt: isWhole,
    });
  }

  // What is looked for, where, and what is found there.
  function searchOf(node) {
    const { name, parts } = node;
    const column = (part, nth) => {
      const one = look(part);
      if (!isRef(one) || isCell(one))
        return refuse(node, 'A lookup takes columns, such as A2:A500.');
      if (one.items?.length > 0) refuse(node, WHY.list);
      if (nth) {
        const info = known.get(keyOf(one, nth));
        if (!info) refuse(node, WHY.fewColumns);
        if (one.type === 'ref' && one.start.rowFixed !== one.end.rowFixed)
          refuse(one, WHY.halfFixed);
        if (one.type === 'ref' && !one.start.rowFixed && one.start.row !== null)
          moves = true;
        return info;
      }
      return rangeOf(node, part, 'LOOKUP').info;
    };
    if (name === 'VLOOKUP') {
      const [what, range, place, near] = parts;
      const isExact =
        near && (typedValue(near) === false || typedValue(near) === 0);
      if (!isExact) refuse(node, WHY.near);
      const nth = typedValue(place);
      if (typeof nth !== 'number') refuse(node, WHY.typedPlace);
      if (!Number.isInteger(nth) || nth < 1)
        refuse(node, 'The number of the column is 1 or more.');
      return {
        what,
        key: column(range, 1),
        result: column(range, nth),
        hasSigns: true,
      };
    }
    if (name === 'INDEX') {
      const [range, place, nth] = parts;
      const match = place && look(place);
      if (!isCall(match, 'MATCH') || parts.length > 3) refuse(node, WHY.place);
      if (!isLeftOut(nth) && ![0, 1].includes(typedValue(nth)))
        refuse(node, WHY.place);
      const [what, keys, type] = match.parts;
      if (!type || typedValue(type) !== 0) refuse(match, WHY.near);
      const found_ = {
        what,
        key: column(keys),
        result: column(range),
        hasSigns: true,
      };
      checkRows(node, [look(range), look(keys)]);
      return found_;
    }
    const [what, keys, range, instead, matches, order] = parts;
    const how = isLeftOut(matches) ? 0 : typedValue(matches);
    if (how === 2 || how === 3) refuse(node, WHY.search);
    if (how !== 0) refuse(node, WHY.near);
    if (!isLeftOut(order) && typedValue(order) !== 1) refuse(node, WHY.search);
    const found_ = {
      what,
      key: column(keys),
      result: column(range),
      instead: isLeftOut(instead) ? null : instead,
    };
    checkRows(node, [look(range), look(keys)]);
    return found_;
  }

  // Whether a part has a cell of the row in it, also through a name of LET.
  const isOfRow = (node) =>
    allNodes(node).some((one) => {
      if (one.type === 'name')
        return names.get(one.name.toLowerCase())?.isOfRow ?? false;
      return isRef(one) && isCell(one) && !infoOf(one).isValue;
    });
  function lookup(node, caught) {
    const { what, key, result, instead = null, hasSigns } = searchOf(node);
    const isSigned = allNodes(what).some(
      ({ type, value: typed }) => type === 'text' && /[*?~]/.test(typed),
    );
    if (isSigned && hasSigns) refuse(node, WHY.search);
    const cell = columnCell(what);
    const one = value(what);
    if (!isOfRow(what)) refuse(node, WHY.typedLookup);
    const kind = kindOf(key);
    const isNumbers = isNumeric(one.kind) && isNumeric(kind);
    const isDates = isDate(one.kind) && isDate(kind);
    if (
      one.kind !== '' &&
      kind !== '' &&
      one.kind !== kind &&
      !isNumbers &&
      !isDates
    )
      refuse(node, twoKinds(one.kind, kind));
    // An empty cell finds nothing in a column with texts.
    const isPlain = cell && kindOf(cell) === 'text';
    const search = isPlain
      ? { ...one, text: written(cell), tight: ATOM }
      : asAnswer(one);
    if (one.kind === 'text' || kind === 'text') {
      note('case');
      note('spaces');
      if (hasSigns) note('signs');
    } else if ((one.kind === '' || kind === '') && hasSigns) note('signs');
    note('twice');
    const other = instead ?? caught;
    if (!other) note('nothing');
    const own = kindOf(result);
    if (isDate(own) && canBeEmpty(result)) refuse(node, WHY.emptyDate);
    const answers = [
      made(own, '', ATOM, { isInt: own === 'whole' }),
      ...(other ? [answer(other)] : []),
    ];
    const more = { ...together(node, answers), canFail: !other };

    if (!write.isSql) {
      if (canBeEmpty(result)) note('foundempty');
      const parts = [
        written(result),
        written(key),
        search.text,
        ...(other ? [answers[1].text] : []),
      ];
      return made(more.kind, `LOOKUPVALUE(${parts.join(', ')})`, ATOM, more);
    }
    const from = key.table.trim();
    if (
      !key.isOpen &&
      !result.isOpen &&
      from.toLowerCase() !== result.table.trim().toLowerCase()
    )
      later(node, WHY.twoTables);
    const join = JSON.stringify([
      from.toLowerCase(),
      key.column.trim(),
      search.text,
    ]);
    if (!aliases.has(join)) {
      const letter = ['p', 'q'].find(
        (one_) => !new RegExp(`^${one_}\\d*$`, 'i').test(table),
      );
      const alias = `${letter}${aliases.size === 0 ? '' : aliases.size + 1}`;
      aliases.set(join, alias);
      const looked = search.isExact
        ? write.compared(held(search, ATOM))
        : held(search, JOIN);
      joins.push(
        `\nLEFT JOIN ${key.isOpen && !from ? UNKNOWN : write.table(from)} AS ${alias}\n  ON ${written(key, alias)} = ${looked}`,
      );
    }
    const alias = aliases.get(join);
    const x = written(result, alias);
    const fallback = isNumeric(own)
      ? '0'
      : own === 'yesno'
        ? write.no
        : write.text('');
    const isOpen = canBeEmpty(result) && own !== '';
    if (!other && !isOpen) return made(more.kind, x, ATOM, more);
    const withTexts = (instead_, shown) =>
      `CASE WHEN ${write.isEmpty(written(key, alias))} THEN ${instead_} ELSE ${shown} END`;
    return made(
      more.kind,
      withTexts(
        other ? answers[1].text : 'NULL',
        isOpen ? `COALESCE(${x}, ${fallback})` : x,
      ),
      ATOM,
      {
        ...more,
        raw: withTexts(other ? rawOf(answers[1]) : 'NULL', x),
      },
    );
  }

  function work(node) {
    switch (node.type) {
      case 'group':
        return value(node.of);
      case 'number':
      case 'text':
      case 'yesno':
        return typedAs({ typed: node.value });
      case 'empty':
        return typedAs({ typed: 0 });
      case 'name': {
        const own = names.get(node.name.toLowerCase());
        return own.node ? value(own.node) : own.value;
      }
      case 'ref':
      case 'table':
        return isCell(node) ? cellValue(node) : refuse(node, WHY.list);
      case 'percent':
        return made(
          'number',
          write.percent(held(number(node.of), NEGATIVE)),
          ATOM,
          value(node.of).canFail && { canFail: true },
        );
      case 'before': {
        if (node.sign === '+') return value(node.of);
        const typed = typedValue(node);
        if (typed) return typedAs({ typed });
        const one = number(node.of);
        return made(one.kind, `(-${held(one, NEGATIVE + 1)})`, ATOM, {
          isInt: one.isInt,
          canFail: one.canFail,
        });
      }
      case 'sign': {
        const { sign, left, right } = node;
        if (sign === '&') return joinTexts([left, right]);
        if (COMPARES.includes(sign)) return compare(node, sign, left, right);
        return math(node, sign);
      }
      default:
        return call(node);
    }
  }

  const whole = asAnswer(value(tree));
  if (whole.kind === 'yesno' && (to === 'sqlserver' || to === 'mysql'))
    note('truth');
  return { text: whole.text, found, totals, hasRow, moves, table, joins, late };
}
