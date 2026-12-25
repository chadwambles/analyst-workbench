import { describe, expect, test } from 'vitest';
import { newRow } from '../../lib/sheet/work.js';
import { findingsOf, foundWords, lineOf } from './findings.js';
import { sheet } from './logic.js';

// Each row is [term, meaning, codes].
const termsOf = (...rows) =>
  rows.map(([term, meaning = '', codes = ''], index) =>
    newRow(sheet, 'terms', `t${index + 1}`, { term, meaning, codes }),
  );
const kindsOf = (...rows) =>
  findingsOf(termsOf(...rows)).map((found) => found.map(({ kind }) => kind));

const PAYS = 'Someone who pays';
const VISITS = 'Someone who visits';
const RENTS = 'Someone who rents';

test('without terms there is nothing to find', () => {
  expect(findingsOf([])).toEqual([]);
});

describe('R7: what is found', () => {
  test('each kind is there, in the order of the spec', () => {
    expect(
      kindsOf(
        ['Order date', 'The day the customer paid'],
        ['Order date', 'The date of the order', 'X'],
      ),
    ).toEqual([[], ['twoMeanings', 'repeats', 'noCode']]);
    expect(
      kindsOf(
        ['Order date', 'The date of the order'],
        ['Date of order', 'Date of order', 'X'],
      ),
    ).toEqual([['repeats'], ['repeats', 'sameMeaning', 'noCode']]);
    expect(
      kindsOf(
        ['Order date', 'The date of the order'],
        ['Order date', 'The date of the order', 'X'],
      ),
    ).toEqual([['repeats'], ['repeats', 'noCode', 'duplicate']]);
  });

  test.each([
    ['', PAYS],
    ['  ', PAYS],
    ['Customer', ''],
    ['Customer', '  '],
    ['', ''],
  ])('%j with the meaning %j has no findings but its codes', (...row) => {
    expect(kindsOf(['Customer', PAYS], row)).toEqual([[], []]);
    expect(findingsOf(termsOf(['Customer', PAYS], [...row, 'X']))[1]).toEqual([
      expect.objectContaining({ kind: 'noCode', codes: ['X'] }),
    ]);
  });

  test('AC-21: what was found is still there with a reason', () => {
    const [term] = termsOf(['Region', 'The region', 'X']);
    const kept = { ...term, keep: 'Everyone knows it' };
    expect(findingsOf([kept])).toEqual(findingsOf([term]));
    expect(findingsOf([kept])[0]).toHaveLength(2);
  });
});

describe('R8: the same term twice', () => {
  const A = ['Customer', PAYS];
  const B = ['Customer', VISITS];
  const C = ['Customer', RENTS];
  const INVOICE = ['Invoice', 'A request for money'];
  const FEE = ['Fee', 'What we ask'];

  test.each([
    ['another meaning', [A, B], [[], [['twoMeanings', 0]]]],
    ['the same meaning', [A, A], [[], [['duplicate', 0]]]],
    [
      'a term between them',
      [INVOICE, A, FEE, B],
      [[], [], [], [['twoMeanings', 1]]],
    ],
    [
      'three meanings',
      [A, B, C],
      [[], [['twoMeanings', 0]], [['twoMeanings', 0]]],
    ],
    [
      'the first meaning again',
      [A, B, A],
      [[], [['twoMeanings', 0]], [['duplicate', 0]]],
    ],
    [
      'the second meaning again',
      [A, B, B],
      [[], [['twoMeanings', 0]], [['duplicate', 1]]],
    ],
    [
      'the same meaning three times',
      [A, A, A],
      [[], [['duplicate', 0]], [['duplicate', 0]]],
    ],
  ])('%s', (_, rows, expected) => {
    const found = findingsOf(termsOf(...rows));
    expect(found.map((all) => all.map((one) => [one.kind, one.other]))).toEqual(
      expected,
    );
  });

  test.each([
    ['Active customer', 'active  customer'],
    ['Active customer', '  ACTIVE CUSTOMER '],
    ['Café', 'CAFÉ'],
    ['=total', '=Total'],
    ['\u{1F680} launch', '\u{1F680} Launch'],
    ['x'.repeat(80), 'X'.repeat(80)],
  ])('AC-14: %j and %j are the same term', (first, second) => {
    expect(kindsOf([first, PAYS], [second, VISITS])).toEqual([
      [],
      ['twoMeanings'],
    ]);
    expect(kindsOf([first, PAYS], [second, PAYS])).toEqual([[], ['duplicate']]);
  });

  test.each([
    ['Customer', 'Customers'],
    ['Active customer', 'Activecustomer'],
    ['Customer id', 'customer_id'],
    ['Cafe', 'Café'],
    ['Total', '=Total'],
  ])('AC-14: %j and %j are two terms', (first, second) => {
    expect(kindsOf([first, PAYS], [second, VISITS])).toEqual([[], []]);
    expect(kindsOf([first, PAYS], [second, PAYS])).toEqual([
      [],
      ['sameMeaning'],
    ]);
  });
});

