// Puts what was read in a question together: the table it starts from, how the others are
// reached, and what would count twice. Rules R14 to R17 in specs/sql-translator.md.
import {
  adds,
  between,
  isDated,
  labelOf,
  linking,
  pathTo,
  isRate,
  phraseOf,
  reaches,
} from './links.js';

const SUMS =
  /\b(?:sales?|revenue|income|quantity|qty|units?|hours?|spent|earnings|turnover)\b/;
// Numbers that people make groups of.
const IN_KINDS =
  /\b(?:years?|yr|floors?|ratings?|levels?|grades?|stars?|sizes?|ages?|numbers?|nr|no|weeks?|months?|versions?|stories|rooms?|seats?|scores?|beds?|bedrooms?)\b/;
const ADDED = /\b(?:cost|amount|fine|fee|donation|paid|spent)s?\b/;
const nameOf = (column) => `${column.table.name}.${column.name}`;
const choiceOf = (column) => ({
  means: nameOf(column),
  words: nameOf(column),
  column,
});
const labelsOf = (table) => {
  const label = labelOf(table);
  return label ? [label] : table.keys;
};

// A row for each of a table when its name is there, or else for each value.
function groupsOf(columns) {
  const tables = [...new Set(columns.map(({ table }) => table))];
  return tables.flatMap((table) => {
    const show = columns.filter((column) => column.table === table);
    const isWhole = show.some(
      (column) => column === labelOf(table) || table.keys.includes(column),
    );
    return isWhole ? [{ table, show }] : show.map((column) => ({ column }));
  });
}

