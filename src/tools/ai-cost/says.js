// What the page says about the cost: R9 and R10 in specs/ai-cost.md.
import { toMarkdownTable } from '../../lib/sheet/out.js';
import {
  costOf,
  isChecked,
  mostFromCache,
  plainAmount,
  rangesOf,
  showAmount,
  stepsFactor,
  twiceAsMany,
  whatMatters,
} from './cost.js';
import { COLUMNS, GUESSES, isCounted, numbersOf, WHATS } from './guesses.js';

export const COST_COLUMNS = ['Low', 'Likely', 'High'];
const ROWS = [
  ['One use', 'use'],
  ['The AI, in a month', 'ai'],
  ['The time to check, in a month', 'checking'],
  ['A month, together', 'month'],
  ['A year, 12 months', 'year'],
];
export function costRows(item) {
  const cost = costOf(item);
  return ROWS.filter(([, part]) => cost.likely[part] !== null).map(
    ([name, part]) => [
      name,
      ...COLUMNS.map((column) => plainAmount(cost[column][part])),
    ],
  );
}
export const toTable = (item) =>
  toMarkdownTable([item.currency.trim(), ...COST_COLUMNS], costRows(item));

const count = (number) =>
  number.toLocaleString('en-US', { maximumFractionDigits: 20 });
// The sentences under the table, each when it applies.
export function aboutCost(item) {
  const said = [];
  const { ranged, all } = rangesOf(item);
  if (all > 1 && ranged * 2 < all)
    said.push(
      `${ranged === 0 ? 'None' : `Only ${ranged}`} of your ${all} guesses ${ranged > 1 ? 'have' : 'has'} a low and a high. ${ranged === 0 ? 'They' : 'The others'} count as exact, so the real cost can be much further from likely than this shows.`,
    );
  const factor = stepsFactor(item);
  if (factor !== null && factor >= 1.1) {
    const steps = count(numbersOf(item, 'steps').likely);
    said.push(
      `More steps cost more than the same number of single uses, because earlier text is sent again. Here ${steps} steps cost ${factor.toLocaleString('en-US', { maximumFractionDigits: 1 })} times as much as ${steps} single uses.`,
    );
  }
  const most = mostFromCache(item);
  const share = Object.values(numbersOf(item, 'cached')).some(
    (number) => most !== null && number / 100 > most,
  );
  if (share)
    said.push(
      `With these numbers, about ${Math.round(most * 100)} percent is the most that can come from the cache, if what goes in is new each time.`,
    );
  const people = numbersOf(item, 'people').likely;
  if (people > 0)
    said.push(
      `With twice as many people, ${count(people * 2)}, a month costs ${showAmount(twiceAsMany(item), item.currency)}, likely${isChecked(item) ? ', with the time to check' : ''}.`,
    );
  return said;
}

// { lines, under }
export function matterLines(item) {
  const rows = whatMatters(item);
  const none = WHATS.filter(
    (what) => isCounted(item, what) && !rows.some((row) => row.what === what),
  ).map((what) => GUESSES[what].name);
  const names =
    none.length > 0
      ? `These aren't in this list, because their low and high are the same or make no difference: ${none.join(', ')}.`
      : '';
  return {
    lines: rows.map(({ what, low, high }) => {
      const [least, most] = [low, high].sort((one, other) => one - other);
      return `${GUESSES[what].name}: between ${showAmount(least, item.currency)} and ${showAmount(most, item.currency)} a month.`;
    }),
    under: [
      rows.length > 0
        ? 'Find out more about the first one.'
        : 'Give a guess that counts a low and a high, and see here which one matters most.',
      names,
    ]
      .filter(Boolean)
      .join(' '),
  };
}

export const NOT_IN_IT = [
  'Storing a cache by the hour',
  'Pictures, sound and video',
  'Fees for a search or a tool',
  'A higher price for very long texts',
  'A fixed region or speed',
  'A second AI that checks the first',
  'Your own tests',
  'Searching and hosting',
  "Use by people you didn't plan for",
  'Discounts and taxes',
  'What it costs to build',
];