describe('R9: a meaning that repeats the term', () => {
  test.each([
    ['Order date', 'The date of the order'],
    ['Order date', 'order date'],
    ['Order date', 'Order.'],
    ['ORDER DATE', 'the Date of the Order'],
    ['Order dates', 'The date of the orders'],
    ['Order', "The order's"],
    ["Customer's order", 'The orders of the customer'],
    ['customer_id', 'The ID of the customer'],
    ['customerId', 'The ID of the customer'],
    ['Order value', 'The value of the order'],
    ['Total (net)', 'The net total'],
    ['Top 10', 'The top 10'],
    ['Café', 'The CAFÉ'],
    ['x'.repeat(80), 'x'.repeat(80)],
  ])('AC-17, AC-18: %j is repeated by %j', (...row) => {
    expect(kindsOf(row)).toEqual([['repeats']]);
  });

  test.each([
    ['Order date', 'The day the customer paid'],
    ['Order date', 'The date of the first order'],
    ['Order date', 'Not the order date'],
    ['Region', 'The sales region'],
    ['Top 10', 'The top 20'],
    ['Cafe', 'The café'],
    ['Order', 'Ordering'],
    ['x'.repeat(80), 'x'.repeat(500)],
  ])('AC-17: %j is not repeated by %j', (...row) => {
    expect(kindsOf(row)).toEqual([[]]);
  });

  test.each(
    'a an and any are as at be by each every for from has have how in is it its of on or our that the their this to was we what when where which who with your called column field term value word'.split(
      ' ',
    ),
  )('"%s" is a small word', (word) => {
    expect(kindsOf(['Order date', `${word} order date`])).toEqual([
      ['repeats'],
    ]);
    expect(kindsOf(['Order date', `${word.toUpperCase()} order date`])).toEqual(
      [['repeats']],
    );
  });

  test.each([
    ['Order date', 'It is what it is'],
    ['Value', 'The value'],
    ['Order date', '...'],
  ])('%j with %j has nothing to compare', (...row) => {
    expect(kindsOf(row)).toEqual([[]]);
  });
});

describe('R10: two terms with the same meaning', () => {
  test.each([
    ['The person who pays.', 'a person who pays'],
    ['A person who pays', 'PERSON  WHO PAYS'],
    ['An invoice, or a bill', 'the invoice or the bill!'],
    ['Quelqu’un paie en été', 'QUELQU’UN PAIE EN ÉTÉ'],
    ['x'.repeat(500), 'x'.repeat(500)],
  ])('AC-16: %j and %j are the same', (first, second) => {
    const found = findingsOf(termsOf(['Client', first], ['Customer', second]));
    expect(found).toMatchObject([[], [{ kind: 'sameMeaning', other: 0 }]]);
  });

  test.each([
    ['The person who pays the shop', 'The shop who pays the person'],
    ['The person who pays', 'The person who pay'],
    ['The person who pays', 'Any person who pays'],
    ['The person who pays', 'The person who pays late'],
    ['Ordered in 12 months', 'Ordered in 13 months'],
  ])('AC-16: %j and %j are not the same', (first, second) => {
    expect(kindsOf(['Client', first], ['Customer', second])).toEqual([[], []]);
  });

  test('a term with two meanings is not compared', () => {
    const terms = termsOf(
      ['Client', VISITS],
      ['Customer', PAYS],
      ['Customer', VISITS],
    );
    expect(findingsOf(terms)).toMatchObject([
      [],
      [],
      [{ kind: 'twoMeanings', other: 1 }],
    ]);
  });

  test('a duplicate is not compared', () => {
    const terms = termsOf(
      ['Client', PAYS],
      ['Customer', PAYS],
      ['Customer', PAYS],
    );
    expect(findingsOf(terms)).toMatchObject([
      [],
      [{ kind: 'sameMeaning', other: 0 }],
      [{ kind: 'duplicate', other: 1 }],
    ]);
  });
});

