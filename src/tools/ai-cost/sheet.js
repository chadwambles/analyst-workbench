// What an estimate holds, and how files have it. logic.js adds what is asked about it.
import { isFilled } from '../../lib/sheet/work.js';
import { GUESSES, isAsNew, isCounted, WHATS } from './guesses.js';

const text = (name, limit, more) => ({ name, limit, ...more });
const amount = (name) => text(name, 13, { isNumber: true });

const FIELDS = {
  what: text('what it is for', 400),
  pay: {
    name: 'how you pay',
    choices: {
      tokens: 'For what goes in and out',
      person: 'For each person and month',
    },
    start: '',
  },
  unit: {
    name: 'counted in',
    column: 'words or tokens',
    choices: { words: 'Words', tokens: 'Tokens' },
    start: 'words',
  },
  several: {
    name: 'several steps',
    choices: { no: 'No', yes: 'Yes' },
    start: '',
  },
  currency: text('currency', 3),
  priceIn: amount('price in'),
  priceOut: amount('price out'),
  priceCached: amount('price from the cache'),
  priceWrite: amount('price to write to the cache'),
  pricePerson: amount('price for each person'),
  source: text('found at', 300),
  day: text('on', 10),
  keep: text('why the price is fine', 200),
  hour: amount('cost of an hour'),
  // A new estimate starts with 100, see newEstimate. An empty one in a file stays empty.
  checked: text('answers that are checked', 5, { isNumber: true }),
};
const NUMBERS = [
  'priceIn',
  'priceOut',
  'priceCached',
  'priceWrite',
  'pricePerson',
  'hour',
  'checked',
];

export const newAmounts = (makeId) =>
  WHATS.map((what) => ({
    id: makeId(),
    what,
    low: '',
    likely: '',
    high: '',
    from: '',
    ...GUESSES[what].starts,
  }));

// A guess that doesn't count is only in a file when the visitor wrote in it.
const forFiles = (item) => ({
  ...item,
  amounts: item.amounts.filter(
    ({ what }) => isCounted(item, what) || !isAsNew(item, what),
  ),
});
// The 11 guesses in their order. One that the file doesn't have is as in a new estimate.
function settle(item) {
  const twice = WHATS.find(
    (what) => item.amounts.filter((row) => row.what === what).length > 1,
  );
  if (twice)
    return { problem: `"${GUESSES[twice].name}" is in it more than once.` };
  let nr = 0;
  const made = newAmounts(() => `${item.id}-${(nr += 1)}`);
  return {
    ...item,
    amounts: made.map(
      (row) => item.amounts.find(({ what }) => what === row.what) ?? row,
    ),
  };
}

const COMMA = /^\d[\d.]*,\d+$/;
const GROUPS = /^[1-9]\d{0,2}(,\d{3})+$/;
export const hasDecimalComma = (typed) =>
  COMMA.test(typed.trim()) && !GROUPS.test(typed.trim());
// The numbers with a comma where a point should be, for the preview of an import.
function about(item) {
  const found = [
    ...NUMBERS.map((part) => [FIELDS[part].name, item[part]]),
    ...item.amounts.flatMap(({ what, low, likely, high }) =>
      [low, likely, high].map((typed) => [GUESSES[what].name, typed]),
    ),
  ].filter(([, typed]) => hasDecimalComma(typed));
  return found
    .map(
      ([name, typed]) =>
        `"${typed.trim()}" under "${name[0].toUpperCase()}${name.slice(1)}" has a comma where a point should be.`,
    )
    .join(' ');
}

export const shape = {
  key: 'estimates',
  item: 'estimate',
  items: 'estimates',
  untitled: 'Untitled estimate',
  ready: 'Worked out',
  column: 'estimate',
  hasNoRow: true,
  example: 'Returns helper',
  nothing: {
    words: 'No guesses yet.',
    when: ({ amounts }) => amounts.every(({ likely }) => !isFilled(likely)),
  },
  fields: FIELDS,
  tables: {
    amounts: {
      item: 'guess',
      items: 'guesses',
      // For the preview of an import: those that the visitor filled in.
      isCounted: ({ what, low, likely, high, from }) => {
        const { starts } = GUESSES[what];
        return (
          isFilled(likely) &&
          !(
            starts?.low === low &&
            starts.likely === likely &&
            starts.high === high &&
            !isFilled(from)
          )
        );
      },
      limit: WHATS.length,
      parts: {
        what: {
          name: 'guess',
          choices: Object.fromEntries(
            WHATS.map((what) => [what, GUESSES[what].name]),
          ),
          start: '',
          isNeeded: true,
        },
        low: amount('low'),
        likely: amount('likely'),
        high: amount('high'),
        from: text('where it comes from', 200),
      },
    },
  },
  forFiles,
  settle,
  about,
};
