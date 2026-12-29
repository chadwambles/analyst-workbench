// What a question asks for. Rules R14 to R17 in specs/sql-translator.md.
//
// Every part of the question is used, asked about or not understood. When a part is left
// over, there is no plan, so there is no SQL.
import { chunksOf } from './chunks.js';
import {
  adds,
  between,
  isDated,
  labelOf,
  MEASURED,
  pathTo,
  phraseOf,
  reaches,
} from './links.js';
import { composed } from './plan.js';
import { amountWords } from './words.js';

const LIGHT = ['noise', 'glue'];
const FNS = {
  sum: 'the total of',
  avg: 'the average of',
  min: 'the lowest',
  max: 'the highest',
};
const COUNTS =
  /\b(?:quantity|qty|units?|hours?|minutes?|pieces?|days?|points?|spots?|places?)\b/;
// What somebody makes, does or places. The date of one is the day that it was done.
const EVENTS =
  /\b(?:order|booking|reservation|visit|appointment|payment|inspection|donation|sale|purchase|game|match|call|test|procedure|review|transaction|repair|treatment|delivery|loan|refund|request|complaint|claim|trip|ride|lesson|job|service|checkup|survey|bid|entry|deposit|change|adoption|interview|photo|decision)s?$/;
const HOLDS = /\b(?:with|without|have|has|had|having)\b/i;
const isNumber = ({ type }) => type === 'number';
const isText = ({ type }) => type === 'text' || type === 'other';
const isPlainNumber = (column) =>
  isNumber(column) && !column.isKey && !column.target;
const nameOf = (column) => `${column.table.name}.${column.name}`;

