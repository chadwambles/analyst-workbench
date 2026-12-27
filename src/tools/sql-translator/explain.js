// What a query does, in words. Rules R8 to R11 in specs/sql-translator.md.
import { readQuery } from '../../lib/sql/read.js';
import { readStatement } from '../../lib/sql/statement.js';
import { easyToMiss } from './easy.js';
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
const NOT_SURE = "A part I can't read could change this.";

const isUnread = (part) => part?.kind === 'unread';

// Every query directly inside a value.
const queriesIn = (value) => [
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

  function startStep(table, from) {
    if (isUnread(table)) return cannot(table);
    if (table.kind === 'made') {
      const called = table.alias ? `, called ${plain(table.alias)}` : '';
      return step(
        `Start with the result of a query of its own${called}.`,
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
    return step(`Start with ${tableWords(table, from)}.`, table);
  }

  function joinStep(one, from, voice, tables) {
    const first = from[0].table;
    const { join, table, on, using } = one;
    if (isUnread(table)) return cannot(table);
    const name = tableWords(table, from);
    const result =
      table.kind === 'made'
        ? `the result of a query of its own${table.alias ? `, called ${name}` : ''}`
        : name;
    const inside = [
      ...(table.kind === 'made' ? stepsOfQuery(table.query) : []),
      ...stepsInside(tables, on),
    ];
    if (join === 'cross' || join === 'comma' || (!on && !using)) {
      return step(
        `Add ${result}. Every row so far is put next to every row of ${name}.`,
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
    return step(`${add} ${after}`, one, inside);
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
      const words = all.map((one) => voice.value(meant(one, items)));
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
    if (select.distinctOn) {
      const each = listOf(select.distinctOn.map(voice.value));
      steps.push(
        step(`Keep only the first row for each ${each}.`, select.itemsSpot),
      );
    }
    return steps;
  }

  function stepsOfBody(body, isExists = false) {
    if (body.kind === 'query') return stepsOfQuery(body, isExists);
    if (body.kind !== 'set') return stepsOfSelect(body, isExists);
    const { word, isAll, left, right, wordSpot } = body;
    const first =
      left.kind === 'set'
        ? stepsOfBody(left)
        : [step('Take the rows of the first query.', left, stepsOfBody(left))];
    const words = {
      UNION: `Put the rows of the next query under them${isAll ? '' : ', and take out rows that are exactly alike'}.`,
      INTERSECT: 'Keep only the rows that the next query gives too.',
      EXCEPT: 'Take out the rows that the next query gives.',
    }[word];
    return [
      ...first,
      step(words, { at: wordSpot.at, end: right.end }, stepsOfBody(right)),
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
      const isLoop = query.isLoop && usesItself(one);
      steps.push(
        step(
          isLoop
            ? `First make ${name} with a query that uses its own result, again and again until nothing is added.`
            : `First make ${name} with a query of its own.`,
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

  const changedTable = ({ table, target, tables, from }) => {
    if (target) {
      const all = [...tables, ...from].map((one) => one.table);
      const found = all.find(
        (one) => one.alias?.toLowerCase() === target.toLowerCase(),
      );
      return plain(found?.name ?? target);
    }
    return isUnread(table) ? null : plain(table.name ?? '');
  };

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
        const number = rows.length === 1 ? '1 row' : `${rows.length} rows`;
        const values =
          columns.length > 0
            ? `, with values for ${listOf(columns.map(plain))}`
            : '';
        steps.push(step(`Add ${number} to ${into}${values}.`, change));
      }
    } else {
      const all = [...change.tables, ...change.from];
      const tables = tableNames(all);
      const voice = speaker(raw, tables, { isTwice: twiceIn([change]) });
      const name = changedTable(change);
      if (name === null) steps.push(cannot(change.table));
      else {
        const verb = kind === 'delete' ? 'Delete from' : 'Change in';
        const isOdd = isUnread(where?.part);
        const rows = !where
          ? null
          : isOdd
            ? 'some rows'
            : `the rows where ${voice.condition(where.part)}`;
        const others = all
          .slice(1)
          .map(({ table }) => (isUnread(table) ? null : tableWords(table)));
        const beside = others.filter(Boolean);
        const using =
          beside.length > 0 ? `, looking at ${listOf(beside)} too` : '';
        steps.push(
          step(
            rows
              ? `${verb} ${name} ${rows}${using}.`
              : `${kind === 'delete' ? 'Delete' : 'Change'} every row of ${name}${using}.`,
            change,
            isOdd || !where ? [] : stepsInside(tables, where.part),
          ),
        );
        if (isOdd) steps.push(cannot(where));
        for (const { table } of all.slice(1))
          if (isUnread(table)) steps.push(cannot(table));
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
    // A join in it chooses rows too.
    if (change.tables.length > 1 || change.from.length > 0) return null;
    // What it can't read could be a WHERE of another kind.
    if (change.rest.some((part) => !/^returning|^output/i.test(raw(part))))
      return null;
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

  const isDateSince = (one, voice) =>
    one.kind === 'compare' &&
    !one.some &&
    one.left.kind === 'column' &&
    ['text', 'now', 'sum', 'call', 'cast'].includes(one.right.kind) &&
    voice.isDate(one.right);

  // [the conditions, the date it starts at], both in words.
  function whereWords(where, voice) {
    if (!where) return ['', ''];
    const all = where.part.kind === 'and' ? where.part.all : [where.part];
    const dates = all.filter((one) => holds(one, voice.isDate));
    const [since] = dates;
    const isSince =
      dates.length === 1 && since.sign === '>=' && isDateSince(since, voice);
    const others = isSince ? all.filter((one) => one !== since) : all;
    const words =
      others.length === 0
        ? ''
        : ` where ${voice.condition(others.length === 1 ? others[0] : { kind: 'and', all: others })}`;
    return [words, isSince ? `, since ${voice.value(since.right)}` : ''];
  }

  const capital = (words) => words[0].toUpperCase() + words.slice(1);

  function sentenceOf(query) {
    const { body, order, limit } = query;
    if (body.kind === 'query') return sentenceOf(body);
    const count = selectsOf(body).length;
    if (body.kind === 'set') {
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
    const select = body;
    const { from, group, items } = select;
    const voice = voiceOf(select);
    const tables = from.map(({ table }) => tableWords(table, from));
    const groups = group?.part.all.map((one) => meant(one, items)) ?? [];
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
    let what = `${shown.length} columns`;
    if (shown.length === 0) what = 'the groups that there are';
    else if (shown.length <= MOST_SHOWN) {
      what = select.isDistinct
        ? `the different values of ${listOf(shown)}`
        : listOf(
            shown.map((words, index) =>
              isAdded ||
              left[index].value.kind === 'star' ||
              /^(?:the|every|all|which) /.test(words)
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
        : ` ${isAdded ? 'for' : select.isDistinct ? 'in' : 'of'} ${tables[0]}${tables.length > 1 ? ` with ${listOf(tables.slice(1))}` : ''}`;
    const [where, since] = whereWords(select.where, voice);
    const having = select.having
      ? `, only where ${voice.condition(select.having.part)}`
      : '';
    let sorted = '';
    if (order) {
      const all = orderOf(order.part.all, items, voice);
      const [first] = all;
      const last = left.at(-1)?.value;
      const isShownLast =
        all.length === 1 &&
        last &&
        (last === first.real || voice.value(last) === voice.value(first.real));
      sorted =
        isShownLast && first.sort
          ? `, ${first.sort}`
          : `, sorted by ${all.map(({ words, sort }) => (sort ? `${words}, ${sort}` : words)).join(', and then by ')}`;
    }
    let cut = '';
    if (limit) {
      const number = amount(limit, voice);
      const rows = limit.isPercent ? `${number} percent` : number;
      cut = order
        ? `, only the first ${rows === '1' ? 'one' : rows}`
        : `, only ${rows} of them, in no set order`;
    }
    return `${capital(front + what)}${ofTables}${where}${having}${since}${sorted}${cut}.`;
  }

  // Without what a function does to a date, so the month of ordered on is "a month".
  const groupThing = (value, voice) => {
    const words = voice.value(value);
    const [, unit] =
      /^the (day|date|week|month|quarter|year) of /.exec(words) ?? [];
    return unit ?? words.replace(/^the /, '');
  };

  function rowOf(query) {
    const { body } = query;
    if (body.kind === 'query') return rowOf(body);
    if (body.kind === 'set') return 'One row is a row of one of the queries.';
    const { from, group, items, isDistinct } = body;
    const voice = voiceOf(body);
    const combined = (all) =>
      all.length === 1 ? withA(all[0]) : `a combination of ${listOf(all)}`;
    if (group) {
      return `One row is ${combined(group.part.all.map((one) => groupThing(meant(one, items), voice)))}.`;
    }
    if (isTogether(body)) return 'There is one row.';
    if (isDistinct && !items.some(({ value }) => value.kind === 'star')) {
      return `One row is ${combined(items.map(({ value }) => groupThing(value, voice)))}. Each is there once.`;
    }
    if (from.length === 0) return 'There is one row.';
    const [first, ...others] = from.map(({ table }) => table);
    const start = `One row is ${listOf([oneIn(first), ...others.map(oneIn)]).replace(/, | and /, ' with ')}.`;
    const nameOf = (table) =>
      oneOf(
        table.kind === 'made'
          ? table.alias || 'result'
          : (table.name ?? table.call.called),
      );
    const mine = nameOf(first);
    const more = from.slice(1).map(({ join, table, on, using }) => {
      const words = tableWords(table);
      if (
        join === 'cross' ||
        (join === 'comma' && !body.where) ||
        (join !== 'comma' && !on && !using)
      ) {
        return ` Every ${mine ?? 'row'} is there with every ${nameOf(table) ?? 'row'}.`;
      }
      return mine
        ? ` If ${withA(mine)} can have several ${words}, that ${mine} is there several times.`
        : ` If a row of ${tableWords(first)} can have several ${words}, that row is there several times.`;
    });
    return start + more.join('');
  }

  function explainStatement(statement) {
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
        if (isOdd) one.rowWhy = NOT_SURE;
        else {
          const { body } = statement;
          one.row = {
            text: rowOf(statement),
            // The GROUP BY says it, when there is one.
            ...linesOf(body.group ?? statement),
          };
        }
        if (isOddShown) one.sentenceWhy = NOT_SURE;
        else one.sentence = part(sentenceOf(statement));
        one.easy = easyToMiss(statement, {
          voiceOf,
          tableWords,
          meant,
          isTogether,
          linesOf,
          orderOf,
          database,
        });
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
  const { statements, open, closed } = readQuery(text, database);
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