describe('R11: codes', () => {
  const codesOf = (codes) =>
    findingsOf(termsOf(['Status', 'How far along it is', codes]))[0];

  test.each([
    '',
    '   ',
    'A = Active',
    'A = Active, X = Closed',
    'A=Active,X=Closed',
    '  A  =  Active  ,  X  =  Closed  ',
    'A = Active, , X = Closed,',
    'A = Active, paid; X = Closed',
    'A = Active, paid;',
    'A = B = C',
    '0 = No, 1 = Yes',
    '- = Unknown, + = More',
    '\u{1F680} = Launched, É = École',
  ])('AC-19, AC-20: in %j every code has a meaning', (codes) => {
    expect(codesOf(codes)).toEqual([]);
  });

  test.each([
    ['X', ['X']],
    ['A = Active, X', ['X']],
    ['A = Active, X =', ['X']],
    ['A = Active, X =   ', ['X']],
    ['A = Active, X = X', ['X']],
    ['X, A = Active, Y', ['X', 'Y']],
    ['A = Active, paid', ['paid']],
    ['A = Active, paid; X', ['X']],
    ['A, B; X = Closed', ['A, B']],
    ['0, 1 = Yes', ['0']],
    ['x'.repeat(1000), ['x'.repeat(1000)]],
  ])('AC-19: in %j some have none', (codes, missing) => {
    expect(codesOf(codes)).toMatchObject([{ kind: 'noCode', codes: missing }]);
  });
});

describe('R13: the lines', () => {
  test.each([
    [
      [
        ['Invoice', 'A request for money'],
        ['Customer', PAYS],
        ['Customer', VISITS],
      ],
      'Two meanings: term 2 says something else. Which one is right?',
    ],
    [
      [['Order date', 'The date of the order']],
      'Repeats the term. What would someone new get wrong?',
    ],
    [
      [
        ['Invoice', 'A request for money'],
        ['Customer', PAYS],
        ['Client', PAYS],
      ],
      'Same meaning as "Customer", term 2. Which word will you use?',
    ],
    [
      [['Status', 'How far along it is', 'A = Active, X']],
      'No meaning for the code "X". What does it stand for?',
    ],
    [
      [['Status', 'How far along it is', 'X, A = Active, Y']],
      'No meaning for the codes "X", "Y". What do they stand for?',
    ],
    [
      [
        ['Invoice', 'A request for money'],
        ['Customer', PAYS],
        ['Customer', PAYS],
      ],
      'The same as term 2. Which one stays?',
    ],
  ])('%j', (rows, line) => {
    const terms = termsOf(...rows);
    const found = findingsOf(terms).at(-1);
    expect(found.map((one) => lineOf(one, terms))).toEqual([line]);
  });
});

describe('small differences in the words', () => {
  test.each([
    ['5%', '5'],
    ['Colder than -5 degrees', 'Colder than 5 degrees'],
    ['Customers in group A', 'Customers in the group'],
    ['Paid in one go', 'Paid inone go'],
    ['.5 mm', '5 mm'],
  ])('R10: "%s" and "%s" are not the same meaning', (first, second) => {
    expect(kindsOf(['One', first], ['Two', second])).toEqual([[], []]);
  });

  test.each([
    ['The  person who\npays.', 'person who pays'],
    ["The 'right' person", 'right person'],
    ['Paid by The customer', 'PAID BY AN CUSTOMER...'],
  ])('R10: %j and %j are', (first, second) => {
    expect(kindsOf(['One', first], ['Two', second])).toEqual([
      [],
      ['sameMeaning'],
    ]);
  });

  test("R9: 'orders' in quotes, and O'Brien's order", () => {
    expect(kindsOf(['Order', "The 'orders'"])).toEqual([['repeats']]);
    expect(kindsOf(["O'Brien order", "OBrien's order"])).toEqual([[]]);
  });

  test('the first term is named without the spaces around it', () => {
    const terms = termsOf([' Client ', PAYS], ['Customer', PAYS]);
    const [, [finding]] = findingsOf(terms);
    expect(lineOf(finding, terms)).toContain('"Client"');
    expect(foundWords(terms, 1)).toBe('Same meaning as "Client"');
  });

  test('codes without a word in front, and more than one', () => {
    const terms = termsOf(['Status', PAYS, 'X; = Active ;Y=y']);
    expect(findingsOf(terms)[0][0].codes).toEqual(['X', '= Active', 'Y']);
    expect(foundWords(terms, 0)).toBe(
      'No meaning for the codes "X", "= Active", "Y"',
    );
    const one = termsOf(['Status', PAYS, 'X']);
    expect(foundWords(one, 0)).toBe('No meaning for the code "X"');
  });
});
