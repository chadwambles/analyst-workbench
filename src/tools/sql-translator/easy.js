// "Easy to miss": facts about a query that people overlook. Rule R10 in
// specs/sql-translator.md. Each only when the query itself shows that it holds.
import { oneOf, withA } from './names.js';
import { insideOf, isTotal } from './say.js';

export const COMPARES = ['compare', 'in', 'between', 'like'];

const everyValue = (value) => [value, ...insideOf(value).flatMap(everyValue)];

// Only the rows that a comparison leaves out.
export const leftOut = (query, what) =>
  easyToMiss(query, what).filter(({ isLeftOut }) => isLeftOut);

// what: the helpers of explain.js.
export function easyToMiss(query, what) {
  const found = [];
  const { body } = query;
  if (body.kind !== 'select') return found;
  const { voiceOf, tableWords, isTogether, linesOf, orderOf } = what;
  const voice = voiceOf(body);
  const { from, where, items, group, having } = body;
  const add = (text, part, more) => {
    if (!found.some((one) => one.text === text)) {
      found.push({ text, ...linesOf(part), ...more });
    }
  };
  const isUnread = (part) => part?.kind === 'unread';
  const parts = [where, group, having].filter(
    (own) => own && !isUnread(own.part),
  );
  const isOddRow =
    isUnread(where?.part) || from.some(({ table }) => isUnread(table));
  const passed =
    where && !isUnread(where.part)
      ? where.part.kind === 'and'
        ? where.part.all
        : [where.part]
      : [];

  // Joins.
  const [first, ...joins] = from;
  const hasWord = (table) => {
    const name = table.name ?? table.alias;
    return name ? { all: tableWords(table), one: oneOf(name) } : null;
  };
  const isOf = (column, table) =>
    column.names.length > 1 &&
    [table.alias || table.name].some(
      (name) => name?.toLowerCase() === column.names.at(-2).toLowerCase(),
    );
  // Whether a later part reads a column of this table, or one that could be of it. The
  // HAVING can leave out any group.
  const isUsed = (table, join) =>
    Boolean(having) ||
    [
      ...passed.flatMap(everyValue),
      ...joins.flatMap((one) =>
        one.on && one !== join ? everyValue(one.on) : [],
      ),
    ].some(
      (one) =>
        one.query ||
        (one.kind === 'column' && (one.names.length === 1 || isOf(one, table))),
    );
  const left = first && !isUnread(first.table) && hasWord(first.table);
  const isOnlyJoin = joins.length === 1;
  const capital = (words) => words[0].toUpperCase() + words.slice(1);
  const without = (a, b) =>
    `${capital(a.all)} without ${b.one ? withA(b.one) : b.all}${b.only ?? ''}`;
  if (!isOddRow && left) {
    for (const one of joins) {
      const right = hasWord(one.table);
      if (right) right.only = what.onlyOf(one, voice);
      if (!right || (!one.on && !one.using)) continue;
      if (one.join === 'inner') {
        add(`${without(left, right)} are left out.`, one);
        // Another join could bring them back or need them.
        if (isOnlyJoin && !right.only)
          add(`${without(right, left)} are left out.`, one);
      } else if (one.join === 'left' && !isUsed(one.table, one)) {
        const later = joins.slice(joins.indexOf(one) + 1);
        if (later.every(({ join }) => join === 'left')) {
          add(
            `${without(left, right)} are kept, with nothing in the columns of ${right.all}.`,
            one,
          );
        }
      } else if (
        one.join === 'right' &&
        isOnlyJoin &&
        !right.only &&
        !isUsed(first.table, one)
      ) {
        add(
          `${without(right, left)} are kept, with nothing in the columns of ${left.all}.`,
          one,
        );
      } else if (
        one.join === 'full' &&
        isOnlyJoin &&
        !right.only &&
        passed.length === 0 &&
        !having
      ) {
        add(
          `${without(left, right)} are kept, with nothing in the columns of ${right.all}.`,
          one,
        );
        add(
          `${without(right, left)} are kept, with nothing in the columns of ${left.all}.`,
          one,
        );
      }
    }
  }

  // Comparisons that every row has to pass.
  const inJoins = joins.flatMap(({ on }) => (on ? everyValue(on) : []));
  const isJoined = (column) =>
    inJoins.some(
      (one) =>
        one.kind === 'column' && voice.value(one) === voice.value(column),
    );
  for (const one of passed) {
    if (!COMPARES.includes(one.kind) || one.sign === '<=>') continue;
    const [of] = [one.value ?? one.left];
    if (of?.kind === 'column' && !isJoined(of)) {
      const words = voice.value(of);
      add(
        // "No ordered on" is no English.
        / (?:on|at)$/.test(words)
          ? `If ${words} is empty in a row, that row is left out.`
          : `If a row has no ${words}, it is left out.`,
        one,
        { isLeftOut: true },
      );
    }
  }

  // Totals, LIKE and CASE, anywhere in it.
  const values = [
    ...items.map(({ value }) => value),
    ...parts.flatMap(({ part }) => part.all ?? [part]),
  ]
    .filter((one) => !isUnread(one))
    .flatMap(everyValue);
  const conditions = joins.flatMap(({ on }) => (on ? everyValue(on) : []));
  const likes = [...values, ...conditions].filter(
    ({ kind }) => kind === 'like',
  );
  const isMixed =
    new Set(likes.map(({ isAnyCase }) => Boolean(isAnyCase))).size > 1;
  for (const one of values) {
    const [of] = one.args ?? [];
    if (!isTotal(one) || !of || of.kind === 'star' || of.kind === 'number')
      continue;
    // COALESCE leaves nothing empty.
    if (
      of.kind === 'call' &&
      ['COALESCE', 'IFNULL', 'ISNULL', 'NVL'].includes(of.name)
    )
      continue;
    if (of.kind === 'case' && of.other) continue;
    const words = voice.value(of);
    if (one.name.startsWith('COUNT')) {
      if (one.args.length === 1)
        add(`If a row has no ${words}, it isn't counted.`, one);
    } else if (['SUM', 'AVG', 'MIN', 'MAX'].includes(one.name)) {
      const average =
        one.name === 'AVG'
          ? ' The average is over the rows that have one.'
          : '';
      add(`Empty values of ${words} are skipped.${average}`, one);
    }
  }
  // COALESCE(CASE ... END, 'y') fills it.
  const filled = values.flatMap((one) =>
    one.kind === 'call' &&
    ['COALESCE', 'IFNULL', 'ISNULL', 'NVL'].includes(one.name)
      ? one.args
      : [],
  );
  if (
    isTogether(body) &&
    !having &&
    query.limit?.value.text !== '0' &&
    !query.offset
  ) {
    add('You always get one row, also when nothing matches.', body.itemsSpot);
  }
  for (const one of [...values, ...conditions]) {
    if (one.kind === 'like') {
      add(likeWords(one), one);
    } else if (one.kind === 'case' && !one.other && !filled.includes(one)) {
      add('Anything else is left empty.', one);
    }
  }

  const { order, limit } = query;
  // Every group, or every different row, has a place of its own then.
  const reals =
    order && !isUnread(order.part)
      ? orderOf(order.part.all, items, voice).map(({ real }) =>
          voice.value(real),
        )
      : [];
  const own =
    group && !isUnread(group.part)
      ? group.part.all.map((one) => voice.value(what.meant(one, items)))
      : body.isDistinct
        ? items.map(({ value }) =>
            isUnread(value) ? null : voice.value(value),
          )
        : [null];
  const isSettled = own.every((one) => reals.includes(one));
  if (order && !isUnread(order.part) && !isTogether(body) && !isSettled) {
    const words = orderOf(order.part.all, items, voice).map(
      ({ words: own }) => own,
    );
    const same =
      words.length === 1
        ? `the same ${words[0].replace(/^the /, '')}`
        : `the same ${words.map((one) => one.replace(/^the /, '')).join(' and ')}`;
    const isCut = limit && !limit.isTies;
    add(
      `Two rows with ${same} can come in any order.${isCut ? ' When they are equal at the cut, either one can be left out.' : ''}`,
      order,
    );
  }
  return found;

  function likeWords(one) {
    const of = isMixed ? ` in ${voice.value(one.value)}` : '';
    if (one.isAnyCase) return `Capitals don't count${of}.`;
    return what.database === 'postgresql'
      ? `Capitals count${of}: "a" doesn't find "A".`
      : "Capitals mostly don't count here. It depends on how the database was set up.";
  }
}
