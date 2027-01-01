// What gives a wrong or empty number. R11 in specs/pivot-planner.md.
import { cutText } from '../../lib/cutText.js';
import { isFilled } from '../../lib/sheet/work.js';
import { isModel, isTextDate, keptIn, pivotOf } from './pivot.js';
import {
  addsUp,
  hasFilter,
  isCount,
  isOverTime,
  isPeriodOpen,
  measureOf,
  missingIn,
  rowsBy,
  sideBySide,
  usesAmounts,
} from './question.js';
import { dateOrder, numberIn, placeOf, twoWays, wordsOf } from './rows.js';

export const MOST_ROWS = 50;
export const MOST_COLUMNS = 12;
// How many things this looks for: those of R11, with the Data Model.
export const LOOKS_FOR = 10;
export const NOTHING_FOUND = `None of the ${LOOKS_FOR} things that this tool looks for was found. That doesn't mean that the numbers in the file are right.`;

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
// A name that is in quotes in the bar at the bottom.
const bare = (name) => (/^"[^]*"$/.test(name) ? name.slice(1, -1) : name);
const NOTHING = 'gives a number that means nothing.';
// Behind 27-03-14 or 3/4/50.
const YEAR_OPEN =
  'can be in two different years, and nothing in the column proves which one. Write the years with four digits, and open the file again. The date and number fixer can help.';
