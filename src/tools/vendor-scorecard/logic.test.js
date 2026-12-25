import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { counts, nextStep, sheet, STATUS } from './logic.js';

const OFFLINE = {
  need: 'Works offline',
  weight: 'must',
  score1: '3',
  proof1: 'Tried it on June 3',
  score2: '2',
  proof2: 'Tried it on June 4',
};
const EXCEL = { ...OFFLINE, need: 'Exports to Excel' };
// Every product has the same scores here.
const EQUAL = { ...OFFLINE, score2: '3' };
const REASON = 'We went through it again';

// A scorecard with these needs, complete apart from what is given. The ids of the
// needs are n1, n2.
const cardOf = (rows, fields = {}) => ({
  ...createItem(sheet, 'mine', '2027-05-20T09:00:00.000Z'),
  title: 'Booking software',
  product1: 'Blue',
  product2: 'Green',
  order: 'before',
  ...fields,
  needs: rows.map((row, index) => newRow(sheet, 'needs', `n${index + 1}`, row)),
});
const statusOf = (rows, fields) => sheet.status(cardOf(rows, fields));

test('the sheet has the names and limits of the spec', () => {
  const score = (number) => ({
    name: `score ${number}`,
    choices: {
      0: "0, doesn't do it",
      1: '1, does part of it',
      2: '2, does it',
      3: '3, does it well',
    },
  });
  const proof = (number) => ({ name: `proof ${number}`, limit: 200 });
  expect(sheet).toMatchObject({
    key: 'scorecards',
    item: 'scorecard',
    items: 'scorecards',
    untitled: 'Untitled scorecard',
    column: 'scorecard',
    ready: 'Ready',
    fields: {
      product1: { name: 'product 1', limit: 60 },
      product2: { name: 'product 2', limit: 60 },
      product3: { name: 'product 3', limit: 60 },
      product4: { name: 'product 4', limit: 60 },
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
          score1: score(1),
          proof1: proof(1),
          score2: score(2),
          proof2: proof(2),
          score3: score(3),
          proof3: proof(3),
          score4: score(4),
          proof4: proof(4),
        },
      },
    },
  });
  expect(Object.keys(sheet.tables)).toEqual(['needs']);
  expect(createItem(sheet, 'a', '').order).toBe('');
  expect(newRow(sheet, 'needs', 'n1')).toMatchObject({
    weight: '',
    score1: '',
    score4: '',
  });
});

test('R1: these are all the statuses', () => {
  expect(Object.values(STATUS).sort()).toEqual(
    [
      'Add a need',
      'Write every need',
      'Say how much it matters',
      'Name the products',
      'Rename a product',
      'Say when you decided',
      'Look at what matters again',
      'Score every product',
      'Show the proof',
      'Say what decides',
      'Ready',
    ].sort(),
  );
});

