import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { looksLikeData, withTable } from './file.js';
import { sheet } from './logic.js';
import { short } from './short.js';
import { isOutOfDate } from './mask.js';
import { checkedPlan, planOf, rawOf, tableOf } from './testPlan.js';

const NEW = { ...createItem(sheet, 'mine', ''), title: 'Mine' };
const fresh = () => {
  let count = 0;
  return () => `new${(count += 1)}`;
};
const open = (plan, text, hasHeadings) =>
  withTable(plan, tableOf(text, hasHeadings), fresh());
const partsOf = ({ columns }, ...parts) =>
  columns.map((column) => parts.map((part) => column[part]));

describe('R8: the first row', () => {
  test('with headings, it gives the names', () => {
    expect(tableOf('city,,city,City\na,b,c,d\n')).toEqual({
      names: ['city', 'Column 2', 'city (2)', 'City'],
      rows: [['a', 'b', 'c', 'd']],
      numbers: [2],
    });
  });

  test('a heading is cut at 200 characters', () => {
    const { names } = tableOf(`${'x'.repeat(200)},${'y'.repeat(201)}\n1,2\n`);
    expect(names).toEqual(['x'.repeat(200), 'y'.repeat(200)]);
  });

  test('one that is cut does not end with a space', () => {
    expect(tableOf(`${'x'.repeat(199)} city\n1\n`).names).toEqual([
      'x'.repeat(199),
    ]);
  });

  test('on the page, a cell is cut after 200 characters', () => {
    const whole = 'x'.repeat(200);
    expect(short('Ann')).toBe('Ann');
    expect(short(whole)).toBe(whole);
    expect(short(`${whole}y`)).toBe(`${whole}...`);
  });

  test('AC-12: without headings, it is a row like the others', () => {
    expect(tableOf('Ann,Boston\nBo,\n', false)).toEqual({
      names: ['Column 1', 'Column 2'],
      rows: [
        ['Ann', 'Boston'],
        ['Bo', ''],
      ],
      numbers: [1, 2],
    });
  });

  test.each([
    'ann@example.com',
    '+1 555 010 1234',
    '555-010-1234',
    '2027-05-03',
    '3 May 2027',
    '42',
    '1,234.50',
  ])('"%s" looks like data', (cell) => {
    expect(looksLikeData(rawOf(`name,"${cell}"\na,b\n`))).toBe(true);
  });

  test.each(['name,email,phone', 'birth date,2nd address,', 'Ann Lee,Boston'])(
    '"%s" does not',
    (line) => {
      expect(looksLikeData(rawOf(`${line}\na,b,c\n`))).toBe(false);
    },
  );
});

describe('R8: opening a file', () => {
  test('gives its size, its columns without a choice, and what they look like', () => {
    const { plan } = open(NEW, 'last_name,contact,city\nx,a@example.com,y\n');
    expect(plan.file).toBe('1 row, 3 columns.');
    expect(partsOf(plan, 'id', 'name', 'use', 'word', 'why', 'found')).toEqual([
      ['new1', 'last_name', '', '', '', 'name'],
      ['new2', 'contact', '', '', '', 'email'],
      ['new3', 'city', '', '', '', ''],
    ]);
  });

  test.each([
    ['a\n1\n', undefined, '1 row, 1 column.'],
    ['a\n1\n', false, '2 rows, 1 column.'],
    [`a,b\n${'1,2\n'.repeat(1204)}`, undefined, '1,204 rows, 2 columns.'],
  ])('its size in words, case %#', (text, hasHeadings, size) => {
    expect(open(NEW, text, hasHeadings).plan.file).toBe(size);
  });

  test('AC-16: choices stay, new columns come at the end, and the check goes', () => {
    const before = checkedPlan(
      { whyUnique: 'All are different' },
      [
        { name: ' last_name ', use: 'mask', word: 'Client', found: 'name' },
        'town',
        { name: 'City', use: 'remove' },
        { name: 'age', use: 'tens' },
      ],
      { unique: 3, hidden: { town: 2 } },
    );
    const own = structuredClone(before);
    const { plan } = open(before, 'city,age,last_name\nBoston,4,x\n');
    expect(plan).toMatchObject({
      title: 'Mine',
      file: '1 row, 3 columns.',
      unique: '',
      whyUnique: '',
    });
    expect(
      partsOf(plan, 'id', 'use', 'word', 'alone', 'hidden', 'unread'),
    ).toEqual([
      ['c1', 'mask', 'Client', '', '', ''],
      ['c2', 'keep', '', '', '', ''],
      ['c3', 'remove', '', '', '', ''],
      ['c4', 'tens', '', '', '', ''],
      ['new1', '', '', '', '', ''],
    ]);
    expect(plan.columns[4].name).toBe('city');
    expect(isOutOfDate(plan)).toBe(true);
    expect(before).toEqual(own);
  });

  test('AC-16: also when every column was there, the copy is checked again', () => {
    const before = checkedPlan({}, ['city']);
    expect(sheet.status(before)).toBe('Ready');
    const { plan } = open(before, 'city\nBoston\n');
    expect(sheet.status(plan)).toBe('Check the copy');
  });

  test('a reason goes when the column now looks like something else', () => {
    const plan = planOf({}, [
      { name: 'contact', found: 'email', why: 'Test addresses' },
      { name: 'code', found: '', why: 'Public' },
      { name: 'other', found: 'phone', why: 'Our own' },
    ]);
    const next = open(
      plan,
      'contact,code,other\na@example.com,b@example.com,v1\n',
    ).plan;
    expect(partsOf(next, 'found', 'why')).toEqual([
      ['email', 'Test addresses'],
      ['email', ''],
      ['', ''],
    ]);
  });

  test('spaces around a name do not count, and a column that is not in the file stays as it was', () => {
    const plan = planOf({ settings: 'x' }, [
      ' contact ',
      { name: 'town', found: 'address', why: 'Public' },
    ]);
    const next = open(plan, 'contact\na@example.com\n').plan;
    expect(next.settings).toBe('');
    expect(partsOf(next, 'found', 'why')).toEqual([
      ['email', ''],
      ['address', 'Public'],
    ]);
  });

  test('100 columns fit, and with one more nothing changes', () => {
    const names = Array.from({ length: 50 }, (_, i) => `a${i}`).join();
    const text = `${names}\n${names}\n`;
    const own = (many) =>
      planOf(
        {},
        Array.from({ length: many }, (_, i) => `own${i}`),
      );
    expect(open(own(50), text).plan.columns).toHaveLength(100);
    expect(open(own(51), text)).toEqual({
      problem:
        "Together, this plan and this file have more than 100 columns. First delete the columns in the plan that aren't in the file.",
    });
  });

  test('AC-29: no value from a row is in the plan', () => {
    const rows =
      'Zqann,zqann@example.com,+1 555 010 9876,1987-06-05,Zqtown\nZqbo,,,,Zqtown\n';
    for (const [text, hasHeadings] of [
      [`a,b,c,d,e\n${rows}`, true],
      [rows, false],
    ]) {
      expect(JSON.stringify(open(NEW, text, hasHeadings))).not.toMatch(
        /zq|9876|1987/i,
      );
    }
  });
});
