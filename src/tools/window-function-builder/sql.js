// The query. Rule R13 in specs/window-function-builder.md.
import { nameWriter } from '../../lib/sqlNames.js';
import { canWrite } from './logic.js';
import { isSameName, planOf, resultName, selected } from './plan.js';

const RANKS = { row: 'ROW_NUMBER', skip: 'RANK', next: 'DENSE_RANK' };

export function sqlOf(query) {
  if (!canWrite(query)) return '';
  const plan = planOf(query);
  const { want, database, table, value, groups, order, number } = plan;
  const write = nameWriter(database);
  const way = (column) =>
    `${write(column)}${column.way === 'down' ? ' DESC' : ''}`;
  const amount = value && write(value);
  const result = write({ name: resultName(plan) });

  // What each result looks at. frame: which of the rows in the group.
  const over = (frame) => {
    const lines = [
      groups.length > 0 && `PARTITION BY ${groups.map(write).join(', ')}`,
      order.length > 0 && `ORDER BY ${order.map(way).join(', ')}`,
      frame,
    ].filter(Boolean);
    return lines.length === 0
      ? 'OVER ()'
      : `OVER (\n${lines.map((line) => `    ${line}`).join('\n')}\n  )`;
  };
  const makers = {
    total: () =>
      `SUM(${amount}) ${over(`${plan.isShared ? 'RANGE' : 'ROWS'} UNBOUNDED PRECEDING`)}`,
    rank: () => {
      const shared = plan.isSkipped ? 'skip' : 'next';
      return `${RANKS[plan.isShared ? shared : 'row']}() ${over()}`;
    },
    before: () => {
      const before = `LAG(${amount}, ${number}) ${over()}`;
      return plan.isChange ? `${amount} - ${before}` : before;
    },
    average: () => {
      const last = over(`ROWS ${number - 1} PRECEDING`);
      const average = `AVG(1.0 * ${amount}) ${last}`;
      return plan.isShort
        ? `CASE WHEN COUNT(*) ${last} = ${number}\n  THEN ${average} END`
        : average;
    },
    share: () =>
      `CAST(100.0 * ${amount} / NULLIF(SUM(${amount}) ${over()}, 0) AS DECIMAL(12, 2))`,
  };

  const columns = [
    ...selected(plan).map(write),
    `${makers[want]()} AS ${result}`,
  ];
  // SQL Server refuses a column that is there twice.
  const sorted = [
    ...groups,
    ...(want === 'share' ? [{ ...value, way: 'down' }] : order),
  ].filter(
    (one, index, all) =>
      all.findIndex((other) => isSameName(one, other)) === index,
  );
  const lines = [
    `SELECT\n${columns.map((column) => `  ${column}`).join(',\n')}`,
    `FROM ${table.map(write).join('.')}`,
  ];
  const sort = `ORDER BY ${sorted.map(way).join(', ')};`;
  if (want !== 'rank' || number === null) return [...lines, sort].join('\n');
  const inside = lines.join('\n').replace(/^/gm, '  ');
  return `SELECT *\nFROM (\n${inside}\n) AS ranked\nWHERE ${result} <= ${number}\n${sort}`;
}
