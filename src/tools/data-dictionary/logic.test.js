import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { counts, nextStep, sheet } from './logic.js';

const owner = 'Ann';
const REASON = 'Finance has its own meaning, by law';
const ACTIVE = {
  term: 'Active customer',
  meaning: 'Someone who ordered this year',
  owner,
};
const INVOICE = { term: 'Invoice', meaning: 'A request for money', owner };
const REGION = { term: 'Region', meaning: 'Where the shop is', owner };
const PRICE = { term: 'Price', meaning: 'What a customer pays', owner };
const STATUS = { term: 'Status', meaning: 'How far along it is', owner };

const TWO_MEANINGS = { ...ACTIVE, meaning: 'Someone with a contract' };
const REPEATS = { term: 'Order date', meaning: 'The date of the order', owner };
const SAME_MEANING = { ...ACTIVE, term: 'Regular' };
const NO_CODE = { ...STATUS, codes: 'A = Active, X, Y' };

// Their ids are t1, t2.
const dictionaryOf = (...rows) => ({
  ...createItem(sheet, 'a', '2027-05-20T09:00:00.000Z'),
  terms: rows.map((row, index) => newRow(sheet, 'terms', `t${index + 1}`, row)),
});
const statusOf = (...rows) => sheet.status(dictionaryOf(...rows));
const kept = (row) => ({ ...row, keep: REASON });

test('the sheet has the names and limits of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'dictionaries',
    item: 'dictionary',
    items: 'dictionaries',
    untitled: 'Untitled dictionary',
    column: 'dictionary',
    ready: 'Ready',
    tables: {
      terms: {
        item: 'term',
        items: 'terms',
        limit: 500,
        parts: {
          term: { name: 'term', limit: 80 },
          meaning: { name: 'meaning', limit: 500 },
          owner: { name: 'owner', limit: 80 },
          example: { name: 'example', limit: 200 },
          codes: { name: 'codes', limit: 1000 },
          source: { name: 'comes from', limit: 200 },
          keep: { name: 'keep it because', limit: 200 },
        },
      },
    },
  });
  expect(Object.keys(sheet.tables)).toEqual(['terms']);
  expect(Object.keys(sheet.tables.terms.parts)).toEqual([
    'term',
    'meaning',
    'owner',
    'example',
    'codes',
    'source',
    'keep',
  ]);
});

describe('R1 and R3: the status and the callout', () => {
  test('without terms it asks for one', () => {
    expect(statusOf()).toBe('Add a term');
    expect(nextStep(dictionaryOf())).toEqual({
      message: 'Which word do people keep asking about?',
      action: 'Add a term',
      goTo: 'terms',
    });
  });

  // part: where the button goes, when the spec leaves no doubt.
  test.each([
    {
      status: 'Name every term',
      rows: [INVOICE, { ...ACTIVE, term: '' }],
      message: 'Term 2 has no name. What is the word?',
      number: 2,
      part: 'term',
    },
    {
      status: 'Give every term a meaning',
      rows: [INVOICE, { ...ACTIVE, meaning: '' }],
      message: 'What does "Active customer" mean?',
      number: 2,
      part: 'meaning',
    },
    {
      status: 'Remove the duplicate',
      rows: [INVOICE, ACTIVE, REGION, PRICE, ACTIVE],
      message:
        '"Active customer" is in the list twice, as terms 2 and 5, with the same meaning. Which one stays?',
      number: 5,
    },
    {
      status: 'Settle on one meaning',
      rows: [INVOICE, ACTIVE, REGION, PRICE, TWO_MEANINGS],
      message:
        '"Active customer" means two things, in terms 2 and 5. Which one is right?',
      number: 5,
    },
    {
      status: "Don't just repeat the term",
      rows: [INVOICE, REPEATS],
      message:
        'The meaning of "Order date" only repeats the term. What would someone new get wrong?',
      number: 2,
      part: 'meaning',
    },
    {
      status: 'Settle on one term',
      rows: [
        INVOICE,
        { ...ACTIVE, term: 'Client' },
        REGION,
        PRICE,
        { ...ACTIVE, term: 'Customer' },
      ],
      message:
        '"Client" and "Customer" mean the same thing. Which word will you use?',
      number: 5,
    },
    {
      status: 'Explain every code',
      rows: [INVOICE, NO_CODE],
      message: 'What does the code "X" mean in "Status"?',
      number: 2,
      part: 'codes',
    },
    {
      status: 'Give every term an owner',
      rows: [INVOICE, { ...ACTIVE, owner: '' }],
      message: 'Who decides what "Active customer" means?',
      number: 2,
      part: 'owner',
    },
  ])('$status', ({ status, rows, message, number, part }) => {
    expect(statusOf(...rows)).toBe(status);
    expect(nextStep(dictionaryOf(...rows))).toEqual({
      message,
      action: `Go to term ${number}`,
      goTo: { row: `t${number}`, part: part ?? expect.any(String) },
    });
  });

  test('AC-12, AC-23: name, meaning and owner are enough', () => {
    expect(statusOf(ACTIVE)).toBe('Ready');
    expect(nextStep(dictionaryOf(ACTIVE))).toBeNull();
  });

  test('the first status that fits wins, wherever it is in the table', () => {
    const rows = [
      ACTIVE,
      { ...INVOICE, owner: '' },
      NO_CODE,
      SAME_MEANING,
      REPEATS,
      TWO_MEANINGS,
      ACTIVE,
      { ...REGION, meaning: '' },
      { ...PRICE, term: '' },
    ];
    const statuses = [];
    // Each time the last one is taken out.
    for (let left = rows.length; left >= 0; left -= 1) {
      statuses.push(statusOf(...rows.slice(0, left)));
    }
    expect(statuses).toEqual([
      'Name every term',
      'Give every term a meaning',
      'Remove the duplicate',
      'Settle on one meaning',
      "Don't just repeat the term",
      'Settle on one term',
      'Explain every code',
      'Give every term an owner',
      'Ready',
      'Add a term',
    ]);
  });

  test('the first term with the problem counts', () => {
    const rows = [INVOICE, REPEATS, { ...REPEATS, term: 'Date of order' }];
    expect(nextStep(dictionaryOf(...rows)).action).toBe('Go to term 2');
  });

  test.each([
    ['term', 'Name every term'],
    ['meaning', 'Give every term a meaning'],
    ['owner', 'Give every term an owner'],
  ])('AC-11, AC-12: only spaces as the %s is empty', (part, status) => {
    expect(statusOf({ ...ACTIVE, [part]: '   ' })).toBe(status);
  });

  test('for a duplicate, the callout names the one with that meaning', () => {
    const rows = [ACTIVE, kept(TWO_MEANINGS), TWO_MEANINGS];
    expect(nextStep(dictionaryOf(...rows)).message).toBe(
      '"Active customer" is in the list twice, as terms 2 and 3, with the same meaning. Which one stays?',
    );
  });
});

