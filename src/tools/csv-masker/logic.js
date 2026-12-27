// The rules from specs/csv-masker.md. file.js takes in the file, look.js says what
// looks private, mask.js and lessExact.js make the copy and check it, copy.js and
// note.js write what leaves the page. src/lib/sheet/ holds, saves, exports and
// imports the plans, and none of them holds a value from a file.
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled } from '../../lib/sheet/work.js';
import { inQuotes } from '../../lib/words.js';
import { isOutOfDate, numberOf, withCode } from './mask.js';
import { shape } from './sheet.js';

export const STATUS = {
  none: 'Open a file',
  noName: 'Name every column',
  double: 'Remove a duplicate column',
  noUse: 'Choose for every column',
  private: 'Look at a column',
  toCheck: 'Check the copy',
  hidden: 'Look at the matches',
  unique: 'Look at the rows that stand out',
  ready: 'Ready',
};
export const OPEN = 'Open a CSV file';
export const WHY_UNIQUE = 'Why these rows can be shared';

const LOOKS = {
  name: 'names',
  email: 'email addresses',
  phone: 'phone numbers',
  address: 'addresses',
  id: 'IDs',
  card: 'card numbers',
  birth: 'birth dates',
  text: 'text that people typed',
};
export const looksLike = ({ found }, name) =>
  `${name} looks like it holds ${LOOKS[found]}.`;

// R10.
const FINE = { birth: 'year', address: 'start' };
const showsTooMuch = ({ found, use }) =>
  found !== '' && use !== '' && !['mask', 'remove', FINE[found]].includes(use);

const isSameName = (a, b) => a.name.trim() === b.name.trim();
const firstLike = (rows, row) => rows.findIndex((one) => isSameName(one, row));
const withoutUse = ({ columns }) => columns.filter(({ use }) => use === '');
const inWords = (count) => count.toLocaleString('en-US');

// R1 and R3.
const GAPS = [
  {
    status: STATUS.none,
    when: ({ columns }) => columns.length === 0,
    ask: 'Which file do you want to share? Open it here. It stays on this device, and its rows are never saved.',
    action: OPEN,
    goTo: { press: OPEN },
  },
  {
    status: STATUS.noName,
    table: 'columns',
    when: ({ name }) => !isFilled(name),
    ask: (row, number) =>
      `Column ${number} has no name. Fill in its heading, or delete it.`,
    part: 'name',
  },
  {
    status: STATUS.double,
    table: 'columns',
    when: (row, index, rows) => firstLike(rows, row) < index,
    ask: (row, number, { columns }) =>
      `Column ${number}, ${inQuotes(row.name)}, is the same as column ${firstLike(columns, row) + 1}. Delete one of them.`,
    part: 'name',
  },
  {
    status: STATUS.noUse,
    table: 'columns',
    when: ({ use }) => use === '',
    ask: ({ name }, number, plan) => {
      const { length } = withoutUse(plan);
      const first =
        length === 1
          ? '1 column still needs a choice:'
          : `${length} columns still need a choice. The first is`;
      return `${first} ${inQuotes(name)}. Would it help someone find out who a row is about? If so, mask it, remove it or make it less exact.`;
    },
    part: 'use',
  },
  {
    status: STATUS.private,
    table: 'columns',
    when: (row) => showsTooMuch(row) && !isFilled(row.why),
    ask: (row) =>
      `${looksLike(row, inQuotes(row.name))} Mask it, remove it, or say why it can stay.`,
    part: 'use',
  },
  {
    status: STATUS.toCheck,
    when: (plan) => isFilled(plan.file) && isOutOfDate(plan),
    ask: 'Every column has a choice. Now check what the copy still gives away.',
    action: STATUS.toCheck,
    goTo: { press: STATUS.toCheck },
  },
  {
    // Never closed by a reason: each match needs an answer of its own.
    status: STATUS.hidden,
    table: 'columns',
    when: ({ use, hidden }) => use !== 'remove' && numberOf(hidden) > 0,
    ask: ({ name, use, hidden }) => {
      // Of a masked column only the heading can show something.
      if (use === 'mask') {
        return `The heading ${inQuotes(name)} may show something that you hide. Look at the match. Then remove the column, or say that it's a coincidence.`;
      }
      const count = numberOf(hidden);
      return `In ${inQuotes(name)}, ${inWords(count)} ${count === 1 ? 'row' : 'rows'} may still show something that you hide. Look at each match. Then mask or remove ${inQuotes(name)}, or say that it's a coincidence.`;
    },
    action: STATUS.hidden,
    goTo: { part: 'matches' },
  },
  {
    status: STATUS.unique,
    when: ({ unique, whyUnique }) =>
      numberOf(unique) > 0 && !isFilled(whyUnique),
    ask: ({ unique }) => {
      const count = numberOf(unique);
      const [first, last] =
        count === 1 ? ['row has', 'this row'] : ['rows have', 'these rows'];
      return `${inWords(count)} ${first} a mix of kept values that no other row has. Someone who knows a few facts could find a person that way. Make a column less exact, or say why ${last} can be shared.`;
    },
    action: `Go to "${WHY_UNIQUE}"`,
    goTo: { part: 'whyUnique' },
  },
];

const rules = fromGaps(GAPS, {
  rowNames: { columns: 'column' },
  ready: STATUS.ready,
});
export const { nextStep } = rules;

// R4.
export const counts = (plan) => {
  const unique = numberOf(plan.unique) ?? 0;
  return [
    countOf('columns', plan.columns.length, 'column'),
    countOf(
      'open',
      withoutUse(plan).length,
      'without a choice',
      'without a choice',
    ),
    countOf('unique', unique, 'stands out', 'stand out'),
  ];
};

// R9. Only for what looks private. The rest is for the visitor to choose.
const SUGGESTED = { birth: 'year', text: 'remove' };
const isSuggested = ({ use, found }) => use === '' && found !== '';
export const hasSuggestions = ({ columns }) => columns.some(isSuggested);
export const withSuggestions = (plan) => ({
  ...plan,
  columns: plan.columns.map((row) =>
    isSuggested(row) ? { ...row, use: SUGGESTED[row.found] ?? 'mask' } : row,
  ),
});

export const sheet = {
  ...shape,
  settle: withCode,
  ready: STATUS.ready,
  status: rules.status,
};
