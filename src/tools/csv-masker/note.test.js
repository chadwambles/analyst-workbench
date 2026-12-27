import { describe, expect, test } from 'vitest';
import { linksCsv, maskedCsv } from './copy.js';
import { notePlain, noteText } from './note.js';
import { checkedPlan, maskText, ORDERS, planOf } from './testPlan.js';
import { hiddenIn } from './search.js';
import { finish } from '../../lib/readCsv.js';

// The lines with words in them, without the mark of a list.
const linesOf = (text) =>
  text
    .split('\n')
    .filter((line) => line !== '')
    .map((line) => line.replace(/^- /, ''));
const MASKED =
  "This file is masked. That's not the same as anonymous. Someone who already knows a few facts could still work out who a row is about. Please don't try to find out who is in it.";

describe('R13: the note', () => {
  test('AC-33: has everything in the order of the spec', () => {
    const lines = linesOf(notePlain(ORDERS));
    expect(lines.slice(0, 7)).toEqual([
      'Orders for the agency',
      MASKED,
      'What was done',
      'customer: made-up values, such as Client 1',
      'email: removed',
      'birth_date: only the year',
      'city: kept',
    ]);
    expect(lines[7]).toMatch(
      /^order_id: kept\b.*Our reason: An old order number that nobody can look up/,
    );
    expect(lines[8]).toBe('notes: removed');
  });

  test('AC-33: is Markdown too, with marks', () => {
    const text = noteText(ORDERS);
    expect(text).toMatch(/^#+ Orders for the agency\n/);
    expect(text).toContain(MASKED);
    expect(text).toContain('\n- email: removed\n');
    expect(notePlain(ORDERS)).not.toMatch(/[#*\\]/);
    for (const words of [text, notePlain(ORDERS)]) {
      expect(words.match(/anonymous/gi)).toHaveLength(1);
    }
  });

  test('the rows that stand out are there, with the reason', () => {
    const plan = checkedPlan(
      { file: '1,204 rows, 1 column.', whyUnique: 'Every order is different' },
      ['city'],
      { unique: 312 },
    );
    const lines = linesOf(notePlain(plan));
    const start = lines.indexOf('Good to know');
    expect(start).toBeGreaterThan(-1);
    expect(lines.slice(start + 1)).toContainEqual(
      expect.stringMatching(/^312 .*Our reason: Every order is different/),
    );
  });

  test('a made-up name says which word is used', () => {
    const lines = linesOf(
      notePlain(
        planOf({}, [
          { name: 'mail', use: 'mask', found: 'email' },
          { name: 'shop', use: 'mask' },
          { name: 'day', use: 'month' },
          { name: 'zip', use: 'start' },
          { name: 'age', use: 'tens' },
        ]),
      ),
    );
    expect(lines).toEqual(
      expect.arrayContaining([
        'mail: made-up values, such as Email 1',
        'shop: made-up values, such as shop 1',
        'day: only the year and month',
        'zip: only the first 3 characters',
        expect.stringMatching(/^age: round(ed)? down to 10s$/),
      ]),
    );
  });

  const doneIn = (columns, ...result) => {
    const lines = linesOf(notePlain(planOf({}, columns), ...result));
    return lines.slice(lines.indexOf('What was done') + 1);
  };

  test('each choice in words, with a reason only for what is still shown', () => {
    const why = 'Our own list';
    expect(
      doneIn([
        { name: ' city ', why },
        { name: 'age', use: 'tens', why: 'Done!' },
        { name: 'pay', use: 'hundreds' },
        { name: 'sales', use: 'thousands' },
        { name: 'who', use: 'mask', word: 'Client', why },
        { name: 'mail', use: 'remove', why },
      ]),
    ).toEqual([
      'city: kept. Our reason: Our own list.',
      'age: rounded down to 10s. Our reason: Done!',
      'pay: rounded down to 100s',
      'sales: rounded down to 1,000s',
      'who: made-up values, such as Client 1',
      'mail: removed',
    ]);
  });

  // The values that a masked column has, and what isn't in the file.
  const resultWith = (values, notInFile = []) => ({
    check: { notInFile },
    hiddenValues: finish(
      hiddenIn(
        [{ use: 'mask', found: 'name' }],
        () => values,
        () => false,
      ),
    ),
  });

  test('a column that is not in the file is left out', () => {
    expect(
      doneIn(['city', ' town '], resultWith(['Ann Quux'], ['town'])),
    ).toEqual(['city: kept']);
  });

  test('headings with a hidden value are only counted', () => {
    const columns = [
      'city',
      { name: 'Ann Quux', use: 'remove' },
      { name: 'Bob Zed', use: 'remove' },
    ];
    expect(doneIn(columns, resultWith(['Ann Quux']))).toEqual([
      'city: kept',
      'Bob Zed: removed',
      '1 more column: removed',
    ]);
    expect(doneIn(columns, resultWith(['Ann Quux', 'Bob Zed']))).toEqual([
      'city: kept',
      '2 more columns: removed',
    ]);
  });

  test.each([
    [
      1,
      '1 row has a mix of kept values that no other row has. Our reason: All are staff.',
    ],
    [
      1204,
      '1,204 rows have a mix of kept values that no other row has. Our reason: All are staff.',
    ],
  ])('"Good to know" with %i that stand out', (unique, line) => {
    const plan = checkedPlan({ whyUnique: 'All are staff' }, ['city'], {
      unique,
    });
    expect(linesOf(notePlain(plan)).slice(-2)).toEqual(['Good to know', line]);
  });

  test('without any, nothing comes after what was done', () => {
    expect(doneIn(['city'])).toEqual(['city: kept']);
  });

  test.each([
    ['without a choice', planOf({}, [{ name: 'city', use: '' }])],
    ['before the check', planOf({ file: '1 row, 1 column.' })],
    ['with hidden values', checkedPlan({}, ['a'], { hidden: { a: 1 } })],
    ['with rows that stand out', checkedPlan({}, ['a'], { unique: 1 })],
  ])('there is none %s', (_, plan) => {
    expect(noteText(plan)).toBe('');
    expect(notePlain(plan)).toBe('');
  });
});

const RISKY = ['=1+1', '+a', '-a', '@a'];

describe('R13 and R14: the files', () => {
  test('AC-28: the copy has every row in its order', () => {
    const result = maskText('who,city\nZed,"a, ""b"""\nAnn,\nZed,c\n', [
      { name: 'who', use: 'mask', word: 'Client' },
      'city',
    ]);
    expect(maskedCsv(result)).toBe(
      '\uFEFFwho,city\r\nClient 1,"a, ""b"""\r\nClient 2,\r\nClient 1,c\r\n',
    );
  });

  test.each(RISKY)(
    'AC-28: %s is no formula, in a heading, a cell or a made-up name',
    (risky) => {
      const result = maskText(`${risky},who\n${risky},Ann\n`, [
        risky,
        { name: 'who', use: 'mask', word: risky },
      ]);
      expect(maskedCsv(result)).toBe(
        `\uFEFF'${risky},who\r\n'${risky},'${risky} 1\r\n`,
      );
    },
  );

  test('columns with the same words as a program keep their values', () => {
    const names = ['constructor', '__proto__', '0'];
    expect(maskedCsv(maskText(`${names}\na,b,c\n`, names))).toContain(
      '\r\na,b,c\r\n',
    );
  });

  test('AC-32: the list has each made-up value with the real one', () => {
    const result = maskText('who,city\nZed,x\n"Lee, Ann",x\n', [
      { name: 'who', use: 'mask', word: 'Client' },
      'city',
    ]);
    expect(linksCsv(result)).toBe(
      '\uFEFFmade-up value,real value\r\nClient 1,Zed\r\nClient 2,"Lee, Ann"\r\n',
    );
  });

  test.each(RISKY)('AC-32: %s is no formula in the list', (risky) => {
    const result = maskText(`who\n${risky}\n`, [
      { name: 'who', use: 'mask', word: 'Client' },
    ]);
    expect(linksCsv(result)).toBe(
      `\uFEFFmade-up value,real value\r\nClient 1,'${risky}\r\n`,
    );
  });
});
