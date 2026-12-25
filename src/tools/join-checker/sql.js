// R15 in specs/join-checker.md: queries that prove what the tool says. Every one of
// them only reads. The first table is a, and the second is b.
import { isFilled } from '../../lib/sheet/work.js';
import { nameWriter } from '../../lib/sqlNames.js';
import { canRepeat } from './findings.js';
import { hasNames, isSettled } from './logic.js';
import {
  dropsRows,
  isAboutFirst,
  readColumn,
  readSum,
  readTable,
} from './read.js';

const LIMIT = 100;
const SAID = {
  '': 'If it gives rows, choose Yes. If it gives none, choose No.',
  no: 'Should give no rows, because you said no.',
  yes: 'Should give some rows, because you said yes.',
};

const CANCEL =
  ' Rows that repeat and rows that disappear can cancel each other out.';

// The queries of a join, or [] while a table or a link has no name. The ones that
// need the join itself are only there when everything is filled in:
// [{ name, gives, sql }].
export function queriesOf(join) {
  if (!hasNames(join)) return [];
  const { database, links, kind, place, leftTwice, rightTwice } = join;
  const write = nameWriter(database);
  const table = (side) =>
    readTable(join, join[side]).parts.map(write).join('.');
  const first = `${table('left')} AS a`;
  const second = `${table('right')} AS b`;
  const columns = (letter) =>
    links.map((link) => `${letter}.${write(readColumn(link[letter]).part)}`);
  const [inFirst, inSecond] = [columns('a'), columns('b')];
  const same = inFirst.map((name, index) => `${name} = ${inSecond[index]}`);

  // On one line, in case it was pasted in with more.
  const filter = join.filter.trim().replace(/\s*[\r\n]+\s*/g, ' ');
  const hasFilter = isFilled(filter);
  const on = [...same, hasFilter && place === 'on' && `(${filter})`];
  const joined = [
    `FROM ${first}`,
    `${kind === 'left' ? 'LEFT' : 'INNER'} JOIN ${second}`,
    `  ON ${on.filter(Boolean).join('\n  AND ')}`,
    hasFilter && place === 'where' && `WHERE ${filter}`,
  ]
    .filter(Boolean)
    .join('\n');

  const isServer = database === 'sqlserver';
  const top = isServer ? `TOP ${LIMIT} ` : '';
  const end = isServer ? ';' : `\nLIMIT ${LIMIT};`;
  const inside = (sql) => `(\n  ${sql.replaceAll('\n', '\n  ')}\n)`;
  // columns: [[query, name]].
  const together = (columns) =>
    `SELECT\n${columns.map(([sql, name]) => `${inside(sql)} AS ${name}`).join(',\n')};`;

  const repeats = (from, names) =>
    [
      `SELECT ${top}${names.join(', ')}, COUNT(*) AS how_often`,
      `FROM ${from}`,
      `WHERE ${names.map((name) => `${name} IS NOT NULL`).join(' AND ')}`,
      `GROUP BY ${names.join(', ')}`,
      'HAVING COUNT(*) > 1',
      'ORDER BY COUNT(*) DESC',
    ].join('\n') + end;
  // One for each column, because each has an answer of its own.
  const empties = (from, names, where) =>
    names.map((name, index) => [
      `SELECT COUNT(*) FROM ${from}\nWHERE ${name} IS NULL`,
      names.length === 1
        ? `empty_in_${where}`
        : `empty_${index + 1}_in_${where}`,
    ]);
  const alone = (from, other) =>
    `SELECT COUNT(*) FROM ${from}\nWHERE NOT EXISTS (\n  SELECT 1 FROM ${other}\n  WHERE ${same.join(' AND ')}\n)`;

  const always = [
    {
      name: 'Can two rows have the same link in the second table?',
      gives: SAID[rightTwice],
      sql: repeats(second, inSecond),
    },
    {
      name: 'Can two rows have the same link in the first table?',
      gives: SAID[leftTwice],
      sql: repeats(first, inFirst),
    },
    {
      name: 'Is the link ever empty?',
      gives: "Should give 0 for each one you said can't be empty.",
      sql: together([
        ...empties(first, inFirst, 'first'),
        ...empties(second, inSecond, 'second'),
      ]),
    },
    {
      name: 'How many rows have no match?',
      gives: 'These rows disappear, or stay with nothing beside them.',
      sql: together([
        [alone(first, second), 'first_without_match'],
        [alone(second, first), 'second_without_match'],
      ]),
    },
  ];
  if (!isSettled(join)) return always;

  const sum = readSum(join);
  const total = sum && `SUM(${sum.letter}.${write(sum.part)})`;
  // A filter that is only about the first table is in both numbers, so that they
  // are about the same rows.
  const isInBoth = dropsRows(join) && isAboutFirst(join);
  const before = (side) =>
    side === 'left' ? `${first}${isInBoth ? `\nWHERE ${filter}` : ''}` : second;
  const canCancel = (side) => {
    const isSafe =
      side === 'left' && kind === 'left' && (isInBoth || !dropsRows(join));
    return canRepeat(join, side) && !isSafe ? CANCEL : '';
  };
  return [
    ...always,
    {
      name: 'How many rows before and after?',
      gives: `Should give the same number twice, if every row stays and none repeats.${canCancel('left')}`,
      sql: together([
        [`SELECT COUNT(*) FROM ${before('left')}`, 'rows_before'],
        [`SELECT COUNT(*)\n${joined}`, 'rows_after'],
      ]),
    },
    sum && {
      name: 'Is the sum still right?',
      gives: `Should give the same number twice, if no row repeats or disappears.${canCancel(sum.side)}`,
      sql: together([
        [`SELECT ${total} FROM ${before(sum.side)}`, 'sum_before'],
        [`SELECT ${total}\n${joined}`, 'sum_after'],
      ]),
    },
    {
      name: 'The join itself',
      gives: 'This is the join as you described it.',
      sql: sum
        ? `SELECT ${total} AS total\n${joined};`
        : `SELECT ${top}a.*, b.*\n${joined}${end}`,
    },
  ].filter(Boolean);
}

// What "Copy all SQL" copies.
export const allSql = (join) =>
  queriesOf(join)
    .map(({ name, gives, sql }) => `-- ${name}\n-- ${gives}\n${sql}\n`)
    .join('\n');
