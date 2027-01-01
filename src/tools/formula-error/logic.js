// The rules from specs/formula-error.md. facts.js looks at a formula, and causes.js has
// the likely causes. src/lib/sheet/ holds, saves, exports and imports the errors.
import { newId } from '../../lib/ids.js';
import { LIMITS } from '../../lib/formula/read.js';
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled, newRow } from '../../lib/sheet/work.js';
import { CAUSES, causesAreFor, causesOf, ERRORS } from './causes.js';
import { factsOf } from './facts.js';
import { examplesOf } from './rows.js';

// Names that a cause had before, for files and texts that still have them.
const OLD_NAMES = {
  "The value isn't in the first column of the range": 'first-column',
};

export const STATUS = {
  choose: 'Choose the error',
  paste: 'Paste the formula',
  check: 'Check the next cause',
  further: 'Look further',
  cause: 'Write down the cause',
  fix: 'Write down what fixed it',
  ready: 'Solved',
};

// As a file has them. The others are as the cell shows them.
const IN_FILES = { circular: 'circular reference', text: 'shows as text' };

const shape = {
  key: 'errors',
  item: 'error',
  items: 'errors',
  untitled: 'Untitled error',
  column: 'name',
  required: 'error',
  hasNoRow: true,
  example: 'Price is missing for new products',
  fields: {
    program: {
      name: 'for',
      choices: { excel: 'Excel', sheets: 'Google Sheets' },
      start: 'excel',
    },
    error: {
      name: 'error',
      choices: Object.fromEntries(
        Object.entries(ERRORS).map(([code, { shown }]) => [
          code,
          IN_FILES[code] ?? shown,
        ]),
      ),
    },
    cell: { name: 'in cell', limit: 20 },
    formula: { name: 'formula', limit: LIMITS.characters, isCode: true },
    cause: { name: 'the cause', limit: 300, isLast: true },
    fix: { name: 'what fixed it', limit: 300, isLast: true },
  },
  tables: {
    checks: {
      item: 'check',
      items: 'checks',
      limit: 20,
      parts: {
        cause: {
          name: 'checked',
          choices: CAUSES,
          also: OLD_NAMES,
          isNeeded: true,
        },
        result: {
          name: 'was it',
          choices: { no: 'No', yes: 'Yes' },
          isNeeded: true,
        },
        note: { name: 'what you saw', limit: 200 },
      },
    },
  },
};

// A file can have a cause twice. Then the one that was it counts.
export function answerTo({ checks }, id) {
  const own = checks.filter(({ cause }) => cause === id);
  return own.find(({ result }) => result === 'yes') ?? own[0];
}

// The likely causes, each with its answer: { result, note }, or without one.
export const causesFor = (item) =>
  causesOf(item).map((cause) => ({
    ...cause,
    answer: answerTo(item, cause.id),
  }));

// The line above the causes of an error that the chosen program doesn't show.
export function whichProgram(item) {
  const other = causesAreFor(item);
  return other && `So these are for ${shape.fields.program.choices[other]}.`;
}

// In a full list, an answer that fits nothing in this formula makes room for a new one.
// The first without a note goes first.
export function spareFor(item, id) {
  const { checks } = item;
  if (checks.length < shape.tables.checks.limit || answerTo(item, id))
    return null;
  const now = new Set(causesOf(item).map((one) => one.id));
  const old = checks.filter((one) => !now.has(one.cause));
  return old.find(({ note }) => !isFilled(note)) ?? old[0] ?? null;
}

// The item with another answer. result: 'yes', 'no', or '' to take it away.
export function answer(item, id, result, note) {
  const old = answerTo(item, id);
  const words = CAUSES[id];
  let { cause } = item;
  let checks = item.checks.filter((one) => one === old || one.cause !== id);
  // The tool's own words go with the answer that put them there.
  const isOurs = cause === words || OLD_NAMES[cause] === id;
  if (old?.result === 'yes' && result !== 'yes' && isOurs) cause = '';
  // Not when only the note changes: then the visitor emptied it.
  if (result === 'yes' && old?.result !== 'yes' && !isFilled(cause))
    cause = words;

  if (result === '') checks = checks.filter((one) => one !== old);
  else if (old)
    checks = checks.map((one) =>
      one === old ? { ...one, result, note } : one,
    );
  else {
    const spare = spareFor(item, id);
    checks = [
      ...checks.filter((one) => one !== spare),
      newRow(shape, 'checks', newId(), { cause: id, result, note }),
    ];
  }
  return { ...item, cause, checks };
}

