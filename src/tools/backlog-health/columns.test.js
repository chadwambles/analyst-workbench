import { describe, expect, test } from 'vitest';
import { guessColumns, itemsFrom, unclearDate } from './columns.js';
import { ageOf } from './dates.js';

const rowsOf = (...rows) => rows.map((cells) => ({ cells }));
const none = {
  title: null,
  number: null,
  size: null,
  why: null,
  created: null,
  started: null,
  state: null,
};

describe('guessing the columns', () => {
  test('without letter case, marks and "Custom field (...)"', () => {
    expect(
      guessColumns([
        ' custom field (Story  points) ',
        'Issue -- Key',
        'SUMMARY',
      ]),
    ).toEqual({ ...none, size: 0, number: 1, title: 2 });
    // Only when it is around the whole heading.
    expect(guessColumns(['My custom field (Size)', 'x'])).toEqual(none);
    expect(guessColumns(['Custom field (Size) old'])).toEqual(none);
  });

  test('one column is only chosen once', () => {
    expect(guessColumns(['Name', 'Name', 'Item'])).toMatchObject({ title: 0 });
    expect(guessColumns(['Foo', 'Bar'])).toEqual(none);
  });
});

describe('dates that can be read two ways', () => {
  test('the first one is asked about, without the spaces', () => {
    const rows = rowsOf(
      ['', 'x'],
      ['2027-01-01', ' 3/4/2027 '],
      ['', '5/6/2027'],
    );
    expect(unclearDate(rows, [0, 1])).toBe('3/4/2027');
    expect(unclearDate(rows, [null, undefined, 0])).toBeNull();
    expect(unclearDate(rows, [])).toBeNull();
    expect(unclearDate(rowsOf(['x', '3/4/2027']), [null, null])).toBeNull();
  });

  test('a column that shows its order is not asked about, and is read that way', () => {
    const chosen = { title: 0, created: 1, started: 2 };
    const rows = rowsOf(
      ['A', '3/4/2027', '3/4/2027'],
      ['B', '20/4/2027', '4/20/2027'],
      ['C', ' soon ', '4/4/2027'],
    );
    expect(unclearDate(rows, [1, 2])).toBeNull();
    const dates = (isDayFirst) =>
      itemsFrom(rows, chosen, isDayFirst).items.map(({ created, started }) => [
        created,
        started,
      ]);
    const right = [
      ['2027-04-03', '2027-03-04'],
      ['2027-04-20', '2027-04-20'],
      ['soon', '2027-04-04'],
    ];
    expect(dates(false)).toEqual(right);
    expect(dates(true)).toEqual(right);
  });

  test('one that stays unclear is read as the visitor says', () => {
    const read = (isDayFirst) =>
      itemsFrom(rowsOf(['A', '3/4/2027']), { title: 0, created: 1 }, isDayFirst)
        .items[0].created;
    expect(read(false)).toBe('2027-03-04');
    expect(read(true)).toBe('2027-04-03');
  });
});

describe('the items', () => {
  const read = (cells, chosen = { title: 0, why: 1 }) =>
    itemsFrom(rowsOf(cells), chosen, false).items[0];

  test('text on one line, without spaces around it, cut at its limit', () => {
    expect(read([' Pay \n by  card ', '']).title).toBe('Pay by card');
    expect(read([`${'a'.repeat(199)} b`]).title).toBe('a'.repeat(199));
    expect(read(['Pay', '']).number).toBe('');
    expect(read(['Pay']).why).toBe('');
  });

  test('only a text that starts with a tag is HTML', () => {
    expect(read(['A', '<p>One</p><p>two&nbsp;three</p>']).why).toBe(
      'One two three',
    );
    expect(read(['A', 'Use the <b> key']).why).toBe('Use the <b> key');
    expect(read(['A', 'Use<b> key']).why).toBe('Use<b> key');
    expect(read(['A', ' \n<p>One</p>']).why).toBe('One');
  });
});

test('without a date there is no age', () => {
  expect(ageOf('soon', '2027-06-01')).toBeNull();
  expect(ageOf('2027-06-01', '')).toBeNull();
  expect(ageOf('2027-05-31', '2027-06-01')).toBe(1);
  expect(ageOf('2027-06-02', '2027-06-01')).toBeNull();
});
