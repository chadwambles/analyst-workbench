// The rules from specs/query-checker.md. read.js cuts a query into words, check.js
// finds the traps and traps.js says what they are. src/lib/sheet/ holds, saves,
// exports and imports the queries.
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled } from '../../lib/sheet/work.js';
import { findingsOf, openOf } from './check.js';
import { shape } from './sheet.js';
import { DELETED } from './traps.js';

export const STATUS = {
  empty: 'Paste a query',
  open: "Find what isn't closed",
  notSql: 'Check that it is SQL',
  stop: 'Stop before you run it',
  look: 'Look at what was found',
  ready: 'Nothing left to look at',
};

// "A date range" in a sentence, but "NOT IN" stays as it is.
const inSentence = (name) =>
  /^[A-Z](?:[a-z]| [a-z])/.test(name)
    ? name[0].toLowerCase() + name.slice(1)
    : name;

const OPEN = ['open', 'closed'];
const askOpen = ({ id, line, what }) => {
  if (id === 'closed') {
    return `Line ${line} closes a parenthesis that was never opened. Is a part of the query missing?`;
  }
  return what === 'parenthesis'
    ? `The parenthesis on line ${line} is never closed. Is a part of the query missing?`
    : `The ${what} on line ${line} is never closed, so nothing after it was checked.`;
};

// A gap about the first finding of these without a reason.
const gap = (status, isMine, ask) => {
  const first = (query) => openOf(query).find(isMine);
  return {
    status,
    when: (query) => first(query) !== undefined,
    ask: (query) => ask(first(query)),
    action: (query) => `Go to line ${first(query).line}`,
    goTo: (query) => ({
      row: query.lines[first(query).line - 1].id,
      part: 'why',
    }),
  };
};

// R1 and R3.
const rules = fromGaps(
  [
    {
      status: STATUS.empty,
      when: ({ lines }) => !lines.some(({ text }) => isFilled(text)),
      ask: "Paste the query you want to check. It's never run.",
      action: 'Go to "Query"',
      goTo: { part: 'query' },
    },
    gap(STATUS.open, ({ id }) => OPEN.includes(id), askOpen),
    gap(
      STATUS.notSql,
      ({ id }) => id === 'nosql',
      () =>
        "This doesn't look like SQL. There is no SELECT, INSERT, UPDATE or DELETE in it. Paste the whole query, or say why it's fine.",
    ),
    gap(
      STATUS.stop,
      ({ id }) => id === 'nowhere',
      ({ line, name }) =>
        `Line ${line} can ${name === DELETED.name ? 'delete' : 'change'} every row in the table, because there is no WHERE. Add one, or say why it's fine.`,
    ),
    gap(
      STATUS.look,
      () => true,
      ({ line, name }) =>
        `Line ${line}: ${inSentence(name)}. Fix it, or say why it's fine.`,
    ),
  ],
  { rowNames: {}, ready: STATUS.ready },
);
export const { nextStep } = rules;

// R4.
export const counts = (query) => {
  const open = openOf(query).length;
  return [
    countOf('lines', query.lines.length, 'line'),
    countOf('open', open, 'to look at', 'to look at'),
    countOf('kept', findingsOf(query).length - open, 'kept', 'kept'),
  ];
};

export const sheet = {
  ...shape,
  ready: STATUS.ready,
  status: rules.status,
  worked: {
    rows: {
      lines: {
        found: (query, row) =>
          findingsOf(query)
            .filter(({ line }) => query.lines[line - 1] === row)
            .map(({ name }) => name)
            .join('; '),
      },
    },
  },
};
