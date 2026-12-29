// Writes a query from plan.js as SQL for one database. Rule R17 in
// specs/sql-translator.md.
import { nameWriter } from '../../../lib/sqlNames.js';
import { pathTo } from './links.js';
import { dayOf } from './time.js';

// A backslash means something in MySQL, and SQL Server needs an N before other letters.
function textIn(database) {
  return (value) => {
    const safe = value.replaceAll("'", "''");
    if (database === 'mysql') return `'${safe.replaceAll('\\', '\\\\')}'`;
    const isPlain = /^[\x20-\x7e]*$/.test(value);
    return `${database === 'sqlserver' && !isPlain ? 'N' : ''}'${safe}'`;
  };
}

// How each database writes what they don't share.
const DIALECTS = {
  postgresql: {
    day: (day) => `DATE '${day}'`,
    moment({ unit, back }) {
      if (unit === 'day')
        return shifted('CURRENT_DATE', -back, (n) => String(n));
      const start = `date_trunc('${unit}', CURRENT_DATE)`;
      const [many, word] =
        unit === 'quarter' ? [3 * back, 'month'] : [back, unit];
      return shifted(
        start,
        -many,
        (n) => `INTERVAL '${n} ${word}${n === 1 ? '' : 's'}'`,
      );
    },
    each: (column, unit) => `CAST(date_trunc('${unit}', ${column}) AS date)`,
    yes: 'TRUE',
    no: 'FALSE',
    like: 'ILIKE',
    average: (column) => `AVG(${column})`,
  },
  sqlserver: {
    day: (day) => `CAST('${day}' AS date)`,
    moment({ unit, back }) {
      const now = 'CAST(GETDATE() AS date)';
      if (unit === 'day')
        return back === 0 ? now : `DATEADD(day, ${-back}, ${now})`;
      if (unit === 'week') {
        // Day 0 is a Monday.
        const week = 'DATEDIFF(day, 0, GETDATE()) / 7';
        return `DATEADD(day, (${week}${plus(-back)}) * 7, 0)`;
      }
      return `DATEADD(${unit}, DATEDIFF(${unit}, 0, GETDATE())${plus(-back)}, 0)`;
    },
    each: (column, unit) =>
      unit === 'day'
        ? `CAST(${column} AS date)`
        : unit === 'week'
          ? `CAST(DATEADD(day, DATEDIFF(day, 0, ${column}) / 7 * 7, 0) AS date)`
          : `CAST(DATEADD(${unit}, DATEDIFF(${unit}, 0, ${column}), 0) AS date)`,
    yes: '1',
    no: '0',
    like: 'LIKE',
    // The average of whole numbers is a whole number there.
    average: (column) => `AVG(1.0 * ${column})`,
  },
  mysql: {
    day: (day) => `DATE '${day}'`,
    moment({ unit, back }) {
      const by = (start, many, word) =>
        many === 0
          ? start
          : `${start} ${many < 0 ? '-' : '+'} INTERVAL ${Math.abs(many)} ${word}`;
      if (unit === 'day') return by('CURRENT_DATE', -back, 'DAY');
      if (unit === 'week') {
        return by(
          'CURRENT_DATE - INTERVAL WEEKDAY(CURRENT_DATE) DAY',
          -back,
          'WEEK',
        );
      }
      const year = 'MAKEDATE(YEAR(CURRENT_DATE), 1)';
      if (unit === 'year') return by(year, -back, 'YEAR');
      const start =
        unit === 'month'
          ? `${year} + INTERVAL MONTH(CURRENT_DATE) - 1 MONTH`
          : `${year} + INTERVAL QUARTER(CURRENT_DATE) - 1 QUARTER`;
      return by(start, -back, unit.toUpperCase());
    },
    each(column, unit) {
      if (unit === 'day') return `DATE(${column})`;
      if (unit === 'week') {
        return `DATE(${column}) - INTERVAL WEEKDAY(${column}) DAY`;
      }
      const year = `MAKEDATE(YEAR(${column}), 1)`;
      if (unit === 'year') return year;
      const word = unit.toUpperCase();
      return `${year} + INTERVAL ${word}(${column}) - 1 ${word}`;
    },
    yes: 'TRUE',
    no: 'FALSE',
    like: 'LIKE',
    average: (column) => `AVG(${column})`,
  },
};
const plus = (many) =>
  many === 0 ? '' : ` ${many < 0 ? '-' : '+'} ${Math.abs(many)}`;