const needsFormula = ({ error, formula }) =>
  error !== 'hashes' && !isFilled(formula);
const isFound = (item) =>
  causesFor(item).some(({ answer: own }) => own?.result === 'yes');
// The next cause to check, or undefined.
export const nextCause = (item) =>
  isFilled(item.cause) || isFound(item)
    ? undefined
    : causesFor(item).find(({ answer: own }) => !own);

// "Is it..." becomes "is it...", and A2, =LEN(A2) and TEXTSPLIT stay as they are.
const small = (words) =>
  words.replace(/^[A-Z](?=[a-z']* )/, (letter) => letter.toLowerCase());

const PIECES =
  'Calculate a part of the formula at a time, from the inside out, and write down what you find.';

// R1 and R3.
const rules = fromGaps(
  [
    {
      status: STATUS.choose,
      when: ({ error }) => !error,
      ask: 'Which error do you see in the cell?',
      action: 'Go to "What you see"',
      goTo: { part: 'error' },
    },
    {
      status: STATUS.paste,
      when: needsFormula,
      ask: 'Paste the formula of that cell. Then the causes fit this formula.',
      action: 'Go to "Formula"',
      goTo: { part: 'formula' },
    },
    {
      status: STATUS.check,
      when: (item) => Boolean(nextCause(item)),
      ask: (item) =>
        `Check first: ${small(nextCause(item).ask).replaceAll('`', '')}`,
      action: 'Go to that check',
      goTo(item) {
        const { id, marks } = nextCause(item);
        return { place: `cause-${id}`, marks };
      },
    },
    {
      status: STATUS.further,
      when: (item) => !isFilled(item.cause) && !isFound(item),
      ask: (item) =>
        causesOf(item).length > 0
          ? `None of these was it. ${PIECES}`
          : `The tool knows no cause that fits this formula. ${PIECES}`,
      action: 'Go to "The cause"',
      goTo: { part: 'cause' },
    },
    {
      status: STATUS.cause,
      when: ({ cause }) => !isFilled(cause),
      ask: 'You found it. Write it down in your own words, for the next person.',
      action: 'Go to "The cause"',
      goTo: { part: 'cause' },
    },
    {
      status: STATUS.fix,
      when: ({ fix }) => !isFilled(fix),
      ask: 'What did you change?',
      action: 'Go to "What fixed it"',
      goTo: { part: 'fix' },
    },
  ],
  { rowNames: {}, ready: STATUS.ready },
);
export const { nextStep } = rules;

// R4.
export function counts(item) {
  const causes = causesFor(item);
  const checked = causes.filter((one) => one.answer).length;
  return [
    countOf('causes', causes.length, 'cause'),
    countOf('checked', checked, 'checked', 'checked'),
  ];
}

const HIDES =
  'IFERROR hides every error, also the next one that nobody expects.';
// R11: what to do when the error is expected, only once there is a cause.
export function expected(item) {
  if (!isFilled(item.cause)) return null;
  if (item.error === 'na')
    return `If this error is expected, for example because some products aren't in the price list yet, IFNA can show something else. It hides only #N/A. ${HIDES}`;
  if (item.error !== 'div0') return null;
  const { divide, average } = examplesOf(item);
  if (!divide && !average) return null;
  return [
    divide && `If an empty cell is normal here, check for it: \`${divide}\`.`,
    average && `If no row is normal here, count first: \`${average}\`.`,
    HIDES,
  ]
    .filter(Boolean)
    .join(' ');
}

// R11: the line above the causes.
export const hides = ({ formula, program }) =>
  factsOf(formula, { program }).calls('IFERROR').length > 0
    ? 'IFERROR in this formula can hide the real error. Take it away while you look.'
    : null;

// R13: a file by hand can have a cause twice, and only one of them could show.
function refuse({ checks }) {
  const seen = new Set();
  const twice = checks.find(({ cause }) => seen.has(cause) || !seen.add(cause));
  return twice
    ? `"${CAUSES[twice.cause]}" is there twice. Keep one of them.`
    : null;
}

export const sheet = {
  ...shape,
  refuse,
  ready: STATUS.ready,
  status: rules.status,
  nothing: { words: 'Nothing checked yet.', when: () => true },
};
