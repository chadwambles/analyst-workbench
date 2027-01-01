// Everything that the converter answers for many formulas, next to what was approved in
// said.txt. When a rule changes, `UPDATE=yes npx vitest run
// src/tools/formula-converter/said.test.js` writes the file again. Read what changed
// before it is committed.
import { readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem } from '../../lib/sheet/work.js';
import { tablesIn, withCells } from './cells.js';
import { convert } from './convert.js';
import { DIFFERENCES } from './differences.js';
import { counts, nextStep, sheet } from './logic.js';
import { WHY } from './refuse.js';
import {
  BETWEEN_SHEETS,
  NOT_APPROVED,
  STATES,
  TO_DATABASES,
} from './testFormulas.js';

const APPROVED = new URL('./said.txt', import.meta.url);
const NOW = '2027-05-20T09:00:00.000Z';
const DATABASES = ['postgresql', 'sqlserver', 'mysql', 'dax'];

// What each column of the sheet stands for: its column in "sales", and its kind.
const SALES = {
  A: ['region', 'text'],
  B: ['quantity', 'whole'],
  C: ['price', 'number'],
  D: ['discount', 'number'],
  E: ['ordered', 'date'],
  F: ['delivered', 'date'],
  G: ['paid', 'yesno'],
  H: ['note', 'text'],
  I: ['weight', 'whole'],
  J: ['shipped', 'datetime'],
  K: ['received', 'datetime'],
  L: ['code', 'text'],
  M: ['gift', 'yesno'],
};
const PRODUCTS = {
  A: ['code', 'text'],
  B: ['name', 'text'],
  C: ['weight', 'whole'],
  D: ['added', 'date'],
  E: ['cost', 'number'],
  F: ['sold', 'yesno'],
};
// Column T has one value for all rows in each cell.
const VALUES = [
  ...['0.5', '100', 'North', '2027-03-04', 'TRUE', 'N*', '-3', "O'Brien"],
  ...['>=100', '<>', 'false', '007', ' x ', '2027-02-30', '1,5', '%_["\\é'],
  ...[' 0.50 ', 'truex', 'xfalse', '0'],
];
const NTH = { first: 'A', second: 'B', third: 'C', fourth: 'D', fifth: 'E' };

function fill(row, empties) {
  const plain = row.ref.replaceAll('$', '');
  if (/^T\d+$/.test(plain))
    return {
      ...row,
      ...{ table: '', column: '', kind: 'value' },
      value: VALUES[plain.slice(1) - 1] ?? '',
    };
  if (plain.includes('[')) return { ...row, kind: 'number', empties };
  const nth = plain.match(/^The (\w+) column of /)?.[1];
  const letter = nth ? NTH[nth] : plain.replace(/^.*!/, '')[0];
  const isSecond = plain.includes('Products!');
  const [column, kind] = (isSecond ? PRODUCTS : SALES)[letter] ?? ['', ''];
  return {
    ...row,
    ...{ table: isSecond ? 'products' : 'sales', column, kind, empties },
  };
}
const build = (parts) =>
  withCells({ ...createItem(sheet, 'c1', NOW), title: 'Mine', ...parts });
function filled(formula, to, empties, from = 'excel') {
  const item = build({ formula, from, to, table: 'sales' });
  return { ...item, refs: item.refs.map((row) => fill(row, empties)) };
}

// Every line of "What differs" that came by, in full.
const lines = new Map();
const flat = (text) => {
  const line = text.replace(/\s*\n\s*/g, ' / ');
  return line.length > 1000
    ? `${line.slice(0, 60)} (...) ${line.slice(-40)}`
    : line;
};
function sayWork(item) {
  const { problem, refused, missing, text, result, shape, differs, where } =
    convert(item);
  if (problem) return { answer: `! ${problem.at}: ${problem.message}` };
  if (refused) {
    const { part, from, to, why } = refused;
    expect(item.formula.slice(from, to)).toBe(part);
    const { message: ask } = nextStep(item);
    return {
      answer: `x ${flat(part)} | ${why}${ask === why ? '' : ` | ${ask}`}`,
    };
  }
  if (missing) return { answer: `? ${missing}` };
  for (const { id, name, words, example, says } of differs)
    lines.set(
      `${id}: ${words}`,
      `${name} [${id}]\n  ${words}.\n  ${example}\n  ${says}`,
    );
  const isPlain = result === `SELECT\n  ${text} AS result\nFROM sales`;
  return {
    answer: flat(isPlain ? text : result),
    differs: differs.map(({ id }) => id).join(' '),
    about: [shape, where].filter(Boolean).join('. '),
  };
}

