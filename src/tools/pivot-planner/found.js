// What gives a wrong or empty number. R11 in specs/pivot-planner.md.
import { isFilled } from '../../lib/sheet/work.js';
import { isModel, pivotOf } from './pivot.js';
import {
  addsUp,
  hasFilter,
  isCount,
  isOverTime,
  measureOf,
  missingIn,
  rowsBy,
  sideBySide,
  usesAmounts,
} from './question.js';
import { dateOrder, numberIn, placeOf, wordsOf } from './rows.js';

export const MOST_ROWS = 50;
export const MOST_COLUMNS = 12;
// How many things this looks for: those of R11, with the Data Model.
export const LOOKS_FOR = 9;

const say = (number) => number.toLocaleString('en-US');
const many = (number, one, others = `${one}s`) =>
  `${say(number)} ${number === 1 ? one : others}`;

// "customers" of "Customer ID", or '' when the name has more words in it.
function peopleIn(name) {
  const words = wordsOf(name).slice(0, -1);
  if (words.length !== 1 || !/^[a-z]{3,}$/.test(words[0])) return '';
  const [word] = words;
  if (/[^aeiou]y$/.test(word)) return `${word.slice(0, -1)}ies`;
  return /(s|x|z|ch|sh)$/.test(word) ? `${word}es` : `${word}s`;
}
// A zip code or the code of a country is there more than once, and that is fine.
const namesSomebody = (name) =>
  ['id', 'no', 'number', 'key'].includes(wordsOf(name).at(-1));

// What a finding says when its rows aren't here, and in the bar. quoted: the name between
// quotes.
const usedAs = (item, name) =>
  item.columns.find((column) => column.name === name)?.use;
const NOTHING = 'gives a number that means nothing.';
const CALM = {
  ids: (name, item) =>
    usedAs(item, name) === 'category'
      ? `${name} is a year. Adding up years ${NOTHING}`
      : `${name} is an ID. Adding up IDs ${NOTHING}`,
  average: (name, item) =>
    `${name} is worked out for each row. ${measureOf(item) === 'average' ? 'Its average counts a small row as much as a large one.' : `Adding those up ${NOTHING}`}`,
  twice: (name) =>
    `This counts rows, and ${name} has values that are there more than once.`,
  dates: (name) => `${name} has dates that can't be read.`,
  orders: (name) =>
    `${name} has the day first in some dates, and the month in others.`,
  numbers: (name) => `${name} has values that aren't numbers.`,
  empty: (name) => `Some rows have no ${name}.`,
  code: (name) => `${name} has codes that a sheet changes.`,
  space: (name) => `${name} has a value twice, once with a space too many.`,
  large: () => 'This result is too large to read.',
};
export const wordsWithoutRows = ({ finding, column }, item, isQuoted) =>
  CALM[finding]?.(isQuoted ? `"${column}"` : column, item) ?? '';

// How many times each text is in a column, in the rows that the filter keeps.
function textsIn(table, item, name) {
  const at = placeOf(table, name);
  const filterAt = hasFilter(item) ? placeOf(table, item.filter) : -1;
  const wanted = item.keepOnly.trim().toLowerCase();
  const found = new Map();
  for (const cells of table.rows) {
    if (
      filterAt !== -1 &&
      (cells[filterAt] ?? '').trim().toLowerCase() !==
        (wanted === '(blank)' ? '' : wanted)
    )
      continue;
    const text = cells[at] ?? '';
    found.set(text, (found.get(text) ?? 0) + 1);
  }
  return found;
}
// The columns in Rows and Columns. A file can have the same one in both.
const groupsIn = (item) => [
  ...new Set([rowsBy(item), sideBySide(item)].filter(isFilled)),
];
// Where a code that becomes another one gives a wrong number: also in what is counted and
// in the filter.
const codedIn = (item) => [
  ...new Set(
    [
      ...groupsIn(item),
      item.kind === 'different' ? item.value : '',
      item.filter,
    ].filter(isFilled),
  ),
];
const sum = (map, isIt) =>
  [...map].reduce((all, [text, times]) => all + (isIt(text) ? times : 0), 0);

