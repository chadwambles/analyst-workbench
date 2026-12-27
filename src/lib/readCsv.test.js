import { describe, expect, test } from 'vitest';
import { finish, MOST_COLUMNS, PROBLEMS, tableInSteps } from './readCsv.js';

const read = (text) => finish(tableInSteps(text));

describe('the table in a file', () => {
  test('has its headings, and a row with its number for each line', () => {
    expect(read('Title , State\nPay by card,Open\nRefund,Done\n')).toEqual({
      headings: ['Title', 'State'],
      rows: [
        { number: 2, cells: ['Pay by card', 'Open'] },
        { number: 3, cells: ['Refund', 'Done'] },
      ],
      headingsNumber: 1,
    });
  });

  test.each([
    ['semicolons', 'a;b\n1,5;2'],
    ['tabs', 'a\tb\n1,5\t2'],
    ['the line that Excel writes', 'sep=;\na;b\n1,5;2'],
    ['Windows lines and a mark in front', '\uFEFFa;b\r\n1,5;2\r\n'],
  ])('%s are read', (_, text) => {
    expect(read(text)).toMatchObject({
      headings: ['a', 'b'],
      rows: [{ cells: ['1,5', '2'] }],
    });
  });

  test('a title above the headings and empty rows are left out', () => {
    const { headings, rows } = read(
      'My export,,\na,b,c\n\n1,2,3\n , ,\n4,5,6\n7,8,9\n',
    );
    expect(headings).toEqual(['a', 'b', 'c']);
    expect(rows).toEqual([
      { number: 4, cells: ['1', '2', '3'] },
      { number: 6, cells: ['4', '5', '6'] },
      { number: 7, cells: ['7', '8', '9'] },
    ]);
  });

  test('every row is as wide as the table, without the empty end', () => {
    expect(read('a,b,,,\n1\n1,2,3,,\n')).toEqual({
      headings: ['a', 'b', ''],
      rows: [
        { number: 2, cells: ['1', '', ''] },
        { number: 3, cells: ['1', '2', '3'] },
      ],
      headingsNumber: 1,
    });
  });

  test.each([
    ['a picture', 'PNG\0\0', PROBLEMS.notText],
    ['a web page', '<!doctype html><p>', PROBLEMS.notText],
    ['nothing', '', PROBLEMS.noRows],
    ['only headings', 'a,b\n', PROBLEMS.noRows],
    [
      'too many columns',
      `${'a,'.repeat(MOST_COLUMNS)}a\n1\n`,
      PROBLEMS.columns,
    ],
    ['too many rows', `a\n${'1\n'.repeat(100001)}`, PROBLEMS.rows],
  ])('%s is a problem', (_, text, problem) => {
    expect(read(text)).toEqual({ problem });
  });

  test('100,000 rows and 100 columns fit', () => {
    expect(read(`a\n${'1\n'.repeat(100000)}`).rows).toHaveLength(100000);
    expect(read(`${'a,'.repeat(99)}a\n1\n`).headings).toHaveLength(100);
  });

  test('it says now and then how many rows it has', () => {
    const steps = tableInSteps(`a,b\n${'1,2\n'.repeat(6000)}`);
    const first = steps.next();
    expect(first).toEqual({ done: false, value: 2498 });
  });
});

test('a quote without an end is named, and nothing is read', () => {
  const read = (text) => finish(tableInSteps(text));
  expect(read('Title,Size\nPay,3\n"Print,2\nSend,1\n')).toEqual({
    problem:
      "A quote in row 3 has no end, so the rest of the file can't be read. Fix that row, and open the file again. Nothing was read.",
  });
  expect(read('Title,Size\n5" pipe,3\n').rows).toHaveLength(1);
});

test('keepsTitle: a first row with one filled cell is the first row', () => {
  const text = 'Ann Quux,\nBob Zed,York\nCy Moor,Bath\n';
  const headingsOf = (options) => finish(tableInSteps(text, options)).headings;
  expect(headingsOf()).toEqual(['Bob Zed', 'York']);
  expect(headingsOf({ keepsTitle: true })).toEqual(['Ann Quux', '']);
});
