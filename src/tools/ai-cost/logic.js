// The rules from specs/ai-cost.md. guesses.js and prices.js say what counts, and cost.js
// works it out. src/lib/sheet/ holds, saves, exports and imports the estimates.
import { fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled } from '../../lib/sheet/work.js';
import {
  isChecked,
  costOf,
  missingIn,
  plainAmount,
  showAmount,
} from './cost.js';
import { dayInWords, dayOfToday, daysBetween, isDay, TOO_OLD } from './days.js';
import {
  COLUMNS,
  GUESSES,
  highIn,
  isCounted,
  isOverZero,
  readNumber,
  readPercent,
  rowOf,
  WHATS,
  wrongIn,
} from './guesses.js';
import { cacheAbove, pricesOf } from './prices.js';
import { hasDecimalComma, newAmounts, shape } from './sheet.js';

export { isCounted, readNumber } from './guesses.js';

export const STATUS = {
  pay: 'Say how you pay',
  guesses: 'Fill in the guesses',
  order: 'Check low and high',
  prices: 'Type the prices',
  source: 'Say where the price is from',
  old: 'Look the price up again',
  check: 'Count the time to check',
  ready: 'Worked out',
};

export const newEstimate = (item, newId) => ({
  ...item,
  checked: '100',
  amounts: newAmounts(newId),
});

const isBadDay = ({ day }) =>
  isFilled(day) && (!isDay(day) || daysBetween(day, dayOfToday()) < -1);
export const isOld = ({ day }, today) =>
  isDay(day) && daysBetween(day, today) > TOO_OLD;

// ---- What is wrong with what was typed, in words, or '' ----

const noNumber = (typed) =>
  hasDecimalComma(typed)
    ? `"${typed.trim()}" has a comma where a point should be. Write ${typed.trim().replaceAll('.', '').replace(',', '.')}.`
    : `"${typed.trim()}" is no number. Write it like 1,500 or 1.5.`;
export function problemOf(typed, { isPercent, isWhole } = {}) {
  if (!isFilled(typed)) return '';
  const number = readNumber(typed);
  if (number === null)
    return /^-\s*[\d.,]+$/.test(typed.trim())
      ? "This can't be below 0."
      : noNumber(typed);
  if (isPercent && number > 100) return 'This is a percentage, from 0 to 100.';
  return isWhole && (number < 1 || !Number.isInteger(number))
    ? 'Steps are whole numbers, from 1 on.'
    : '';
}
// { part, words } for the first number of a guess that is wrong, or null.
export function problemOfGuess(item, what) {
  const row = rowOf(item, what);
  const kind = {
    isPercent: GUESSES[what].max === 100,
    isWhole: GUESSES[what].isWhole,
  };
  for (const part of COLUMNS) {
    const words = problemOf(row[part], kind);
    if (words) return { part, words };
  }
  const part = highIn(item, what);
  if (part === null) return null;
  return {
    part,
    words:
      part === 'low'
        ? 'Low is higher than likely.'
        : 'Likely is higher than high.',
  };
}
export const problemOfDay = (item) => {
  if (!isBadDay(item)) return '';
  const typed = item.day.trim();
  return isDay(typed)
    ? `${typed} is still to come. On which day did you find it?`
    : `"${typed}" is no day. Write it like 2027-01-02.`;
};

// ---- R1 and R3 ----

const ASKS = {
  people: 'How many people will use it? A guess is fine.',
  uses: 'How often does one person use it in a month?',
  in: 'How long is what goes in, the question and the material together?',
  out: 'How long is what comes out? Count what the model thinks too.',
  instructions:
    'How long are the instructions that are sent each time? None? Type 0.',
  per100: 'How many tokens are 100 words in your language?',
  cached: "How much of what goes in comes from the cache? Don't know? Type 0.",
  again: 'How many of the uses are done once more, in percent? None? Type 0.',
  steps: 'How many steps does one use have?',
  added: 'How much is added with each step?',
  minutes:
    'How many minutes does somebody need to check one answer? If nobody does, type 0.',
};
const PRICES = {
  priceIn: [
    'What does a million tokens that go in cost? Look at the price page of the maker.',
    'Going in',
  ],
  priceOut: ['What does a million tokens that come out cost?', 'Coming out'],
  priceCached: [
    'What does a million tokens from the cache cost?',
    'Read from a cache',
  ],
  priceWrite: [
    'What does it cost to write a million tokens to the cache?',
    'Written to a cache',
  ],
  pricePerson: [
    'What does one person cost in a month?',
    'Price for one person in a month',
  ],
};
const goToGuess = (item, what, part) => ({
  action: `Go to "${GUESSES[what].name}"`,
  goTo: { row: rowOf(item, what).id, part },
});
const goToField = (part, label) => ({
  action: `Go to "${label}"`,
  goTo: { part },
});