const shifted = (start, many, words) =>
  many === 0
    ? start
    : `${start} ${many < 0 ? '-' : '+'} ${words(Math.abs(many))}`;

const OPS = { '>': '>', '<': '<', '>=': '>=', '<=': '<=', '=': '=' };

// query: see plan.js. Returns the SQL as text.
export function toSql(query, database) {
  const dialect = DIALECTS[database];
  const write = nameWriter(database);
  const nameOf = (name) => write({ name, quoted: false });
  const text = textIn(database);
  // A table can have the name of its schema in front.
  const tableName = ({ parts }) => parts.map(write).join('.');
  const shortName = ({ parts }) => write(parts.at(-1));
  const columnName = ({ parts: [part] }) => write(part);

  // One SELECT with the tables it needs. outer: the table of the query around it, which
  // isn't joined again.
  function scope(base, outer = null) {
    const joins = [];
    const seen = new Set([base]);
    const need = (table) => {
      if (seen.has(table)) return;
      let from = base;
      for (const column of pathTo(base, table).path) {
        const to = column.target;
        if (!seen.has(to) && to !== outer) {
          seen.add(to);
          joins.push({ from, column, to });
        }
        from = to;
      }
    };
    return {
      base,
      joins,
      need,
      isMany: () => joins.length > 0 || outer !== null,
    };
  }
  const columnIn = (own, column) => {
    own.need(column.table);
    return { column, own };
  };
  // Names get their table in front once there is more than one.
  const written = ({ column, own }) =>
    own.isMany()
      ? `${shortName(column.table)}.${columnName(column)}`
      : columnName(column);

  // Each part is a function, because the joins have to be known first.
  function condition(
    own,
    { test, isNot, isAny, column, other, values, time, op, a, b, how, value },
  ) {
    const at = columnIn(own, column);
    const second = other && columnIn(own, other);
    return () => {
      const name = written(at);
      switch (test) {
        case 'value': {
          const all = values.map(text);
          if (isNot) {
            const other =
              all.length === 1
                ? `${name} <> ${all[0]}`
                : `${name} NOT IN (${all.join(', ')})`;
            return `(${other} OR ${name} IS NULL)`;
          }
          return all.length === 1
            ? `${name} = ${all[0]}`
            : `${name} IN (${all.join(', ')})`;
        }
        case 'number':
          return op === 'between'
            ? `${name} BETWEEN ${a} AND ${b}`
            : `${name} ${OPS[op]} ${a}`;
        case 'than':
          return `${name} ${OPS[op]} ${written(second)}`;
        case 'yes': {
          const is = `${name} = ${isNot ? dialect.no : dialect.yes}`;
          return isAny ? `(${is} OR ${name} IS NULL)` : is;
        }
        case 'empty':
          return `${name} IS ${isNot ? 'NOT ' : ''}NULL`;
        case 'like': {
          const isSpecial = /[\\%_[]/.test(value);
          const safe = isSpecial
            ? value.replace(/[!\\%_[]/g, (sign) => `!${sign}`)
            : value;
          const pattern = `${how === 'start' ? '' : '%'}${safe}${how === 'end' ? '' : '%'}`;
          return `${name} ${dialect.like} ${text(pattern)}${isSpecial ? " ESCAPE '!'" : ''}`;
        }
        default: {
          const edge = (moment) =>
            moment.day ? dialect.day(moment.day) : dialect.moment(moment);
          return [
            time.from && `${name} >= ${edge(time.from)}`,
            time.to && `${name} < ${edge(time.to)}`,
          ]
            .filter(Boolean)
            .join('\n  AND ');
        }
      }
    };
  }
  const fromLines = ({ base, joins }) => [
    `FROM ${tableName(base)}`,
    ...joins.map(
      ({ from, column, to }) =>
        `JOIN ${tableName(to)} ON ${shortName(to)}.${columnName(to.keys[0])} = ${shortName(from)}.${columnName(column)}`,
    ),
  ];
  const whereLines = (all) =>
    all.map((one, index) => `${index === 0 ? 'WHERE' : '  AND'} ${one}`);
  const compared = (what, { op, a, b }) =>
    op === 'between'
      ? `${what} BETWEEN ${a} AND ${b}`
      : `${what} ${OPS[op]} ${a}`;

  function measured(own, { fn, column, isDistinct, table }) {
    if (!column && isDistinct) {
      // The key of the other table, as it is in this one.
      const { path } = pathTo(own.base, table);
      const at = columnIn(own, path.at(-1));
      return () => `COUNT(DISTINCT ${written(at)})`;
    }
    if (!column) return () => 'COUNT(*)';
    const at = columnIn(own, column);
    return () => {
      const name = written(at);
      if (fn === 'count') return `COUNT(DISTINCT ${name})`;
      return fn === 'avg'
        ? dialect.average(name)
        : `${fn.toUpperCase()}(${name})`;
    };
  }

  // A query inside this one, about the rows of another table that belong to a row here.
  function inner(outer, { table, where, fn, column }, isExists) {
    const own = scope(table, outer);
    const { path } = pathTo(table, outer);
    const link = path.at(-1);
    own.need(link.table);
    const parts = where.map((one) => condition(own, one));
    const what = isExists ? () => '1' : measured(own, { fn, column });
    const link_ = () =>
      `${shortName(link.table)}.${columnName(link)} = ${shortName(outer)}.${columnName(outer.keys[0])}`;
    const lines = [
      `SELECT ${what()}`,
      ...fromLines(own),
      ...whereLines([link_(), ...parts.map((part) => part())]),
    ];
    return `(\n${lines.map((line) => `  ${line.replaceAll('\n', '\n  ')}`).join('\n')}\n)`;
  }

  const { base, top } = query;
  const own = scope(base);
  if (query.isZero) return zeroSql();
  // Without a list of columns, every one that was listed for the table.
  const shown = query.show.length > 0 ? query.show : base.columns;
  const groupParts = query.groups.flatMap(({ table, show, column, unit }) => {
    if (table) {
      const all = [...new Set([...show, ...table.keys])];
      return all.map((one) => {
        const at = columnIn(own, one);
        return {
          say: () => written(at),
          isShown: show.includes(one),
          name: columnName(one),
        };
      });
    }
    const at = columnIn(own, column);
    return [
      {
        say: () => (unit ? dialect.each(written(at), unit) : written(at)),
        isShown: true,
        name: unit ?? columnName(column),
        isMade: Boolean(unit),
      },
    ];
  });
  const isGrouped = groupParts.length > 0;
  const isTotal = query.measures.length > 0;
  const showParts =
    isGrouped || isTotal
      ? []
      : shown.map((column) => {
          const at = columnIn(own, column);
          return () => written(at);
        });
  const measures = query.measures.map((one) => ({
    say: measured(own, one),
    name: nameOf(measureName(one)),
  }));
  const whereParts = query.where.map((one) => condition(own, one));
  const havingParts = query.having.map((one) => ({
    say: measured(own, { fn: one.fn, column: one.column }),
    one,
  }));
  const orderParts = (query.order ?? []).map(
    ({ column, measure, group, dir }) => {
      const at = column && columnIn(own, column);
      const word = dir === 'desc' ? ' DESC' : '';
      return () => {
        if (column) return `${written(at)}${word}`;
        if (measure !== undefined) return `${measures[measure].say()}${word}`;
        const index = groupIndexOf(group);
        return `${groupParts[index].say()}${word}`;
      };
    },
  );
  function groupIndexOf(group) {
    let index = 0;
    for (const { table, show } of query.groups.slice(0, group)) {
      index += table ? new Set([...show, ...table.keys]).size : 1;
    }
    return index;
  }
  if (query.exists.length > 0 || query.counts.length > 0) {
    const plain = own.isMany;
    own.isMany = () => plain() || true;
  }

  const items = [
    ...groupParts
      .filter(({ isShown }) => isShown)
      .map(({ say, isMade, name }) => (isMade ? `${say()} AS ${name}` : say())),
    ...showParts.map((say) => say()),
    ...measures.map(({ say, name }) => `${say()} AS ${name}`),
  ];
  // "Subscribed to the newsletter" can say one thing twice.
  const where = [
    ...new Set(whereParts.map((say) => say())),
    ...query.exists.map(
      (one) => `${one.isNot ? 'NOT ' : ''}EXISTS ${inner(base, one, true)}`,
    ),
    ...query.counts.map((one) => compared(inner(base, one, false), one)),
  ];
  const having = [
    ...havingParts.map(({ say, one }) => compared(say(), one)),
    ...(query.isMeasured ? [`${measures[0].say()} IS NOT NULL`] : []),
  ];
  const order = orderParts.map((say) => say());
  const grouping = isGrouped
    ? [`GROUP BY ${groupParts.map(({ say }) => say()).join(', ')}`]
    : [];
  const middle = [
    ...fromLines(own),
    ...whereLines(where),
    ...grouping,
    ...(having.length > 0 ? [`HAVING ${having.join('\n  AND ')}`] : []),
  ];
  const ordered = order.length > 0 ? [`ORDER BY ${order.join(', ')}`] : [];
  const select = (more = '') => {
    const head = `SELECT ${query.isDistinct ? 'DISTINCT ' : ''}${more}`;
    const line = `${head}${items.join(', ')}`;
    return line.length <= 78
      ? line
      : `${head.trim()}\n  ${items.join(',\n  ')}`;
  };
  if (!top) return `${[select(), ...middle, ...ordered].join('\n')};`;
  if (database === 'sqlserver') {
    return `${[select(`TOP (${top.n}) WITH TIES `), ...middle, ...ordered].join('\n')};`;
  }
  if (database === 'postgresql') {
    const rows = top.n === 1 ? 'FIRST 1 ROW' : `FIRST ${top.n} ROWS`;
    return `${[select(), ...middle, ...ordered, `FETCH ${rows} WITH TIES`].join('\n')};`;
  }
  // MySQL has no ties in its limit.
  const names = [
    ...groupParts.filter(({ isShown }) => isShown).map(({ name }) => name),
    ...(showParts.length > 0 ? shown.map(columnName) : []),
    ...measures.map(({ name }) => name),
  ];
  // A name that isn't among the columns.
  let place = 'place';
  while (
    names.some((name) => name.replaceAll('`', '').toLowerCase() === place)
  ) {
    place = `top_${place}`;
  }
  items.push(`RANK() OVER (ORDER BY ${order.join(', ')}) AS ${place}`);
  const inside = [select(), ...middle].join('\n');
  return [
    `SELECT ${names.join(', ')}`,
    'FROM (',
    ...inside.split('\n').map((line) => `  ${line}`),
    ') AS ranked',
    `WHERE ${place} <= ${top.n}`,
    `ORDER BY ${place};`,
  ].join('\n');

  function zeroSql() {
    const [{ table, show }] = query.groups;
    const [link] = pathTo(base, table).path;
    const name = (one) => `${shortName(one.table)}.${columnName(one)}`;
    const all = [...new Set([...show, ...table.keys])];
    const by = query.order?.[0];
    return `${[
      `SELECT ${show.map(name).join(', ')}, COUNT(${name(link)}) AS ${nameOf(measureName({ fn: 'count' }))}`,
      `FROM ${tableName(table)}`,
      `LEFT JOIN ${tableName(base)} ON ${name(link)} = ${name(table.keys[0])}`,
      `GROUP BY ${all.map(name).join(', ')}`,
      by &&
        `ORDER BY ${by.measure === undefined ? name(show[0]) : `COUNT(${name(link)})`}${by.dir === 'desc' ? ' DESC' : ''}`,
    ]
      .filter(Boolean)
      .join('\n')};`;
  }
}

const FNS = { sum: 'total', avg: 'average', min: 'lowest', max: 'highest' };
const wordOf = ({ name }) => name.replace(/[^\p{L}\p{N}]+/gu, '_');
function measureName({ fn, column, isDistinct }) {
  if (fn === 'count')
    return isDistinct && column ? `different_${wordOf(column)}` : 'number';
  // "total_total" says nothing.
  const word = wordOf(column);
  return `${word.toLowerCase() === FNS[fn] ? 'sum' : FNS[fn]}_${word}`;
}

// The days that its times mean today: [{ column, from, to }].
export const daysOf = ({ where, exists, counts }, today) =>
  [...where, ...[...exists, ...counts].flatMap((one) => one.where)]
    .filter(({ test }) => test === 'time')
    .map(({ column, time }) => ({
      column,
      from: time.from && dayOf(time.from, today),
      to: time.to && dayOf(time.to, today),
    }));
