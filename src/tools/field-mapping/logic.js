// The rules from specs/field-mapping.md. src/lib/sheet/ holds, saves, exports and
// imports the mappings.
import { isFilled, plain } from '../../lib/sheet/work.js';
import { isBadLength, isOpenOld, openPoint, sourceOf } from './fields.js';

export const STATUS = {
  noNews: 'Add the new fields',
  noOlds: 'Add the old fields',
  noName: 'Name every field',
  twice: 'Say it once',
  badLength: 'Fix the length',
  source: 'Find a source',
  cut: 'Say what is cut',
  codes: 'Match every code',
  nothing: 'Decide every new field',
  old: 'Decide every old field',
  ready: 'Ready',
};

const TABLES = [
  ['olds', 'Old', 'old'],
  ['news', 'New', 'new'],
];

const goToRow = (rows, index, word, part) => ({
  action: `Go to ${word} field ${index + 1}`,
  goTo: { row: rows[index].id, part },
});

// The first field in either list for which find gives { message, part }.
function firstField(mapping, status, find) {
  for (const [table, Word, word] of TABLES) {
    const rows = mapping[table];
    for (const [index, row] of rows.entries()) {
      const found = find(row, index, rows, Word);
      if (found) {
        const { message, part } = found;
        return { status, message, ...goToRow(rows, index, word, part) };
      }
    }
  }
  return null;
}

const noName = ({ name }, index, _, Word) =>
  isFilled(name)
    ? null
    : {
        message: `${Word} field ${index + 1} has no name. What is it called there?`,
        part: 'name',
      };

function twice({ name }, index, rows, Word) {
  const own = plain(name);
  const first = rows.findIndex((row) => plain(row.name) === own);
  return first === index
    ? null
    : {
        message: `${Word} fields ${first + 1} and ${index + 1} are both called "${name.trim()}". What is the difference?`,
        part: 'name',
      };
}

const badLength = (field) =>
  isBadLength(field)
    ? {
        message: `"${field.limit.trim()}" isn't a length. How many characters fit in "${field.name.trim()}"?`,
        part: 'limit',
      }
    : null;

// What each open point of a new field asks, and where it is answered.
const ASKS = {
  source: ({ name }) => [
    `"${name}" is required, and nothing fills it. Where does it come from?`,
    'from',
  ],
  cut: ({ name }, { from, to }) => [
    `"${name}" goes from ${from} to ${to} characters. What happens to longer ones?`,
    'rule',
  ],
  codes: (_, { codes }, source) => [
    `"${source}" has the code "${codes[0]}", but the new field doesn't have it. What does it become?`,
    'rule',
  ],
  meaning: (_, { code, was, is }, source) => [
    `"${code}" is "${was}" in "${source}", and "${is}" in the new field. What does it become?`,
    'rule',
  ],
  nothing: ({ name }) => [
    `Nothing fills "${name}". Should it stay empty?`,
    'rule',
  ],
};

function firstOpen(mapping) {
  const { news, olds } = mapping;
  const points = news.map((field) => openPoint(mapping, field));
  for (const kind of ['source', 'cut', 'codes', 'meaning', 'nothing']) {
    const index = points.findIndex((point) => point?.kind === kind);
    if (index !== -1) {
      const field = { name: news[index].name.trim() };
      const source = sourceOf(mapping, news[index])?.name.trim();
      const [message, part] = ASKS[kind](field, points[index], source);
      return {
        status: STATUS[kind === 'meaning' ? 'codes' : kind],
        message,
        ...goToRow(news, index, 'new', part),
      };
    }
  }
  const index = olds.findIndex((field) => isOpenOld(mapping, field));
  return index === -1
    ? null
    : {
        status: STATUS.old,
        message: `Nobody has decided on "${olds[index].name.trim()}". Does it move, or stay behind?`,
        ...goToRow(olds, index, 'old', 'why'),
      };
}

function firstGap(mapping) {
  if (mapping.news.length === 0) {
    return {
      status: STATUS.noNews,
      message: 'What does the new system need?',
      action: 'Add a new field',
      goTo: 'news',
    };
  }
  if (mapping.olds.length === 0) {
    return {
      status: STATUS.noOlds,
      message: 'What fields do you have now?',
      action: 'Add an old field',
      goTo: 'olds',
    };
  }
  return (
    firstField(mapping, STATUS.noName, noName) ??
    firstField(mapping, STATUS.twice, twice) ??
    firstField(mapping, STATUS.badLength, badLength) ??
    firstOpen(mapping)
  );
}

// R1.
export const mappingStatus = (mapping) =>
  firstGap(mapping)?.status ?? STATUS.ready;

// R3. What to do next: { message, action, goTo }, or null when it is Ready.
export function nextStep(mapping) {
  const gap = firstGap(mapping);
  if (!gap) return null;
  const { message, action, goTo } = gap;
  return { message, action, goTo };
}

const fieldWords = (count, word) =>
  `${word} ${count === 1 ? 'field' : 'fields'}`;

// R4.
export function counts(mapping) {
  const { news, olds } = mapping;
  return [
    { id: 'news', count: news.length, words: fieldWords(news.length, 'new') },
    { id: 'olds', count: olds.length, words: fieldWords(olds.length, 'old') },
    {
      id: 'open',
      count:
        news.filter((field) => openPoint(mapping, field)).length +
        olds.filter((field) => isOpenOld(mapping, field)).length,
      words: 'open',
    },
  ];
}

export const sheet = {
  key: 'mappings',
  item: 'mapping',
  items: 'mappings',
  untitled: 'Untitled mapping',
  column: 'mapping',
  example: 'Customers',
  fields: {},
  main: 'news',
  tables: {
    olds: {
      item: 'old field',
      items: 'old fields',
      limit: 200,
      parts: {
        name: { name: 'old field', limit: 80 },
        limit: {
          name: 'old length',
          label: 'length',
          limit: 10,
          isNumber: true,
        },
        codes: { name: 'old codes', label: 'codes', limit: 1000 },
        why: { name: 'left behind because', limit: 200 },
      },
    },
    news: {
      item: 'new field',
      items: 'new fields',
      limit: 200,
      parts: {
        name: { name: 'new field', limit: 80 },
        required: {
          name: 'required',
          choices: { yes: 'Yes', no: 'No' },
          start: 'no',
          also: { y: 'yes', n: 'no' },
        },
        limit: { name: 'length', limit: 10, isNumber: true },
        codes: { name: 'codes', limit: 1000 },
        from: { name: 'comes from', rowOf: 'olds' },
        rule: { name: 'rule', limit: 1000 },
      },
    },
  },
  ready: STATUS.ready,
  status: mappingStatus,
};