// The first guess that has no right number, or the answer about steps before the two that
// wait for it.
function missingGuess(item) {
  const counted = WHATS.filter(
    (what) => what !== 'minutes' && isCounted(item, what),
  );
  const what = counted.find((one) => wrongIn(item, one));
  const waits = item.pay === 'tokens' && item.several === '';
  if (what)
    return {
      ask: ASKS[what],
      ...goToGuess(item, what, wrongIn(item, what)),
    };
  return waits
    ? {
        ask: 'Does one use have several steps?',
        ...goToField('several', 'Does one use have several steps?'),
      }
    : null;
}
function wrongOrder(item) {
  const what = WHATS.find(
    (one) => isCounted(item, one) && highIn(item, one) !== null,
  );
  if (!what) return null;
  const part = highIn(item, what);
  const words =
    part === 'low' ? 'low is higher than likely' : 'likely is higher than high';
  return {
    ask: `For "${GUESSES[what].name}", ${words}.`,
    ...goToGuess(item, what, part),
  };
}
function missingPrice(item) {
  const part = pricesOf(item).find((one) => readNumber(item[one]) === null);
  if (part) {
    const [ask, label] = PRICES[part];
    return { ask, ...goToField(part, label) };
  }
  const above = cacheAbove(item);
  if (above)
    return {
      ask: `The price from the cache is higher than ${above === 'priceIn' ? 'going in' : 'writing to it'}. Is that right?`,
      ...goToField('priceCached', 'Read from a cache'),
    };
  return isFilled(item.currency)
    ? null
    : {
        ask: 'Which currency are these prices in?',
        ...goToField('currency', 'Currency'),
      };
}
const FOUND = goToField('source', 'Found at');
function missingSource(item) {
  if (isBadDay(item))
    return { ask: problemOfDay(item), ...goToField('day', 'On') };
  return isFilled(item.source) && isFilled(item.day)
    ? null
    : {
        ask: 'Where did you find this price, and when?',
        ...(isFilled(item.source) ? goToField('day', 'On') : FOUND),
      };
}
function oldPrice(item) {
  const today = dayOfToday();
  if (!isOld(item, today) || isFilled(item.keep)) return null;
  return {
    ask: `This price is from ${dayInWords(item.day, today)}, ${daysBetween(item.day, today)} days ago. Is it still the same?`,
    ...FOUND,
  };
}
function missingCheck(item) {
  const wrong = wrongIn(item, 'minutes');
  if (wrong) return { ask: ASKS.minutes, ...goToGuess(item, 'minutes', wrong) };
  if (!isOverZero(item, 'minutes')) return null;
  if (readNumber(item.hour) === null)
    return {
      ask: 'What does an hour of the person who checks cost?',
      ...goToField('hour', 'Cost of an hour'),
    };
  return readPercent(item.checked) === null
    ? {
        ask: 'How many of the answers does somebody check, in percent?',
        ...goToField('checked', 'Answers that somebody checks'),
      }
    : null;
}

const gap = (status, find) => ({
  status,
  when: (item) => find(item) !== null,
  ask: (item) => find(item).ask,
  action: (item) => find(item).action,
  goTo: (item) => find(item).goTo,
});
const rules = fromGaps(
  [
    gap(STATUS.pay, ({ pay }) =>
      pay === ''
        ? {
            ask: 'Do you pay for what goes in and out, or for each person and month?',
            ...goToField('pay', 'How do you pay?'),
          }
        : null,
    ),
    gap(STATUS.guesses, missingGuess),
    gap(STATUS.order, wrongOrder),
    gap(STATUS.prices, missingPrice),
    gap(STATUS.source, missingSource),
    gap(STATUS.old, oldPrice),
    gap(STATUS.check, missingCheck),
  ],
  { rowNames: {}, ready: STATUS.ready },
);
export const { nextStep } = rules;

// R4. From 100 on, the digits after the point only make it harder to read.
// From a billion on, it has no room there.
const BILLION = 1e9;
const inBar = (number) => {
  const whole = Math.round(number);
  if (whole < 100) return plainAmount(number);
  if (whole >= 1e6 * BILLION) return 'more than a million billion';
  return whole >= BILLION
    ? whole.toLocaleString('en-US', {
        notation: 'compact',
        compactDisplay: 'long',
        maximumSignificantDigits: 4,
      })
    : whole.toLocaleString('en-US');
};
export function counts(item) {
  const cost = costOf(item);
  if (!cost)
    return [
      { id: 'missing', count: missingIn(item).length, words: 'to fill in' },
    ];
  const currency = item.currency.trim();
  return [
    {
      id: 'likely',
      count: `${currency} ${inBar(cost.likely.month)}`,
      words: `a month, likely, ${isChecked(item) ? 'with the time to check' : 'and nobody checks'}`,
    },
    {
      id: 'range',
      count: `${currency} ${inBar(cost.low.month)}`,
      words: `to ${inBar(cost.high.month)}`,
    },
  ];
}

const shownOf = (get) => (item) => {
  const cost = costOf(item);
  if (!cost) return '';
  const number = get(cost.likely);
  return number === null ? '' : showAmount(number, item.currency);
};
const rangeOf = (get) => (item) => {
  const cost = costOf(item);
  return cost
    ? `${showAmount(get(cost.low), item.currency)} to ${showAmount(get(cost.high), item.currency)}`
    : '';
};
const costs = {
  'cost of one use': shownOf(({ use }) => use),
  'cost of the AI in a month': shownOf(({ ai }) => ai),
  'cost of the time to check': shownOf(({ checking }) => checking),
  'cost of a month': shownOf(({ month }) => month),
};
// The sums under the table of the Markdown.
const results = {
  'Cost of the AI in a month, likely': shownOf(({ ai }) => ai),
  'Time to check, likely': shownOf(({ checking }) => checking),
  Together: shownOf(({ month }) => month),
  'A month, from low to high': rangeOf(({ month }) => month),
  'A year, likely': shownOf(({ year }) => year),
  'A year, from low to high': rangeOf(({ year }) => year),
};

export const sheet = {
  ...shape,
  status: rules.status,
  csv: { worked: { fields: costs } },
  text: { worked: { results } },
};