describe('R12: a reason to keep it', () => {
  test.each([
    ['Settle on one meaning', TWO_MEANINGS],
    ["Don't just repeat the term", REPEATS],
    ['Settle on one term', SAME_MEANING],
    ['Explain every code', NO_CODE],
  ])('AC-21, AC-22: it closes "%s", and only spaces do not', (status, row) => {
    expect(statusOf(ACTIVE, row)).toBe(status);
    expect(statusOf(ACTIVE, { ...row, keep: '   ' })).toBe(status);
    expect(statusOf(ACTIVE, { ...row, keep: 'x' })).toBe('Ready');
    // It belongs to the lower one.
    expect(statusOf(kept(ACTIVE), row)).toBe(status);
  });

  test('AC-21: one reason closes everything found about the term', () => {
    const row = { ...REPEATS, codes: 'X' };
    expect(statusOf({ ...REPEATS, meaning: 'The day they paid' }, row)).toBe(
      'Settle on one meaning',
    );
    expect(
      statusOf({ ...REPEATS, meaning: 'The day they paid' }, kept(row)),
    ).toBe('Ready');
  });

  test('AC-15: a duplicate can stay with a reason, such as one in two tables', () => {
    expect(statusOf(ACTIVE, ACTIVE)).toBe('Remove the duplicate');
    expect(statusOf(ACTIVE, kept(ACTIVE))).toBe('Ready');
  });

  test('a term that is kept is passed over', () => {
    const third = { ...ACTIVE, meaning: 'Someone we call often' };
    expect(
      nextStep(dictionaryOf(ACTIVE, kept(TWO_MEANINGS), third)),
    ).toMatchObject({
      message:
        '"Active customer" means two things, in terms 1 and 3. Which one is right?',
      goTo: { row: 't3' },
    });
  });

  test.each([
    ['term', 'Name every term'],
    ['meaning', 'Give every term a meaning'],
    ['owner', 'Give every term an owner'],
  ])('it does not stand in for the %s', (part, status) => {
    expect(statusOf(kept({ ...ACTIVE, [part]: '' }))).toBe(status);
  });
});

describe('R4: the counts', () => {
  const words = (...rows) =>
    counts(dictionaryOf(...rows)).map((one) => `${one.count} ${one.words}`);

  test.each([
    ['nothing', [], ['0 terms', '0 to settle', '0 kept']],
    ['one', [ACTIVE], ['1 term', '0 to settle', '0 kept']],
    [
      'a reason for nothing',
      [kept(ACTIVE)],
      ['1 term', '0 to settle', '0 kept'],
    ],
    ['an empty one, once', [{}], ['1 term', '1 to settle', '0 kept']],
    [
      'two findings and no owner, once',
      [{ ...REPEATS, codes: 'X', owner: '' }],
      ['1 term', '1 to settle', '0 kept'],
    ],
    ['a duplicate', [ACTIVE, ACTIVE], ['2 terms', '1 to settle', '0 kept']],
    [
      'some of each',
      [
        ACTIVE,
        TWO_MEANINGS,
        kept(REPEATS),
        { ...NO_CODE, keep: ' ' },
        { ...PRICE, meaning: '' },
        kept(REGION),
      ],
      ['6 terms', '3 to settle', '1 kept'],
    ],
    [
      'one that is kept, but has no owner',
      [{ ...kept(REPEATS), owner: '' }],
      ['1 term', '1 to settle', '1 kept'],
    ],
  ])('%s', (_, rows, expected) => {
    expect(words(...rows)).toEqual(expected);
  });
});
