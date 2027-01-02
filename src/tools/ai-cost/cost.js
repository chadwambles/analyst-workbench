// What an AI costs, from R9 and R10 in specs/ai-cost.md. Nothing is rounded here.
import { isFilled } from '../../lib/sheet/work.js';
import {
  COLUMNS,
  highIn,
  isCounted,
  isOverZero,
  numbersOf,
  readNumber,
  readPercent,
  WHATS,
  wrongIn,
} from './guesses.js';
import { cacheAbove, pricesOf, priceOfNew } from './prices.js';

// Each thing that is missing, in any order.
export function missingIn(item) {
  const hasSteps = item.pay !== 'tokens' || item.several !== '';
  return [
    ...(item.pay === '' ? ['pay'] : []),
    ...(hasSteps ? [] : ['several']),
    ...WHATS.filter(
      (what) =>
        isCounted(item, what) &&
        (wrongIn(item, what) || highIn(item, what) !== null),
    ),
    ...pricesOf(item).filter((part) => readNumber(item[part]) === null),
    ...(cacheAbove(item) ? ['cache'] : []),
    ...(item.pay !== '' && !isFilled(item.currency) ? ['currency'] : []),
    ...(isOverZero(item, 'minutes')
      ? [
          ...(readNumber(item.hour) === null ? ['hour'] : []),
          ...(readPercent(item.checked) === null ? ['checked'] : []),
        ]
      : []),
  ];
}

// The tokens of one use. With steps, each one sends everything before it again.
function tokensOf(item, get) {
  const perWord = item.unit === 'words' ? get('per100') / 100 : 1;
  const [asked, answer, instructions, added] = [
    'in',
    'out',
    'instructions',
    'added',
  ].map((what) => get(what) * perWord);
  const steps = item.several === 'yes' ? get('steps') : 1;
  const again = item.several === 'yes' ? answer + added : 0;
  const before = (again * steps * (steps - 1)) / 2;
  return {
    asked,
    steps,
    before: again * (steps - 1),
    tokensIn: steps * (instructions + asked) + before,
    tokensOut: steps * answer,
  };
}
function oneUse(item, get, cached) {
  const { tokensIn, tokensOut } = tokensOf(item, get);
  const use =
    (tokensIn * (1 - cached) * priceOfNew(item) +
      tokensIn * cached * (readNumber(item.priceCached) ?? 0) +
      tokensOut * readNumber(item.priceOut)) /
    1e6;
  return { tokensIn, tokensOut, use };
}
// get: the number of a guess. cached: that share, which is the other way round in low
// and high.
function work(item, get, cached) {
  const isForTokens = item.pay === 'tokens';
  const one = isForTokens
    ? oneUse(item, get, cached / 100)
    : { tokensIn: null, tokensOut: null, use: null };
  const ai = isForTokens
    ? get('people') * get('uses') * (1 + get('again') / 100) * one.use
    : get('people') * readNumber(item.pricePerson);
  const minutes = get('minutes');
  const checking =
    minutes === 0
      ? 0
      : (((get('people') * get('uses') * readPercent(item.checked)) / 100) *
          minutes *
          readNumber(item.hour)) /
        60;
  const month = ai + checking;
  return { ...one, ai, checking, month, year: month * 12 };
}

const likelyOf = (item) => {
  const numbers = Object.fromEntries(
    WHATS.map((what) => [what, numbersOf(item, what).likely]),
  );
  return (what) => numbers[what];
};

// { low, likely, high }, or null.
export function costOf(item) {
  if (missingIn(item).length > 0) return null;
  const numbers = Object.fromEntries(
    WHATS.map((what) => [what, numbersOf(item, what)]),
  );
  const shares = { low: 'high', likely: 'likely', high: 'low' };
  return Object.fromEntries(
    COLUMNS.map((column) => [
      column,
      work(
        item,
        (what) => numbers[what][column],
        numbers.cached[shares[column]],
      ),
    ]),
  );
}

// Somebody checks, also when an hour costs nothing.
export const isChecked = (item) =>
  isOverZero(item, 'minutes') && readPercent(item.checked) > 0;

const isForTokens = (item) =>
  item.pay === 'tokens' && missingIn(item).length === 0;

export function mostFromCache(item) {
  if (!isForTokens(item)) return null;
  const { asked, before, tokensIn } = tokensOf(item, likelyOf(item));
  return tokensIn === 0 ? 0 : (tokensIn - asked - before) / tokensIn;
}
export function stepsFactor(item) {
  if (!isForTokens(item) || item.several !== 'yes') return null;
  const get = likelyOf(item);
  const cached = get('cached') / 100;
  const single = oneUse({ ...item, several: 'no' }, get, cached).use;
  return single === 0
    ? null
    : oneUse(item, get, cached).use / (get('steps') * single);
}