// The first two texts that are the same but for a space around them, or null.
function spaceIn(texts, countsEnd) {
  const known = new Map();
  for (const text of texts.keys()) {
    const word = text.trim();
    if (word === '') continue;
    const key = word.toLowerCase();
    const own = {
      word,
      front: text.length - text.trimStart().length,
      end: countsEnd ? text.length - text.trimEnd().length : 0,
    };
    const other = known.get(key);
    if (!other) known.set(key, own);
    else if (other.front !== own.front || other.end !== own.end)
      return {
        word: other.word,
        isFront: other.front !== own.front,
        isEnd: other.end !== own.end,
      };
  }
  return null;
}

// [{ finding, column, words }], in the order of R11. result: what pivotOf gives, when that
// is there already.
export function findingsFor(table, item, result = pivotOf(table, item)) {
  if (missingIn(item)) return [];
  const all = [];
  const add = (finding, column, words) => all.push({ finding, column, words });
  const { value } = item;
  const own = { ...item, columns: table.columns };
  const infoOf = (name) => table.info[placeOf(table, name)];
  const textOf = new Map();
  const texts = (name) => {
    if (!textOf.has(name)) textOf.set(name, textsIn(table, item, name));
    return textOf.get(name);
  };
  const kindOf = (name) => (text) => infoOf(name).cells.get(text)?.kind;

  if (addsUp(item)) {
    const use = usedAs(own, value);
    if (use === 'id' || use === 'category')
      add('ids', value, `${CALM.ids(value, own)} Did you want to count them?`);
    if (use === 'rate')
      add(
        'average',
        value,
        `${value} is worked out for each row, such as an average, a price for one or a percentage. ${
          measureOf(item) === 'average'
            ? 'Its average counts a small row as much as a large one.'
            : `Adding those up ${NOTHING}`
        } Use the two columns that it was made from.`,
      );
  }
  const groups = groupsIn(item);
  if (isCount(item)) {
    for (const { name, use } of table.columns) {
      if (use !== 'id' || !namesSomebody(name) || groups.includes(name))
        continue;
      const isThere = (text) => text.trim() !== '';
      const ids = [...texts(name).keys()].filter(isThere);
      const rows = sum(texts(name), isThere);
      const different = new Set(ids.map((text) => text.trim().toLowerCase()));
      if (different.size === rows) continue;
      const people = peopleIn(name);
      add(
        'twice',
        name,
        `This counts rows, not ${people || `the different ones in ${name}`}. There are ${many(
          sum(texts(name), () => true),
          'row',
        )} and ${many(different.size, 'different value')} in ${name}.`,
      );
      break;
    }
  }
  if (isOverTime(item)) {
    const { cells } = infoOf(item.date);
    const at = placeOf(table, item.date);
    let wrong = 0;
    for (const row of table.rows)
      if (!['date', 'empty'].includes(cells.get(row[at] ?? '')?.kind))
        wrong += 1;
    if (dateOrder(table, item.date).isBoth && item.step !== 'year')
      add(
        'orders',
        item.date,
        `${CALM.orders(item.date)} So no ${item.step} is sure. The date and number fixer can help.`,
      );
    if (wrong > 0)
      add(
        'dates',
        item.date,
        `${many(wrong, 'date')} can't be read. With only one of those, Excel refuses to group by ${item.step}. The date and number fixer can help.`,
      );
  }
  if (usesAmounts(item)) {
    const at = placeOf(table, value);
    const { cells } = infoOf(value);
    let wrong = 0;
    let first = '';
    for (const row of table.rows) {
      const text = row[at] ?? '';
      if (cells.get(text)?.kind === 'empty') continue;
      if (numberIn(table, at, text) !== null) continue;
      wrong += 1;
      first ||= text.trim();
    }
    if (wrong > 0)
      add(
        'numbers',
        value,
        wrong === 1
          ? `1 amount isn't a number: ${cut(first)}. A pivot table leaves it out of the total, or counts in place of adding up.`
          : `${say(wrong)} amounts aren't numbers, such as ${cut(first)}. A pivot table leaves them out of the total, or counts in place of adding up.`,
      );
  }
  for (const name of groups) {
    const empty = sum(texts(name), (text) => text.trim() === '');
    if (empty === 0) continue;
    // Excel puts them under "<" and the first date, once the dates are in groups.
    const end =
      isOverTime(item) && name === item.date && item.program === 'excel'
        ? ', and in Excel above the first date'
        : '';
    add(
      'empty',
      name,
      empty === 1
        ? `1 row has no ${name}. It is in (blank)${end}.`
        : `${say(empty)} rows have no ${name}. They are together in (blank)${end}.`,
    );
  }
  for (const name of codedIn(item)) {
    const isCode = (text) => kindOf(name)(text) === 'code';
    const code = [...texts(name).keys()].find(isCode)?.trim();
    if (code)
      add(
        'code',
        name,
        `Set the column to Text before you paste, or ${code} becomes ${asInSheet(code)}.`,
      );
  }
  for (const name of groups) {
    if (isOverTime(item) && name === item.date) continue;
    const found = spaceIn(texts(name), !isModel(item));
    if (!found) continue;
    const where = [found.isFront && 'in front', found.isEnd && 'at the end']
      .filter(Boolean)
      .join(' and ');
    add(
      'space',
      name,
      `${cut(found.word)} is there twice, once with a space ${where}.`,
    );
  }
  const rows = result?.rows.length ?? 0;
  const columns = result?.across.length ?? 0;
  if (rows > MOST_ROWS || columns > MOST_COLUMNS)
    add(
      'large',
      '',
      `This gives ${rows > MOST_ROWS ? many(rows, 'row') : many(columns, 'column')}. Nobody reads that. Choose a larger step, or a column with fewer values.`,
    );
  return all;
}
const cut = (text) => (text.length > 40 ? `${text.slice(0, 40)}...` : text);
// 0012 is 12 in a sheet, and only the first 15 digits stay.
function asInSheet(code) {
  const digits = code.replace(/^0+(?=\d)/, '');
  return digits.length > 15
    ? digits.slice(0, 15) + '0'.repeat(digits.length - 15)
    : digits;
}

