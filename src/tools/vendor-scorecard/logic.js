// The rules from specs/vendor-scorecard.md. points.js has the sums. src/lib/sheet/
// holds, saves, exports and imports the scorecards.
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled, isSameText } from '../../lib/sheet/work.js';
import { inQuotes } from '../../lib/words.js';
import {
  NUMBERS,
  productsOf,
  resultOf,
  shownProducts,
  tieLine,
} from './points.js';

export const STATUS = {
  none: 'Add a need',
  noNeed: 'Write every need',
  noWeight: 'Say how much it matters',
  noProducts: 'Name the products',
  sameName: 'Rename a product',
  noOrder: 'Say when you decided',
  late: 'Look at what matters again',
  noScore: 'Score every product',
  noProof: 'Show the proof',
  tie: 'Say what decides',
  ready: 'Ready',
};

const nameless = (card) =>
  NUMBERS.find((number) => !isFilled(card[`product${number}`]));
// The first product with the name of one before it.
const repeated = (card) =>
  productsOf(card).find(({ name }, index, all) =>
    all.slice(0, index).some((one) => isSameText(one.name, name)),
  );
const withoutScore = (need, card) =>
  productsOf(card).find(({ number }) => need[`score${number}`] === '');
const withoutProof = (need, card) =>
  productsOf(card).find(({ number }) => !isFilled(need[`proof${number}`]));

const inNeed = (status, find, ask, part) => ({
  status,
  table: 'needs',
  when: (need, index, needs, card) => find(need, card) !== undefined,
  ask: (need, number, card) => ask(find(need, card).name, inQuotes(need.need)),
  part: (need, number, card) => `${part}${find(need, card).number}`,
});
const inField = (status, part, when, ask, action) => ({
  status,
  when,
  ask,
  action,
  goTo: { part },
});

// R1 and R3.
const GAPS = [
  {
    status: STATUS.none,
    when: ({ needs }) => needs.length === 0,
    ask: 'What do you need, no matter which product you buy? Write that down before you look at products.',
    action: 'Add a need',
    goTo: 'needs',
  },
  {
    status: STATUS.noNeed,
    table: 'needs',
    when: ({ need }) => !isFilled(need),
    ask: (need, number) => `Need ${number} has no text. What do you need?`,
    part: 'need',
  },
  {
    status: STATUS.noWeight,
    table: 'needs',
    when: ({ weight }) => weight === '',
    ask: ({ need }) => `How much does ${inQuotes(need)} matter?`,
    part: 'weight',
  },
  {
    status: STATUS.noProducts,
    when: (card) => productsOf(card).length < 2,
    ask: 'Which products are you comparing? You need at least two. Doing nothing can be one of them.',
    action: (card) => `Go to product ${nameless(card)}`,
    goTo: (card) => ({ part: `product${nameless(card)}` }),
  },
  {
    status: STATUS.sameName,
    when: (card) => repeated(card) !== undefined,
    ask: (card) =>
      `Two products are called ${inQuotes(repeated(card).name)}. Give one of them another name.`,
    action: (card) => `Go to product ${repeated(card).number}`,
    goTo: (card) => ({ part: `product${repeated(card).number}` }),
  },
  inField(
    STATUS.noOrder,
    'order',
    ({ order }) => order === '',
    'Did you decide what matters before you scored anything, or after?',
    'Go to "When you decided what matters"',
  ),
  inField(
    STATUS.late,
    'late',
    ({ order, late }) => order === 'after' && !isFilled(late),
    "You decided what matters after some of the scoring, so the list may favor a product you already liked. Go through it again, then say why it's fine.",
    'Go to "Why that is fine"',
  ),
  inNeed(
    STATUS.noScore,
    withoutScore,
    (product, need) => `How does ${product} do on ${need}?`,
    'score',
  ),
  inNeed(
    STATUS.noProof,
    withoutProof,
    (product, need) =>
      `${product} has a score on ${need}, but no proof. What did you see, and where?`,
    'proof',
  ),
  inField(
    STATUS.tie,
    'tie',
    (card) => !isFilled(card.tie) && (resultOf(card)?.isClose ?? false),
    (card) => {
      const [first, second] = resultOf(card).ranked;
      return `${tieLine(first, second)} What decides?`;
    },
    'Go to "What decides"',
  ),
];

const rules = fromGaps(GAPS, {
  rowNames: { needs: 'need' },
  ready: STATUS.ready,
});
export const { nextStep } = rules;

// R4.
export const counts = (card) => [
  countOf('all', card.needs.length, 'need'),
  countOf(
    'musts',
    card.needs.filter(({ weight }) => weight === 'must').length,
    'must-have',
  ),
  countOf('toChange', rules.countOpen(card, 'needs'), 'to change', 'to change'),
];

const perNumber = (make) =>
  Object.fromEntries(NUMBERS.flatMap((number) => make(number)));

export const sheet = {
  key: 'scorecards',
  item: 'scorecard',
  items: 'scorecards',
  untitled: 'Untitled scorecard',
  column: 'scorecard',
  example: 'Booking software for the clinic',
  fields: {
    ...perNumber((number) => [
      [`product${number}`, { name: `product ${number}`, limit: 60 }],
    ]),
    order: {
      name: 'when you decided what matters',
      choices: { before: 'Before any score', after: 'After some scores' },
    },
    late: { name: 'why that is fine', limit: 200 },
    tie: { name: 'what decides', limit: 200 },
  },
  tables: {
    needs: {
      item: 'need',
      items: 'needs',
      limit: 60,
      parts: {
        need: { name: 'need', limit: 200 },
        weight: {
          name: 'how much it matters',
          choices: {
            must: 'Must have',
            high: 'A lot',
            medium: 'Some',
            low: 'A little',
          },
        },
        ...perNumber((number) => [
          [
            `score${number}`,
            {
              name: `score ${number}`,
              choices: {
                0: "0, doesn't do it",
                1: '1, does part of it',
                2: '2, does it',
                3: '3, does it well',
              },
            },
          ],
          [`proof${number}`, { name: `proof ${number}`, limit: 200 }],
        ]),
      },
    },
  },
  // Columns for the products that show, in the order of the page.
  partsToPaste: (card) => [
    'need',
    'weight',
    ...shownProducts(card).flatMap(({ number }) => [
      `score${number}`,
      `proof${number}`,
    ]),
  ],
  ready: STATUS.ready,
  status: rules.status,
};