const monthWith = (item, change) => {
  const likely = likelyOf(item);
  const get = (what) => change[what] ?? likely(what);
  return work(item, get, get('cached')).month;
};
const hasRange = (item, what) => {
  const { low, high } = numbersOf(item, what);
  return low !== high;
};
// { ranged, all }: how many of the guesses that aren't 0 have a low and a high.
export function rangesOf(item) {
  const counted = WHATS.filter(
    (what) => isCounted(item, what) && isOverZero(item, what),
  );
  return {
    ranged: counted.filter((what) => hasRange(item, what)).length,
    all: counted.length,
  };
}
export function whatMatters(item) {
  if (missingIn(item).length > 0) return [];
  return WHATS.filter((what) => isCounted(item, what) && hasRange(item, what))
    .map((what) => {
      const { low, high } = numbersOf(item, what);
      return {
        what,
        low: monthWith(item, { [what]: low }),
        high: monthWith(item, { [what]: high }),
      };
    })
    .filter(({ low, high }) => plainAmount(low) !== plainAmount(high))
    .sort((a, b) => Math.abs(b.high - b.low) - Math.abs(a.high - a.low));
}
export const twiceAsMany = (item) =>
  missingIn(item).length > 0
    ? null
    : monthWith(item, { people: 2 * likelyOf(item)('people') });

const inEnglish = (number, options) => number.toLocaleString('en-US', options);
// Two digits after the point, or the first two that aren't zero.
export function plainAmount(exact) {
  // An exact half, such as 1.995, can be a little less after a few sums.
  const number = Number(exact.toPrecision(14));
  const short = Number(number.toPrecision(2));
  return number === 0 || short >= 0.01
    ? inEnglish(number, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : inEnglish(short, { maximumFractionDigits: 20 });
}
export const showAmount = (number, currency) =>
  `${currency.trim()} ${plainAmount(number)}`;

// ---- How this was worked out ----

// As many digits as somebody needs to do the next sum, and still have the right cents.
const shown = (number) => {
  const before = Math.trunc(Math.abs(number)).toLocaleString('en-US', {
    useGrouping: false,
  }).length;
  const digits = Math.min(Math.max(10, before + 6), 15);
  return inEnglish(Number(number.toPrecision(digits)), {
    maximumFractionDigits: 20,
  });
};

function sumsOfUse(item, get) {
  const { tokensIn, tokensOut, steps } = tokensOf(item, get);
  const isSteps = item.several === 'yes';
  const number = (what) => shown(get(what));
  const toTokens = item.unit === 'words' ? ` × ${number('per100')} ÷ 100` : '';
  const each = `(${number('instructions')} + ${number('in')})`;
  const goesIn = isSteps
    ? `${shown(steps)} × ${each} + (${number('out')} + ${number('added')}) × ${shown(steps)} × ${shown(steps - 1)} ÷ 2`
    : each;
  const comesOut = isSteps
    ? `${shown(steps)} × ${number('out')}`
    : number('out');
  const cached = get('cached');
  const price = (part) => shown(readNumber(item[part]));
  const paidIn =
    cached === 0
      ? `${shown(tokensIn)} × ${shown(priceOfNew(item))}`
      : `${shown(tokensIn)} × (1 − ${shown(cached)} ÷ 100) × ${shown(priceOfNew(item))} + ${shown(tokensIn)} × ${shown(cached)} ÷ 100 × ${price('priceCached')}`;
  const { use } = oneUse(item, get, cached / 100);
  return {
    use,
    sums: [
      {
        words: 'Tokens that go in, for one use',
        sum: toTokens ? `(${goesIn})${toTokens}` : goesIn,
        result: shown(tokensIn),
      },
      {
        words: 'Tokens that come out, for one use',
        sum: `${comesOut}${toTokens}`,
        result: shown(tokensOut),
      },
      {
        words: 'One use',
        sum: `(${paidIn} + ${shown(tokensOut)} × ${price('priceOut')}) ÷ 1,000,000`,
        result: shown(use),
      },
    ],
  };
}
// The sums for likely, in order.
export function workedOut(item) {
  if (missingIn(item).length > 0) return [];
  const get = likelyOf(item);
  const number = (what) => shown(get(what));
  const { ai, checking, month, year } = work(item, get, get('cached'));
  const own = item.pay === 'tokens' ? sumsOfUse(item, get) : { sums: [] };
  const sums = [
    ...own.sums,
    {
      words: 'The AI, in a month',
      sum:
        own.use === undefined
          ? `${number('people')} × ${shown(readNumber(item.pricePerson))}`
          : `${number('people')} × ${number('uses')} × (1 + ${number('again')} ÷ 100) × ${shown(own.use)}`,
      result: shown(ai),
    },
  ];
  if (checking > 0 || get('minutes') > 0)
    sums.push({
      words: 'The time to check, in a month',
      sum: `${number('people')} × ${number('uses')} × ${shown(readPercent(item.checked))} ÷ 100 × ${number('minutes')} ÷ 60 × ${shown(readNumber(item.hour))}`,
      result: shown(checking),
    });
  return [
    ...sums,
    {
      words: 'A month, together',
      sum: `${shown(ai)} + ${shown(checking)}`,
      result: shown(month),
    },
    { words: 'A year', sum: `${shown(month)} × 12`, result: shown(year) },
  ];
}
