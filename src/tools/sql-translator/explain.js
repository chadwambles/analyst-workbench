// What a query does, in words. Rules R8 to R11 in specs/sql-translator.md.
import { readQuery } from '../../lib/sql/read.js';
import { readStatement } from '../../lib/sql/statement.js';
import { COMPARES, easyToMiss, leftOut } from './easy.js';
import { inTicks, listOf, oneOf, oneRowOf, plain, withA } from './names.js';
import {
  holds,
  insideOf,
  isTotal,
  speaker,
  tableWords as wordsOf,
} from './say.js';

const MOST_QUOTED = 60;
const MOST_SHOWN = 4;
const MOST_ROWS = 3; // Of an INSERT, with their values.
const NOT_SURE = "A part I can't read could change this.";

const isUnread = (part) => part?.kind === 'unread';

// Every query directly inside a value.
const queriesIn = (value) => [
  // As in ANY (SELECT ...).
  ...(value.kind === 'query' ? [{ query: value }] : []),
  ...(value.query
    ? [{ query: value.query, isExists: value.kind === 'exists' }]
    : []),
  ...insideOf(value).flatMap(queriesIn),
];

// The selects of a query, in the order they are in.
const selectsOf = (body) =>
  body.kind === 'set'
    ? [...selectsOf(body.left), ...selectsOf(body.right)]
    : body.kind === 'query'
      ? selectsOf(body.body)
      : [body];

const tableNames = (from) =>
  from
    .map(({ table }) => table)
    .filter((table) => !isUnread(table))
    .map((table) => ({
      name: table.name ?? (table.kind === 'called' ? table.call.called : ''),
      alias: table.alias,
    }));