// Without the rows, only what the saved names and kinds of the columns tell. known: the
// findings from before, which stay while the question still has their column.
export function findingsWithoutRows(item, known) {
  if (missingIn(item)) return [];
  const { value } = item;
  const columnOf = (name) =>
    item.columns.find((column) => column.name === name) ?? {};
  const all = [];
  const add = (finding, column) => all.push({ finding, column });
  const wasFound = (finding, column) =>
    known.some((one) => one.finding === finding && one.column === column);
  if (addsUp(item)) {
    const { use } = columnOf(value);
    if (use === 'id' || use === 'category') add('ids', value);
    if (use === 'rate') add('average', value);
  }
  const groups = groupsIn(item);
  if (isCount(item))
    for (const { finding, column } of known)
      if (finding === 'twice' && !groups.includes(column)) add(finding, column);
  if (isOverTime(item)) {
    const isBoth =
      columnOf(item.date).order === 'both' || wasFound('orders', item.date);
    if (isBoth && item.step !== 'year') add('orders', item.date);
    if (wasFound('dates', item.date)) add('dates', item.date);
  }
  if (usesAmounts(item) && wasFound('numbers', value)) add('numbers', value);
  for (const name of groups)
    if (columnOf(name).cells === 'gaps' || wasFound('empty', name))
      add('empty', name);
  for (const name of codedIn(item))
    if (columnOf(name).kind === 'code' || wasFound('code', name))
      add('code', name);
  for (const name of groups) if (wasFound('space', name)) add('space', name);
  if (wasFound('large', '')) add('large', '');
  return all;
}