// answers: [{ words, means }]. today: 'YYYY-MM-DD'. Returns { parts, problems, plan }.
// parts: [{ words, reads }]. A problem is { kind: 'ask', words, ask, choices } or
// { kind: 'cant', words, why } or { kind: 'unknown', words }.
export function readQuestion(question, schema, { answers = [], today }) {
  const {
    chunks,
    problems: typos,
    fixed,
  } = chunksOf(question, schema, {
    today,
    answers,
  });
  const problems = [];
  const reads = new Map();
  const used = new Set();
  const given = (words) =>
    answers.find((one) => one.words.toLowerCase() === words.toLowerCase())
      ?.means;

  const cant = (chunk, why) => {
    used.add(chunk);
    problems.push({ kind: 'cant', words: chunk.text, why });
  };
  // What can be read in more than one way: { [words]: { ask, choices, means } }.
  const options = new Map();
  // choices: [{ means, words }]. Returns what was chosen, or null. own: what it means
  // when nothing was chosen, if that is clear.
  function choose(words, ask, choices, own = null) {
    const means = given(words);
    const chosen =
      choices.find((one) => one.means === means) ??
      (means === 'none' ? null : own);
    options.set(words.toLowerCase(), {
      ...{ words, ask, means: chosen?.means ?? means ?? '' },
      choices: choices.map((one) => ({ means: one.means, words: one.words })),
    });
    if (chosen) return chosen;
    if (means === 'none') problems.push({ kind: 'unknown', words });
    else problems.push({ kind: 'ask', words, ask, choices });
    return null;
  }
  const choiceOf = (column) => ({
    means: nameOf(column),
    words: nameOf(column),
    column,
  });
  const take = (chunk, words) => {
    used.add(chunk);
    if (words) reads.set(chunk, words);
  };

  for (const { words, twoWords } of typos) {
    problems.push({
      kind: 'ask',
      words,
      ask: 'typo',
      choices: twoWords.map((word) => ({ means: word, words: `"${word}"` })),
    });
  }

  const things = (chunk, kind) =>
    (chunk?.kind === 'thing' || chunk?.kind === 'fn' || chunk?.kind === 'count'
      ? (chunk.meanings ?? [])
      : []
    ).filter((one) => one.kind === kind);
  const tableIn = (chunk) => things(chunk, 'table')[0]?.table;
  const columnsIn = (chunk, test = () => true) =>
    things(chunk, 'column')
      .map(({ column }) => column)
      .filter(test);
  const isFree = (chunk) => chunk && !used.has(chunk);

  // The next chunk that says something, and the one before.
  const step = (chunk, by, isPassed = ({ kind }) => LIGHT.includes(kind)) => {
    let at = chunks.indexOf(chunk) + by;
    while (chunks[at] && isPassed(chunks[at])) at += by;
    return chunks[at];
  };
  const after = (chunk) => step(chunk, 1);
  const prior = (chunk) => step(chunk, -1);

  // The table that a column's words belong to: "names and prices of the products",
  // "the ticket priority".
  function owner(chunk) {
    let seen = false;
    // "How many countries do the guests come from"
    const isCounted = prior(chunk)?.kind === 'count';
    for (let at = chunks.indexOf(chunk) + 1; at < chunks.length; at += 1) {
      const one = chunks[at];
      if (/^(?:of|for|from)$/i.test(one.text)) seen = true;
      const who = tableIn(one) ?? whoIn(one);
      if (who) return seen || isCounted ? who : null;
      const goesOn =
        ['sup', 'recent', 'dear', 'most'].includes(one.kind) ||
        (isCounted && one.kind === 'unknown') ||
        LIGHT.includes(one.kind) ||
        one.kind === 'and' ||
        one.kind === 'per' ||
        one.kind === 'thing';
      if (!goesOn) break;
    }
    return null;
  }
  // "The operators", where that is a kind of worker.
  function whoIn(chunk) {
    const all = new Set(
      things(chunk, 'value').map(({ column }) => column.table),
    );
    return chunk?.isPlural && all.size === 1 ? [...all][0] : null;
  }
  const isLinked = (a, b) => reaches(a, b) || reaches(b, a);

  // The key of a table that the question names, and not the links to it.
  function keyIn(all) {
    const named = new Set(chunks.map(tableIn).filter(Boolean));
    const own = all.filter(({ isKey, target }) => isKey && !target);
    const isIt =
      own.length === 1 &&
      named.has(own[0].table) &&
      all.every((one) => one === own[0] || one.target === own[0].table);
    return isIt ? own[0] : null;
  }

  // The one column that a chunk means, or null when that is asked.
  function pick(chunk, test, ask = 'column') {
    const all = columnsIn(chunk, test);
    if (all.length < 2) return all[0] ?? null;
    const near = owner(chunk) ?? tableIn(prior(chunk));
    const own = all.filter(({ table }) => table === near);
    // A number that a linked table has too can be either.
    const isSure =
      own.length === 1 &&
      (!isNumber(own[0]) ||
        !all.some(({ table }) => table !== near && isLinked(table, near)));
    const known = (column) =>
      choose(
        chunk.text,
        ask,
        all.map(choiceOf),
        all.map(choiceOf).find((one) => one.column === column),
      )?.column ?? null;
    if (isSure) return known(own[0]);
    const key = keyIn(all);
    if (key) return known(key);
    // "Adopters since August, with their name", with one table in the question.
    const named = new Set(chunks.map(tableIn).filter(Boolean));
    if (named.size === 1 && phraseOf(chunk.text) === 'name') {
      const [only] = all.filter(({ table }) => named.has(table));
      if (only) return known(only);
    }
    return choose(chunk.text, ask, all.map(choiceOf))?.column ?? null;
  }

  const plan = {
    measures: [],
    shown: [],
    groups: [],
    filters: [],
    order: null,
    top: null,
    isZero: false,
    tables: [],
    nots: [],
  };
  const mention = (chunk, table, more = {}) => {
    if (table) plan.tables.push({ table, at: chunk.at, ...more });
  };

  for (const chunk of chunks) {
    if (chunk.kind === 'cant' && !chunk.meanings) cant(chunk, chunk.why);
  }
  const first = chunks.find(({ kind }) => !LIGHT.includes(kind));
  // "Give them a credit limit of 10,000" changes something.
  const GIVE =
    /\bgive (?:it|them|him|her|each|every|all)\b|\band give (?!me|us)\b/i.exec(
      question,
    );
  if (GIVE) problems.push({ kind: 'cant', words: GIVE[0], why: 'write' });

  // "Members who borrowed every book" and "whose leases have all ended" are about all
  // of them, and not about one.
  const ALL =
    /\b(?:have|has|had|are|is|were|was|\w+ed|bought|got|did) (?:all|every|always|each)\b|\b(?:all|always|each) (?:have|has|had|are|is|were|was)\b/i.exec(
      question,
    );
  // "How many tickets has each agent had" is one row for each.
  const isPer =
    /^(?:has|have|did|do|does) each$/i.test(ALL?.[0]) &&
    /^\W*how (?:many|much)\b/i.test(question);
  const isAfterTable =
    ALL &&
    !isPer &&
    chunks.some((one) => one.at < ALL.index + 1 && tableIn(one));
  if (isAfterTable) {
    problems.push({ kind: 'cant', words: ALL[0], why: 'every' });
  }
  // Two questions in one.
  const TWO =
    /(?:,|;|\band\b)\s*(?:and\s+)?(?:which|what|who|how many|how much)\b/i.exec(
      question,
    );
  if (TWO && /^\W*(?:which|what|who|how|show|list|give)\b/i.test(question)) {
    problems.push({ kind: 'cant', words: TWO[0].trim(), why: 'two' });
  }

  // "How many books were borrowed": the books, or each time.
  const DONE = /\bhow many (\w+) (?:were|was|got|are|have been)\b/i.exec(
    question,
  );

  // "Customers who only bought lamps" leaves out the ones who bought more than that.
  for (const chunk of chunks.filter(({ kind }) => kind === 'only')) {
    const at = chunks.indexOf(chunk);
    const isStart = !chunks.slice(0, at).some((one) => tableIn(one));
    const isNew = ['and', 'per'].includes(chunks[at - 1]?.kind);
    // "Protected trees only"
    const [lead, last] = chunks.slice(at - 2, at);
    const isAside =
      at > 1 &&
      tableIn(last) &&
      (things(lead, 'value').length > 0 ||
        columnsIn(lead).some(({ type }) => type === 'yesno'));
    if (isStart || isNew || isAside) chunk.kind = 'noise';
    else readOnly(chunk);
  }
  for (const chunk of chunks) {
    if (chunk.kind !== 'write') continue;
    // "How many visits did they make"
    if (
      /^make$/i.test(chunk.text) &&
      /\b(?:did|do|does)\b/i.test(question.slice(0, chunk.at))
    ) {
      chunk.kind = 'glue';
      continue;
    }
    if (chunk === first || !chunk.meanings) cant(chunk, 'write');
    else problems.push({ kind: 'unknown', words: chunk.text });
  }
  if (problems.length > 0 && problems.some(({ kind }) => kind === 'cant')) {
    return done(null);
  }

  readMeasured();
  readThan();
  readSides();
  readSkips();
  readTimesOf();
  readYears();
  readTimes();
  readIncluding();
  readZero();
  readNumbers();
  readEquals();
  readTop();
  readOrder();
  readGroups();
  readMeasures();
  readNots();
  readValues();
  readSubject();
  readRest();
  readDoubts();
  if (problems.length > 0) return done(null);
  // "Films that got a vote", so each film once.
  // "Student or staff members that are blocked": which of them are blocked?
  const or = plan.filters.find(({ isOr }) => isOr);
  const then =
    or &&
    [...plan.filters, ...plan.nots].find(
      (one) => one !== or && one.at > or.at && one.test !== 'time',
    );
  if (then) {
    problems.push({
      kind: 'ask',
      words: then.words ?? or.values.join(' or '),
      ask: 'orscope',
      choices: [],
    });
    return done(null);
  }
  plan.isPassive = Boolean(DONE);
  plan.question = question;
  plan.isOnce =
    /\b(?:with|have|has|had|got|contain|contains) (?:an?|at least one)\b/i.test(
      question,
    );
  return done(composed(plan, schema, { choose, problems }));

  function done(made) {
    // Every word was read, or there is no SQL.
    if (made && problems.length === 0) {
      for (const chunk of chunks) {
        if (LIGHT.includes(chunk.kind) || reads.get(chunk)) continue;
        problems.push({ kind: 'unknown', words: chunk.text });
      }
    }
    const left = made === null && problems.length === 0;
    if (left) problems.push({ kind: 'unknown', words: question.trim() });
    return {
      options: [...options.values()],
      parts: [...chunks]
        .sort((a, b) => a.at - b.at)
        .map((chunk) => ({
          words: chunk.text,
          at: chunk.at,
          kind: chunk.kind,
          reads: reads.get(chunk) ?? '',
        })),
      fixed,
      problems,
      filters: plan.filters,
      plan: problems.length === 0 ? made : null,
    };
  }

  // "With only one loan", "who only gave cash"
  function readOnly(chunk) {
    let one = after(chunk);
    // "Only gave cash", "only borrowed history books"
    const leads = (own) =>
      dated(own) ||
      (columnsIn(own).length > 0 && things(after(own), 'value').length > 0);
    while (one && !things(one, 'value').length && leads(one)) one = after(one);
    const then = one && after(one);
    if (one?.kind === 'number' && one === after(chunk) && tableIn(then)) {
      take(chunk, 'no more than that');
      Object.assign(one, { kind: 'cmp', op: '=', a: one.number });
      return;
    }
    const isFlag =
      columnsIn(one).length > 0 &&
      columnsIn(one).every(({ type }) => type === 'yesno');
    const isCondition =
      (things(one, 'value').length > 0 && !tableIn(one)) || isFlag;
    if (!isCondition || plan.only) return cant(chunk, 'only');
    plan.only = { at: chunk.at, words: chunk.text };
    take(chunk, 'and no other ones');
  }

  // "Returned after the due date", "a rent lower than the asking rent"
  function readThan() {
    // "More away goals than home goals"
    for (const chunk of chunks) {
      const form =
        /^(?:(more|higher|larger|bigger)|(fewer|less|lower|smaller))$/i;
      const found = chunk.kind === 'unknown' && form.exec(chunk.text);
      const left = found && after(chunk);
      const than = left && after(left);
      const right = than && after(than);
      if (!right || than.text.toLowerCase() !== 'than') continue;
      const both = [left, right].map((one) => columnsIn(one, isPlainNumber));
      const isOne = both.every((all) => all.length === 1);
      if (!isOne || both[0][0].table !== both[1][0].table) continue;
      const [[column], [other]] = both;
      take(chunk, 'compared with');
      take(than, 'compared with');
      take(left, nameOf(column));
      take(right, nameOf(other));
      plan.filters.push({
        ...{ test: 'than', column, other, op: found[1] ? '>' : '<' },
        ...{ words: `${chunk.text} than`, at: chunk.at },
      });
    }
    for (const chunk of chunks.filter(({ kind }) => kind === 'than')) {
      const [left, right] = [prior(chunk), after(chunk)];
      // A day with a time and one without can't be compared like this.
      const test = chunk.isTime ? ({ type }) => type === 'date' : isPlainNumber;
      const isTimed = (one) =>
        columnsIn(one, isDated).some(({ type }) => type === 'time');
      const isOk =
        isFree(left) &&
        isFree(right) &&
        columnsIn(left, test).length > 0 &&
        columnsIn(right, test).length > 0 &&
        !(chunk.isTime && (isTimed(left) || isTimed(right))) &&
        !['neg', 'fn', 'sup'].includes(prior(left)?.kind);
      if (!isOk) {
        used.add(chunk);
        problems.push({ kind: 'unknown', words: chunk.text });
        continue;
      }
      const column = pick(left, test);
      const other = column && pick(right, test);
      for (const one of [left, chunk, right]) used.add(one);
      if (!column || !other) continue;
      take(left, nameOf(column));
      take(chunk, 'compared with');
      take(right, nameOf(other));
      plan.filters.push({
        ...{ test: 'than', column, other, op: chunk.op },
        ...{ words: chunk.text, at: chunk.at },
      });
    }
  }

  // "Both cancelled and no show": each has a row of its own.
  function readSides() {
    for (const chunk of chunks) {
      if (!/^both$/i.test(chunk.text) || !isFree(chunk)) continue;
      const rest = chunks.slice(chunks.indexOf(chunk) + 1);
      if (rest.some(({ kind }) => kind === 'and')) {
        plan.isBoth = true;
        take(chunk, 'both of them');
      }
    }
  }

  // "Less than 2 kg", with a column "weight_kg".
  function readMeasured() {
    for (const chunk of chunks.filter(({ kind }) => kind === 'cmp')) {
      const next = chunks[chunks.indexOf(chunk) + 1];
      const unit = next && phraseOf(next.text);
      const left = prior(chunk);
      // "Plots bigger than 2 ha", with a column "area_ha".
      const table = tableIn(left);
      const own = (table?.columns ?? []).filter(
        (column) =>
          isPlainNumber(column) &&
          unit &&
          (phraseOf(column.name).endsWith(` ${unit}`) ||
            phraseOf(column.name) === unit),
      );
      if (own.length === 1 && !['cmp', 'number'].includes(next.kind)) {
        const { op, a, b } = chunk;
        plan.filters.push({
          ...{ test: 'number', column: own[0], fn: null, op, a, b },
          ...{ words: chunk.text, at: chunk.at },
        });
        take(chunk, amountWords(chunk));
        take(next, nameOf(own[0]));
        // "Between 1.5 and 3 m deep"
        const more = after(next);
        if (columnsIn(more).includes(own[0])) take(more, nameOf(own[0]));
        continue;
      }
      const isIt = columnsIn(left, isPlainNumber).some((column) =>
        phraseOf(column.name).endsWith(` ${unit}`),
      );
      if (next && MEASURED.test(unit) && isIt) take(next, 'what it is in');
    }
  }

  // "Skip the empty ones"
  function readSkips() {
    for (const chunk of chunks.filter(({ kind }) => kind === 'skip')) {
      plan.isFilledOnly = true;
      take(chunk, 'only rows that have a value there');
    }
  }

  function dated(chunk) {
    return columnsIn(chunk, isDated).length > 0;
  }

  // "Students with more than 3 lessons in 2026": when the lessons were, if a lesson has
  // one date.
  function dateOfLast(chunk) {
    const last = prior(chunk);
    const table = tableIn(last);
    const other = chunks.findLast((one) => one.at < last?.at && tableIn(one));
    if (!table || !other || tableIn(other) === table) return null;
    const between = question.slice(other.at + other.text.length, last.at);
    const isHeld =
      /^\W*(?:that |who )?(?:with|without|had|have|has|having)\b/i.test(
        between,
      );
    const dates = table.columns.filter(isDated);
    return isHeld && dates.length === 1 ? dates[0] : null;
  }

  function readTimes() {
    const isFirstTable = (chunk) =>
      !chunks.some((one) => one.at < chunk.at && tableIn(one));
    for (const chunk of chunks) {
      const isGroup =
        ['by', 'per'].includes(chunk.kind) && after(chunk)?.kind === 'unit';
      if (chunk.kind === 'each' || isGroup) {
        const unitOf = isGroup ? after(chunk) : chunk;
        const left = prior(chunk);
        let column = null;
        if (dated(left)) {
          column = pick(left, isDated);
          if (!column) continue;
          take(left, nameOf(column));
        }
        plan.groups.push({
          unit: unitOf.unit,
          column,
          words: unitOf === chunk ? chunk.text : `${chunk.text} ${unitOf.text}`,
        });
        take(chunk, `one row for each ${unitOf.unit}`);
        take(unitOf, `one row for each ${unitOf.unit}`);
        continue;
      }
      if (chunk.kind !== 'time' || used.has(chunk)) continue;
      if (chunk.time.problem) {
        used.add(chunk);
        problems.push({
          kind: 'ask',
          words: chunk.text,
          ask: `time-${chunk.time.problem}`,
          choices: [],
        });
        continue;
      }
      let left = prior(chunk);
      if (left?.kind === 'neg') {
        cant(chunk, 'nottime');
        continue;
      }
      if (!dated(left)) {
        const right = chunks[chunks.indexOf(chunk) + 1];
        left = dated(right) && isFirstTable(chunk) ? right : null;
      }
      let column = null;
      if (!left) column = dateOfLast(chunk);
      if (left) {
        if (used.has(left)) {
          cant(chunk, 'twotimes');
          continue;
        }
        column = pick(left, isDated);
        if (!column) {
          used.add(left);
          used.add(chunk);
          continue;
        }
        take(left, nameOf(column));
        mention(left, column.table, { isHint: true });
      }
      plan.filters.push({
        test: 'time',
        column,
        time: chunk.time,
        words: chunk.text,
        at: chunk.at,
      });
      take(chunk, 'time');
    }
  }

  // "With how many orders, 0 if none"
  function readZero() {
    const chunk = chunks.find(({ kind }) => kind === 'zero');
    const also = alsoNone();
    if (!chunk && !also) return;
    const count = chunks.find(({ kind }) => kind === 'count');
    const counted = count && tableIn(after(count));
    if (!counted) return;
    plan.isZero = true;
    plan.zeroOf = null;
    plan.zeroTable = counted;
    const all = chunk ? [chunk] : chunks.filter(({ at }) => at >= also.index);
    for (const one of all) take(one, 'also the ones with none');
  }

  // "Jobs per client, also the clients with 0"
  function alsoNone() {
    return /\b(?:also|including|incl\.?|even) (?:(?:the|those|ones) )*(?:\p{L}+ )?with (?:0|zero|none)\s*$/iu.exec(
      question,
    );
  }

  // "Including customers without orders"
  function readIncluding() {
    if (alsoNone()) return;
    for (const chunk of chunks.filter(({ kind }) => kind === 'including')) {
      const run = [];
      for (let one = after(chunk); one && run.length < 4; one = step(one, 1)) {
        run.push(one);
      }
      const at = run.findIndex(({ kind }) => kind === 'neg');
      const [who] = run;
      const what = run[at + 1];
      if (at > -1 && at < 2 && tableIn(what)) {
        plan.isZero = true;
        plan.zeroOf = at === 1 ? tableIn(who) : null;
        plan.zeroTable = tableIn(what);
        for (const one of [chunk, ...run.slice(0, at + 2)]) {
          take(one, 'also the ones with none');
        }
      } else cant(chunk, 'including');
    }
  }

  // "Over 100", "more than 3 orders"
  function readNumbers() {
    for (const chunk of chunks.filter(({ kind }) => kind === 'cmp')) {
      if (!isFree(chunk)) continue;
      const { op, a, b } = chunk;
      const left = prior(chunk);
      let right = after(chunk);
      // "At least 2 different books"
      const isDifferent = right?.kind === 'distinct' && tableIn(after(right));
      if (isDifferent && left?.kind !== 'neg') {
        take(right, 'each one once');
        right = after(right);
      }
      const base = { op, a, b, words: chunk.text, at: chunk.at };
      if (left?.kind === 'neg' || right?.kind === 'distinct') {
        cant(chunk, 'notnumber');
        continue;
      }
      // "paid orders in Texas or Ohio over 100"
      const value =
        things(left, 'value').length > 0 || left?.kind === 'unknown';
      const isApart = /\bwith\b/i.test(question.slice(left?.at, chunk.at));
      if (value && prior(left)?.kind === 'or' && !isApart) {
        problems.push({
          kind: 'ask',
          words: `${left.text} ${chunk.text}`,
          ask: 'orscope',
          choices: [],
        });
        used.add(chunk);
        continue;
      }
      // "Born between 1980 and 1989"
      const isYears =
        op === 'between' &&
        a >= 1900 &&
        b < 2200 &&
        isFree(left) &&
        dated(left);
      if (isYears) {
        const column = pick(left, isDated);
        used.add(left);
        used.add(chunk);
        if (!column) continue;
        plan.filters.push({
          ...{ test: 'time', column, words: chunk.text, at: chunk.at },
          time: { from: { day: `${a}-01-01` }, to: { day: `${b + 1}-01-01` } },
        });
        take(left, nameOf(column));
        take(chunk, 'time');
        continue;
      }
      if (readTotal(chunk, left, right, base)) continue;
      // "Floors with more than 4 rooms" is about the rooms.
      const isWith =
        isFree(right) &&
        tableIn(right) &&
        /\b(?:with|have|has|having)\b/i.test(
          question.slice(left?.at, chunk.at),
        );
      let own = null;
      if (!isWith && isFree(left) && columnsIn(left, isPlainNumber).length > 0)
        own = left;
      else if (
        isFree(right) &&
        columnsIn(right, isPlainNumber).length > 0 &&
        // "Over 100 with a discount" is about two things.
        !HOLDS.test(question.slice(chunk.at + chunk.text.length, right.at))
      ) {
        own = right;
      }
      if (own) {
        const column = pick(own, isPlainNumber);
        used.add(own);
        used.add(chunk);
        if (!column) continue;
        let fn = null;
        const lead = prior(own === left ? left : chunk);
        if (isFree(lead) && ['fn', 'sup'].includes(lead.kind)) {
          ({ fn } = lead);
          take(lead, FNS[fn]);
        }
        const total = after(own === right ? right : chunk);
        if (total?.kind === 'intotal') {
          fn ??= 'sum';
          take(total, 'the sum');
        }
        plan.filters.push({ test: 'number', column, fn, ...base });
        take(own, nameOf(column));
        take(chunk, amountWords(chunk));
        continue;
      }
      // "2 or more active customers"
      const isFlag =
        columnsIn(right).length > 0 &&
        columnsIn(right).every(({ type }) => type === 'yesno');
      const isFar =
        isFree(right) &&
        !tableIn(right) &&
        (isFlag || things(right, 'value').length > 0);
      const beyond = isFar && nextTable(right);
      // "More than one no show"
      const owners = [
        ...new Set(things(right, 'value').map(({ column }) => column.table)),
      ];
      const isAlone = isFar && !beyond && owners.length === 1;
      const isElsewhere =
        isAlone && !chunks.some((one) => tableIn(one) === owners[0]);
      if (isElsewhere && chunks.some((one) => tableIn(one))) {
        plan.filters.push({ test: 'count', table: owners[0], ...base });
        take(chunk, amountWords(chunk));
        continue;
      }
      if (beyond && isFree(beyond)) {
        plan.filters.push({ test: 'count', table: tableIn(beyond), ...base });
        take(beyond, tableIn(beyond).name);
        take(chunk, amountWords(chunk));
        continue;
      }
      if (isFree(right) && tableIn(right)) {
        plan.filters.push({
          ...{ test: 'count', table: tableIn(right), ...base },
          isDifferent: Boolean(isDifferent),
        });
        take(right, tableIn(right).name);
        take(chunk, amountWords(chunk));
        continue;
      }
      // "Orders over 100"
      let near = null;
      for (let one = left; one && !near; one = prior(one)) {
        near = tableIn(one) ?? whoIn(one);
      }
      // "Count companies by country, only countries with at least 4": the number of
      // companies, or a number that each company has.
      const isCounted = chunks.some(({ kind }) => ['by', 'per'].includes(kind));
      const all =
        (isCounted ? null : near?.columns.filter(isPlainNumber)) ?? [];
      used.add(chunk);
      const counted = isCounted && readCounted(chunk, left);
      if (counted) {
        plan.filters.push({ test: 'count', table: counted, ...base });
        take(chunk, amountWords(chunk));
        continue;
      }
      if (all.length === 0) {
        problems.push({ kind: 'unknown', words: chunk.text });
        continue;
      }
      const column =
        all.length === 1
          ? all[0]
          : choose(chunk.text, 'number', all.map(choiceOf))?.column;
      if (!column) continue;
      take(chunk, `${nameOf(column)}, ${amountWords(chunk)}`);
      plan.filters.push({ test: 'number', column, fn: null, ...base });
    }
  }

  // The table whose rows are counted for each group, when a number can only be about
  // that. The group is named again right in front of it.
  function readCounted(chunk, left) {
    const between = question.slice(left?.at, chunk.at);
    const isAgain =
      things(left, 'column').length + things(left, 'table').length > 0 &&
      /\b(?:with|have|has|having)\b/i.test(between) &&
      chunks.some(
        (one) =>
          ['by', 'per'].includes(one.kind) &&
          after(one) !== left &&
          phraseOf(after(one)?.text ?? '') === phraseOf(left.text),
      );
    const count = chunks.find(({ kind }) => kind === 'count');
    const isOnly = !chunks.some(({ kind }) => ['fn', 'sup'].includes(kind));
    if (!isAgain || !isOnly) return null;
    take(left, 'each group');
    return tableIn(after(count));
  }

  // "Gave more than once": the rows of the table that says when.
  function readTimesOf() {
    for (const chunk of chunks.filter(({ kind }) => kind === 'times')) {
      let left = prior(chunk);
      if (left?.kind === 'time') left = prior(left);
      const dates = columnsIn(left, isDated);
      const tables = [...new Set(dates.map(({ table }) => table))];
      used.add(chunk);
      if (tables.length !== 1 || prior(left)?.kind === 'neg') {
        problems.push({ kind: 'unknown', words: chunk.text });
        continue;
      }
      const [table] = tables;
      const { op, a } = chunk;
      plan.filters.push({
        ...{ test: 'count', table, op, a, words: chunk.text, at: chunk.at },
      });
      if (isFree(left)) take(left, table.name);
      take(chunk, `the rows of ${table.name}`);
    }
  }

  // "Built before 1980", where the year is a number.
  function readYears() {
    for (const chunk of chunks.filter(({ kind }) => kind === 'time')) {
      const left = prior(chunk);
      const isYear = (column) =>
        isPlainNumber(column) &&
        /\b(?:year|yr|built|published|released?|publish|vintage)\b/.test(
          phraseOf([column.name, ...column.also].join(' ')),
        );
      // "With a price of 2000", or between 1950 and 2050, is an amount.
      const amount =
        /^(?:of|between|from)\s+(\d{4})(?:\s+(?:and|to)\s+(\d{4}))?$/i.exec(
          chunk.text,
        );
      const numbers = isFree(left) ? columnsIn(left, isPlainNumber) : [];
      if (amount && numbers.length > 0 && !tableIn(left)) {
        const isWith =
          /\b(?:with|whose|where|having|has|have)(?: an?| the)?\s*$/i.test(
            question.slice(0, left.at),
          );
        const isMoney = /^(?:sales|revenue|turnover|income)$/i.test(left.text);
        if (isWith && !columnsIn(left, isYear).length) {
          const column = pick(left, isPlainNumber);
          used.add(left);
          used.add(chunk);
          if (!column) continue;
          const [a, b] = amount.slice(1).map((one) => one && Number(one));
          const what = b
            ? { op: 'between', a: Math.min(a, b), b: Math.max(a, b) }
            : { op: '=', a };
          plan.filters.push({
            ...{ test: 'number', column, fn: null, ...what },
            ...{ words: chunk.text, at: chunk.at },
          });
          take(left, nameOf(column));
          take(chunk, amountWords(what));
          continue;
        }
        if (!isMoney && !columnsIn(left, isYear).length) {
          problems.push({ kind: 'unknown', words: chunk.text });
        }
      }
      const own = isFree(left) ? columnsIn(left, isYear) : [];
      if (own.length === 0 || columnsIn(left).length !== own.length) continue;
      const { from, to } = chunk.time;
      const yearOf = (moment) => /^(\d{4})-01-01$/.exec(moment?.day)?.[1];
      const isWhole = [from, to].every((one) => !one || yearOf(one));
      if (!isWhole || chunk.time.problem) continue;
      const column = pick(left, isYear);
      used.add(left);
      used.add(chunk);
      if (!column) continue;
      const [a, b] = [from && Number(yearOf(from)), to && Number(yearOf(to))];
      const what = !to
        ? { op: '>=', a }
        : !from
          ? { op: '<', a: b }
          : { op: 'between', a, b: b - 1 };
      plan.filters.push({
        ...{ test: 'number', column, fn: null, ...what },
        ...{ words: chunk.text, at: chunk.at },
      });
      take(left, nameOf(column));
      take(chunk, amountWords(what));
    }
  }

  // "Have given over 500 in total", "more than 10 in fines in total"
  function readTotal(chunk, left, right, base) {
    const own = right && tableIn(right) ? right : null;
    const total = own ? after(own) : right;
    if (total?.kind !== 'intotal' || !isFree(total)) return false;
    const isIn = own && /\bin\b/i.test(question.slice(chunk.at, own.at));
    if (own && !isIn) return false;
    const dates = own ? [] : columnsIn(left, isDated);
    const table = own ? tableIn(own) : dates.length === 1 && dates[0].table;
    const all = (table?.columns ?? []).filter(
      (column) => isPlainNumber(column) && adds(column),
    );
    if (all.length !== 1) return false;
    const [column] = all;
    plan.filters.push({ test: 'number', column, fn: 'sum', ...base });
    take(chunk, amountWords(chunk));
    take(total, `the total of ${nameOf(column)}`);
    if (own) take(own, nameOf(column));
    else take(left, table.name);
    return true;
  }

  // "Floor 3", "a rank of 1", "5 stars", "shipment 1040"
  function readEquals() {
    for (const chunk of chunks.filter(({ kind }) => kind === 'number')) {
      const at = chunks.indexOf(chunk);
      const left = prior(chunk);
      const right = chunks[at + 1];
      if (left?.kind === 'neg' || ['or', 'and'].includes(right?.kind)) continue;
      // "The price of the 3 most expensive lessons"
      if (['sup', 'most', 'best', 'recent', 'dear'].includes(right?.kind))
        continue;
      const table = chunks[at - 1] === left ? tableIn(left) : null;
      const key = table?.keys.length === 1 ? table.keys[0] : null;
      if (key && isNumber(key) && !left.isPlural) {
        // "Orders for customer 5" are orders.
        mention(left, table, { isOne: true });
        take(left, table.name);
        take(chunk, `${nameOf(key)} is ${chunk.number}`);
        plan.filters.push({
          ...{ test: 'number', op: '=', a: chunk.number, fn: null },
          ...{ column: key, words: chunk.text, at: chunk.at },
        });
        continue;
      }
      const lead = prior(left);
      const isLed = [
        'by',
        'per',
        'order',
        'fn',
        'sup',
        'most',
        'best',
      ].includes(lead?.kind);
      const own = [left, right].find(
        (one) => isFree(one) && columnsIn(one, isPlainNumber).length > 0,
      );
      if (!own || (own === left && isLed)) continue;
      const column = pick(own, isPlainNumber);
      used.add(own);
      used.add(chunk);
      if (!column) continue;
      take(own, nameOf(column));
      take(chunk, `exactly ${chunk.number}`);
      plan.filters.push({
        ...{ test: 'number', op: '=', a: chunk.number, fn: null },
        ...{ column, words: `${own.text} ${chunk.text}`, at: chunk.at },
      });
    }
  }

  // What is measured, from the chunk that says it: { fn, column } or { fn: 'count',
  // table }, or null when that is asked or isn't there.
  function measureAt(chunk, lead) {
    if (!isFree(chunk)) return null;
    let one = chunk;
    let { fn = null } = lead?.kind === 'fn' ? lead : {};
    const isColumn = columnsIn(one, isPlainNumber).length > 0;
    if (one.kind === 'fn' && columnsIn(after(one), isPlainNumber).length > 0) {
      ({ fn } = one);
      take(one, FNS[fn]);
      one = after(one);
    } else if (one.kind === 'fn' && !isColumn) return null;
    else if (one.kind === 'count') {
      take(one, 'the number of');
      one = after(one);
      if (
        !tableIn(one) &&
        columnsIn(one, (c) => isPlainNumber(c) && COUNTS.test(phraseOf(c.name)))
          .length === 0
      )
        return null;
    }
    if (tableIn(one)) {
      take(one, `the rows of ${tableIn(one).name}`);
      return { fn: 'count', table: tableIn(one) };
    }
    if (columnsIn(one, isPlainNumber).length === 0) return null;
    const column = pick(one, isPlainNumber);
    used.add(one);
    if (!column) return null;
    take(one, nameOf(column));
    return { fn, column, words: one.text };
  }

  function readTop() {
    const KINDS = ['sup', 'most', 'best', 'recent', 'dear'];
    const all = chunks.filter(
      (chunk) => KINDS.includes(chunk.kind) && isFree(chunk),
    );
    for (const chunk of all) {
      if (!isFree(chunk)) continue;
      const next = after(chunk);
      // "Biggest capacity first"
      const then = next && after(next);
      if (then?.kind === 'first' && next.kind === 'thing') {
        const measure = measureAt(next);
        take(
          chunk,
          chunk.dir === 'desc' ? 'the highest first' : 'the lowest first',
        );
        take(then, 'the order');
        if (measure) plan.order = { measure, dir: chunk.dir };
        continue;
      }
      // "The name and weight of the lightest animal"
      const isOf =
        chunk.kind === 'dear' &&
        (tableIn(next) || things(next, 'value').length > 0) &&
        /\bof (?:the |our )?(?:\d+ )?$/i.test(question.slice(0, chunk.at));
      // "The mower with the lowest price": which mower, and not only the price.
      const kindAhead =
        /\b(?:with|has|have|had) (?:the |our )?$/i.test(
          question.slice(0, chunk.at),
        ) &&
        chunks.find(
          (one) => one.at < chunk.at && things(one, 'value').length > 0,
        );
      const isHead =
        isOf ||
        !chunks.some(
          (one) =>
            one.at < chunk.at &&
            (tableIn(one) || columnsIn(one).length > 0 || one === kindAhead),
        );
      const number = [chunks[chunks.indexOf(chunk) - 1], next].find(
        (one) => one?.kind === 'number' && isFree(one),
      );
      // "The highest shipping fee": one number, and no list.
      const what = number === next ? after(next) : next;
      const isOther = what?.kind === 'and' && after(what)?.kind === 'sup';
      const isNumberNext = columnsIn(what, isPlainNumber).length > 0;
      if (
        chunk.kind === 'sup' &&
        isHead &&
        !number &&
        (isNumberNext || isOther)
      ) {
        continue;
      }
      if (plan.top) {
        cant(chunk, 'twotops');
        continue;
      }
      const top = {
        ...{ dir: chunk.dir, n: null, words: chunk.text },
        isRecent: chunk.kind === 'recent',
      };
      plan.top = top;
      take(chunk, chunk.dir === 'desc' ? 'the highest' : 'the lowest');
      if (number) {
        top.n = number.number;
        take(number, `${number.number} of them`);
      }
      if (isHead) {
        // "Top 10 products by sales", "the 5 most recently hired agents"
        let subject = what;
        if (chunk.kind === 'recent' && dated(subject)) {
          const column = pick(subject, isDated);
          used.add(subject);
          if (!column) continue;
          top.measure = { fn: null, column };
          take(subject, nameOf(column));
          subject = after(subject);
        }
        // Values and yes or no in front of it are conditions.
        // "The cheapest suite", where a suite is a kind of room.
        const kindOf =
          what && things(what, 'value').map((one) => one.column.table);
        const isKind =
          kindOf?.length > 0 && new Set(kindOf).size === 1 && !nextTable(what);
        while (
          !isKind &&
          subject &&
          !tableIn(subject) &&
          (things(subject, 'value').length > 0 ||
            ['or', 'and'].includes(subject.kind))
        ) {
          subject = after(subject);
        }
        if (isKind && what === subject) {
          top.subject = { table: kindOf[0] };
          top.isMany = what.isPlural;
        } else setSubject(top, subject);
        if (!top.subject) continue;
        if (chunk.kind === 'recent') top.measure ??= latest(top, chunk);
        else if (chunk.kind === 'dear') top.measure = price(top, chunk);
        else {
          const by = chunks.find(
            (one) => one.kind === 'by' && one.at > chunk.at && isFree(one),
          );
          const other = all.find((one) => one !== chunk && isFree(one));
          if (by) {
            const measure = measureAt(after(by));
            if (measure) {
              top.measure = measure;
              take(by, 'measured by');
            }
          } else if (other) {
            top.measure = supMeasure(other);
            take(other, 'measured by');
            if (other.dir !== chunk.dir && chunk.kind !== 'best') {
              cant(other, 'twotops');
            }
            top.dir = other.dir;
          }
        }
      } else {
        // "5 products with the most sales", "which agent logged the most hours"
        const [who] = chunks.filter(
          (one) =>
            one.at < chunk.at &&
            isFree(one) &&
            (tableIn(one) || columnsIn(one, isText).length > 0),
        );
        const kinds = kindAhead
          ? new Set(things(kindAhead, 'value').map((one) => one.column.table))
          : new Set();
        if (!who && kinds.size === 1) {
          const [table] = kinds;
          top.subject = { table };
          top.isMany = kindAhead.isPlural;
        } else setSubject(top, who);
        if (!top.subject) continue;
        const before = chunks[chunks.indexOf(who) - 1];
        if (before?.kind === 'number' && isFree(before)) {
          top.n = before.number;
          take(before, `${before.number} of them`);
        }
        if (chunk.kind === 'recent') top.measure = latest(top, chunk);
        else if (chunk.kind === 'dear') top.measure = price(top, chunk);
        else top.measure = supMeasure(chunk);
      }
      if (!top.measure && problems.length === 0) {
        problems.push({
          kind: 'ask',
          words: chunk.text,
          ask: 'measure',
          choices: [],
        });
      }
    }
  }
  function supMeasure(chunk) {
    const measure = measureAt(after(chunk));
    if (!measure || measure.fn) return measure;
    // "The most sales" adds up, "the highest price" is one number.
    if (chunk.kind === 'most') measure.isSum = true;
    return measure;
  }
  function setSubject(top, chunk) {
    const table = tableIn(chunk);
    const columns = table ? [] : columnsIn(chunk, isText);
    const column = columns.length > 0 ? pick(chunk, isText) : null;
    if (!table && !column) {
      if (columns.length === 0) {
        problems.push({ kind: 'unknown', words: chunk?.text ?? top.words });
      }
      return;
    }
    top.subject = table ? { table } : { column };
    top.isMany = chunk.isPlural;
    take(chunk, table ? table.name : nameOf(column));
  }
  // "Which customer has the most recent order" is about the date of the order.
  function tableAfter({ subject }, chunk) {
    const next = after(chunk);
    const table = isFree(next) ? tableIn(next) : null;
    return table && table !== subject.table ? table : null;
  }
  function latest(top, chunk) {
    const other = tableAfter(top, chunk);
    const all = (other ?? top.subject.table)?.columns.filter(isDated) ?? [];
    if (all.length === 0) return null;
    const column =
      all.length === 1
        ? all[0]
        : choose(chunk.text, 'date', all.map(choiceOf))?.column;
    if (column && other) take(after(chunk), nameOf(column));
    return column ? { fn: fnOf(other, chunk), column } : null;
  }
  function fnOf(other, { dir }) {
    if (!other) return null;
    return dir === 'asc' ? 'min' : 'max';
  }
  function price(top, chunk) {
    const other = tableAfter(top, chunk);
    const all = ((other ?? top.subject.table)?.columns ?? []).filter(
      (column) =>
        (isPlainNumber(column) || isDated(column)) &&
        [column.name, ...column.also].some((name) =>
          chunk.of.test(phraseOf(name)),
        ),
    );
    if (all.length === 0) return null;
    const column =
      all.length === 1
        ? all[0]
        : choose(chunk.text, 'number', all.map(choiceOf))?.column;
    if (column && other) take(after(chunk), nameOf(column));
    return column ? { fn: fnOf(other, chunk), column } : null;
  }

  function readOrder() {
    for (const chunk of chunks) {
      if (!isFree(chunk)) continue;
      if (chunk.kind === 'alphabet') {
        const by = after(chunk);
        const what = by && after(by);
        if (
          by?.kind === 'by' &&
          isFree(what) &&
          columnsIn(what, isText).length
        ) {
          const column = pick(what, isText);
          for (const one of [chunk, by, what]) used.add(one);
          if (!column) continue;
          plan.order = { measure: { fn: null, column }, dir: 'asc' };
          take(chunk, 'from A to Z');
          take(by, 'the order');
          take(what, nameOf(column));
          continue;
        }
        plan.order = { isLabel: true, dir: 'asc' };
        take(chunk, 'from A to Z');
        continue;
      }
      if (chunk.kind !== 'order') continue;
      take(chunk, 'the order');
      let one = after(chunk);
      if (one?.kind === 'by') {
        take(one, 'the order');
        one = after(one);
      }
      let dir = null;
      let measure = null;
      if (one?.kind === 'thing') {
        const isAny = columnsIn(one).length > 0;
        if (isAny) {
          const main = chunks.map(tableIn).find(Boolean);
          const all = columnsIn(one);
          const own = all.filter(({ table }) => table === main);
          const column =
            own.length === 1 && !isNumber(own[0])
              ? own[0]
              : pick(one, () => true);
          used.add(one);
          if (!column) continue;
          measure = { fn: null, column };
          take(one, nameOf(column));
        } else measure = measureAt(one);
        one = after(one);
        // "Sorted by stock, lowest first"
        if (one?.isComma && after(one)?.kind === 'dir') {
          take(one, 'the order');
          one = after(one);
        }
      } else if (['count', 'fn'].includes(one?.kind)) {
        measure = measureAt(one);
        one = after(
          chunks.findLast((own) => used.has(own) && own.at >= one.at) ?? one,
        );
      }
      if (one?.kind === 'dir') {
        dir = one.dir;
        take(one, dir === 'asc' ? 'the lowest first' : 'the highest first');
      }
      plan.order = { measure, dir: dir ?? 'asc', isLabel: !measure };
      if (!measure) plan.order.isShown = true;
    }
    for (const chunk of chunks) {
      if (chunk.kind !== 'dir' || !isFree(chunk)) continue;
      const left = prior(chunk);
      if (plan.order || !isFree(left) || columnsIn(left).length === 0) {
        if (
          /newest|latest|oldest|earliest|recent/i.test(chunk.text) &&
          !plan.order
        ) {
          plan.order = { isDate: true, dir: chunk.dir, words: chunk.text };
          take(chunk, 'the order');
        } else if (!plan.order && /^[az]\W/i.test(chunk.text)) {
          plan.order = { isLabel: true, dir: chunk.dir };
          take(chunk, 'the order');
        } else if (!plan.order && plan.measures.length === 0) {
          plan.order = { isMeasure: true, dir: chunk.dir };
          take(chunk, 'the order');
        }
        continue;
      }
      plan.order = { isShown: true, dir: chunk.dir };
      take(chunk, 'the order');
    }
  }

  function readGroups() {
    for (const chunk of chunks) {
      if (!['by', 'per'].includes(chunk.kind) || !isFree(chunk)) continue;
      let one = after(chunk);
      // "Reserved by more than 2 members", "loans by staff members"
      const isWho =
        chunk.kind === 'by' &&
        (one?.kind === 'cmp' ||
          (one?.kind === 'unknown' && /^\p{Lu}/u.test(one.text)) ||
          (things(one, 'value').length > 0 && !tableIn(one)));
      if (isWho) {
        chunk.kind = 'glue';
        continue;
      }
      let isAny = false;
      for (;;) {
        if (!isFree(one)) break;
        const table = tableIn(one);
        // "The highest rate per floor", where the floor is a number.
        const test = (column) =>
          !isDated(column) &&
          (!isPlainNumber(column) || (chunk.kind === 'per' && !adds(column)));
        const columns = columnsIn(one, test);
        if (one.kind === 'unit') {
          plan.groups.push({
            ...{ unit: one.unit, column: null, words: one.text },
            isPer: /^per$/i.test(chunk.text),
          });
          take(one, `one row for each ${one.unit}`);
        } else if (undatedUnit() && dated(one)) {
          // "Monthly revenue by order date"
          const column = pick(one, isDated);
          used.add(one);
          if (column) {
            undatedUnit().column = column;
            take(one, nameOf(column));
          }
        } else if (table) {
          plan.groups.push({ table, isPer: /^per$/i.test(chunk.text) });
          take(one, `one row for each row of ${table.name}`);
        } else if (columns.length > 0) {
          const column = pick(one, test);
          used.add(one);
          if (column) {
            plan.groups.push({ column, isPer: /^per$/i.test(chunk.text) });
            take(one, `one row for each ${nameOf(column)}`);
          }
        } else break;
        isAny = true;
        const link = after(one);
        const then = link && after(link);
        const between = link ? question.slice(link.at, then?.at) : '';
        const isFlag =
          columnsIn(then).length > 0 &&
          columnsIn(then).every(({ type }) => type === 'yesno');
        const isMore =
          link?.kind === 'and' &&
          !/\bonly\b/i.test(between) &&
          !(isFlag && link.isComma) &&
          isFree(then) &&
          !['count', 'howmuch', 'fn', 'sup', 'most'].includes(then.kind) &&
          (then.kind === 'unit' ||
            tableIn(then) ||
            columnsIn(then, test).some(
              (own) => !plan.groups.some(({ column }) => column === own),
            )) &&
          !['sup', 'most'].includes(after(then)?.kind);
        if (!isMore) break;
        take(link, 'and');
        one = then;
      }
      if (isAny) take(chunk, 'for each');
      // "By" says who did it in "logged by agents in Texas", which isn't a group.
      else if (chunk.kind === 'per') cant(chunk, 'group');
      else problems.push({ kind: 'unknown', words: chunk.text });
    }
  }

  function undatedUnit() {
    return plan.groups.find((own) => own.unit && !own.column);
  }

  function readMeasures() {
    if (plan.top) {
      const extra = chunks.find(
        (one) =>
          ['count', 'howmuch', 'fn', 'sup'].includes(one.kind) && isFree(one),
      );
      if (extra) cant(extra, 'topandmore');
      return;
    }
    for (const chunk of chunks) {
      if (!isFree(chunk)) continue;
      if (chunk.kind === 'count') readCount(chunk);
      else if (chunk.kind === 'howmuch') {
        const own = chunks.find(
          (one) =>
            one.at > chunk.at &&
            isFree(one) &&
            columnsIn(one, isPlainNumber).length > 0,
        );
        const whole = own ? null : amountOf(chunk);
        if (whole) {
          take(chunk, 'the sum');
          take(whole.chunk, nameOf(whole.column));
          plan.measures.push({ fn: 'sum', column: whole.column });
          continue;
        }
        const column = own && pick(own, isPlainNumber);
        take(chunk, 'the sum');
        if (own) used.add(own);
        if (!own) problems.push({ kind: 'unknown', words: chunk.text });
        if (!column) continue;
        if (!adds(column)) {
          problems.push({
            kind: 'ask',
            words: own.text,
            ask: 'fn',
            choices: [],
          });
          continue;
        }
        plan.measures.push({ fn: 'sum', column });
        take(own, nameOf(column));
      } else if (['fn', 'sup'].includes(chunk.kind)) readFunction(chunk);
    }
    if (plan.measures.length > 0 || plan.groups.length === 0) return;
    // "Revenue by region", "hours by agent"
    const bare = chunks.filter(
      (one) => isFree(one) && columnsIn(one, isPlainNumber).length > 0,
    );
    for (const one of bare) {
      const column = pick(one, isPlainNumber);
      used.add(one);
      if (!column) continue;
      if (!adds(column)) {
        problems.push({ kind: 'ask', words: one.text, ask: 'fn', choices: [] });
        continue;
      }
      plan.measures.push({ fn: 'sum', column });
      take(one, `the sum of ${nameOf(column)}`);
    }
    // "Orders per customer" can only be their number.
    const lone = chunks.filter((one) => isFree(one) && tableIn(one));
    if (
      plan.measures.length === 0 &&
      lone.length === 1 &&
      lone[0].isPlural &&
      [after(lone[0]), dated(after(lone[0])) && after(after(lone[0]))].some(
        (one) => one && one.kind === 'per',
      )
    ) {
      const table = tableIn(lone[0]);
      plan.measures.push({ fn: 'count', table });
      take(lone[0], `the number of rows of ${table.name}`);
    }
    if (plan.measures.length === 0 && problems.length === 0) {
      problems.push({
        kind: 'ask',
        words: question.trim(),
        ask: 'measure',
        choices: [],
      });
    }
  }
  // The one number of a table that adds up: { chunk, column }, or null.
  function amountOf(chunk) {
    const own = chunks.find(
      (one) => one.at > chunk.at && isFree(one) && tableIn(one),
    );
    const all = (own ? tableIn(own).columns : []).filter((column) =>
      isPlainNumber(column),
    );
    return all.length === 1 && adds(all[0])
      ? { chunk: own, column: all[0] }
      : null;
  }
  function readFunction(chunk) {
    const lead = [chunk];
    let one = after(chunk);
    while (one?.kind === 'and' && ['fn', 'sup'].includes(after(one)?.kind)) {
      take(one, 'and');
      lead.push(after(one));
      one = after(after(one));
    }
    // "The sum of payments"
    const whole = /^sum/i.test(chunk.text) ? amountOf(chunk) : null;
    if (whole && whole.chunk === one) {
      take(chunk, FNS.sum);
      take(one, nameOf(whole.column));
      plan.measures.push({ fn: 'sum', column: whole.column });
      return;
    }
    if (one && tableIn(one) && chunk.fn === 'sum') {
      used.add(chunk);
      problems.push({
        kind: 'ask',
        words: `${chunk.text} ${one.text}`,
        ask: 'fn',
        choices: [],
      });
      return;
    }
    // Conditions can be in between: "the average paid order total".
    while (
      one &&
      things(one, 'value').length > 0 &&
      !columnsIn(one, isPlainNumber).length
    ) {
      one = after(one);
    }
    const isOwn =
      chunk.kind === 'fn' && columnsIn(chunk, isPlainNumber).length > 0;
    if (columnsIn(one, isPlainNumber).length === 0 || !isFree(one)) {
      // "Total" can be a column itself.
      if (isOwn) {
        chunk.kind = 'thing';
        if (plan.groups.length === 0 && plan.measures.length === 0) return;
        const column = pick(chunk, isPlainNumber);
        used.add(chunk);
        if (!column) return;
        plan.measures.push({ fn: 'sum', column });
        take(chunk, `the total of ${nameOf(column)}`);
        return;
      }
      const isNumberLeft = one && columnsIn(one).length > 0;
      if (isNumberLeft) cant(one, 'notanumber');
      else problems.push({ kind: 'unknown', words: chunk.text });
      used.add(chunk);
      return;
    }
    const column = pick(one, isPlainNumber);
    used.add(one);
    for (const own of lead) {
      take(own, FNS[own.fn]);
      if (column) plan.measures.push({ fn: own.fn, column, said: one.text });
    }
    if (column) take(one, nameOf(column));
    if (lead.some(({ fn }) => fn === 'sum') && column && !adds(column)) {
      plan.isOddSum = true;
    }
  }
  function readCount(chunk) {
    take(chunk, 'the number of');
    let isDifferent = false;
    for (let one = after(chunk); one; one = after(one)) {
      if (one.kind === 'distinct') {
        isDifferent = true;
        take(one, 'each one once');
        continue;
      }
      if (['time', 'per', 'by'].includes(one.kind)) break;
      if (used.has(one)) continue;
      // "How many operators have a certificate" counts the operators.
      const who = tableIn(one) ? null : whoIn(one);
      if (who && !isBeside(one)) {
        plan.measures.push({ fn: 'count', table: who, isDifferent });
        return;
      }
      const table = tableIn(one);
      if (table) {
        take(one, `the rows of ${table.name}`);
        plan.measures.push({
          fn: 'count',
          table,
          isDifferent,
          isSold: chunks.some(({ text }) =>
            /^(?:sold|sell|sells|bought|buy)$/i.test(text),
          ),
        });
        return;
      }
      if (things(one, 'value').length > 0) continue;
      const units = columnsIn(one, isPlainNumber);
      if (units.length > 0) {
        const column = pick(one, isPlainNumber);
        used.add(one);
        if (!column) return;
        if (
          isDifferent ||
          !COUNTS.test(phraseOf(`${column.name} ${column.also.join(' ')}`))
        ) {
          problems.push({
            kind: 'ask',
            words: one.text,
            ask: 'fn',
            choices: [],
          });
          return;
        }
        plan.measures.push({ fn: 'sum', column });
        take(one, `the sum of ${nameOf(column)}`);
        return;
      }
      if (columnsIn(one, isText).length > 0) {
        const column = pick(one, isText);
        used.add(one);
        if (!column) return;
        plan.measures.push({ fn: 'count', column, isDifferent: true });
        take(one, `the different values of ${nameOf(column)}`);
        return;
      }
    }
    // "By channel, how many tickets", "orders without a customer, how many"
    const own = chunks.find((one) => isFree(one) && tableIn(one));
    const kindOf = !own && !chunks.some((one) => tableIn(one)) && plural();
    if (kindOf) {
      const { table } = things(kindOf, 'value')[0].column;
      plan.measures.push({ fn: 'count', table, isDifferent });
      return;
    }
    if (!own) {
      problems.push({ kind: 'unknown', words: chunk.text });
      return;
    }
    take(own, `the rows of ${tableIn(own).name}`);
    plan.measures.push({ fn: 'count', table: tableIn(own), isDifferent });
  }

  // The values from here on that are joined with "or" or "and": { column, values, link }.
  function valuesFrom(chunk) {
    const optionsOf = (one) => (isFree(one) ? things(one, 'value') : []);
    let options = optionsOf(chunk);
    const run = [{ chunk, options }];
    const links = [];
    for (let link = after(chunk); link;) {
      if (!['or', 'and'].includes(link.kind)) break;
      let then = after(link);
      const both = [link];
      if (link.isComma && ['or', 'and'].includes(then?.kind)) {
        both.push(then);
        then = after(then);
      }
      const more = optionsOf(then);
      const same = more.filter(({ column }) =>
        options.some((one) => one.column === column),
      );
      if (same.length === 0) break;
      options = options.filter(({ column }) =>
        same.some((one) => one.column === column),
      );
      run.push({ chunk: then, options: more });
      links.push(...both);
      link = after(then);
    }
    const columns = [...new Set(options.map(({ column }) => column))];
    // "In the finance sector", "priority is high"
    const last = run.at(-1).chunk;
    const beside = [prior(chunk), after(last)].find(
      (one) =>
        isFree(one) &&
        columnsIn(one).some((column) => columns.includes(column)),
    );
    const near =
      beside && columnsIn(beside).filter((own) => columns.includes(own));
    let column = null;
    const possible = near?.length > 0 ? near : columns;
    if (possible.length === 1) [column] = possible;
    else
      column =
        choose(chunk.text, 'value', possible.map(choiceOf))?.column ?? null;
    for (const one of [...run.map((own) => own.chunk), ...links]) used.add(one);
    if (beside) used.add(beside);
    if (!column) return null;
    const valueIn = ({ options: own }) =>
      own.find((one) => one.column === column).value;
    for (const one of run) {
      take(one.chunk, `"${valueIn(one)}" in ${nameOf(column)}`);
    }
    for (const one of links) {
      take(one, one.kind === 'or' ? 'one of them' : 'and');
    }
    if (beside) take(beside, nameOf(column));
    return {
      column,
      values: run.map(valueIn),
      isOr: links.some(({ kind }) => kind === 'or'),
      isAnd: links.some(({ kind, isComma }) => kind === 'and' && !isComma),
      // "A starter and also a dessert"
      isEach:
        run.length > 1 &&
        /\b(?:an?|had|has|have|one|also)\b/i.test(
          question.slice(run[0].chunk.at, run[1].chunk.at),
        ),
    };
  }

  function readNots() {
    for (const chunk of chunks.filter(({ kind }) => kind === 'neg')) {
      if (!isFree(chunk)) continue;
      let one = after(chunk);
      while (one?.kind === 'distinct') one = after(one);
      // "Not based in Denmark" is about Denmark.
      const what = one && after(one);
      const isLead =
        isFree(one) &&
        !tableIn(one) &&
        things(one, 'value').length === 0 &&
        columnsIn(one).length > 0 &&
        isFree(what) &&
        !tableIn(what) &&
        things(what, 'value').some(({ column }) =>
          columnsIn(one).includes(column),
        );
      if (isLead) {
        const [{ column }] = things(what, 'value').filter((own) =>
          columnsIn(one).includes(own.column),
        );
        what.meanings = what.meanings.filter((own) => own.column === column);
        take(one, nameOf(column));
        one = what;
      }
      if (!isFree(one)) {
        cant(chunk, 'not');
        continue;
      }
      const says = chunk.says ?? chunk.text;
      const isNever = /never/i.test(says);
      if (one.kind === 'empty') {
        chunk.kind = 'glue';
        one.kind = 'filled';
        continue;
      }
      const table = tableIn(one);
      // "Not delivered" can be the status, or no date of delivery.
      const dates = (one.others ?? [])
        .map(({ column }) => column)
        .filter((column) => column && isDated(column));
      if (things(one, 'value').length > 0 && !table && dates.length > 0) {
        const values = things(one, 'value').map(({ column }) => column);
        const chosen = choose(
          one.text,
          'meaning',
          [...values, ...dates].map(choiceOf),
        );
        if (!chosen) {
          used.add(one);
          used.add(chunk);
          continue;
        }
        one.meanings = one.meanings
          .concat(one.others)
          .filter(({ column }) => column === chosen.column);
      }
      const isNone =
        /^(?:no|without|never|not a single|not one|no single|not any)$/i.test(
          says,
        );
      const isFlag =
        columnsIn(one).length > 0 &&
        columnsIn(one).every(({ type }) => type === 'yesno');
      if ((things(one, 'value').length > 0 || isFlag) && !table) {
        // "Agents without any urgent tickets" is about the tickets, and so is "don't
        // have an urgent ticket".
        const isHaving = /\b(?:have|has|had|got)\b/i.test(
          question.slice(chunk.at + chunk.text.length, one.at),
        );
        if (isNone || isHaving) {
          const what = nextTable(one);
          if (what) {
            plan.nots.push({ at: chunk.at, table: tableIn(what) });
            take(chunk, 'none of them');
            continue;
          }
        }
      }
      if (things(one, 'value').length > 0 && !table) {
        const between = question.slice(chunk.at, one.at);
        const lead = prior(chunk);
        const read = valuesFrom(one);
        take(chunk, 'not');
        // "Whose goal isn't private"
        if (read && isFree(lead) && columnsIn(lead).includes(read.column))
          take(lead, nameOf(read.column));
        const isAll =
          /^(?:except|other than|besides|apart|outside|excluding|neither)/i.test(
            says,
          );
        if (read?.isAnd && !isAll) cant(chunk, 'not');
        else if (read) {
          plan.filters.push({
            test: 'value',
            isNot: true,
            // "Don't have any lost ones", and not "have one that isn't lost".
            isNone: isNone || /\b(?:have|has|had|got|any)\b/i.test(between),
            isNoOther: isNone,
            at: one.at,
            words: one.text,
            ...read,
          });
        }
        continue;
      }
      if (table) {
        plan.nots.push({ at: chunk.at, table });
        take(chunk, 'none of them');
        take(one, table.name);
        continue;
      }
      const columns = columnsIn(one);
      const then = chunks[chunks.indexOf(one) + 1];
      if (one.kind === 'unknown' && columnsIn(then, isText).length === 1) {
        continue;
      }
      if (columns.length === 0) {
        cant(chunk, 'not');
        continue;
      }
      const column = pick(one, () => true);
      used.add(one);
      used.add(chunk);
      if (!column) continue;
      take(one, nameOf(column));
      take(chunk, 'not');
      // "Haven't started yet" can be a day to come, or no day.
      const isToCome =
        isDated(column) &&
        (/\b(?:start|begin|began|end|expire|due|open|close|take place)/i.test(
          `${one.text} ${column.name}`,
        ) ||
          (/\byet\b/i.test(question) && /\bstill\b/i.test(question)));
      if (isToCome) {
        const chosen = choose(one.text, 'tocome', [
          { means: 'empty', words: `${nameOf(column)} is empty` },
          { means: 'later', words: `${nameOf(column)} is after today` },
        ]);
        if (!chosen) continue;
        if (chosen.means === 'later') {
          plan.filters.push({
            test: 'time',
            column,
            time: { from: { unit: 'day', back: -1 }, to: null },
            words: one.text,
            at: one.at,
          });
          continue;
        }
      }
      // "No fee" can be an empty one or a fee of 0, and "None" can be a value.
      const nones = column.values.filter((value) =>
        /^(?:no|none|nothing|n\/?a|unknown|-+)$/i.test(value),
      );
      if (column.type !== 'yesno' && (isNumber(column) || nones.length > 0)) {
        const chosen = choose(one.text, 'none', [
          { means: 'empty', words: `${nameOf(column)} is empty` },
          ...nones.map((value) => ({
            means: value,
            words: `${nameOf(column)} is "${value}"`,
            value,
          })),
          ...(isNumber(column)
            ? [{ means: '0', words: `${nameOf(column)} is 0` }]
            : []),
        ]);
        if (!chosen) continue;
        if (chosen.means !== 'empty') {
          plan.filters.push({
            ...(chosen.value
              ? { test: 'value', values: [chosen.value] }
              : { test: 'number', op: '=', a: 0, fn: null, words: one.text }),
            column,
            at: one.at,
          });
          continue;
        }
      }
      if (column.type === 'yesno') {
        // "Did not attend" and "without a lift" can be no, or not filled in.
        const chosen = choose(one.text, 'flag', [
          { means: 'no', words: `${nameOf(column)} is no` },
          { means: 'any', words: `${nameOf(column)} is no or empty` },
        ]);
        if (!chosen) continue;
        if (chosen.means === 'any') {
          plan.filters.push({
            ...{ test: 'yes', isNot: true, isAny: true, words: one.text },
            ...{ column, at: one.at },
          });
          continue;
        }
        plan.filters.push({
          ...{ test: 'yes', isNot: true, column, at: one.at, words: one.text },
          // "Don't have a captain" is about all of them.
          isNone:
            isNone ||
            /\b(?:have|has|had|got|any)\b/i.test(
              question.slice(chunk.at, one.at),
            ),
        });
      } else {
        plan.nots.push({
          at: chunk.at,
          column,
          isNever,
          isThing: isNone && !isNever,
        });
      }
    }
  }
  // Whether a table comes right after it, as in "urgent tickets", and not "operators
  // with a certificate".
  function isBeside(chunk) {
    let at = chunks.indexOf(chunk) + 1;
    while (['or', 'and'].includes(chunks[at]?.kind) || whoIn(chunks[at])) {
      at += 1;
    }
    return Boolean(tableIn(chunks[at]));
  }
  function nextTable(chunk) {
    for (let one = after(chunk); one; one = after(one)) {
      if (tableIn(one)) return one;
      const isFlag =
        columnsIn(one).length > 0 &&
        columnsIn(one).every(({ type }) => type === 'yesno');
      if (
        things(one, 'value').length === 0 &&
        !isFlag &&
        !['or', 'and'].includes(one.kind)
      ) {
        return null;
      }
    }
    return null;
  }

  function readValues() {
    for (const chunk of chunks) {
      if (!isFree(chunk)) continue;
      if (things(chunk, 'value').length > 0) {
        // A word can be a value and a table, such as "Office".
        if (tableIn(chunk) || columnsIn(chunk).length > 0) {
          const values = things(chunk, 'value');
          const others = [
            ...(tableIn(chunk)
              ? [{ means: tableIn(chunk).name, words: tableIn(chunk).name }]
              : []),
            ...columnsIn(chunk).map(choiceOf),
          ];
          const chosen = choose(chunk.text, 'meaning', [
            ...values.map(({ column, value }) => ({
              means: `${nameOf(column)} = ${value}`,
              words: `${nameOf(column)} is ${value}`,
              isValue: true,
              column,
            })),
            ...others,
          ]);
          if (!chosen) {
            used.add(chunk);
            continue;
          }
          chunk.meanings = chunk.meanings.filter((one) =>
            chosen.isValue
              ? one.kind === 'value' && one.column === chosen.column
              : one.kind !== 'value',
          );
          if (!chosen.isValue) continue;
        }
        const read = valuesFrom(chunk);
        if (read) plan.filters.push({ test: 'value', at: chunk.at, ...read });
      } else if (chunk.kind === 'unknown') readUnknown(chunk);
      else if (['empty', 'filled'].includes(chunk.kind)) {
        const beside = [prior(chunk), after(chunk)].find(
          (one) => isFree(one) && columnsIn(one).length > 0,
        );
        const column = beside && pick(beside, () => true);
        used.add(chunk);
        if (!beside) problems.push({ kind: 'unknown', words: chunk.text });
        else used.add(beside);
        if (!column) continue;
        plan.filters.push({
          test: 'empty',
          isNot: chunk.kind === 'filled',
          column,
          at: chunk.at,
        });
        take(chunk, chunk.kind === 'filled' ? 'has a value' : 'has no value');
        take(beside, nameOf(column));
      } else if (chunk.kind === 'like') {
        const left = prior(chunk);
        const what = chunks[chunks.indexOf(chunk) + 1];
        const isOk = isFree(left) && columnsIn(left, isText).length > 0;
        const column = isOk ? pick(left, isText) : null;
        used.add(chunk);
        if (isOk) used.add(left);
        if (!what || !isOk || after(what)?.kind === 'or') {
          problems.push({ kind: 'unknown', words: chunk.text });
          continue;
        }
        used.add(what);
        if (!column) continue;
        plan.filters.push({
          test: 'like',
          how: chunk.how,
          value: what.value ?? what.text,
          column,
          at: chunk.at,
        });
        take(
          chunk,
          { in: 'has in it', start: 'starts with', end: 'ends with' }[
            chunk.how
          ],
        );
        take(left, nameOf(column));
        take(what, `the text "${what.value ?? what.text}"`);
      }
    }
  }
  // A word that isn't listed anywhere, such as "Texas".
  function readUnknown(chunk) {
    used.add(chunk);
    const left = prior(chunk);
    const text = chunk.value;
    const link = after(chunk)?.kind;
    const isAfterNot = left?.kind === 'neg';
    const own =
      isFree(left) && columnsIn(left, isText).length === 1
        ? columnsIn(left, isText)
        : null;
    // "In the North region"
    const right = chunks[chunks.indexOf(chunk) + 1];
    const beside =
      isFree(right) && columnsIn(right, isText).length === 1
        ? columnsIn(right, isText)[0]
        : null;
    if (beside && beside.values.length === 0 && link !== 'or') {
      used.add(right);
      plan.filters.push({
        test: 'value',
        column: beside,
        values: [text],
        isNot: isAfterNot,
        words: chunk.text,
        at: chunk.at,
      });
      if (isAfterNot) take(left, 'not');
      take(chunk, `"${text}" in ${nameOf(beside)}`);
      take(right, nameOf(beside));
      return;
    }
    if (
      own &&
      /\b(?:is|=|equals|called|named)\b/i.test(
        question.slice(left.at, chunk.at),
      )
    ) {
      used.add(left);
      plan.filters.push({
        test: 'value',
        column: own[0],
        values: [text],
        at: chunk.at,
      });
      take(left, nameOf(own[0]));
      take(chunk, `"${text}"`);
      return;
    }
    // "In ghent" and "Ghent" can be a value. "Churned customers" is a word to explain.
    const isValue =
      /^[^\p{Ll}]/u.test(chunk.text) ||
      question[chunk.at] === '"' ||
      /\b(?:in|from|at|by|for|of|on|with|to|called|named|is|are|was|were|or|and|not|than)\s+(?:the\s+)?$|=\s*$/i.test(
        question.slice(0, chunk.at),
      );
    if (!isValue && !given(chunk.text)) {
      problems.push({ kind: 'unknown', words: chunk.text });
      return;
    }
    const texts = schema.tables.flatMap(({ columns }) =>
      columns.filter(isText).filter(({ values }) => values.length === 0),
    );
    const chosen = choose(chunk.text, 'where', texts.map(choiceOf));
    if (!chosen) return;
    if (isAfterNot || link === 'or') {
      cant(chunk, 'not');
      return;
    }
    plan.filters.push({
      test: 'value',
      column: chosen.column,
      values: [text],
      at: chunk.at,
    });
    take(chunk, `"${text}" in ${nameOf(chosen.column)}`);
  }

  // "Companies from Norway", where company is a type of donor.
  function plural() {
    return chunks.find(
      (one) =>
        one.isPlural &&
        things(one, 'value').length > 0 &&
        new Set(things(one, 'value').map(({ column }) => column.table)).size ===
          1,
    );
  }
  function readSubject() {
    const isNamed =
      plan.measures.length > 0 ||
      plan.top ||
      chunks.some((one) => tableIn(one)) ||
      plan.nots.length === chunks.length;
    const one = isNamed ? null : plural();
    if (one) mention(one, things(one, 'value')[0].column.table);
    if (one || plan.measures.length > 0 || plan.top) return;
    // "Strikers with a red card" are players.
    const first = chunks.find(
      (own) => tableIn(own) || things(own, 'column').length > 0 || whoIn(own),
    );
    const who = first && !tableIn(first) ? whoIn(first) : null;
    if (who && !isBeside(first)) mention(first, who);
  }

  // "Didn't sell" is no word to skip when a lot can be "sold".
  function readSales() {
    const [words] = /\bsells?\b/i.exec(question) ?? [];
    const isValue = schema.tables.some(({ columns }) =>
      columns.some(({ values }) =>
        values.some((value) => value.toLowerCase() === 'sold'),
      ),
    );
    if (words && isValue) problems.push({ kind: 'unknown', words });
  }

  function readRest() {
    readSales();
    const isList = plan.measures.length === 0;
    for (const chunk of chunks) {
      if (!isFree(chunk)) continue;
      const { kind } = chunk;
      if (LIGHT.includes(kind)) continue;
      if (kind === 'and') {
        take(chunk, 'and');
        continue;
      }
      if (kind === 'or') {
        cant(chunk, 'or');
        continue;
      }
      if (kind === 'distinct') {
        const next = after(chunk);
        const isColumn = columnsIn(next, isText).length > 0;
        if (isColumn) plan.isDistinct = true;
        take(chunk, 'each one once');
        continue;
      }
      // "Still open" is open. "Still here" says something that the tables may not have.
      if (kind === 'still') {
        const next = after(chunk);
        const says =
          things(next, 'value').length > 0 ||
          columnsIn(next).length > 0 ||
          ['neg', 'empty', 'filled'].includes(next?.kind);
        if (says) {
          take(chunk, 'as it is now');
          continue;
        }
      }
      if (kind === 'intotal') {
        const isSum =
          plan.measures.some(({ fn }) => ['sum', 'count'].includes(fn)) ||
          plan.top?.measure?.isSum ||
          ['sum', 'count'].includes(plan.top?.measure?.fn);
        if (isSum) {
          take(chunk, 'the sum');
          continue;
        }
      }
      const table = tableIn(chunk);
      // "Customers and their orders" wants both, side by side.
      const link = prior(chunk);
      const other = link?.kind === 'and' ? prior(link) : null;
      const isPair =
        table &&
        other &&
        plan.nots.length === 0 &&
        (tableIn(other) ?? whoIn(other));
      if (isPair && isPair !== table && !plan.top) {
        const isWith = /\b(?:with|without|have|has|had|who|that)\b/i.test(
          question.slice(0, chunk.at),
        );
        if (!isWith) {
          cant(chunk, 'twolists');
          continue;
        }
      }
      // "Customers with their orders"
      const isBeside = /\bwith (?:all )?(?:their|its)\s+$/i.test(
        question.slice(0, chunk.at),
      );
      if (table && isBeside && isList && !plan.top) {
        cant(chunk, 'twolists');
        continue;
      }
      if (table) {
        take(chunk, table.name);
        mention(chunk, table);
        continue;
      }
      const columns = columnsIn(chunk);
      if (kind === 'thing' && columns.length > 0) {
        const isWhen = columns.every(isDated);
        const isFlag = columns.every(({ type }) => type === 'yesno');
        // "Open tickets" aren't all those that have a day on which they were opened.
        if (isWhen && /^open$/i.test(chunk.text)) {
          problems.push({ kind: 'cant', words: chunk.text, why: 'open' });
          continue;
        }
        const column = pick(chunk, () => true);
        used.add(chunk);
        if (!column) continue;
        take(chunk, nameOf(column));
        if (isFlag) {
          plan.filters.push({ test: 'yes', column, at: chunk.at });
        } else if (isWhen && !isDateName(chunk, column)) {
          mention(chunk, column.table, { isHint: true, verb: column });
        } else if (plan.groups.some((own) => own.column === column)) continue;
        // "In Ede town": it only says what Ede is.
        else if (isOfFilter(chunk, column)) continue;
        else if (/\bwhose (?:\p{L}+ )?$/iu.test(question.slice(0, chunk.at))) {
          // It belongs to a condition, so it isn't something to show.
          problems.push({ kind: 'unknown', words: chunk.text });
        } else if (isList || isInFront(chunk)) {
          plan.shown.push(column);
          plan.isPlural = chunk.isPlural;
          plan.shownAt = chunk.at;
          plan.shownWords = chunk.text;
          plan.shownChunks = [...(plan.shownChunks ?? []), chunk];
        } else problems.push({ kind: 'unknown', words: chunk.text });
        continue;
      }
      problems.push({ kind: 'unknown', words: chunk.text });
    }
  }
  // What reads well and could still be the answer to another question.
  function readDoubts() {
    const { shownChunks = [] } = plan;
    const isDone = (one) => used.has(one) && !shownChunks.includes(one);
    for (const one of shownChunks) {
      // "Orders with a discount", "products in stock": only those that have it.
      const before = question.slice(0, one.at);
      if (
        /\b(?:(?:with|have|has|had|having) (?:an?|any|some)|in)\s+$/i.test(
          before,
        )
      ) {
        problems.push({
          kind: 'ask',
          words: one.text,
          ask: 'has',
          choices: [],
        });
      }
      // "Sorted by region then name", "by price and stock"
      const at = chunks.indexOf(one);
      const last = chunks[at - 2];
      const isNext =
        /^(?:and|then|,)$/i.test(chunks[at - 1]?.text ?? '') &&
        last?.kind === 'thing' &&
        isDone(last) &&
        ['by', 'order'].includes(chunks[at - 3]?.kind);
      if (isNext) cant(one, 'twosorts');
    }
    if (new Set(plan.shown).size < plan.shown.length) {
      problems.push({ kind: 'cant', words: question.trim(), why: 'two' });
    }
    // "From how many cities do they come": the number, and not each city.
    plan.shown = plan.shown.filter(
      (column) =>
        !plan.measures.some((one) => one.isDifferent && one.column === column),
    );
    // "The average price of bowls and plates" can be one number or two.
    const both = plan.filters.find(
      ({ test, isAnd, isNot, values }) =>
        test === 'value' && isAnd && !isNot && values.length > 1,
    );
    // "Small dogs and cats": are the cats small too?
    for (const own of plan.filters) {
      if (own.test !== 'value' || own.isNot || !(own.values.length > 1))
        continue;
      const first = chunks.findIndex(({ at }) => at === own.at);
      const ahead = first > 0 ? chunks[first - 1] : null;
      const isAhead = plan.filters.some(
        (one) =>
          one !== own &&
          ahead &&
          one.at === ahead.at &&
          ['value', 'yes'].includes(one.test),
      );
      if (isAhead) {
        const words = `${ahead.text} ${chunks[first].text}`;
        problems.push({ kind: 'ask', words, ask: 'ahead', choices: [] });
      }
    }
    const isOne =
      plan.groups.length === 0 &&
      plan.measures.some(({ fn }) => ['avg', 'min', 'max'].includes(fn));
    if (both && isOne) {
      const words = both.words ?? both.values.join(' and ');
      problems.push({ kind: 'ask', words, ask: 'oneof', choices: [] });
    }
    // The same column can't be empty and have a value.
    for (const { column } of plan.nots) {
      if (column && plan.filters.some((one) => one.column === column)) {
        problems.push({ kind: 'cant', words: nameOf(column), why: 'not' });
      }
    }
    const [every] = /\bof every\b/i.exec(question) ?? [];
    if (every && plan.top) cant({ text: every }, 'rank');
    readTwoPeriods();
    readTwoNumbers();
    readWho();
    readVerbs();
  }
  // "In March and April" is no day at all when both have to be true.
  function readTwoPeriods() {
    const whole = plan.filters.filter(
      ({ test, time }) => test === 'time' && time.from && time.to,
    );
    whole.forEach((one, index) => {
      const isTwice = whole
        .slice(0, index)
        .some(({ column }) => column === one.column);
      if (isTwice)
        problems.push({ kind: 'cant', words: one.words, why: 'twotimes' });
    });
  }
  // "The number of paid orders and the number of orders": the condition is for one.
  function readTwoNumbers() {
    const says = chunks.filter(({ kind }) =>
      ['count', 'fn', 'sup', 'howmuch'].includes(kind),
    );
    if (plan.measures.length < 2 || says.length < 2) return;
    const between = [...plan.filters, ...plan.nots].some(
      ({ at }) => at > says[0].at && at < says.at(-1).at,
    );
    if (between) {
      problems.push({ kind: 'cant', words: question.trim(), why: 'two' });
    }
  }
  // "Who has the highest limit" wants somebody, and doesn't say from which table.
  function readWho() {
    const [who] = /^\W*who(?:m|se)?\b/i.exec(question) ?? [];
    if (!who) return;
    const isTold =
      /^\W*who(?:'s| is| are| was| were)(?: (?:the|our|my|all|your))* /i.exec(
        question,
      );
    const next = isTold && chunks.find((one) => one.at >= isTold[0].length - 1);
    if (next && (tableIn(next) || whoIn(next))) return;
    problems.push({ kind: 'ask', words: who.trim(), ask: 'who', choices: [] });
  }
  // "Sold houses" aren't all houses, and the day a house was listed isn't the day that
  // it was sold. With a second table, or an amount, the word only says how they belong
  // together: "products sold in March", "money made".
  function readVerbs() {
    const VERB =
      /\b(?:sold|sells?|bought|buys?|made|makes|making|done|used|using|charged|earned|worked|placed|taught|taken|took)\b/i;
    // "Employees working in March" aren't the ones who were hired then.
    const STAY =
      /\b(?:comes?|came|coming|go(?:es|ing)?|went|works?|working|earns?|stay(?:s|ed|ing)?|teach(?:es|ing)?|gets?|got|took place)\b/i;
    const isTimed = plan.filters.some(({ test }) => test === 'time');
    const [verb] =
      VERB.exec(question) ?? (isTimed ? STAY.exec(question) : null) ?? [];
    if (!verb) return;
    const tables = new Set(
      [
        ...plan.tables.map(({ table }) => table),
        ...plan.shown.map(({ table }) => table),
        ...plan.groups.map(({ table, column }) => table ?? column?.table),
        ...plan.measures.map(({ table, column }) => table ?? column.table),
        ...[...plan.filters, ...plan.nots].map(
          ({ table, column }) => table ?? column?.table,
        ),
        plan.top?.subject?.table ?? plan.top?.subject?.column?.table,
        plan.top?.measure?.table ?? plan.top?.measure?.column?.table,
      ].filter(Boolean),
    );
    const isAmount = [...plan.measures, plan.top?.measure].some(
      (one) => one?.column,
    );
    if (tables.size > 1 || isAmount) return;
    // "Orders placed in May" are the orders of May, and "lots sold in May" have a sale
    // date.
    const [table] = tables;
    const isEvent =
      !/sold|sell|bought|buy|used|using/i.test(verb) &&
      EVENTS.test(phraseOf(table?.name ?? ''));
    const isSale =
      /sold|sell|bought|buy/i.test(verb) &&
      plan.filters.some(({ test, column }) =>
        (column
          ? [column]
          : test === 'time'
            ? (table?.columns.filter(isDated) ?? [])
            : [null]
        ).every(
          (own) =>
            own &&
            [own.name, ...own.also].some((name) =>
              // A lot with a hammer price was sold.
              /\b(?:sale|sold|purchase|bought|order|hammer)/.test(
                phraseOf(name),
              ),
            ),
        ),
      );
    if (isEvent || isSale) return;
    problems.push({ kind: 'unknown', words: verb });
  }
  // Whether the condition right in front of it is about the same column.
  function isOfFilter(chunk, column) {
    return plan.filters.some(
      ({ column: own, words = '', at }) =>
        own === column &&
        at < chunk.at &&
        /^\s*$/.test(question.slice(at + words.length, chunk.at)),
    );
  }
  // "Customer names and the number of orders"
  function isInFront(chunk) {
    const what = chunks.find(({ kind }) =>
      ['count', 'howmuch', 'fn', 'sup'].includes(kind),
    );
    return what && chunk.at < what.at && plan.groups.length === 0;
  }
  // "Opened date" is a column. "Opened" says that something happened.
  function isDateName(chunk, column) {
    const words = phraseOf(chunk.text);
    return (
      words === phraseOf(column.name) ||
      /\b(?:date|time|day|at|on)$/.test(words)
    );
  }
}
export { between, labelOf, pathTo };
