// What each row of the first table gets from the second. R9 to R11 in
// specs/lookup-builder.md. The answer is that of XLOOKUP.
import { toCells } from '../../lib/export.js';
import { readValue } from '../../lib/readValue.js';
import { isFilled } from '../../lib/sheet/work.js';
import {
  columnsOf,
  endOf,
  findCell,
  isBrought,
  matchCell,
  startOf,
} from './formulas.js';
import * as say from './found.js';
import { columnOf, isError, isTime, sameKey, signsIn } from './values.js';

const EXCEL_LIMIT = 255;

// The headings that are in both tables.
export function suggested(item) {
  const names = new Set(columnsOf(item, 'second').map(({ name }) => name));
  return columnsOf(item, 'first')
    .filter(({ name }) => names.has(name))
    .map(({ name }) => ({ first: name, second: name }));
}

const cellsIn = (table, name) => {
  const place = table.columns.indexOf(name);
  return place === -1 ? null : table.rows.map((row) => row[place]);
};
// The two columns to match, read, or null for one that isn't there. unclear: a number such
// as 1.000 that is read with a point for the decimals, and nothing says so.
export function columnsToMatch(item, { first, second }) {
  const cellsOf = (table, name) =>
    table && isFilled(name) ? cellsIn(table, name) : null;
  const own = [cellsOf(first, item.find), cellsOf(second, item.match)];
  const signs = signsIn(own.flatMap((cells) => cells ?? []));
  const isShown = signs.comma !== signs.point;
  const hasComma = isShown ? signs.comma : item.semicolon === 'yes';
  const read = (cells, kind, order) =>
    cells && { cells, ...columnOf(cells, kind, order, hasComma, item.program) };
  return {
    first: read(own[0], item.findKind, item.findOrder),
    second: read(own[1], item.matchKind, item.matchOrder),
    unclear: isShown || hasComma ? undefined : signs.unclear,
  };
}

const ASK = {
  number: () => 'Is it a number or text in your sheet?',
  date: () => 'Are these real dates in your sheet?',
  order: () =>
    'Which comes first in a date such as 3/4/2027, the day or the month?',
};
// Rows under the last row of the range are not in the formula either.
function withinRange(item, pasted) {
  if (!pasted.second || !isFilled(item.lastRow ?? '')) return pasted;
  const most = endOf(item) - startOf(item.secondCell).row + 1;
  const { second } = pasted;
  return { ...pasted, second: { ...second, rows: second.rows.slice(0, most) } };
}

// What to ask about the columns to match, also what is answered already.
export function questions(item, pasted) {
  const columns = columnsToMatch(item, withinRange(item, pasted));
  return ['first', 'second'].flatMap((table) =>
    (columns[table]?.asks ?? []).map((kind) => ({
      table,
      kind,
      words: ASK[kind](),
      cell:
        table === 'first'
          ? findCell(item, columns.first.askAt)
          : matchCell(item, columns.second.askAt),
      at: columns[table].askAt + 1,
    })),
  );
}

// Without the spaces around it, and with a common space in place of a hidden one.
const loose = (text) => text.replace(/\s/g, ' ').trim();
const looseKey = (text) => loose(text).toLowerCase();

// The values of some rows, each once, as they are written the first time.
function valuesOf(rows) {
  const all = new Map();
  for (const { key, value } of rows) if (!all.has(key)) all.set(key, value);
  return [...all.values()];
}

// The first cell of the steps that isn't a number, or doesn't go up: a finding, or null.
function stepsWrong(cells) {
  let before = null;
  for (const { text, type, key } of cells) {
    if (type === null) continue;
    if (type === 'text') return say.outOfOrder('other', text);
    if (before && key <= before.key)
      return say.outOfOrder(
        key === before.key ? 'twice' : 'down',
        text,
        before.text,
      );
    before = { text, key };
  }
  return null;
}

// What VLOOKUP and MATCH take for a text with * ? or ~ in it. ~ goes, and what is behind it
// is only a letter, also when that has no meaning: a~b finds ab.
function patternOf(text) {
  const parts = text.match(/~[\s\S]?|[\s\S]/gu) ?? [];
  const body = parts.map((part) => {
    if (part === '*') return '[^]*';
    if (part === '?') return '[^]';
    const sign = part.startsWith('~') ? part.slice(1) : part;
    return sign.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&');
  });
  return new RegExp(`^${body.join('')}$`, 'iu');
}