describe('R1 and R3: the status and the callout', () => {
  test('a scorecard without needs asks for one', () => {
    expect(statusOf([])).toBe('Add a need');
    expect(nextStep(cardOf([]))).toEqual({
      message:
        'What do you need, no matter which product you buy? Write that down before you look at products.',
      action: 'Add a need',
      goTo: 'needs',
    });
  });

  const NO_TEXT = 'Need 2 has no text. What do you need?';
  const proofOf = (name) =>
    `${name} has a score on "Exports to Excel", but no proof. What did you see, and where?`;
  test.each([
    ['AC-11', { need: '' }, 'Write every need', NO_TEXT, 'need'],
    ['AC-11', { need: '   ' }, 'Write every need', NO_TEXT, 'need'],
    [
      'AC-11',
      { weight: '' },
      'Say how much it matters',
      'How much does "Exports to Excel" matter?',
      'weight',
    ],
    [
      'AC-15',
      { score2: '' },
      'Score every product',
      'How does Green do on "Exports to Excel"?',
      'score2',
    ],
    [
      'the first product',
      { score1: '', score2: '' },
      'Score every product',
      'How does Blue do on "Exports to Excel"?',
      'score1',
    ],
    ['AC-16', { proof2: ' ' }, 'Show the proof', proofOf('Green'), 'proof2'],
    [
      'the first product',
      { proof1: '', proof2: '' },
      'Show the proof',
      proofOf('Blue'),
      'proof1',
    ],
    [
      'a 0 needs proof too',
      { score1: '0', proof1: '' },
      'Show the proof',
      proofOf('Blue'),
      'proof1',
    ],
  ])('%s: with %j it is "%s"', (_, parts, status, message, part) => {
    const card = cardOf([OFFLINE, { ...EXCEL, ...parts }]);
    expect(sheet.status(card)).toBe(status);
    expect(nextStep(card)).toEqual({
      message,
      action: 'Go to need 2',
      goTo: { row: 'n2', part },
    });
  });

  test.each([
    [
      'AC-12',
      { product1: '', product2: ' ' },
      'Name the products',
      'Which products are you comparing? You need at least two. Doing nothing can be one of them.',
      'Go to product 1',
      'product1',
    ],
    [
      'AC-12',
      { product2: 'Blue' },
      'Rename a product',
      'Two products are called "Blue". Give one of them another name.',
      'Go to product 2',
      'product2',
    ],
    [
      'R1',
      { order: '' },
      'Say when you decided',
      'Did you decide what matters before you scored anything, or after?',
      'Go to "When you decided what matters"',
      'order',
    ],
    [
      'AC-14',
      { order: 'after', late: '  ' },
      'Look at what matters again',
      "You decided what matters after some of the scoring, so the list may favor a product you already liked. Go through it again, then say why it's fine.",
      'Go to "Why that is fine"',
      'late',
    ],
  ])('%s: with %j it is "%s"', (_, fields, status, message, action, part) => {
    const card = cardOf([OFFLINE], fields);
    expect(sheet.status(card)).toBe(status);
    expect(nextStep(card)).toEqual({ message, action, goTo: { part } });
  });

  test('AC-12: one product is not enough', () => {
    expect(statusOf([OFFLINE], { product2: '' })).toBe('Name the products');
    expect(statusOf([OFFLINE], { product1: ' ' })).toBe('Name the products');
  });

  test.each([
    ['other letters', { product2: 'BLUE' }, 'Rename a product'],
    ['spaces around it', { product2: ' Blue ' }, 'Rename a product'],
    [
      'more spaces in it',
      { product1: 'Big Blue', product2: 'Big  Blue' },
      'Rename a product',
    ],
    ['a name that is only close', { product2: 'Blue 2' }, 'Ready'],
  ])('AC-12: the same name with %s', (_, fields, status) => {
    expect(statusOf([OFFLINE], fields)).toBe(status);
  });

  test('AC-14: a reason closes "After some scores"', () => {
    expect(statusOf([OFFLINE], { order: 'after', late: REASON })).toBe('Ready');
  });

  test('AC-21: a tie needs something that decides', () => {
    const card = cardOf([EQUAL, { ...OFFLINE, score1: '2' }]);
    // Both have 9 + 6 = 15 of 18, which is 83.3.
    expect(sheet.status(card)).toBe('Say what decides');
    expect(nextStep(card)).toEqual({
      message:
        "Blue and Green both have 83. Points can't settle it. What decides?",
      action: 'Go to "What decides"',
      goTo: { part: 'tie' },
    });
    expect(sheet.status({ ...card, tie: '  ' })).toBe('Say what decides');
    expect(sheet.status({ ...card, tie: 'Blue is near' })).toBe('Ready');
    expect(nextStep({ ...card, tie: 'Blue is near' })).toBeNull();
  });

  test('AC-20, AC-21: the first of the ranking is named first', () => {
    // Six times "A lot" and one "Some" is 60 at most. Green has 60, and Blue 57.
    const all = { ...EQUAL, weight: 'high' };
    const six = [{ ...all, score1: '2' }, all, all, all, all, all];
    expect(
      nextStep(cardOf([...six, { ...all, weight: 'medium' }])).message,
    ).toBe(
      'Green has 100 and Blue has 95. That is too close to call on points. What decides?',
    );
    // Without that one it is 54 at most, and 51 is 94.4.
    expect(statusOf(six)).toBe('Ready');
  });

  test('the first status that fits wins, wherever it is in the table', () => {
    const rows = [
      { ...EQUAL, proof1: '' },
      { ...EQUAL, score1: '' },
      { ...EQUAL, weight: '' },
      { ...EQUAL, need: '' },
    ];
    const bad = { product2: '', order: '' };
    expect(statusOf(rows, bad)).toBe('Write every need');
    expect(statusOf(rows.slice(0, 3), bad)).toBe('Say how much it matters');
    let fields = bad;
    const statuses = [
      {},
      { product2: 'blue' },
      { product2: 'Green' },
      { order: 'after' },
      { late: REASON },
    ].map((more) => {
      fields = { ...fields, ...more };
      return statusOf(rows.slice(0, 2), fields);
    });
    expect(statuses).toEqual([
      'Name the products',
      'Rename a product',
      'Say when you decided',
      'Look at what matters again',
      'Score every product',
    ]);
    expect(statusOf(rows.slice(0, 1), fields)).toBe('Show the proof');
    expect(statusOf([EQUAL], fields)).toBe('Say what decides');
  });

  test('within a status, the first need with the problem counts', () => {
    const card = cardOf([
      OFFLINE,
      { ...OFFLINE, score2: '' },
      { ...OFFLINE, score1: '' },
    ]);
    expect(nextStep(card).goTo).toEqual({ row: 'n2', part: 'score2' });
  });

  test('R3: a need is cut at 60 characters', () => {
    const messageOf = (length) =>
      nextStep(cardOf([{ need: 'x'.repeat(length) }])).message;
    expect(messageOf(60)).toBe(`How much does "${'x'.repeat(60)}" matter?`);
    expect(messageOf(61)).toBe(`How much does "${'x'.repeat(60)}..." matter?`);
  });

  test.each([
    ['AC-28: everything is filled in', [OFFLINE, EXCEL], {}],
    ['the same need twice', [OFFLINE, OFFLINE], {}],
    [
      'AC-19: every product fails',
      [{ ...EQUAL, score1: '1', score2: '1' }],
      {},
    ],
    ['AC-24: one product is left', [{ ...EQUAL, score2: '1' }], {}],
    [
      'a score of a product without a name',
      [{ ...OFFLINE, score3: '2' }],
      { product3: ' ' },
    ],
    [
      'products 1 and 4',
      [{ ...OFFLINE, score4: '0', proof4: 'Seen' }],
      {
        product2: '',
        product4: 'Black',
      },
    ],
  ])('%s: it is ready', (_, rows, fields) => {
    expect(statusOf(rows, fields)).toBe('Ready');
    expect(nextStep(cardOf(rows, fields))).toBeNull();
  });

  test('every product with a name needs a score', () => {
    const card = cardOf([OFFLINE], { product3: 'Red', product4: 'Black' });
    expect(nextStep(card)).toMatchObject({
      message: 'How does Red do on "Works offline"?',
      goTo: { row: 'n1', part: 'score3' },
    });
  });

  test.each([
    ['need', 'Write every need'],
    ['weight', 'Say how much it matters'],
    ['score1', 'Score every product'],
    ['proof1', 'Show the proof'],
  ])('R10: a reason does not stand in for an empty %s', (part, status) => {
    expect(
      statusOf([{ ...OFFLINE, [part]: '' }], {
        order: 'after',
        late: REASON,
        tie: REASON,
      }),
    ).toBe(status);
  });
});

describe('R4: the counts', () => {
  const some = { ...OFFLINE, weight: 'high' };
  test.each([
    ['zero is still shown', [], {}, ['0 needs', '0 must-haves', '0 to change']],
    ['one of each', [OFFLINE], {}, ['1 need', '1 must-have', '0 to change']],
    [
      // Open are 3 to 7. The seventh misses three things.
      'each need to change counts once',
      [
        OFFLINE,
        some,
        { ...OFFLINE, need: ' ' },
        { ...OFFLINE, weight: '' },
        { ...some, score2: '' },
        { ...some, proof1: ' ' },
        { ...some, need: '', score1: '', proof2: '' },
      ],
      {},
      ['7 needs', '2 must-haves', '5 to change'],
    ],
    [
      'the fields and a tie are not about a need',
      [EQUAL],
      { order: '' },
      ['1 need', '1 must-have', '0 to change'],
    ],
  ])('%s', (_, rows, fields, words) => {
    expect(
      counts(cardOf(rows, fields)).map(
        ({ count, words: one }) => `${count} ${one}`,
      ),
    ).toEqual(words);
  });
});
