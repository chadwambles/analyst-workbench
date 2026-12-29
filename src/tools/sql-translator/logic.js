// The rules from specs/sql-translator.md. explain.js says what a query does, with
// say.js for its values, easy.js for what is easy to miss and names.js for names.
// src/lib/sheet/ holds, saves, exports and imports the translations.
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled } from '../../lib/sheet/work.js';
import { toText } from '../../lib/sql/lines.js';
import { explain } from './explain.js';
import { keeper } from './kept.js';
import {
  ALSO_READY,
  countsOfWords,
  isWords,
  MORE_STATUS,
  moreGaps,
  statusOfWords,
} from './rules.previews.js';
import { shape } from './sheet.js';

export const STATUS = {
  empty: 'Paste a query',
  open: "Find what isn't closed",
  notSql: 'Check that it is SQL',
  stop: 'Stop before you run it',
  unread: 'Read one part yourself',
  explained: 'Explained',
  ...MORE_STATUS,
};

const keep = keeper();
export function explanationOf({ lines, database }) {
  const text = toText(lines);
  return keep(`${database} ${text}`, () => explain(text, database));
}

const hasNoWords = ({ lines }) => !lines.some(({ text }) => isFilled(text));

const askOpen = ({ what, line }) =>
  what === 'parenthesis'
    ? `The parenthesis on line ${line} is never closed, so nothing can be explained yet.`
    : `The ${what} on line ${line} is never closed, so nothing after it can be explained.${
        what === 'quote' && line > 1 ? ' It may start on an earlier line.' : ''
      }`;

const unreadIn = (item) =>
  explanationOf(item).statements.flatMap(({ unread }) => unread);
const dangersIn = (item) =>
  explanationOf(item).statements.flatMap(({ danger }) => danger ?? []);

const askClosed = (line) =>
  `Line ${line} closes a parenthesis that was never opened, so nothing can be explained yet. Is a part of the query missing?`;

// A gap about a line of the query. find(item): what it is about, or undefined.
const gap = (status, find, lineOf, ask) => ({
  status,
  when: (item) => !isWords(item) && find(item) !== undefined,
  ask: (item) => ask(find(item), item),
  action: (item) => `Go to line ${lineOf(find(item))}`,
  goTo: (item) => ({ line: lineOf(find(item)), part: 'query' }),
});

// R1 and R3.
const rules = fromGaps(
  [
    {
      status: STATUS.empty,
      when: (item) => !isWords(item) && hasNoWords(item),
      ask: "Paste the query you want in plain words. It's never run.",
      action: 'Go to "Query"',
      goTo: { part: 'query' },
    },
    gap(
      STATUS.open,
      (item) => explanationOf(item).open[0],
      ({ line }) => line,
      askOpen,
    ),
    gap(
      STATUS.open,
      (item) => explanationOf(item).closed[0],
      (line) => line,
      askClosed,
    ),
    gap(
      STATUS.notSql,
      (item) => (explanationOf(item).isSql ? undefined : 1),
      () => 1,
      (_, item) =>
        /\b(?:select|insert|update|delete)\b/i.test(toText(item.lines))
          ? "This doesn't start like SQL. Take out what is in front of the query."
          : "This doesn't look like SQL. There is no SELECT, INSERT, UPDATE or DELETE in it.",
    ),
    gap(
      STATUS.stop,
      (item) => dangersIn(item)[0],
      ({ from }) => from,
      ({ text }) => text.replace(/\.$/, ', because there is no WHERE.'),
    ),
    gap(
      STATUS.unread,
      (item) => unreadIn(item)[0],
      ({ from }) => from,
      ({ quote, from }) =>
        `I can't explain "${quote}" on line ${from}. Read that part yourself.`,
    ),
    ...moreGaps,
  ],
  { rowNames: { tables: 'table', columns: 'column' }, ready: STATUS.explained },
);
export const { nextStep } = rules;
// Both say that nothing is missing.
const statusOf = (item) => {
  const status = rules.status(item);
  return status === STATUS.explained && isWords(item)
    ? statusOfWords(status)
    : status;
};

// R4.
export const counts = (item) =>
  isWords(item) ? countsOfWords(item) : countsOfSql(item);
const countsOfSql = (item) => [
  countOf('lines', item.lines.length, 'line'),
  countOf('unread', unreadIn(item).length, 'not explained', 'not explained'),
];

// R9, as text for a message.
export function explanationText(item) {
  const { statements } = explanationOf(item);
  const steps = (list, depth) =>
    list.flatMap(({ text, inside }, index) => [
      `${'   '.repeat(depth)}${index + 1}. ${text}`,
      ...steps(inside, depth + 1),
    ]);
  const parts = statements.map((one, index) =>
    [
      statements.length > 1 && `Statement ${index + 1}`,
      one.danger?.text,
      one.sentence?.text ?? one.sentenceWhy,
      one.row?.text ?? (one.rowWhy !== one.sentenceWhy && one.rowWhy),
      `Step by step:\n${steps(one.steps, 0).join('\n')}`,
      one.easy.length > 0 &&
        `Easy to miss:\n${one.easy.map(({ text }) => `- ${text}`).join('\n')}`,
    ]
      .filter(Boolean)
      .join('\n\n'),
  );
  return parts.join('\n\n');
}

export const sheet = {
  ...shape,
  ready: STATUS.explained,
  alsoReady: ALSO_READY,
  status: statusOf,
  nothing: {
    words: 'Nothing to translate yet.',
    when: (item) =>
      Object.keys(shape.tables).every((table) => item[table].length === 0) &&
      !isFilled(item.question ?? ''),
  },
  worked: {
    isOnlyInCsv: true,
    fields: {
      explained: (item) =>
        explanationOf(item)
          .statements.flatMap(({ sentence }) => sentence?.text ?? [])
          .join(' '),
    },
  },
};