// null while a choice or an answer is missing. Otherwise { rows, findings, good,
// example, others }. good: a line when there is nothing to look at. example: for steps,
// { value, step }. others: the rows for which VLOOKUP and MATCH give something else,
// [{ value, back }], where back null is #VALUE!.
export function workOut(item, pasted) {
  const brought = columnsOf(item, 'second').filter(isBrought);
  const tables = withinRange(item, pasted);
  const { first, second, unclear } = columnsToMatch(item, tables);
  if (!first || !second || brought.length === 0) return null;
  if (first.isOpen || second.isOpen) return null;
  const places = brought.map(({ name }) => tables.second.columns.indexOf(name));
  if (places.includes(-1)) return null;

  const isSteps = item.mode === 'steps';
  const inList = second.cells.map((text) => ({ text, ...second.read(text) }));
  const byKey = new Map();
  for (const [index, cell] of inList.entries()) {
    if (cell.type === null) continue;
    const key = sameKey(cell);
    if (byKey.has(key)) byKey.get(key).push(index);
    else byKey.set(key, [index]);
  }
  // From small to large. Of two that are the same, the first one counts.
  const steps = isSteps
    ? [...byKey.values()]
        .map(([index]) => ({ index, ...inList[index] }))
        .filter(({ type }) => type !== 'text')
        .toSorted((one, two) => one.key - two.key)
    : [];
  const stepFor = ({ type, key }) => {
    let [low, high] = [0, steps.length];
    while (low < high) {
      const middle = (low + high) >> 1;
      if (steps[middle].key <= key) low = middle + 1;
      else high = middle;
    }
    return low > 0 && steps[low - 1].type === type
      ? [steps[low - 1].index]
      : [];
  };
  const backFrom = (index) =>
    places.map((place) => tables.second.rows[index][place]);
  const none = places.map(() => (isFilled(item.none) ? item.none : '#N/A'));

  const rows = first.cells.map((value, index) => {
    const cell = first.read(value);
    const nr = index + 1;
    const about = {
      nr,
      value,
      type: cell.type,
      key: sameKey(cell),
      number: cell.key,
    };
    // An error passes on.
    if (isError(value))
      return {
        ...about,
        key: `error ${value.trim().toUpperCase()}`,
        state: 'none',
        times: 0,
        back: places.map(() => value.trim()),
      };
    if (cell.type === null)
      return {
        ...about,
        state: 'nothing',
        times: 0,
        back: places.map(() => ''),
      };
    const found = isSteps
      ? cell.type === 'text'
        ? []
        : stepFor(cell)
      : (byKey.get(about.key) ?? []);
    if (found.length === 0)
      return { ...about, state: 'none', times: 0, back: none };
    return {
      ...about,
      state: 'found',
      times: found.length,
      at: found,
      back: backFrom(found[0]),
    };
  });

  const findings = [];
  // One with something else in it can still have a match.
  const simple = ({ kind, others: more }) =>
    more > 0 || kind === 'empty' ? null : kind;
  const isApart = simple(first) && simple(second) && first.kind !== second.kind;
  if (isApart) findings.push(say.kindsDiffer(item, first.kind, second.kind));
  for (const [column, name, table] of [
    [first, item.find, 'first'],
    [second, item.match, 'second'],
  ]) {
    const isSame = item.find === item.match && first.others && second.others;
    const called = isSame ? `${name} in the ${table} table` : name;
    if (column.others > 0)
      findings.push(
        say.bothKinds(called, column.others, column.count, column.kind),
      );
  }
  if (
    unclear !== undefined &&
    (first.kind === 'number' || second.kind === 'number')
  )
    findings.push(say.pointOrThousand(unclear));
  const shortened = new Set([...first.shortened, ...second.shortened]);
  if (shortened.size > 0) findings.push(say.shortened([...shortened]));
  const wrong = isSteps ? stepsWrong(inList) : null;
  if (wrong) findings.push(wrong);

  const missing = rows.filter(({ state }) => state === 'none');
  if (!isSteps && !isApart) {
    const byLoose = new Map();
    for (const { text, type } of inList)
      if (type === 'text' && !byLoose.has(looseKey(text)))
        byLoose.set(looseKey(text), text);
    const spaced = valuesOf(missing.filter(({ type }) => type === 'text'))
      .map((value) => ({ value, other: byLoose.get(looseKey(value)) }))
      .filter(({ other }) => other !== undefined);
    findings.push(...say.spaces(spaced, loose));
    if (missing.length > 0) findings.push(say.noMatch(valuesOf(missing)));
    const seen = new Set();
    const twice = rows.filter(({ key, times }) => {
      if (times < 2 || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    const isSame = ({ at }) => {
      const [start, ...more] = at.map((index) =>
        JSON.stringify(backFrom(index)),
      );
      return more.every((one) => one === start);
    };
    findings.push(
      ...say.twice(twice.map((row) => ({ ...row, isSame: isSame(row) }))),
    );
  }
  const isBelow = ({ state, type, number }) =>
    state === 'none' &&
    steps.length > 0 &&
    type === steps[0].type &&
    number < steps[0].key;
  if (isSteps && !isApart) {
    const wrongOnes = missing.filter(({ value }) => isError(value));
    if (wrongOnes.length > 0) findings.push(say.noMatch(valuesOf(wrongOnes)));
    const below = missing.filter(isBelow);
    if (below.length > 0)
      findings.push(say.belowFirst(valuesOf(below), isFilled(item.none)));
  }

  const others = [];
  // When a step is there twice, VLOOKUP and MATCH take the last one.
  const goesUp =
    isSteps &&
    inList
      .filter(({ type }) => type !== null)
      .every(
        ({ type, key }, at, all) =>
          type !== 'text' && (at === 0 || key >= all[at - 1].key),
      );
  if (goesUp) {
    const seen = new Set();
    for (const { state, value, key, at, back } of rows) {
      if (state !== 'found' || seen.has(`${key} ${value}`)) continue;
      seen.add(`${key} ${value}`);
      const gives = backFrom(byKey.get(sameKey(inList[at[0]])).at(-1));
      if (JSON.stringify(gives) !== JSON.stringify(back))
        others.push({ value, back: gives });
    }
  }
  // IFNA also hides an #N/A that comes from a cell, and XLOOKUP doesn't.
  if (isFilled(item.none)) {
    const seen = new Set();
    for (const { value, state, key, back } of rows) {
      const isHidden = back.includes('#N/A') && item.none.trim() !== '#N/A';
      if (!isHidden || seen.has(key + value)) continue;
      seen.add(key + value);
      if (state !== 'nothing')
        others.push({
          value,
          back: back.map((one) => (one === '#N/A' ? item.none : one)),
        });
    }
  }
  {
    const texts = rows.filter(({ type }) => type === 'text');
    const isLong = ({ value }) =>
      item.program === 'excel' && value.length > EXCEL_LIMIT;
    const long = texts.filter(isLong);
    if (long.length > 0) {
      findings.push(say.tooLong(valuesOf(long)));
      for (const value of valuesOf(long)) others.push({ value, back: null });
    }
    // A sign only has a meaning for a text, and there is one to find.
    const signed =
      isSteps || !inList.some(({ type }) => type === 'text')
        ? []
        : texts.filter(({ value }) => /[*?~]/.test(value));
    if (signed.length > 0) {
      findings.push(say.signs(valuesOf(signed)));
      const seen = new Set();
      for (const row of signed) {
        const { key, value, back } = row;
        if (seen.has(key) || isLong(row)) continue;
        seen.add(key);
        const pattern = patternOf(value);
        const index = inList.findIndex(
          ({ text, type }) => type === 'text' && pattern.test(text),
        );
        const gives = index === -1 ? none : backFrom(index);
        if (JSON.stringify(gives) !== JSON.stringify(back))
          others.push({ value, back: gives });
      }
    }
  }
  const from = columnsOf(item, 'second').findIndex(
    ({ name }) => name === item.match,
  );
  const all = columnsOf(item, 'second');
  if (brought.some((column) => all.indexOf(column) < from))
    findings.push(say.toTheLeft());

  const isGood =
    rows.length > 0 &&
    findings.every(({ id }) => id === 'left' || id === 'point') &&
    rows.every(
      ({ state, times }) => state === 'found' && (isSteps || times === 1),
    );
  const inRows = `, in the ${rows.length === 1 ? 'row' : `${rows.length.toLocaleString('en-US')} rows`} you pasted.`;
  const onStep = isSteps
    ? (rows.find(
        ({ state, at, key }) =>
          state === 'found' && sameKey(inList[at[0]]) !== key,
      ) ?? rows.find(({ state }) => state === 'found'))
    : null;
  return {
    rows: rows.map((row) => {
      const { nr, value, state, times, back } = row;
      const more = isBelow(row) ? { isBelow: true } : {};
      return { nr, value, state, times, back, ...more };
    }),
    findings,
    good: isGood
      ? `${isSteps ? 'Every value has a step' : 'Every value has exactly one match'}${inRows}`
      : null,
    example: onStep
      ? { value: onStep.value, step: inList[onStep.at[0]].text }
      : null,
    others,
  };
}

const isToLookAt = ({ state, times }) => state === 'none' || times > 1;
// The rows with something to look at first.
export const toShow = (rows) => [
  ...rows.filter(isToLookAt),
  ...rows.filter((row) => !isToLookAt(row)),
];

// A number, a date and #N/A are for the sheet to read, as it did in the second table. A code
// such as 007, or with more digits than a sheet keeps, stays the text that it is.
const MOST_DIGITS = 15;
function forSheet(text) {
  const { kind, hasZero } = readValue(text);
  const isNumber =
    kind === 'number' &&
    !hasZero &&
    text.replace(/\D/g, '').length <= MOST_DIGITS;
  return isNumber || isTime(text) || kind === 'date' || text === '#N/A'
    ? { asIs: text.trim() }
    : text;
}
// What comes back, as cells in the order of the first table, to paste beside it.
export const resultCells = (rows) =>
  toCells(
    rows
      .toSorted((one, two) => one.nr - two.nr)
      .map(({ back }) => back.map(forSheet)),
  );
