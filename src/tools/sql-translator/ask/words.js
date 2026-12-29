// What the page says about a question: why something can't be done, what it asks, and
// what was decided. Rules R3 and R15 to R17 in specs/sql-translator.md.
import { labelOf, stepsTo } from './links.js';
import { dayOf, dayWords, timeWords } from './time.js';

export const nameOf = (column) => `${column.table.name}.${column.name}`;
// Words in quotes have them already.
export const quote = (words) => (/^".*"$/.test(words) ? words : `"${words}"`);

// What the tool can't do, each after "The tool can't do that yet."
const CANT = {
  share: 'This asks for a share or a percentage.',
  running: 'This asks for a total that adds up along the way.',
  compare: 'This compares two periods or two groups.',
  rank: 'This asks for a rank or a middle value, or for a top inside each group.',
  write: 'This asks to change something, and the SQL here only reads.',
  every: 'This is about all of them, and not about at least one.',
  only: 'This is about rows that have only this and nothing else.',
  not: 'This leaves something out in a way that can mean two things.',
  notwhich:
    'This can mean that there is no such row, or that there is one where this is empty.',
  open: 'There is a day on which it was opened, and nothing here says that it is still open.',
  two: 'This asks two things. Ask them one at a time.',
  nottime: 'This leaves out a period.',
  undated: 'What this is about has no date of its own.',
  twotimes: 'This has two times for the same date.',
  twosorts: 'This sorts or measures by two things at once.',
  bothvalues: 'One row can only have one of these at a time.',
  including: 'This also wants the ones that have none.',
  notnumber: 'This turns a number around, or counts different ones.',
  twotops: 'This asks for two tops at once.',
  topandmore: 'This asks for a top together with something else.',
  group: 'This wants a row for each of something that has only a number here.',
  notanumber: 'This adds up something that is not a number.',
  or: 'This has "or" between two different things.',
  self: 'This looks up a row in the same table.',
  which: 'This can be about each row of the answer, or about what it counts.',
  than: 'This compares two columns that are not in the same table.',
  twonots: 'This leaves out two things at once.',
  twotables: 'This adds up two tables at once.',
  twolists: 'This wants the rows of two tables side by side.',
  order: 'This sorts by something that is not in the answer.',
};
const REPEAT = (words) =>
  `This number can belong to several of ${quote(words)} at once, so it would count more than once.`;

export const cantWords = ({ why, words }) =>
  why === 'repeat' ? REPEAT(words) : CANT[why];

// Questions with buttons.
const ASK = {
  column: 'Which column is it?',
  value: 'Which column is it in?',
  date: 'Which date is it about?',
  number: 'Which number is it?',
  link: 'How do they belong together?',
  meaning: 'What does it mean here?',
  where: "It isn't among the values you listed. Which column is it in?",
  typo: 'Which word is it?',
  none: 'What does none mean here?',
  tocome: 'What does it mean here?',
  flag: 'What does "not" mean here?',
  fn: 'What do you want of it?',
  different: 'How should they be counted?',
};
const listOf = (words) =>
  words.length < 2
    ? words.join('')
    : `${words.slice(0, -1).join(', ')} or ${words.at(-1)}`;

export function askWords({ ask, words, choices }) {
  const say = `${quote(words)} can be read in more than one way.`;
  if (['column', 'date', 'number', 'value'].includes(ask) && choices.length < 5)
    return `${quote(words)} can be ${listOf(choices.map((one) => one.words))}. ${choices.length > 1 ? 'Which one?' : 'Is that right?'}`;
  if (ask === 'typo' && choices.length === 1) {
    return `I don't know ${quote(words)}. Do you mean ${choices[0].words}?`;
  }
  if (ask === 'where') return `I don't know ${quote(words)}. ${ASK.where}`;
  return `${say} ${ASK[ask] ?? 'Which one is it?'}`;
}

// Those that the visitor has to say in another way.
const AGAIN = {
  rows: 'Say what you want to see first, such as "customers in Texas".',
  measure: 'Say what to measure, such as "by total" or "by number of orders".',
  fn: 'Say whether you want the total, the average, the highest or the lowest.',
  both: 'Say "or" when one of them is enough, or "both" when each has to be there.',
  fnper:
    'Say whether you want the average of all rows, or the total for each and then the average of those.',
  avgper:
    'It can be the average of the rows of each one, or everything divided by how many there are. For the first, write "for each" in place of "per". This tool can\'t do the second.',
  orscope:
    'It can belong to one side of "or", or to both. Ask it in two questions.',
  different:
    'Say "different" to count each one once, or name the rows to count.',
  none: 'Say whether the ones without any count too.',
  has: 'To see it, put it in front, such as "names of customers". To keep only the rows that have it, say "where it is filled in".',
  ahead:
    'If the first word is about all of them, put it at the end, such as "dogs and cats that are small". If not, ask about them one at a time.',
  oneof:
    'Say "or" for one answer about all of them together, or ask about them one at a time.',
  who: 'Name the table that they are in, such as "which customers".',
  key: 'Mark the key of that table in "Your tables", so rows can be told apart.',
  howmany: 'Say how many you want, such as "top 5".',
  sold: 'Say whether you mean the number of rows or the number of pieces.',
  link: 'Say how the tables belong together, or fill in "Links to" in "Your tables".',
  'time-twoways':
    'Use a clear period, such as "last month" or "the last 30 days".',
  'time-days': 'Give it in days or weeks, such as "the last 90 days".',
  'time-date': 'Write the date as 2027-03-04, so the month is clear.',
  'time-until':
    'Say "before" when that day is not in it, or "through" when it is.',
};
export const againWords = ({ ask, words }) =>
  `${quote(words)} can be read in more than one way. ${AGAIN[ask] ?? 'Say it another way.'}`;