const CALM = {
  ids: (name, item) =>
    usedAs(item, bare(name)) === 'category'
      ? `${name} is a year. Adding up years ${NOTHING}`
      : `${name} is an ID. Adding up IDs ${NOTHING}`,
  average: (name, item) =>
    `${name} is worked out for each row. ${measureOf(item) === 'average' ? 'Its average counts a small row as much as a large one.' : `Adding those up ${NOTHING}`}`,
  twice: (name) =>
    `This counts rows, and ${name} has values that are there more than once.`,
  dates: (name) => `${name} has dates that can't be read for sure.`,
  orders: (name) =>
    `${name} has the day first in some dates, and the month in others.`,
  numbers: (name) => `${name} has amounts that can't be read as one number.`,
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
  const isKept = filterAt === -1 ? null : keptIn(table, item);
  const found = new Map();
  for (const cells of table.rows) {
    if (isKept && !isKept(cells[filterAt] ?? '')) continue;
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
  if (isPeriodOpen({ ...item, columns: table.columns })) return [];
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
    let old = 0;
    let asText = '';
    for (const row of table.rows) {
      const { kind, year } = cells.get(row[at] ?? '') ?? {};
      if (!['date', 'empty'].includes(kind)) wrong += 1;
      else if (year < 1900 && item.program === 'excel') old += 1;
      else if (isTextDate(row[at] ?? '') && item.program === 'excel')
        asText ||= row[at].trim();
    }
    if (dateOrder(table, item.date).isBoth && item.step !== 'year')
      add(
        'orders',
        item.date,
        `${CALM.orders(item.date)} So no ${item.step} is sure. The date and number fixer can help.`,
      );
    const { openYear } = dateOrder(table, item.date);
    if (openYear) add('dates', item.date, `${openYear} ${YEAR_OPEN}`);
    else if (wrong === 0 && old > 0)
      add(
        'dates',
        item.date,
        `${many(old, 'date')} ${old === 1 ? 'is' : 'are'} before 1900. Excel reads ${old === 1 ? 'it' : 'them'} as text, and then it refuses to group by ${item.step}.`,
      );
    if (!openYear && wrong === 0 && old === 0 && asText)
      add(
        'dates',
        item.date,
        `Excel reads ${asText} as text, and then it refuses to group by ${item.step}. The date and number fixer can help.`,
      );
    if (!openYear && wrong > 0)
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
    const isDate = (text) => cells.get(text.trim())?.kind === 'date';
    const twice = twoWays(table, at);
    if (table.columns[at].kind === 'date')
      add(
        'numbers',
        value,
        `${value} has dates, and this page only works with numbers. ${
          addsUp(item)
            ? 'Adding up dates means nothing.'
            : `In a pivot table, ${item.measure === 'lowest' ? 'Min gives the first' : 'Max gives the last'} one. Set the cells to Date to read it.`
        }`,
      );
    else if (wrong > 0)
      add(
        'numbers',
        value,
        wrong === 1
          ? `1 amount isn't a number: ${cut(first)}. ${isDate(first) ? 'A sheet has a date as a large number, so the result is wrong.' : 'A pivot table leaves it out of the total, or counts in place of adding up.'}`
          : `${say(wrong)} amounts aren't numbers, such as ${cut(first)}. A pivot table leaves them out of the total, or counts in place of adding up.`,
      );
    if (wrong === 0 && twice?.isBoth)
      add(
        'numbers',
        value,
        `${value} has a comma for decimals in some rows, and a period in others. So ${twice.text.trim()} can be two numbers. The date and number fixer can help.`,
      );
  }
  for (const name of groups) {
    const empty = sum(texts(name), (text) => text.trim() === '');
    const spaces = isModel(item)
      ? 0
      : sum(texts(name), (text) => text !== '' && text.trim() === '');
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
        ? `1 row has no ${name}. It is in (blank)${end}.${spaces ? ' There is a space in that cell, so a pivot table makes a group of its own of it.' : ''}`
        : `${say(empty)} rows have no ${name}. They are together in (blank)${end}.${spaces ? ` ${spaces === empty ? 'Those have' : `${say(spaces)} of those ${spaces === 1 ? 'has' : 'have'}`} a space in that cell, and a pivot table makes a group of its own of ${spaces === 1 ? 'it' : 'them'}.` : ''}`,
    );
  }
  // The texts of the filter are those of all rows.
  const allTexts = (name) => textsIn(table, { ...item, filter: '' }, name);
  for (const name of codedIn(item)) {
    const isCode = (text) => kindOf(name)(text) === 'code';
    // With 0012 as 12, a filter on 12 keeps it too.
    const kept = item.keepOnly.trim();
    const isKept = (text) =>
      [text.trim(), asInSheet(text.trim())].includes(kept);
    const own =
      name === item.filter
        ? [...allTexts(name).keys()].filter(isKept)
        : [...texts(name).keys()];
    const code = own.find(isCode)?.trim();
    if (code)
      add(
        'code',
        name,
        `Set the column to Text before you paste, or ${code} becomes ${asInSheet(code)}.`,
      );
  }
  for (const name of [...groups, item.filter].filter(isFilled)) {
    if (isOverTime(item) && name === item.date) continue;
    const isFilter = name === item.filter;
    const found = isFilter
      ? spaceIn(
          new Map(
            [...allTexts(name)].filter(
              ([text]) =>
                text.trim().toLowerCase() ===
                item.keepOnly.trim().toLowerCase(),
            ),
          ),
          !isModel(item),
        )
      : spaceIn(texts(name), !isModel(item));
    if (!found) continue;
    const where = [found.isFront && 'in front', found.isEnd && 'at the end']
      .filter(Boolean)
      .join(' and ');
    add(
      'space',
      name,
      `${cut(found.word)} is there twice, once with a space ${where}.${isFilter ? ' The filter keeps only the one that is written as you chose it.' : ''} Take it out in your file, and open that again.`,
    );
  }
  const rows = result?.rows.length ?? 0;
  const columns = result?.across.length ?? 0;
  // Only a question over time has steps.
  const hasDays =
    !isOverTime(item) &&
    groups.find((name) => table.columns[placeOf(table, name)].kind === 'date');
  if (rows > MOST_ROWS || columns > MOST_COLUMNS)
    add(
      'large',
      '',
      `This gives ${rows > MOST_ROWS ? many(rows, 'row') : many(columns, 'column')}. Nobody reads that. ${
        hasDays
          ? `For each month and not each day of ${hasDays}, choose "How it changes over time".`
          : 'Choose a larger step, or a column with fewer values.'
      }`,
    );
  return all;
}
// The values that a finding is about, once each, for "Copy what was found": amounts and
// dates that can't be read, IDs that are there more than once, and codes.
export function valuesOf(table, item, { finding, column }) {
  const at = placeOf(table, column);
  if (at === -1) return [];
  const { cells } = table.info[at];
  const isEmpty = (text) => text.trim() === '';
  const isIt = {
    numbers: (text) => numberIn(table, at, text) === null,
    dates: (text) => cells.get(text)?.kind !== 'date',
    code: (text) => cells.get(text)?.kind === 'code',
  }[finding];
  const isAllRows = finding !== 'twice' && finding !== 'code';
  const texts = textsIn(
    table,
    isAllRows ? { ...item, filter: '' } : item,
    column,
  );
  if (isIt)
    return [
      ...new Set(
        [...texts.keys()]
          .filter((text) => !isEmpty(text) && isIt(text))
          .map((text) => text.trim()),
      ),
    ];
  if (finding !== 'twice') return [];
  const ids = new Map();
  for (const [text, times] of texts) {
    if (isEmpty(text)) continue;
    const word = text.trim();
    const own = ids.get(word.toLowerCase()) ?? { word, times: 0 };
    ids.set(word.toLowerCase(), { ...own, times: own.times + times });
  }
  return [...ids.values()]
    .filter(({ times }) => times > 1)
    .map(({ word }) => word);
}
const cut = (text) => (text.length > 40 ? `${cutText(text, 40)}...` : text);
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
  for (const name of [...groups, item.filter])
    if (isFilled(name) && wasFound('space', name)) add('space', name);
  if (wasFound('large', '')) add('large', '');
  return all;
}