// Programs that say the same are on one line.
function together(all, part) {
  const same = Map.groupBy(
    all.filter((one) => one[part]),
    (one) => one[part],
  );
  return [...same].map(([words, those]) => {
    const names = those.map(({ to }) => to).join(', ');
    return `${those.length === DATABASES.length ? 'all' : names}: ${words}`;
  });
}
function sayFormula(formula) {
  const about = (empties) => {
    const all = DATABASES.map((to) => ({
      to,
      ...sayWork(filled(formula, to, empties)),
    }));
    const shape = all[0].about;
    return [
      ...together(all, 'answer'),
      ...(shape && shape !== 'row' ? [`= ${shape}`] : []),
      ...together(all, 'differs').map((one) => `~ ${one}`),
    ];
  };
  const [never, maybe] = [about('no'), about('yes')];
  const isSame = never.join() === maybe.join();
  return [
    `# ${flat(formula)}`,
    ...never,
    ...(isSame ? [] : ['- can be empty', ...maybe]),
  ].join('\n');
}
function saySheet(formula, to) {
  const from = to === 'excel' ? 'sheets' : 'excel';
  const { answer, differs } = sayWork(build({ formula, from, to }));
  return [
    `# ${flat(formula)}`,
    `${to}: ${answer === flat(formula) ? 'the same' : answer}`,
    ...(differs ? [`~ ${differs}`] : []),
  ].join('\n');
}

const sayRow = ({ ref, table, column, kind, value, empties }) =>
  [ref, table, column, kind, value, empties].join(' ; ');
function sayImport({ problem, found = [] }, item) {
  if (problem) return problem;
  return found
    .map(({ value, problem: own }) => {
      if (!value) return own;
      const parts = (one) =>
        [
          ...['title', 'from', 'to', 'formula', 'table'],
          ...['keep', 'tested', 'testedNote'],
        ].map((name) => `${name} ${JSON.stringify(one[name])}`);
      const was = [...parts(item), ...item.refs.map(sayRow)];
      const now = [...parts(value), ...value.refs.map(sayRow)];
      return was.join() === now.join()
        ? 'the same'
        : `not the same: ${now.filter((one) => !was.includes(one)).join(' | ')}`;
    })
    .join(' + ');
}
function sayState([name, parts, rows = {}]) {
  const start = build(parts);
  const item = {
    ...start,
    refs: start.refs.map((row) =>
      rows === 'all' ? fill(row, 'no') : { ...row, ...rows[row.ref] },
    ),
  };
  const next = nextStep(item);
  // The id of a row is another one each time, so its cell is said.
  const goTo = JSON.stringify(next?.goTo, (key, value) =>
    key === 'row' ? item.refs.find(({ id }) => id === value).ref : value,
  );
  const { main, others } = tablesIn(item);
  const names = (all) => all.map(({ ref }) => ref).join(', ');
  const markdown = toMarkdown(sheet, item);
  const csv = toCsv(csvColumns(sheet), csvRows(sheet, { conversions: [item] }))
    .replace('\ufeff', '')
    .replaceAll('\r\n', '\n')
    .trim();
  return [
    `# ${name}`,
    `status: ${sheet.status(item)}`,
    ...(next ? [`bar: ${next.message} [${next.action}] ${goTo}`] : []),
    `counts: ${counts(item)
      .map(({ count, words }) => `${count} ${words}`)
      .join(', ')}`,
    `result: ${sayWork(item).answer}`,
    `about: ${sayWork(item).about ?? ''}`,
    `cells: ${names(main)}${others.map(({ rows: own }) => ` + ${names(own)}`).join('')}`,
    'markdown:',
    markdown.trim(),
    'csv:',
    csv,
    `markdown back: ${sayImport(fromText(sheet, markdown), item)}`,
    `csv back: ${sayImport(fromCsv(sheet, csv), item)}`,
  ].join('\n');
}

const title = (words) => `${'='.repeat(72)}\n${words}\n${'='.repeat(72)}`;
const approved = (formulas) =>
  formulas.filter((one) => !NOT_APPROVED.includes(one));
// Inside a test, because Stryker only counts what runs there.
const sayAll = () => [
  ...Object.entries(TO_DATABASES).flatMap(([group, formulas]) => [
    title(group),
    ...approved(formulas).map(sayFormula),
  ]),
  ...Object.entries(BETWEEN_SHEETS).flatMap(([to, formulas]) => [
    title(`To ${to}`),
    ...approved(formulas).map((formula) => saySheet(formula, to)),
  ]),
  title('What the page and the files say'),
  ...STATES.map(sayState),
  title('Every line of "What differs"'),
  ...[...lines.values()].toSorted(),
];

// It works out everything in one go. That takes a second, and longer when all the other
// tests run beside it. The time says nothing about the answers.
test('every answer is as it was approved', { timeout: 30000 }, () => {
  const now = `${sayAll().join('\n\n')}\n`;
  if (process.env.UPDATE) writeFileSync(APPROVED, now);
  expect(now).toBe(readFileSync(APPROVED, 'utf8').replaceAll('\r\n', '\n'));
  // Every difference and every reason comes by.
  const names = [...lines.values()].map((one) => one.split(' [')[0]);
  expect(DIFFERENCES.filter((name) => !names.includes(name))).toEqual([]);
  expect(Object.values(WHY).filter((why) => !now.includes(why))).toEqual([]);
});