const OPS = {
  '>': 'more than',
  '<': 'less than',
  '>=': 'at least',
  '<=': 'at most',
  '=': 'exactly',
};
export const amountWords = ({ op, a, b }) =>
  op === 'between' ? `from ${a} to ${b}` : `${OPS[op]} ${a}`;

const MARKED = ['>', '<', '>=', '<=', '=', 'between'];
const allFilters = ({ where, exists, counts }) => [
  ...where,
  ...[...exists, ...counts].flatMap((one) => one.where),
];

// What a time in the question became, by where it is in the question.
export function timesOf(query, today) {
  const found = new Map();
  for (const { test, time, column, at } of allFilters(query)) {
    if (test === 'time') {
      found.set(at, `${nameOf(column)} ${timeWords(time, today)}`);
    }
  }
  return found;
}

// "What I decided for you". database: whether capitals matter there.
export function decisionsOf(query, { database, today }) {
  const said = [];
  const add = (text) => {
    if (!said.includes(text)) said.push(text);
  };
  const filters = allFilters(query);
  const isTotal = query.measures.length > 0;
  if (query.top) {
    const { n } = query.top;
    add(
      n === 1
        ? 'When several share the first place, you get all of them.'
        : `When several share place ${n}, you get all of them, so there can be more than ${n}.`,
    );
    const [one] = query.measures;
    if (one?.fn === 'sum') {
      add(`${nameOf(one.column)} is added up for each one.`);
    }
  }
  if (!isTotal && query.groups.length === 0 && query.show.length === 0) {
    add(
      `You didn't say which columns, so it shows every column you listed for ${query.base.name}.`,
    );
  }
  if (query.isDistinct) {
    add(
      `Each ${listOf(query.show.map(nameOf)).replace(/ or /, ' and ')} is there once.`,
    );
  }
  for (const { time, column, test } of filters) {
    if (test !== 'time') continue;
    if (time.isGuessed) {
      const day = dayWords(dayOf(time.from ?? time.to, today));
      add(
        `A date without a year is the last one that has begun, so this is about ${day}.`,
      );
    }
    if (time.isDays) {
      const { back } = time.from;
      add(
        `The last ${back + 1} days are today and the ${back} days before it.`,
      );
    }
    if ([time.from, time.to].some((one) => one?.unit === 'week')) {
      add('A week starts on Monday.');
    }
    add(`Rows without ${nameOf(column)} are left out.`);
  }
  const isTimed = (column) =>
    filters.some((one) => one.test === 'time' && one.column === column);
  for (const { unit, table, column } of query.groups) {
    if (unit === 'week') add('A week starts on Monday.');
    if (unit && !isTimed(column))
      add(`Rows without ${nameOf(column)} are together in one row.`);
    const label = table && labelOf(table);
    if (label && !table.keys.includes(label)) {
      add(
        `Two rows of ${table.name} with the same ${label.name} are kept apart.`,
      );
    }
  }
  for (const { fn, column } of query.measures) {
    if (column && fn !== 'count') {
      add(`Rows without ${nameOf(column)} are skipped.`);
    }
    if (column && fn === 'count') {
      add(`Rows without ${nameOf(column)} are not counted.`);
    }
  }
  for (const { test, isNot, isAny, column, op, values } of filters) {
    if (test === 'value') {
      if (isNot) add(`Rows without ${nameOf(column)} are kept.`);
      if (database === 'postgresql') {
        const [value] = values;
        const low = value.toLowerCase();
        const other =
          value === low
            ? low.replace(/\p{L}/u, (one) => one.toUpperCase())
            : low;
        if (other !== value) {
          add(
            `Capitals count: ${quote(value)} and ${quote(other)} are two values there.`,
          );
        }
      }
    }
    if (test === 'number' && MARKED.includes(op) && !column.isKey) {
      add(`Rows without ${nameOf(column)} are left out.`);
    }
    if (test === 'yes' && isNot) {
      add(`Rows without ${nameOf(column)} are ${isAny ? 'kept' : 'left out'}.`);
    }
    if (test === 'like') add('Capitals make no difference in this search.');
  }
  for (const { column, from, to } of joinsOf(query)) {
    add(
      `Rows of ${from.name} without ${nameOf(column)} are left out, because ${to.name} is used too.`,
    );
  }
  for (const { table } of query.groups) {
    if (!table || query.isZero || table === query.base) continue;
    add(`A row of ${table.name} without any ${query.base.name} isn't there.`);
  }
  for (const { column, table } of query.groups) {
    if (table || !column || query.isZero || column.table === query.base)
      continue;
    add(`A ${nameOf(column)} without any ${query.base.name} isn't there.`);
  }
  for (const { test, isNot, column } of filters) {
    if (test !== 'empty') continue;
    add(`Only rows ${isNot ? 'with' : 'without'} ${nameOf(column)} count.`);
  }
  if (query.isZero) add('The ones without any are there too, with 0.');
  if (!query.order && (query.groups.length > 0 || !isTotal)) {
    add('The rows come in no set order.');
  }
  return said;
}

// The links that the query follows from its first table.
function joinsOf(query) {
  if (query.isZero) return [];
  const { base } = query;
  const goals = [
    ...query.show,
    ...query.where.flatMap(({ column, other }) => [column, other]),
    ...query.measures.map(({ column }) => column),
    ...query.groups.flatMap(({ table, column }) =>
      table ? table.columns.slice(0, 1) : [column],
    ),
    ...(query.order ?? []).map(({ column }) => column),
  ].filter(Boolean);
  const found = [];
  for (const { table } of goals) {
    for (const step of stepsTo(base, table)) {
      if (!found.some(({ column }) => column === step.column)) found.push(step);
    }
  }
  return found;
}