// text: the whole query. lineAt(place): its line.
function explainer(text, lineAt, database) {
  const raw = ({ at, end }) => text.slice(at, end ?? text.length);
  const linesOf = ({ at, end }) => ({
    from: lineAt(at),
    to: lineAt(Math.max(at, (end ?? text.length) - 1)),
  });
  const unread = [];
  const quoteOf = (part) => {
    const [first] = raw(part).trim().split('\n');
    return first.length > MOST_QUOTED
      ? `${first.slice(0, MOST_QUOTED)}...`
      : first.trimEnd();
  };
  const step = (words, part, inside = []) => ({
    text: words,
    ...linesOf(part),
    inside,
  });
  function cannot(part) {
    const quote = quoteOf(part);
    unread.push({ quote, ...linesOf(part) });
    return step(`I can't explain this part: ${inTicks(quote)}`, part);
  }

  // The steps of the queries inside a value, one after another.
  function stepsInside(tables, ...values) {
    const before = around;
    around = [...tables, ...around];
    const steps = values
      .filter(Boolean)
      .flatMap(queriesIn)
      .flatMap(({ query, isExists }) => stepsOfQuery(query, isExists));
    around = before;
    return steps;
  }

  // The names of columns that are there from two tables, in a select or around it.
  function twiceIn(parts) {
    const from = new Map();
    const look = (one) => {
      if (one === null || typeof one !== 'object') return;
      if (one.kind === 'column' && one.names.length > 1) {
        const name = one.names.at(-1).toLowerCase();
        if (!from.has(name)) from.set(name, new Set());
        from.get(name).add(one.names.at(-2).toLowerCase());
      }
      // A query in it speaks for itself.
      if (one.kind !== 'query') Object.values(one).forEach(look);
    };
    look(parts);
    return (name) => (from.get(name.toLowerCase())?.size ?? 0) > 1;
  }

  // The tables of the queries around the one that is being read.
  let around = [];
  // How a select speaks: with the tables it has.
  function voiceOf(select) {
    const windows = Object.fromEntries(
      (select.windows?.all ?? []).map(({ name, window }) => [
        name.toLowerCase(),
        window,
      ]),
    );
    return speaker(raw, tableNames(select.from), {
      around,
      windows,
      isTwice: twiceIn(select),
      database,
    });
  }

  // all: the tables beside it, so that one that is there twice has its short name too.
  const tableWords = (table, all = []) => {
    if (table.kind === 'made')
      return table.alias ? plain(table.alias) : 'that result';
    return table.name
      ? wordsOf(table, tableNames(all))
      : plain(table.call.called);
  };
  const oneIn = (table) =>
    table.kind === 'made'
      ? `a row of ${tableWords(table)}`
      : oneRowOf(table.name ?? table.call.called);

  // The rest of what a table says, behind its name.
  const columnsWords = ({ columns = [] }) =>
    columns.length > 0
      ? `, with ${listOf(columns.map((name) => `"${plain(name)}"`))} as its columns`
      : '';
  const hastyWords = ({ isHasty }) =>
    isHasty
      ? ' It reads without waiting, so it can see changes that are undone later.'
      : '';

  function startStep(table, from) {
    if (isUnread(table)) return cannot(table);
    if (table.kind === 'made') {
      const called = table.alias ? `, called ${plain(table.alias)}` : '';
      return step(
        `Start with the result of a query of its own${called}${columnsWords(table)}.`,
        table,
        stepsOfQuery(table.query),
      );
    }
    if (table.kind === 'called') {
      return step(
        `Start with the result of ${inTicks(quoteOf(table.call))}.`,
        table,
      );
    }
    return step(
      `Start with ${tableWords(table, from)}.${hastyWords(table)}`,
      table,
    );
  }

  function joinStep(one, from, voice, tables) {
    const first = from[0].table;
    const { join, table, on, using } = one;
    if (isUnread(table)) return cannot(table);
    const name = tableWords(table, from);
    const result =
      table.kind === 'made'
        ? `the result of a query of its own${table.alias ? `, called ${name}` : ''}${columnsWords(table)}`
        : name;
    const inside = [
      ...(table.kind === 'made' ? stepsOfQuery(table.query) : []),
      ...stepsInside(tables, on),
    ];
    if (one.isCut) return step(`Add ${result}.`, one, inside);
    if (join === 'cross' || join === 'comma' || (!on && !using)) {
      return step(
        `Add ${result}. Every row so far is put next to every row of ${name}.${hastyWords(table)}`,
        one,
        inside,
      );
    }
    const where = using
      ? `${listOf(using.map(plain))} ${using.length === 1 ? 'is' : 'are'} the same`
      : voice.condition(on);
    const add = `Add ${result}, where ${where}.`;
    const before = isUnread(first) ? 'rows' : tableWords(first, from);
    const capital = (words) => words[0].toUpperCase() + words.slice(1);
    const after = {
      inner: `${capital(before)} without a match are left out, and so are ${name} without one.`,
      left: `${capital(before)} without a match stay, with nothing in the columns of ${name}.`,
      right: `${capital(name)} without a match stay, with nothing in the columns before them. ${capital(before)} without one are left out.`,
      full: 'Rows without a match stay on both sides, with nothing in the columns of the other.',
    }[join];
    return step(`${add} ${after}${hastyWords(table)}`, one, inside);
  }

  // What a number or a name behind ORDER BY or GROUP BY stands for.
  function meant(value, items) {
    if (value.kind === 'number' && /^\d+$/.test(value.text)) {
      const at = Number(value.text) - 1;
      // "*" is any number of columns.
      const isKnown = !items
        .slice(0, at + 1)
        .some((one) => one.value.kind === 'star');
      return (isKnown && items[at]?.value) || value;
    }
    if (value.kind === 'column' && value.names.length === 1) {
      const name = value.names[0].toLowerCase();
      const item = items.find((one) => one.name.toLowerCase() === name);
      return item?.value ?? value;
    }
    return value;
  }
  // GROUP BY means the column when a column and an alias have the same name.
  function meantInGroup(value, items) {
    const real = meant(value, items);
    if (real === value || value.kind !== 'column') return real;
    const name = value.names.at(-1).toLowerCase();
    const isSame = (one) =>
      one.kind === 'column' && one.names.at(-1).toLowerCase() === name;
    // Nor can a total be what the groups are made of.
    return holds(real, isSame) || hasTotal(real) ? value : real;
  }
  // The words for it: its own name when it has one.
  function orderOf(order, items, voice) {
    return order.map((one) => {
      const real = meant(one.value, items);
      const item = items.find(({ value }) => value === real);
      const name = item?.name || (one.value.kind === 'column' ? '' : null);
      const words =
        real.kind === 'number' && real === one.value
          ? `column ${real.text}`
          : one.value.kind === 'column' && !item
            ? voice.value(one.value)
            : name
              ? plain(name)
              : voice.value(real);
      return {
        words,
        sort: voice.sortOf({ ...one, value: real }),
        real,
        part: one,
      };
    });
  }

  const shownWords = (items, voice) =>
    items
      .filter(({ value }) => !isUnread(value))
      .map(({ value, name }) => {
        const words = voice.value(value);
        return name && plain(name) !== words
          ? `${words}, called "${plain(name)}"`
          : words;
      });

  // A total that isn't inside a window function.
  const hasTotal = (value) =>
    value.kind !== 'window' &&
    (isTotal(value) || insideOf(value).some(hasTotal));
  const isTogether = (select) =>
    !select.group &&
    (Boolean(select.having) ||
      select.items.some(({ value }) => !isUnread(value) && hasTotal(value)));

  // isExists: only whether there is a row counts, so what it shows says nothing.
  function stepsOfSelect(select, isExists) {
    const steps = [];
    const voice = voiceOf(select);
    const { from, where, group, having, items } = select;
    const tables = tableNames(from);
    if (from.length > 0) steps.push(startStep(from[0].table, from));
    for (const one of from.slice(1)) {
      steps.push(joinStep(one, from, voice, tables));
    }
    const clause = (own, words) => {
      if (!own) return;
      const { part } = own;
      // What is left over behind it has its own place.
      if (isUnread(part)) {
        steps.push(cannot(part.at > own.at && own === group ? part : own));
      } else
        steps.push(
          step(words(part), own, stepsInside(tables, ...(part.all ?? [part]))),
        );
    };
    clause(
      where,
      (part) => `Keep only the rows where ${voice.condition(part)}.`,
    );
    clause(group, ({ all }) => {
      const words = all.map((one) => voice.value(meantInGroup(one, items)));
      return words.length === 1
        ? `Make one group for each ${words[0].replace(/^the /, '')}.`
        : `Make one group for each combination of ${listOf(words)}.`;
    });
    if (isTogether(select)) {
      steps.push(step('Take all these rows together.', select.itemsSpot));
    }
    clause(
      having,
      (part) => `Keep only the groups where ${voice.condition(part)}.`,
    );
    if (isUnread(select.windows)) steps.push(cannot(select.windows));
    const shown = shownWords(items, voice);
    if (shown.length > 0 && !isExists) {
      const values = items
        .map(({ value }) => value)
        .filter((one) => !isUnread(one));
      steps.push(
        step(
          `Show ${listOf(shown)}.`,
          select.itemsSpot,
          stepsInside(tables, ...values),
        ),
      );
    }
    for (const { value } of items)
      if (isUnread(value)) steps.push(cannot(value));
    if (select.isDistinct) {
      steps.push(
        step('Take out rows that are exactly alike.', select.itemsSpot),
      );
    }
    return steps;
  }

  // The sort decides which row is the first.
  function firstStep(select, voice) {
    if (!select.distinctOn) return [];
    const each = listOf(select.distinctOn.map(voice.value));
    return [
      step(`Keep only the first row for each ${each}.`, select.itemsSpot),
    ];
  }

  // One of the queries of a UNION. SQL Server can cut off each of them.
  function stepsOfPart(body) {
    if (body.kind !== 'select') return stepsOfBody(body);
    const { top } = body;
    const voice = voiceOf(body);
    return [
      ...stepsOfSelect(body),
      ...firstStep(body, voice),
      ...(top ? [step(cutWords(top, false, voice), top)] : []),
    ];
  }
  function stepsOfBody(body, isExists = false) {
    if (body.kind === 'query') return stepsOfQuery(body, isExists);
    if (body.kind !== 'set') return stepsOfSelect(body, isExists);
    const { word, isAll, left, right, wordSpot } = body;
    const first =
      left.kind === 'set'
        ? stepsOfBody(left)
        : [step('Take the rows of the first query.', left, stepsOfPart(left))];
    const words = {
      UNION: `Put the rows of the next query under them${isAll ? '' : ', and take out rows that are exactly alike'}.`,
      INTERSECT: `Keep only the rows that the next query gives too${isAll ? ', as often as both have them' : '. Rows that are exactly alike are there once'}.`,
      EXCEPT: `Take out the rows that the next query gives${isAll ? ', one for one' : '. Rows that are exactly alike are there once'}.`,
    }[word];
    return [
      ...first,
      step(words, { at: wordSpot.at, end: right.end }, stepsOfPart(right)),
    ];
  }

  const amount = ({ value }, voice) =>
    value.kind === 'number' ? value.text : voice.value(value);

  function cutWords(limit, isSorted, voice) {
    const number = amount(limit, voice);
    if (limit.isPercent) return `Keep the first ${number} percent of the rows.`;
    if (!isSorted) {
      return number === '1'
        ? 'Keep 1 row, in no set order.'
        : `Keep ${number} rows, in no set order.`;
    }
    const first = number === '1' ? 'the first row' : `the first ${number} rows`;
    return limit.isTies
      ? `Keep ${first}, and any that are equal to the last one.`
      : `Keep ${first}.`;
  }

  function stepsOfQuery(query, isExists = false) {
    if (isUnread(query)) return [cannot(query)];
    const steps = [];
    for (const one of query.withs) {
      const name = `"${plain(one.name)}"`;
      // SQL Server has no word for it.
      const isLoop =
        (query.isLoop || database === 'sqlserver') && usesItself(one);
      const columns = columnsWords(one);
      steps.push(
        step(
          isLoop
            ? `First make ${name}${columns} with a query that uses its own result, again and again until nothing is added.`
            : `First make ${name}${columns} with a query of its own.`,
          one,
          stepsOfQuery(one.query),
        ),
      );
    }
    if (query.kind !== 'query') return [...steps, ...stepsOfChange(query)];
    steps.push(...stepsOfBody(query.body, isExists));
    const [first] = selectsOf(query.body);
    const voice = voiceOf(first);
    const { order, limit, offset, rest } = query;
    if (order) {
      if (isUnread(order.part)) steps.push(cannot(order));
      else {
        const words = orderOf(order.part.all, first.items, voice)
          .map(({ words: own, sort }) => (sort ? `${own}, ${sort}` : own))
          .join(', and then by ');
        steps.push(
          step(
            `Sort by ${words}.`,
            order,
            stepsInside(
              tableNames(first.from),
              ...order.part.all.map(({ value }) => value),
            ),
          ),
        );
      }
    }
    if (query.body.kind === 'select') steps.push(...firstStep(first, voice));
    if (offset) {
      const number = amount(offset, voice);
      if (number !== '0') {
        steps.push(
          step(
            `Skip the first ${number === '1' ? 'row' : `${number} rows`}.`,
            offset,
          ),
        );
      }
    }
    if (limit) steps.push(step(cutWords(limit, Boolean(order), voice), limit));
    for (const part of rest) steps.push(cannot(part));
    return steps;
  }

  function usesItself({ name, query }) {
    const isOwn = (one) =>
      one &&
      typeof one === 'object' &&
      ((one.kind === 'table' &&
        one.name.toLowerCase() === name.toLowerCase()) ||
        Object.values(one).some(isOwn));
    return Boolean(isOwn(query));
  }

  // Changes.

  // The table that it changes, and the others that it looks at: { own, others }.
  function tablesOf({ table, target, tables, from, sets = [] }) {
    const nameOf = (one) => (one.alias || one.name || '').toLowerCase();
    if (target) {
      const all = [...tables, ...from];
      const own = all.find((one) => nameOf(one.table) === target.toLowerCase());
      return {
        own: own?.table ?? { name: target },
        others: all.filter((one) => one !== own),
      };
    }
    if (isUnread(table)) return { own: null, others: [] };
    // MySQL's UPDATE orders o JOIN customers c ON ... SET c.vip = 1 changes customers.
    if (sets.some((one) => one.table) || tables.length > 1) {
      const names = new Set(sets.map((one) => one.table?.toLowerCase()));
      const own = [...tables, ...from].find((one) =>
        names.has(nameOf(one.table)),
      );
      if (names.size > 1 || !own) return { own: null, others: [] };
      return {
        own: own.table,
        others: [...tables, ...from].filter((one) => one !== own),
      };
    }
    // SQL Server's UPDATE c SET ... FROM customers c.
    const again = from.find((one) => nameOf(one.table) === nameOf(table));
    return {
      own: again?.table ?? table,
      others: [...tables.slice(1), ...from].filter((one) => one !== again),
    };
  }
  const changedTable = (change) => {
    const { own } = tablesOf(change);
    return own ? plain(own.name ?? '') : null;
  };
  // OUTPUT and RETURNING only show what was changed.
  const onlyShows = (part) => /^(?:returning|output)\b/i.test(raw(part));
  // MySQL runs what is in such a comment, so a WHERE can be in it.
  const hidesMore = ({ sets = [] }) =>
    sets.some((one) => isUnread(one) && raw(one).includes('/*!'));

  function stepsOfChange(change) {
    const { kind, where } = change;
    const steps = [];
    if (kind === 'insert') {
      const into = plain(change.table.name);
      if (change.query) {
        steps.push(
          step(
            `Add the result of a query of its own to ${into}.`,
            change,
            stepsOfQuery(change.query),
          ),
        );
      } else {
        const { rows, columns } = change;
        const number =
          rows.length === 1 || change.isDefault
            ? '1 row'
            : `${rows.length} rows`;
        const values = change.isDefault
          ? ', with the usual values of its columns'
          : columns.length > 0
            ? `, with values for ${listOf(columns.map(plain))}`
            : '';
        steps.push(step(`Add ${number} to ${into}${values}.`, change));
        const voice = speaker(raw, [], { database });
        rows.forEach((row, index) => {
          const inside = stepsInside([], ...row);
          if (index >= MOST_ROWS && inside.length === 0) return;
          const each = row.map((one, at) =>
            columns[at]
              ? `${plain(columns[at])} is ${voice.value(one)}`
              : voice.value(one),
          );
          const spot = { at: row[0].at, end: row.at(-1).end };
          steps.push(step(`Row ${index + 1}: ${listOf(each)}.`, spot, inside));
        });
        if (rows.length > MOST_ROWS) {
          const more = rows.length - MOST_ROWS;
          steps.push(
            step(
              more === 1
                ? 'There is 1 more row like these.'
                : `There are ${more} more rows like these.`,
              { at: rows[MOST_ROWS][0].at, end: rows.at(-1).at(-1).end },
            ),
          );
        }
      }
    } else {
      const all = [...change.tables, ...change.from];
      const tables = tableNames(all);
      // UPDATE c ... FROM customers c names one table twice.
      const isShort = ({ table }) =>
        change.from.some(
          (one) =>
            table.name &&
            one.table.alias?.toLowerCase() === table.name.toLowerCase(),
        );
      const own = tableNames([
        ...change.tables.filter((one) => !isShort(one)),
        ...change.from,
      ]);
      // With another table beside it, each column says whose it is.
      const voice = speaker(raw, own, {
        isTwice: () => own.length > 1,
        database,
      });
      const { others } = tablesOf(change);
      const name = changedTable(change);
      if (name === null) steps.push(cannot(change.table));
      else {
        const verb = kind === 'delete' ? 'Delete from' : 'Change in';
        const isOdd =
          isUnread(where?.part) ||
          hidesMore(change) ||
          all.some(({ table }) => isUnread(table)) ||
          (!where && change.rest.some((part) => !onlyShows(part)));
        // A row without a match isn't changed, so what a join asks for counts too.
        const asked = [
          ...all
            .filter(({ join }) => join !== 'left')
            .flatMap(({ on, using }) =>
              on
                ? [voice.condition(on)]
                : using
                  ? [
                      `${listOf(using.map(plain))} ${using.length === 1 ? 'is' : 'are'} the same`,
                    ]
                  : [],
            ),
          ...(where && !isUnread(where.part)
            ? [
                where.part.kind === 'or' && all.some(({ on }) => on)
                  ? `(${voice.condition(where.part)})`
                  : voice.condition(where.part),
              ]
            : []),
        ];
        const rows = isOdd
          ? 'some rows'
          : asked.length === 0
            ? null
            : `the rows where ${asked.join(', and ')}`;
        const beside = others
          .filter(({ table }) => !isUnread(table))
          .map(({ table }) => tableWords(table));
        const using =
          beside.length > 0 ? `, looking at ${listOf(beside)} too` : '';
        steps.push(
          step(
            rows
              ? `${verb} ${name} ${rows}${using}.`
              : `${kind === 'delete' ? 'Delete' : 'Change'} every row of ${name}${using}.`,
            change,
            [
              ...others.flatMap(({ table }) =>
                table.kind === 'made' ? stepsOfQuery(table.query) : [],
              ),
              ...stepsInside(
                tables,
                ...all.map(({ on }) => on),
                isUnread(where?.part) ? null : where?.part,
              ),
            ],
          ),
        );
        // What a join of another kind does to the rows.
        for (const one of all) {
          if (isUnread(one.table)) {
            if (one !== change.tables[0]) steps.push(cannot(one.table));
          } else if (one.join === 'left') {
            steps.push(joinStep(one, all, voice, tables));
          } else if (['right', 'full'].includes(one.join))
            steps.push(cannot(one));
        }
        if (isUnread(where?.part)) steps.push(cannot(where));
      }
      for (const one of change.sets ?? []) {
        steps.push(
          isUnread(one)
            ? cannot(one)
            : step(
                `Set ${plain(one.name)} to ${voice.value(one.value)}.`,
                one,
                stepsInside(tables, one.value),
              ),
        );
      }
    }
    for (const part of change.rest) steps.push(cannot(part));
    return steps;
  }

  function dangerOf(change) {
    if (!['update', 'delete'].includes(change.kind) || change.where)
      return null;
    // A join in it chooses rows too, unless it keeps those without a match.
    const all = [...change.tables, ...change.from];
    const choosing = all.filter(
      ({ join, on, using, table }) =>
        (join !== 'left' && Boolean(on || using)) || isUnread(table),
    );
    if (choosing.length > 0) return null;
    // What it can't read could be a WHERE of another kind.
    if (change.rest.some((part) => !onlyShows(part))) return null;
    if (hidesMore(change)) return null;
    const name = changedTable(change);
    if (name === null) return null;
    const does = change.kind === 'delete' ? 'deletes' : 'changes';
    return {
      text: `This ${does} every row of ${name}.`,
      ...linesOf(change),
    };
  }

  // In one sentence, and what one row is.

  const isOddSelect = (select) =>
    select.from.some(({ table }) => isUnread(table)) ||
    [select.where, select.group, select.having].some((own) =>
      isUnread(own?.part),
    ) ||
    isUnread(select.windows) ||
    ((select.isDistinct || Boolean(select.distinctOn)) &&
      select.items.some(({ value }) => isUnread(value)));
  const isOddInside = (value) =>
    value !== null &&
    typeof value === 'object' &&
    (isUnread(value) || Object.values(value).some(isOddInside));

  // "Contracts since today" doesn't say that it is about when they end.
  const BEGINS =
    /(?:ed|paid|sold|sent|made|held|start|order|sale|invoice)_?(?:on|at|date)$|^(?:date|day)$/i;
  const LATER = /due|plan|expect|schedul|expir|end|deadline/i;
  const isDateSince = (one, voice) =>
    one.kind === 'compare' &&
    !one.some &&
    one.left.kind === 'column' &&
    BEGINS.test(one.left.names.at(-1)) &&
    !LATER.test(one.left.names.at(-1)) &&
    ['text', 'now', 'sum', 'call', 'cast'].includes(one.right.kind) &&
    voice.isDate(one.right);

  // [the conditions, the date it starts at], both in words.
  function whereWords(select, voice) {
    const { where, from } = select;
    if (!where) return ['', ''];
    // "Without orders" is said with the tables.
    const said = from.map((one) => missingOf(one, select));
    const all = (
      where.part.kind === 'and' ? where.part.all : [where.part]
    ).filter((one) => !said.includes(one));
    const dates = all.filter((one) => holds(one, voice.isDate));
    const [since] = dates;
    // The first order of a list made before it is no "orders since January 1".
    const isMade = from.some(
      ({ table }) => table.query || made.has(table.name?.toLowerCase()),
    );
    const isSince =
      !isMade &&
      dates.length === 1 &&
      since.sign === '>=' &&
      isDateSince(since, voice);
    const others = isSince ? all.filter((one) => one !== since) : all;
    const words =
      others.length === 0
        ? ''
        : ` where ${voice.condition(others.length === 1 ? others[0] : { kind: 'and', all: others })}`;
    return [words, isSince ? `, since ${voice.value(since.right)}` : ''];
  }

  const capital = (words) => words[0].toUpperCase() + words.slice(1);

  // "id", and "order_id" or "OrderID" of orders. Another one, such as coupon_id, can be
  // empty in a row that is there.
  function isIdOf(name, { name: table }) {
    const own = name.replaceAll('_', '').toLowerCase();
    const all = [table, oneOf(table ?? '')].map((one) =>
      (one ?? '').replace(/[_\s]/g, '').toLowerCase(),
    );
    return own === 'id' || all.some((one) => own === `${one}id`);
  }

  // "where o.id is empty", behind a LEFT JOIN of o: only rows without a match pass.
  // Returns that condition, or undefined.
  function missingOf({ join, on, table }, { where }) {
    if (join !== 'left' || !on || !where) return undefined;
    const name = (table.alias || table.name || '').toLowerCase();
    const isOf = (one) =>
      one.kind === 'column' &&
      one.names.length > 1 &&
      one.names.at(-2).toLowerCase() === name;
    const isKey = (one) =>
      isOf(one) &&
      (isIdOf(one.names.at(-1), table) ||
        holds(
          on,
          (own) =>
            isOf(own) &&
            own.names.at(-1).toLowerCase() === one.names.at(-1).toLowerCase(),
        ));
    const all = where.part.kind === 'and' ? where.part.all : [where.part];
    return all.find(
      (one) => one.kind === 'empty' && !one.isNot && isKey(one.value),
    );
  }

  // What the ON of a join asks for besides the link: " (where status is paid)", or "".
  function onlyOf({ on }, voice) {
    if (!on || isUnread(on)) return '';
    const isLink = ({ kind, sign, some, left, right }) =>
      kind === 'compare' &&
      sign === '=' &&
      !some &&
      left.kind === 'column' &&
      right.kind === 'column' &&
      left.names.slice(0, -1).join('.').toLowerCase() !==
        right.names.slice(0, -1).join('.').toLowerCase();
    const all = (on.kind === 'and' ? on.all : [on]).filter(
      (one) => !isLink(one),
    );
    if (all.length === 0) return '';
    return ` (where ${voice.condition(all.length === 1 ? all[0] : { kind: 'and', all })})`;
  }

  // Whether a condition can only pass with a row of this table: true, false, or null
  // when it can't be known from the query.
  function needsRow(one, table) {
    const name = (table.alias || table.name || '').toLowerCase();
    const isOf = (own) =>
      own?.kind === 'column' &&
      own.names.length > 1 &&
      own.names.at(-2).toLowerCase() === name;
    if (one.kind === 'and' || one.kind === 'or') {
      const all = one.all.map((part) => needsRow(part, table));
      const [strong, weak] = one.kind === 'and' ? [true, false] : [false, true];
      if (all.includes(strong)) return strong;
      return all.includes(null) ? null : weak;
    }
    if (COMPARES.includes(one.kind) && one.sign !== '<=>') {
      if ([one.value, one.left, one.right].some(isOf)) return true;
    }
    if (one.kind === 'empty' && one.value.kind === 'column') {
      if (!one.isNot) return false;
      if (isOf(one.value)) return true;
    }
    // One without a table in front can be of this one too.
    const isMaybe = (own) =>
      isOf(own) || (own.kind === 'column' && own.names.length === 1);
    const hasQuery = (own) =>
      Boolean(own.query) || own.kind === 'exists' || own.kind === 'query';
    if (holds(one, isMaybe)) return null;
    const isNamed = raw(one)
      .toLowerCase()
      .split(/[^\p{L}\p{N}_$#@]+/u)
      .includes(name);
    return holds(one, hasQuery) && isNamed ? null : false;
  }

  // Whether a WHERE or a later join leaves out the rows that a join kept without a match.
  function isNeeded(table, { where, from }) {
    if (isUnread(where?.part)) return null;
    const at = from.findIndex((one) => one.table === table);
    const all = [where ? needsRow(where.part, table) : false];
    for (const later of from.slice(Math.max(at, 0) + 1)) {
      if (!later.on && !later.using) continue;
      const isKept =
        later.join === 'left' ? isNeeded(later.table, { where, from }) : true;
      if (isKept === false) continue;
      if (later.using || isUnread(later.on)) all.push(null);
      else if (at > -1) {
        const own = needsRow(later.on, table);
        all.push(own && isKept);
      }
    }
    if (all.includes(true)) return true;
    return all.includes(null) ? null : false;
  }

  // Its tables in words: "customers with or without orders".
  // say(table): the words for one. one(table): for one of what is in it.
  function besideWords(select, say, one) {
    const { from, where } = select;
    const [first, ...joins] = from;
    // Where it can't be known whether those without one are left out, it says so.
    const withWords = (needed, words) =>
      needed === null
        ? `with ${words} (or maybe without)`
        : `${needed ? 'with' : 'with or without'} ${words}`;
    if (joins.length === 1 && joins[0].join === 'right') {
      const [own] = joins;
      const only = onlyOf(own, voiceOf(select));
      const needed = where ? needsRow(where.part, first.table) : false;
      return `${say(own.table)} ${withWords(needed, `${one(first.table)}${only}`)}`;
    }
    if (joins.some(({ join }) => join === 'right' || join === 'full')) {
      return `${listOf(from.map(({ table }) => tableWords(table, from)))}, together where they match`;
    }
    const by = (join, table) => {
      const words = `${one(table)}${onlyOf(join, voiceOf(select))}`;
      if (missingOf(join, select)) return `without ${words}`;
      return withWords(
        join.join === 'left' ? isNeeded(table, select) : true,
        words,
      );
    };
    const all = joins.map((join) => by(join, join.table));
    // "With orders, lines and payments" says "with" once.
    const parts = [];
    for (const words of all) {
      const [, how] = /^(with or without|without|with) /.exec(words);
      if (parts.at(-1)?.how === how)
        parts.at(-1).all.push(words.slice(how.length + 1));
      else parts.push({ how, all: [words.slice(how.length + 1)] });
    }
    return [
      say(first.table),
      ...parts.map(({ how, all: own }) => `${how} ${listOf(own)}`),
    ].join(' ');
  }

  // How it is sorted and where it is cut off. left: what it shows, or [] when that isn't
  // said. items: the names that a sort can use.
  function endWords({ order, limit, offset }, items, left, voice, first) {
    let words = '';
    if (order) {
      const all = orderOf(order.part.all, items, voice);
      const [own] = all;
      const last = left.at(-1)?.value;
      const isShownLast =
        all.length === 1 &&
        last &&
        (last === own.real || voice.value(last) === voice.value(own.real));
      words =
        isShownLast && own.sort
          ? `, ${own.sort}`
          : `, sorted by ${all.map(({ words: by, sort }) => (sort ? `${by}, ${sort}` : by)).join(', and then by ')}`;
    }
    if (first) words += `, only the first row for each ${first}`;
    const skipped = offset ? amount(offset, voice) : '0';
    if (!limit) {
      return skipped === '0'
        ? words
        : `${words}, without the first ${skipped === '1' ? 'one' : skipped}`;
    }
    const number = amount(limit, voice);
    const rows = limit.isPercent ? `${number} percent` : number;
    const ties = limit.isTies ? ', and any that are equal to the last one' : '';
    if (skipped !== '0') {
      return `${words}, only ${rows} after the first ${skipped === '1' ? 'one' : skipped}${ties}${order ? '' : ', in no set order'}`;
    }
    return order
      ? `${words}, only the first ${rows === '1' ? 'one' : rows}${ties}`
      : `${words}, only ${rows} of them, in no set order`;
  }

  const setsIn = (body) =>
    body.kind === 'set'
      ? [body, ...setsIn(body.left), ...setsIn(body.right)]
      : body.kind === 'query'
        ? setsIn(body.body)
        : [];

  function sentenceOf(query) {
    const { body } = query;
    if (body.kind === 'query' || body.kind === 'set') {
      const [first] = selectsOf(body);
      const words = body.kind === 'set' ? setSentence(body) : sentenceOf(body);
      const end = endWords(query, first.items, [], voiceOf(first));
      return words.replace(
        /\.( Rows that are exactly alike are there once\.)?$/,
        (dot) => end + dot,
      );
    }
    return selectSentence(query);
  }
  function setSentence(body) {
    const count = selectsOf(body).length;
    const isMixed = setsIn(body).some(
      ({ word, isAll }) => word !== body.word || isAll !== body.isAll,
    );
    const isUnions = setsIn(body).every(({ word }) => word === 'UNION');
    if (isMixed && isUnions) {
      return `The rows of ${count} queries together. Some that are exactly alike are taken out on the way.`;
    }
    if (isMixed || (body.word === 'EXCEPT' && count > 2)) {
      return `The rows of ${count} queries, put together or taken out step by step.`;
    }
    {
      if (body.word === 'INTERSECT')
        return `The rows that ${count} queries all give.`.replace(
          '2 queries all',
          '2 queries both',
        );
      if (body.word === 'EXCEPT')
        return "The rows of one query that another doesn't give.";
      const alike = body.isAll
        ? ''
        : ' Rows that are exactly alike are there once.';
      return `The rows of ${count} queries together.${alike}`;
    }
  }
  function selectSentence(query) {
    const select = query.body;
    const { from, group, items } = select;
    const voice = voiceOf(select);
    const tables = from.map(({ table }) => tableWords(table, from));
    const groups = group?.part.all.map((one) => meantInGroup(one, items)) ?? [];
    const groupWords = groups.map(voice.value);
    const front =
      groups.length === 0
        ? ''
        : `For each ${groups.length === 1 ? groupWords[0].replace(/^the /, '') : `combination of ${listOf(groupWords)}`}, `;
    // What is grouped by is said already.
    const left = items.filter(
      ({ value }) => !groupWords.includes(voice.value(value)),
    );
    const shown = left.map(({ value }) => voice.value(value));
    const isAdded = groups.length > 0 || isTogether(select);
    let what = left.some(({ value }) => value.kind === 'star')
      ? 'the columns it lists'
      : `${shown.length} columns`;
    if (shown.length === 0) what = 'the groups that there are';
    else if (shown.length <= MOST_SHOWN) {
      what = select.isDistinct
        ? `the different values of ${listOf(shown)}`
        : listOf(
            shown.map((words, index) =>
              isAdded ||
              left[index].value.kind === 'star' ||
              /^(?:the|every|all|which|how) /.test(words)
                ? words
                : `the ${words}`,
            ),
          );
      // "The name and city of customers."
      if (!isAdded && !select.isDistinct)
        what = what.replace(/(, | and )the /g, '$1');
    }
    // "The number of orders" names them already.
    const isCounted =
      shown.length === 1 && shown[0] === `the number of ${tables.join()}`;
    const ofTables =
      tables.length === 0 || isCounted
        ? ''
        : ` ${isAdded ? 'for' : select.isDistinct ? 'in' : 'of'} ${besideWords(
            select,
            (table) => tableWords(table, from),
            (table) => tableWords(table, from),
          )}`;
    const [where, since] = whereWords(select, voice);
    const having = select.having
      ? `, only where ${voice.condition(select.having.part)}`
      : '';
    const each =
      select.distinctOn && listOf(select.distinctOn.map(voice.value));
    const end = endWords(query, items, left, voice, each);
    return `${capital(front + what)}${ofTables}${where}${having}${since}${end}.`;
  }

  // Without what a function does to a date, so the month of ordered on is "a month".
  const groupThing = (value, voice) => {
    const words = voice.value(value);
    const [, unit] =
      /^the (day of the month|hour of the day|day of the week|(?:month|quarter|week) number|day|date|week|month|quarter|year|hour) of /.exec(
        words,
      ) ?? [];
    return unit ?? words.replace(/^the /, '');
  };

  function rowOf(query) {
    const { body } = query;
    if (body.kind === 'query') return rowOf(body);
    const isNone =
      query.limit?.value.text === '0' ||
      (query.offset &&
        amount(query.offset, voiceOf(selectsOf(body)[0])) !== '0');
    if (body.kind === 'select' && isTogether(body) && isNone)
      return 'There would be one row, but it is skipped.';
    if (body.kind === 'set') return 'One row is a row of one of the queries.';
    const { from, group, items, isDistinct, distinctOn } = body;
    const voice = voiceOf(body);
    const isStar = items.some(({ value }) => value.kind === 'star');
    const combined = (all) =>
      all.length === 1 ? withA(all[0]) : `a combination of ${listOf(all)}`;
    const keys = (group?.part.all ?? []).map((one) =>
      voice.value(meantInGroup(one, items)),
    );
    const isShown = (words) =>
      items.some(({ value }) => voice.value(value) === words);
    // Groups that look the same are there once too, with DISTINCT.
    if (group && (!isDistinct || keys.every(isShown))) {
      return `One row is ${combined(group.part.all.map((one) => groupThing(meantInGroup(one, items), voice)))}.`;
    }
    if (isTogether(body)) {
      return body.having
        ? 'There is one row, or none when it is left out.'
        : 'There is one row.';
    }
    if (distinctOn) {
      return `One row is ${combined(distinctOn.map((one) => groupThing(one, voice)))}. Each is there once.`;
    }
    if (isDistinct && isStar) return 'Each different row is there once.';
    if (isDistinct) {
      return `One row is ${combined(items.map(({ value }) => groupThing(value, voice)))}. Each is there once.`;
    }
    if (from.length === 0) {
      return body.where
        ? 'There is one row, or none when it is left out.'
        : 'There is one row.';
    }
    const isTurned = from.length === 2 && from[1].join === 'right';
    const [first] = isTurned ? [from[1].table] : [from[0].table];
    const isOdd = from.some(
      ({ join }) => join === 'full' || (join === 'right' && !isTurned),
    );
    if (isOdd) {
      return `One row is a row of ${listOf(
        from.map(({ table }) => tableWords(table, from)),
        'or',
      )}, or of several that match.`;
    }
    const start = `One row is ${besideWords(body, oneIn, oneIn)}.`;
    const nameOf = (table) =>
      oneOf(
        table.kind === 'made'
          ? table.alias || 'result'
          : (table.name ?? table.call.called),
      );
    const mine = nameOf(first);
    const more = from.slice(1).map((one) => {
      const { join, on, using } = one;
      const table = isTurned ? from[0].table : one.table;
      if (missingOf(one, body)) return '';
      const words = tableWords(table);
      if (!on && !using && join !== 'comma' && body.where) return '';
      if (!on && !using && !body.where) {
        return ` Every ${mine ?? 'row'} is there with every ${nameOf(table) ?? 'row'}.`;
      }
      return mine
        ? ` If ${withA(mine)} can have several ${words}, that ${mine} is there several times.`
        : ` If a row of ${tableWords(first)} can have several ${words}, that row is there several times.`;
    });
    return start + more.join('');
  }

  // A function that could add rows up or make more of them, or null.
  function oddCallIn({ body }) {
    if (body.kind === 'query') return oddCallIn(body);
    if (body.kind !== 'select' || body.group || isTogether(body)) return null;
    const { isPerRow } = voiceOf(body);
    const look = (value) => {
      if (value.kind !== 'window' && !isPerRow(value)) return value;
      for (const one of insideOf(value)) {
        const found = look(one);
        if (found) return found;
      }
      return null;
    };
    return body.items.map(({ value }) => look(value)).find(Boolean) ?? null;
  }

  // The names of the queries that are made in front with WITH.
  let made = new Set();

  function explainStatement(statement) {
    made = new Set(
      (statement.withs ?? []).map(({ name }) => name.toLowerCase()),
    );
    const spot = linesOf(statement);
    const before = unread.length;
    const one = {
      ...spot,
      danger: null,
      sentence: null,
      sentenceWhy: '',
      row: null,
      rowWhy: '',
      steps: [],
      easy: [],
      unread: [],
    };
    const part = (words) => ({ text: words, ...spot });
    if (isUnread(statement)) {
      one.steps = [cannot(statement)];
      one.sentenceWhy = NOT_SURE;
      one.rowWhy = NOT_SURE;
    } else {
      one.steps = stepsOfQuery(statement);
      if (statement.kind === 'query') {
        const selects = selectsOf(statement.body);
        const isOdd =
          statement.rest.length > 0 ||
          selects.some(isOddSelect) ||
          isOddInside(statement.withs) ||
          selects.some((select) =>
            isOddInside([
              select.from,
              select.where,
              select.group,
              select.having,
            ]),
          );
        const isOddShown = isOddInside(statement);
        const odd = isOddInside(statement) ? null : oddCallIn(statement);
        const isOddItem = selects.some(
          ({ group, items }) =>
            !group &&
            items.some(
              // It could be a total: (ARRAY_AGG(name))[1].
              ({ value }) =>
                isOddInside(value) &&
                (!isUnread(value) || raw(value).includes('(')),
            ),
        );
        if (isOdd || isOddItem) one.rowWhy = NOT_SURE;
        else if (odd) {
          one.rowWhy = `I don't know ${inTicks(odd.called)}, and it could change how many rows there are.`;
        } else {
          const { body } = statement;
          one.row = {
            text: rowOf(statement),
            // The GROUP BY says it, when there is one.
            ...linesOf(body.group ?? statement),
          };
        }
        if (isOddShown) one.sentenceWhy = NOT_SURE;
        else one.sentence = part(sentenceOf(statement));
        const helpers = {
          ...{ voiceOf, tableWords, meant: meantInGroup, isTogether },
          ...{ linesOf, onlyOf, orderOf, database },
        };
        // What a query in front leaves out is gone from its own list only.
        one.easy = [
          ...statement.withs.flatMap(({ name, query: own }) =>
            isUnread(own) || own?.kind !== 'query'
              ? []
              : leftOut(own, helpers).map((found) => ({
                  ...found,
                  text: `In "${plain(name)}": ${found.text[0].toLowerCase()}${found.text.slice(1)}`,
                })),
          ),
          ...easyToMiss(statement, helpers),
        ];
      } else {
        one.danger = dangerOf(statement);
        const [first] = one.steps.filter(
          ({ text: words }) => !words.startsWith('First make'),
        );
        if (isOddInside(statement)) one.sentenceWhy = NOT_SURE;
        else one.sentence = part(first.text);
      }
    }
    one.unread = unread.slice(before);
    return one;
  }

  return explainStatement;
}

const VERBS = /^(?:SELECT|INSERT|UPDATE|DELETE|WITH|MERGE)$/;
const hasVerb = (pieces) =>
  pieces.some(
    ({ kind, text, inside }) =>
      (kind === 'word' && VERBS.test(text)) || (inside && hasVerb(inside)),
  );

export function explain(text, database) {
  const { statements, open, closed } = readQuery(text, database, {
    keepsRun: true,
  });
  const isEmpty = statements.length === 0 && open.length === 0;
  const isSql = statements.some(hasVerb);
  const found = { isEmpty, isSql, open, closed, statements: [] };
  // With a ")" too many, it can't be known what belongs together.
  if (open.length > 0 || closed.length > 0 || !isSql) return found;
  const starts = [0];
  for (let at = 0; at < text.length; at += 1) {
    if (text[at] === '\n') starts.push(at + 1);
  }
  const lineAt = (place) => {
    let [low, high] = [0, starts.length - 1];
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      if (starts[middle] <= place) low = middle;
      else high = middle - 1;
    }
    return low + 1;
  };
  const say = explainer(text, lineAt, database);
  found.statements = statements.map((pieces) =>
    say(readStatement(pieces, text, database)),
  );
  return found;
}