// plan: what read.js found. Returns the query as
//   { base, isDistinct, show, groups, measures, where, exists, having, order, top, isZero }
// or null when something has to be asked or can't be done. See sql.js for its parts.
export function composed(plan, schema, { choose, problems }) {
  const stop = (kind, words, more) => {
    // Without words of its own, it is about the whole question.
    problems.push({ kind, words: words ?? plan.question.trim(), ...more });
    return null;
  };
  const ask = (words, what, choices = []) =>
    stop('ask', words, { ask: what, choices });
  const cant = (words, why) => stop('cant', words, { why });

  // "Both a studio and a shop": a row for each.
  const pair = plan.filters.find(
    ({ test, isAnd, values, isNot }) =>
      test === 'value' && isAnd && !isNot && values.length === 2,
  );
  if (pair && (plan.isBoth || pair.isEach)) {
    plan.filters = plan.filters.flatMap((one) =>
      one === pair
        ? pair.values.map((value) => ({ ...pair, values: [value] }))
        : [one],
    );
  }
  const { top, measures, filters, nots } = plan;
  // "Customer names with the number of orders" has a row for each name.
  const isListed =
    measures.length > 0 && plan.groups.length === 0 && plan.shown.length > 0;
  // "Lime honey average moisture", where the kilos are called honey: a row for each
  // number of kilos is what nobody asks for.
  const odd = plan.shown.find(
    (one) =>
      one.type === 'number' &&
      one.values.length === 0 &&
      !one.isKey &&
      (adds(one) || !IN_KINDS.test(phraseOf(one.name))),
  );
  if (isListed && odd) return stop('unknown', plan.shownWords ?? odd.name);
  const groups = isListed ? groupsOf(plan.shown) : plan.groups;
  if (isListed) plan.shown = [];
  const whole = plan.tables.filter(({ isHint }) => !isHint);
  // "Customer 5" is one of them, so what is asked for is something else.
  const named = [
    ...whole.filter(({ isOne }) => !isOne),
    ...whole.filter(({ isOne }) => isOne),
  ];
  const hints = plan.tables.filter(({ verb }) => verb);
  const query = {
    base: null,
    isDistinct: false,
    show: [],
    groups: [],
    measures: [],
    where: [],
    exists: [],
    counts: [],
    having: [],
    order: null,
    top: null,
    isZero: false,
  };

  const same = filters.filter(
    ({ test, isNot, column }, index) =>
      test === 'value' &&
      !isNot &&
      filters
        .slice(0, index)
        .some(
          (one) => one.test === 'value' && !one.isNot && one.column === column,
        ),
  );
  // Nothing is in Texas and in Ohio. A customer can have a lost and a returned order.
  const isSplit =
    same.length === 1 &&
    filters.length === 2 &&
    nots.length === 0 &&
    filters.every(({ isNot }) => !isNot);
  if (same.length > 0 && !isSplit) return cant(same[0].values[0], 'bothvalues');
  if (plan.isBoth && !isSplit) return cant('both', 'bothvalues');

  // Tables that are meant through another one: "doctors" through "visits".
  const through = new Map();
  const own = plan.shown.find((column) => column.target === column.table);
  if (own) return cant(own.name, 'self');

  if (top) return linked(readTop());
  if (measures.length > 0) return linked(readMeasures());
  return linked(readList());

  // Every table in it has to belong to the first one, or there is no SQL.
  function linked(made) {
    if (!made) return null;
    const { base } = made;
    const apart = [
      ...made.where.flatMap(({ column, other }) => [column, other]),
      ...made.show,
      ...made.groups.map(({ column, table }) => column ?? { table }),
      ...made.measures.map(({ column }) => column),
      ...(made.order ?? []).map(({ column }) => column),
    ].find((column) => column && !reaches(base, column.table));
    const inner = [...made.exists, ...made.counts].find(
      ({ table }) => !(pathTo(table, base)?.path.length > 0),
    );
    if (!apart && !inner) return made;
    return ask((apart?.table ?? inner.table).name, 'link');
  }

  // The column that a time is about, when its words don't say so.
  function whenOf({ column, words, at }) {
    if (column) return column;
    const { base } = query;
    const verbs = [...new Set(hints.map(({ verb }) => verb))];
    if (verbs.length === 1) {
      const [own] = verbs;
      own.isUsed = true;
      return own;
    }
    const far = [...named, ...nots]
      .map(({ table }) => table)
      .filter((table) => table && table !== base && !reaches(base, table));
    const counted = filters
      .filter(
        ({ test, column: own }) => test === 'count' || (own && !isNear(own)),
      )
      .map(({ table, column: own }) => table ?? own.table);
    const datesOf = (tables) =>
      [...new Set(tables)].flatMap(({ columns }) => columns.filter(isDated));
    // "Who got disqualified this year" isn't about the ones who were born then.
    const isBirth = ({ name }) =>
      /\b(?:born|birth|birthday|dob)\b/.test(phraseOf(name)) &&
      !/\b(?:born|birth\w*|dob)\b/i.test(plan.question);
    // "Sellers without a lot this year", where a lot has no date of its own.
    const isUndated = [...named, ...nots].some(
      (one) =>
        one.at < at &&
        far.includes(one.table) &&
        datesOf([one.table]).length === 0,
    );
    // Nor about the day that they joined.
    const isOther = filters.some(
      (one) =>
        one.column &&
        one.test !== 'time' &&
        one.at < at &&
        !isNear(one.column) &&
        datesOf([one.column.table]).length === 0,
    );
    if (isOther) return cant(words, 'undated');
    if (isUndated) return cant(words, 'undated');
    let all = datesOf([base, ...far, ...counted]);
    if (all.length === 0) {
      all = datesOf(schema.tables.filter((table) => reaches(base, table)));
    }
    if (all.length === 0) return stop('unknown', words);
    if (all.length === 1 && isBirth(all[0])) return cant(words, 'undated');
    if (all.length === 1) return all[0];
    return choose(words, 'date', all.map(choiceOf))?.column ?? null;
  }
  function isNear({ table }) {
    return !through.has(table) && reaches(query.base, table);
  }
  // "The patients of a doctor" can go through a table of its own too, such as visits.
  function readLinks(tables) {
    const { base } = query;
    for (const table of new Set(tables)) {
      if (!table || table === base || through.has(table)) continue;
      const path = pathTo(base, table)?.path;
      if (!path) continue;
      const others = linking(schema, base, table);
      if (others.length === 0) continue;
      const direct = path.map(nameOf).join(', ');
      const chosen = choose(table.name, 'link', [
        { means: direct, words: `${table.name}, by ${direct}` },
        ...others.map((other) => ({
          means: other.name,
          words: `${table.name}, by a row of ${other.name}`,
          other,
        })),
      ]);
      if (!chosen) return false;
      if (chosen.other) through.set(table, chosen.other);
    }
    return true;
  }

  // The conditions, on the table itself or on others that point to it. Returns whether
  // all of them could be placed. isRows: whether a row may only be there once.
  function placeFilters({ isRows, isOnce = false, own = () => false }) {
    const { base } = query;
    const isLinked = readLinks([
      ...filters.map(({ column, table }) => table ?? column?.table),
      ...plan.tables.map(({ table }) => table),
      ...nots.map(({ table, column }) => table ?? column.table),
    ]);
    if (!isLinked) return false;
    const far = [];
    for (const filter of filters) {
      const { isNot, column, words, at, isNone, isNoOther } = filter;
      if (!isNot || !['value', 'yes'].includes(filter.test) || isNear(column))
        continue;
      // "With a card but no yellow one" is about each of the cards.
      const isNamed = named.some(({ table }) => table === column.table);
      if (isNamed && !isNoOther) continue;
      if (!isNone) return cant(words, 'not');
      filter.isNot = false;
      nots.push({ at: at - 1, table: column.table });
    }
    // "A loan that was never returned" is one loan without a day.
    const isSaid = ({ column, at }) =>
      column &&
      isDated(column) &&
      !isNear(column) &&
      [...named, ...filters.filter(({ test }) => test === 'count')].some(
        (one) => one.table === column.table && one.at < at,
      );
    for (const one of nots.filter(isSaid)) far.push({ ...one, test: 'empty' });
    const [no, ...others] = nots.filter((one) => {
      if (isSaid(one)) return false;
      const table = one.table ?? one.column.table;
      return !isNear({ table });
    });
    if (others.length > 0) return cant('without', 'twonots');
    for (const one of nots) {
      if (one === no || isSaid(one)) continue;
      const { table, column } = one;
      if (column) query.where.push({ test: 'empty', column });
      else {
        const path = pathTo(base, table)?.path;
        if (!path || path.length !== 1) return cant(table.name, 'not');
        // "Excluding customers in Texas" isn't about orders without a customer.
        const isAbout = filters.some(
          (own) =>
            own.column &&
            own.at > one.at &&
            (own.column.table === table || reaches(table, own.column.table)),
        );
        if (isAbout) return cant(table.name, 'not');
        query.where.push({ test: 'empty', column: path[0] });
      }
    }
    if (no?.column && !isDated(no.column)) return cant(no.column.name, 'not');
    // "Never ordered" is no order. "Without a first reply" is no ticket, or one that
    // nobody answered.
    if (no?.column) {
      const { table } = no.column;
      const isOnly = table.columns.filter(isDated).length === 1;
      const [stem] = phraseOf(no.column.name).split(' ');
      const isItsOwn = phraseOf(table.name)
        .split(' ')
        .some((one) => one.slice(0, 4) === stem.slice(0, 4));
      if (!isItsOwn && (no.isThing || !isOnly))
        return cant(nameOf(no.column), 'notwhich');
    }

    for (const filter of filters) {
      if (own(filter)) continue;
      let { column } = filter;
      if (filter.test === 'time') {
        column = whenOf(filter);
        if (!column) return false;
      }
      if (filter.test === 'count') {
        // "At least one" is that there is one.
        const isAny =
          (filter.op === '>=' && filter.a === 1) ||
          (filter.op === '>' && filter.a === 0);
        if (isAny) far.push({ ...filter, isMention: true });
        else far.push({ ...filter, isCount: true });
        continue;
      }
      if (filter.test === 'than') {
        const { other } = filter;
        const isSide = isNear(column) && isNear(other);
        if (!isSide || column.table !== base) return cant(filter.words, 'than');
      }
      if (!isNear(column)) {
        // "Customers with paid and open orders": each of the two, or one of them?
        if (filter.isAnd && !filter.isNot && filter.values?.length > 1) {
          return ask(filter.words ?? filter.values.join(' and '), 'both');
        }
        far.push({ ...filter, column });
        continue;
      }
      if (filter.fn) return ask(filter.words, 'fn');
      query.where.push({ ...filter, column });
    }
    for (const { verb } of hints) {
      if (verb.isUsed || groups.some(({ column }) => column === verb)) continue;
      const isSaid = [...query.where, ...far].some(
        ({ column }) => column === verb,
      );
      if (isSaid) continue;
      if (isNear(verb)) {
        query.where.push({ test: 'empty', isNot: true, column: verb });
      }
    }
    for (const one of plan.tables) {
      if (isNear(one)) continue;
      // "With orders but no paid orders": those in front of "no" are there.
      const isAhead = (own) => Boolean(no) && own.at < no.at;
      const isThere = far.some(
        (own) =>
          (own.table ?? own.column.table) === one.table &&
          isAhead(own) === isAhead(one),
      );
      if (!isThere) far.push({ at: one.at, table: one.table, isMention: true });
    }
    // A table that every row has one of says nothing without a condition on it.
    for (const { table, at } of named) {
      if (table === base || !isNear({ table })) continue;
      const isSaid =
        [...query.where, ...far].some((one) =>
          [one.column, one.other].some(
            (own) => own && own.table !== base && reaches(table, own.table),
          ),
        ) ||
        query.show.some((column) => column.table === table) ||
        nots.some((one) => one.table === table) ||
        (isListed && groups.some((one) => one.table === table));
      if (!isSaid && at !== undefined) return ask(table.name, 'link');
    }
    if (isSplit && far.length === 0) return cant(same[0].values[0], 'or');
    // "Loans returned late", where only a fine can be "late".
    const HAS =
      /\b(?:have|has|had|with|got|gets?|bought|buys?|ordered|used?|using|borrowed|booked|visited|received|gave|given|paid|sold|for|in|from|to|of)\b/i;
    for (const { test, column, values, at } of far) {
      if (test !== 'value') continue;
      const isNamed = plan.tables.some(({ table }) => table === column.table);
      const start = Math.max(
        0,
        ...named.map((one) => one.at).filter((x) => x < at),
      );
      const before = plan.question.slice(start, at);
      // "Adopted a dog"
      if (isNamed || HAS.test(before) || /\b(?:an?|any)\s+$/i.test(before))
        continue;
      const chosen = choose(values[0], 'value', [choiceOf(column)]);
      if (!chosen) return false;
    }
    if (plan.isPassive && far.length > 0) {
      const [one] = measures;
      if (one?.fn === 'count' && one.table && !one.isDifferent) {
        return ask(one.table.name, 'different');
      }
    }
    if (far.length === 0 && !no) {
      return plan.only ? cant(plan.only.words, 'only') : true;
    }
    // "The total fee of appointments that have a prescription" counts each once.
    if (!isRows && !(no ? far.length === 0 : isOnce)) {
      return cant(nameIn(far[0] ?? no), 'repeat');
    }

    if (plan.only) return placeOnly(far, no);
    if (isSplit) {
      const [one, other] = far.filter(({ values }) => values);
      const isFar = other && far.every((own) => own.values || own.isMention);
      if (!isFar) return cant(same[0].values[0], 'or');
      return addExists([one], false) && addExists([other], false);
    }

    const apart = partsOf(far, no);
    if (!apart) return cant(aboutWords(), 'bothvalues');
    if (apart.length > 1) return apart.every((own) => addExists(own, false));

    // Those after "without" are about what isn't there.
    // "Without a loan but with a reservation": the reservation is there.
    const NEW =
      /\b(?:and|but|who)\s+(?:\w+\s+)?(?:have|has|had|with|got|also)\b/i;
    const isInNot = (one) =>
      no &&
      one.at > no.at &&
      !NEW.test(plan.question.slice(Math.max(0, Math.ceil(no.at)), one.at));
    const inside = far.filter(isInNot);
    const outside = far.filter((one) => !isInNot(one));
    // "Placed an order but never voted" are two things, each on its own.
    if (no && outside.length > 0 && !addExists(outside, false)) return false;
    if (no) {
      const table = no.table ?? no.column.table;
      if (inside.some(({ isCount, fn }) => isCount || fn))
        return cant(table.name, 'twonots');
      return addExists(
        [{ table, at: no.at, isMention: true }, ...inside],
        true,
      );
    }
    if (outside.some(({ isCount, fn }) => isCount || fn)) {
      return addExists(outside, false);
    }
    // "With a running lease and an urgent repair": each table on its own.
    const tables = [
      ...new Set(outside.map(({ table, column }) => table ?? column.table)),
    ];
    const isApart =
      tables.length > 1 &&
      !witnessOf([base, ...tables]) &&
      tables.every((table) => reaches(table, base)) &&
      !tables.some((one) =>
        tables.some((other) => one !== other && reaches(one, other)),
      );
    if (!isApart) return addExists(outside, false);
    return tables.every((table) =>
      addExists(
        outside.filter((one) => (one.table ?? one.column.table) === table),
        false,
      ),
    );
  }
  // "More than 3 orders and a paid order": the table is named twice, so each has
  // conditions of its own. Null when nobody can tell which belong to which.
  function partsOf(far, no) {
    const ats = new Map();
    for (const { table, at, isHint } of [
      ...plan.tables,
      ...filters.filter(({ test }) => test === 'count'),
    ]) {
      if (isHint || at === undefined || isNear({ table })) continue;
      ats.set(
        table,
        [...(ats.get(table) ?? []), at].sort((a, b) => a - b),
      );
    }
    const cuts = [...ats.values()].flatMap((all) =>
      all.slice(1).flatMap((at, index) => {
        const start = all[index];
        const link = [
          ...plan.question.slice(start, at).matchAll(/\b(?:and|but)\b/gi),
        ].at(-1);
        return link ? [start + link.index] : [];
      }),
    );
    if (cuts.length === 0) return [far];
    if (cuts.length > 1) return null;
    const [cut] = cuts;
    const sides = [
      far.filter(({ at }) => at < cut),
      far.filter(({ at }) => at > cut),
    ].filter((own) => own.length > 0);
    if (sides.length < 2) return [far];
    return no ? (no.at > cut ? [far] : null) : sides;
  }
  // "Who only gave cash": at least one of those, and none of another kind.
  function placeOnly(far, no) {
    const { at, words } = plan.only;
    const said = far.filter(({ isMention }) => !isMention);
    const [one] = said;
    const isFine =
      !no &&
      said.length === 1 &&
      one.at > at &&
      !one.isNot &&
      ['value', 'yes'].includes(one.test);
    if (!isFine) return cant(words, 'only');
    const others = far.filter(({ isMention }) => isMention);
    return (
      addExists([one, ...others], false) &&
      addExists([{ ...one, isNot: true, isAny: true }, ...others], true)
    );
  }
  function nameIn({ table, column, words }) {
    return words ?? (table ?? column.table).name;
  }

  function addExists(all, isNot) {
    const { base } = query;
    const amounts = all.filter(({ isCount, fn }) => isCount || fn);
    const rows = all.filter((one) => !amounts.includes(one));
    if (amounts.length > 1) return cant(nameIn(amounts[1]), 'twonots');
    const bare = rows.find((one) => one.test === 'number');
    const isTold = (one) =>
      plan.tables.some(
        ({ table, isHint }) => !isHint && table === one.column.table,
      );
    // "Customers who spent over 500" can be one order or all of them.
    if (bare && !isTold(bare)) return ask(bare.words, 'fn');
    const tables = [
      ...new Set(all.map(({ table, column }) => table ?? column.table)),
    ];
    const witness = witnessOf([base, ...tables]);
    if (!witness) return ask(tables[0].name, 'link');
    const where = rows.filter(({ isMention }) => !isMention);
    const [amount] = amounts;
    if (!amount) {
      query.exists.push({ isNot, table: witness, where });
      return true;
    }
    const counted = amount.table ?? amount.column.table;
    // Rows of a table further down would count several times.
    const { op, a, b, fn = 'count', column = null } = amount;
    // "More than one campaign", counted in the gifts: each campaign once.
    if (counted !== witness || amount.isDifferent) {
      const path = pathTo(witness, counted)?.path;
      const isLink =
        witness.keys.length === 2 && witness.keys.every(({ target }) => target);
      const isTwo = (op === '>' && a === 1) || (op === '>=' && a === 2);
      if (!amount.isCount || path?.length !== 1 || op === '<' || op === '<=') {
        return cant(amount.words, 'repeat');
      }
      if (!amount.isDifferent && !isLink && !isTwo) {
        return ask(counted.name, 'different');
      }
      query.counts.push({
        ...{ table: witness, where, fn: 'count', column: path[0], op, a, b },
      });
      return true;
    }
    const isLow = op === '<' || op === '<=' || (op !== 'between' && a === 0);
    if (isLow) return ask(amount.words, 'none');
    query.counts.push({
      table: witness,
      where,
      fn: fn ?? 'count',
      column,
      op,
      a,
      b,
    });
    return true;
  }

  // The nearest table whose rows each find one row in all of these.
  function witnessOf(tables) {
    const [first, second] = between(schema, [...new Set(tables)]).filter(
      ({ table }) =>
        ![...through.keys()].some(
          (far) => tables.includes(far) && table === query.base,
        ),
    );
    if (!first) return null;
    return second && second.far === first.far ? null : first.table;
  }

  // Words of the question for what is about all of it.
  function aboutWords() {
    const [first] = [...filters, ...nots, ...plan.tables];
    return first?.words ?? plan.question.trim();
  }

  function readList() {
    const base =
      named[0]?.table ??
      (plan.shown.length === 0 ? hints[0]?.table : undefined) ??
      plan.shown[0]?.table;
    // "States with more than 2 customers"
    const counted = filters.filter(({ test }) => test === 'count');
    const isValues =
      named.length === 0 && plan.shown.length > 0 && counted.length === 1;
    if (isValues) {
      const [filter] = counted;
      query.base = filter.table;
      if (plan.shown.some((column) => !isNear(column))) {
        return cant(filter.words, 'repeat');
      }
      if (filter.op.startsWith('<') || plan.order)
        return ask(filter.words, 'none');
      query.groups = plan.shown.map((column) => ({ column }));
      query.having = [{ ...filter, fn: 'count', table: filter.table }];
      return (
        placeFilters({ isRows: true, own: (one) => one === filter }) && query
      );
    }
    if (!base) return ask(aboutWords(), 'rows');
    query.base = base;
    if (plan.shown.some((column) => !isNear(column))) {
      return cant(plan.shown.find((column) => !isNear(column)).name, 'repeat');
    }
    query.show = plan.shown;
    // "What districts are there" wants each district, and not one for each street.
    const [only] = plan.shown;
    // "What kinds of policies are there"
    const isKinds =
      only?.values.length > 0 ||
      /\b(?:kinds?|types?|categor(?:y|ies))\b/i.test(only?.name) ||
      /\b(?:are there|exist|do we have)\W*$/i.test(plan.question) ||
      // "What regions do we have ports in"
      /^\W*(?:what|which)\W+(?:\p{L}+\W+)?$/iu.test(
        plan.question.slice(0, plan.shownAt),
      );
    const isEachOnce =
      (named.length === 0 || isKinds) &&
      plan.shown.length === 1 &&
      plan.isPlural &&
      only.type === 'text' &&
      !only.isKey &&
      only !== labelOf(base);
    if (isEachOnce) query.isDistinct = true;
    if (plan.isDistinct) {
      if (plan.shown.length === 0) return ask(aboutWords(), 'different');
      query.isDistinct = true;
    }
    if (plan.isFilledOnly) {
      if (plan.shown.length === 0) return ask(aboutWords(), 'rows');
      for (const column of plan.shown) {
        query.where.push({ test: 'empty', isNot: true, column });
      }
    }
    if (plan.isZero) return cant('including', 'including');
    if (!placeFilters({ isRows: true })) return null;
    if (plan.order && !readListOrder()) return null;
    return query;
  }
  function readListOrder() {
    const { measure, dir, isShown, isLabel, isDate, isMeasure, words } =
      plan.order;
    let column = measure?.column;
    if (measure && (measure.fn || !column || !isNear(column))) {
      return cant('order', 'order');
    }
    if (isDate) {
      column = whenOf({ words });
      if (!column) return null;
    } else if (isMeasure) {
      const numbers = plan.shown.filter(({ type }) => type === 'number');
      if (numbers.length !== 1) return ask('first', 'measure');
      [column] = numbers;
    } else if (isShown || isLabel) {
      column = plan.shown.length === 1 ? plan.shown[0] : labelOf(query.base);
      if (plan.shown.length > 1 || !column) return ask('sorted', 'measure');
    }
    if (query.isDistinct && !query.show.includes(column))
      return cant('order', 'order');
    query.order = [{ column, dir }];
    return true;
  }

  function readMeasures() {
    const [one] = measures;
    const tableOf = ({ column, table }) => table ?? column.table;
    const base = tableOf(one);
    if (measures.some((other) => tableOf(other) !== base)) {
      return cant(tableOf(measures[1]).name, 'twotables');
    }
    query.base = base;
    if (plan.isDistinct || plan.isFilledOnly)
      return ask(aboutWords(), 'different');
    if (one.isSold && !one.isDifferent && one.table) {
      const isUnit = base.columns.every(({ target }) => !target);
      if (isUnit) return ask(base.name, 'sold');
    }
    // An average per customer can also be the total divided by all customers.
    const each = measures.find(
      ({ fn, column }) =>
        fn === 'avg' &&
        column &&
        ADDED.test(phraseOf(column.name)) &&
        groups.some(({ table }) => table && table !== column.table),
    );
    if (each) return ask(each.column.name, 'fnper');
    // "Average honey per hive": of its harvests, or all honey divided by the hives.
    // "Average order total per customer" names the rows, so that is clear.
    const isNamed = ({ column, said }) => {
      const row = phraseOf(column.table.name);
      return (
        phraseOf(said ?? '').includes(row) ||
        plan.tables.some(({ table }) => table === column.table)
      );
    };
    const vague = measures.find(
      (own) =>
        own.fn === 'avg' &&
        own.column &&
        !isRate(own.column) &&
        groups.some(({ table, isPer }) =>
          table
            ? isPer && table !== own.column.table
            : // "Average sales per month": of the orders, or of the months?
              isPer && SUMS.test(phraseOf(own.said ?? '')),
        ) &&
        !isNamed(own),
    );
    if (vague) return ask(vague.said ?? vague.column.name, 'avgper');
    query.measures = measures.map(({ fn, column, isDifferent }) => ({
      fn,
      column: column ?? null,
      isDistinct: Boolean(isDifferent && column),
    }));
    // A total can't go through another table, so there is one way.
    const isCount = one.fn === 'count' && one.table;
    const isLinked =
      !isCount ||
      readLinks(groups.map(({ table, column }) => table ?? column?.table));
    if (!isLinked) return null;
    for (const group of groups) {
      const { table, unit, words } = group;
      let { column } = group;
      if (unit && !column) {
        column = whenOf({ words });
        if (!column) return null;
      }
      // "Per home team" would show the number of the team, and not its name.
      if (column?.target && !unit && labelOf(column.target)) {
        return cant(words ?? nameOf(column), 'group');
      }
      const to = table ?? column.table;
      if (!isNear({ table: to })) {
        // "Different products in each region": each product counts once in each.
        const isCount = measures.length === 1 && one.table;
        if (!isCount) return cant(to.name, 'repeat');
        if (!one.isDifferent && !through.has(to)) {
          return ask(base.name, 'different');
        }
        const goals = groups.map(
          (own) => own.table ?? own.column?.table ?? base,
        );
        const witness = witnessOf([base, ...goals]);
        // Its own rows can't say how they belong to the others.
        if (!witness || witness === one.table) return ask(to.name, 'link');
        query.base = witness;
        query.measures = [
          { fn: 'count', isDistinct: true, table: one.table, column: null },
        ];
      }
      if (table) {
        if (table === query.base) return cant(table.name, 'repeat');
        if (table.keys.length === 0) return ask(table.name, 'key');
        query.groups.push({ table, show: group.show ?? labelsOf(table) });
      } else query.groups.push({ column, unit: unit ?? null });
    }
    if (one.isDifferent && one.table && one.table.keys.length === 0) {
      return ask(one.table.name, 'key');
    }
    if (plan.isZero) {
      const [group] = query.groups;
      const isFine =
        query.groups.length === 1 &&
        group.table &&
        measures.length === 1 &&
        one.table &&
        plan.zeroTable === base &&
        (!plan.zeroOf || plan.zeroOf === group.table) &&
        filters.length === 0 &&
        nots.length === 0 &&
        pathTo(base, group.table).path.length === 1;
      if (!isFine) return cant('including', 'including');
      query.isZero = true;
      // It starts from the group, so that those with none are there.
    }
    // "Only states with more than 2 customers"
    const isOnResult = (filter) => {
      if (groups.length === 0) return false;
      if (filter.test === 'count')
        // "The highest rate per floor, only floors with more than 4 rooms"
        return (
          filter.table === base &&
          (one.table === base || filters.length + nots.length === 1)
        );
      return (
        filter.test === 'number' &&
        filter.fn &&
        measures.some(
          ({ fn, column }) => fn === filter.fn && column === filter.column,
        )
      );
    };
    // "Per city, for customers with more than 3 orders" is about the customers.
    const isOfRow = filters.filter(isOnResult).find((filter) => {
      const last = named
        .filter(
          ({ table, at }) =>
            at < filter.at && table !== base && table !== one.table,
        )
        .sort((a, b) => b.at - a.at)[0];
      return (
        filter.test === 'count' &&
        last &&
        !groups.some(({ table }) => table === last.table)
      );
    });
    if (isOfRow) return cant(isOfRow.words, 'which');
    for (const filter of filters.filter(isOnResult)) {
      query.having.push({
        ...filter,
        fn: filter.fn ?? 'count',
        column: filter.column ?? null,
      });
    }
    // A row that is there once can be left out by others. One that is added up, too, but
    // nobody can tell whether it was meant to count for each of them.
    const isRows = measures.every(
      ({ fn, column }) => fn === 'count' && !column,
    );
    const { isOnce } = plan;
    if (!placeFilters({ isRows, isOnce, own: isOnResult })) return null;
    if (plan.order && !readGroupOrder()) return null;
    if (plan.shown.length > 0) return stop('unknown', plan.shown[0].name);
    return query;
  }
  function readGroupOrder() {
    const { measure, dir, isLabel, isMeasure, isDate } = plan.order;
    if (query.groups.length === 0) return cant('order', 'order');
    const at = measures.findIndex(
      ({ column, table }) =>
        measure &&
        (measure.column ? measure.column === column : measure.table === table),
    );
    if (at > -1 || (isMeasure && measures.length === 1)) {
      query.order = [{ measure: Math.max(0, at), dir }];
      return true;
    }
    const group = measure
      ? query.groups.findIndex(
          ({ column, show }) =>
            column === measure.column || show?.includes(measure.column),
        )
      : (isLabel || isDate) && query.groups.length === 1
        ? 0
        : -1;
    if (group === -1) return ask('order', 'measure');
    query.order = [{ group, dir }];
    return true;
  }

  function readTop() {
    if (groups.length > 0) return cant(top.words, 'rank');
    if (plan.isZero || plan.order || plan.isDistinct || plan.isFilledOnly) {
      return cant(top.words, 'topandmore');
    }
    const { subject, measure, dir } = top;
    if (top.n === null && top.isMany) return ask(top.words, 'howmany');
    const n = top.n ?? 1;
    if (!Number.isInteger(n) || n < 1) return stop('unknown', String(n));
    query.top = { n, dir };
    const to = subject.table ?? subject.column.table;
    const { column } = measure;
    const isOwn =
      subject.table && plan.shown.every(({ table }) => table === subject.table);
    if (
      !isOwn &&
      plan.shown.some((own) => own !== column && own !== labelOf(to))
    ) {
      return stop('unknown', plan.shown[0].name);
    }
    if (subject.table && column?.table === subject.table) {
      if (measure.fn) return ask(measure.words ?? top.words, 'fn');
      query.base = subject.table;
      // "10 most recent deliveries" names no column, so all of them show, when there is
      // no name to know it by.
      // The name of a guest is no name of a booking.
      const label = labelOf(subject.table);
      const [start] = phraseOf(label?.name ?? '').split(' ');
      const isOwnName =
        label &&
        (/^(?:name|nm|title|full|display)$/.test(start) ||
          phraseOf(subject.table.name).includes(start));
      const isAll = top.isRecent && !isOwnName;
      query.show =
        plan.shown.length > 0 || isAll
          ? plan.shown
          : [...new Set([...labelsOf(subject.table), column])];
      query.where.push({ test: 'empty', isNot: true, column, isAside: true });
      if (!placeFilters({ isRows: true })) return null;
      query.order = [{ column, dir }];
      return query;
    }
    const base = measure.table ?? column.table;
    query.base = base;
    if (pathTo(base, to)?.isTwice) return ask(to.name, 'link');
    if (base === subject.table || !isNear({ table: to })) {
      return cant(base.name, 'repeat');
    }
    let { fn } = measure;
    if (!fn) {
      // "The biggest sale" is one of them.
      const isOne = /\b(?:sale|unit|hour)$/i.test(measure.words ?? '');
      const isSum =
        measure.isSum ||
        (!isOne && SUMS.test(phraseOf(measure.words ?? ''))) ||
        (!isOne && SUMS.test(phraseOf(column.name)));
      if (!isSum) return ask(measure.words ?? top.words, 'fn');
      fn = 'sum';
    }
    // The fewest can be none at all, and those aren't in the other table.
    if (dir === 'asc' && subject.table && fn !== 'min') {
      return ask(top.words, 'none');
    }
    if (subject.table && subject.table.keys.length === 0) {
      return ask(subject.table.name, 'key');
    }
    query.groups = [
      subject.table
        ? { table: subject.table, show: labelsOf(subject.table) }
        : { column: subject.column, unit: null },
    ];
    query.measures = [{ fn, column: column ?? null, isDistinct: false }];
    if (fn !== 'count') query.isMeasured = true;
    if (!placeFilters({ isRows: false })) return null;
    query.order = [{ measure: 0, dir }];
    return query;
  }
}
