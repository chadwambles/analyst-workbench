import { describe, expect, test } from 'vitest';
import { goneFrom, toLines, toText, withText } from './lines.js';

// A query with this text. whys: { [line]: reason }, with lines counted from 1. The ids
// of the lines are l1, l2.
const queryOf = (text, { whys = {}, ...parts } = {}) => ({
  id: 'q1',
  ...parts,
  lines: toLines(text).map((line, index) => ({
    id: `l${index + 1}`,
    why: whys[index + 1] ?? '',
    ...line,
  })),
});

const line = (text, indent = '') => ({ text, indent });

describe('R7: the lines of a pasted query', () => {
  test('AC-6: empty lines and the spaces in front stay', () => {
    const text = '\n\nSELECT id,\n  total\n\nFROM orders\n';
    expect(toLines(text)).toEqual([
      line(''),
      line(''),
      line('SELECT id,'),
      line('total', '2'),
      line(''),
      line('FROM orders'),
      line(''),
    ]);
    expect(toText(toLines(text))).toBe(text);
  });

  test.each([
    ['one line', 'SELECT 1', [line('SELECT 1')]],
    [
      'line breaks of Windows',
      'SELECT id\r\nFROM orders',
      [line('SELECT id'), line('FROM orders')],
    ],
    ['a tab in front', '\tid', [line('id', '4')]],
    ['two tabs in front', '\t\tid', [line('id', '8')]],
    ['12 spaces in front', `${' '.repeat(12)}id`, [line('id', '12')]],
    [
      'spaces behind',
      'SELECT id  \nFROM a \t',
      [line('SELECT id'), line('FROM a')],
    ],
    ['spaces inside', 'a  =  b', [line('a  =  b')]],
    [
      'accents, emoji and signs',
      '=1\n+2\n-- caf\u00e9 \u{1F680}\n@day',
      [line('=1'), line('+2'), line('-- caf\u00e9 \u{1F680}'), line('@day')],
    ],
  ])('%s', (_, text, lines) => {
    expect(toLines(text)).toEqual(lines);
  });

  test('toText turns a tab in front into 4 spaces', () => {
    expect(toText(toLines('SELECT\n\tid'))).toBe('SELECT\n    id');
  });

  test('AC-8: 500 lines of 5,000 characters fit, and one more of either does not', () => {
    const many = (count) => Array(count).fill('SELECT 1').join('\n');
    expect(toLines(many(500))).toHaveLength(500);
    expect(toLines(many(501))).toBeNull();
    expect(toLines(`a\n${'x'.repeat(5000)}`)).toHaveLength(2);
    expect(toLines(`a\n${'x'.repeat(5001)}`)).toBeNull();
  });
});

describe('R7: a reason stays with its line', () => {
  const FIRST = 'SELECT *\nFROM orders\nLIMIT 10';
  const WHYS = { 1: 'Only a look', 3: 'Any ten will do' };
  let made = 0;
  const change = (text, query = queryOf(FIRST, { whys: WHYS })) =>
    withText(query, text, () => `new${(made += 1)}`);
  const reasons = ({ lines }) => lines.map(({ text, why }) => [text, why]);

  test('AC-7: a line above it moves it down, and it is still the same line', () => {
    const { lines } = change(`-- Orders\n${FIRST}`);
    expect(lines.slice(1)).toEqual(queryOf(FIRST, { whys: WHYS }).lines);
    expect(lines[0]).toMatchObject({ text: '-- Orders', why: '' });
    expect(new Set(lines.map(({ id }) => id)).size).toBe(4);
  });

  test.each([
    [
      'a line below it',
      'SELECT *\nFROM orders\nWHERE id > 5\nLIMIT 10',
      ['Only a look', '', '', 'Any ten will do'],
    ],
    [
      'a line above it is deleted',
      'FROM orders\nLIMIT 10',
      ['', 'Any ten will do'],
    ],
    [
      'it moves up',
      'LIMIT 10\nSELECT *\nFROM orders',
      ['Any ten will do', 'Only a look', ''],
    ],
    [
      'other spaces in front',
      '  SELECT *\nFROM orders\n    LIMIT 10',
      ['Only a look', '', 'Any ten will do'],
    ],
    [
      'its own words change',
      'SELECT *\nFROM orders\nLIMIT 20',
      ['Only a look', '', ''],
    ],
  ])('%s', (_, text, whys) => {
    const next = change(text);
    expect(next.lines.map(({ why }) => why)).toEqual(whys);
    expect(toText(next.lines)).toBe(text);
  });

  test('of two lines with the same words, each keeps its own', () => {
    const query = queryOf('UNION\nUNION', { whys: { 2: 'On purpose' } });
    expect(reasons(change('SELECT 1\nUNION\nUNION', query))).toEqual([
      ['SELECT 1', ''],
      ['UNION', ''],
      ['UNION', 'On purpose'],
    ]);
  });

  test('the rest of the query stays, and the old one is not changed', () => {
    const query = queryOf(FIRST, {
      whys: WHYS,
      title: 'Mine',
      database: 'mysql',
    });
    const before = structuredClone(query);
    expect(change('SELECT 1', query)).toMatchObject({
      id: 'q1',
      title: 'Mine',
      database: 'mysql',
    });
    expect(query).toEqual(before);
  });

  test('AC-8: over the limit there is nothing', () => {
    expect(change('SELECT 1\n'.repeat(501))).toBeNull();
    expect(change('x'.repeat(5001))).toBeNull();
  });
});

describe('R7: a line that goes away and comes back', () => {
  let count = 0;
  const newId = () => `n${(count += 1)}`;
  const type = ({ query, gone }, text) => {
    const next = withText(query, text, newId, gone);
    return { query: next, gone: goneFrom(query, next, gone) };
  };
  const START = 'SELECT id\nFROM orders\nLIMIT 10';
  const start = () => ({
    query: queryOf(START, { whys: { 3: 'Any ten will do' } }),
    gone: [],
  });
  const whysOf = ({ query }) => query.lines.map(({ why }) => why);

  test('a line that is cut and pasted somewhere else keeps its reason', () => {
    const cut = type(start(), 'SELECT id\nFROM orders');
    expect(whysOf(cut)).toEqual(['', '']);
    const pasted = type(cut, 'SELECT id\nLIMIT 10\nFROM orders');
    expect(whysOf(pasted)).toEqual(['', 'Any ten will do', '']);
  });

  test('a letter that is typed and taken out again keeps the reason', () => {
    const changed = type(start(), `${START}0`);
    expect(whysOf(changed)).toEqual(['', '', '']);
    expect(whysOf(type(changed, START))).toEqual(['', '', 'Any ten will do']);
  });

  test('a reason comes back once, and not for a new line with the same words', () => {
    const back = type(type(start(), `${START}0`), START);
    expect(back.gone).toEqual([]);
    const more = type(back, `${START}\nUNION ALL\n${START}`);
    expect(whysOf(more)).toEqual(['', '', 'Any ten will do', '', '', '', '']);
  });

  test('a reason that was taken out does not come back', () => {
    const back = type(type(start(), `${START}0`), START);
    const cleared = {
      gone: back.gone,
      query: {
        ...back.query,
        lines: back.query.lines.map((line) => ({ ...line, why: '' })),
      },
    };
    expect(whysOf(type(type(cleared, `${START}0`), START))).toEqual([
      '',
      '',
      '',
    ]);
  });

  test('everything out, and then back in', () => {
    const empty = type(start(), '');
    expect(whysOf(type(empty, START))).toEqual(['', '', 'Any ten will do']);
  });
});

test('R7: the line being typed in stays the same line, and only that one', () => {
  const query = queryOf('SELECT a\nFROM t\nLIMIT 10');
  const ids = (text) =>
    withText(query, text, () => 'new').lines.map(({ id }) => id);
  const [first, second, third] = query.lines.map(({ id }) => id);
  expect(ids('SELECT a\nFROM tt\nLIMIT 10')).toEqual([first, second, third]);
  expect(ids('SELECT a\nFROM t\nLIMIT 1')).toEqual([first, second, third]);
  expect(ids('SELECT b\nFROM t\nLIMIT 10')).toEqual([first, second, third]);
  // Two at once, or one that became two, are other lines.
  expect(ids('SELECT b\nFROM u\nLIMIT 10')).toEqual(['new', 'new', third]);
  expect(ids('SELECT a\nFROM\nt\nLIMIT 10')).toEqual([
    first,
    'new',
    'new',
    third,
  ]);
  expect(ids('SELECT a\nLIMIT 10')).toEqual([first, third]);
});

test('R7: spaces in front that are no number are left out', () => {
  for (const [indent, text] of [
    ['3', '   a'],
    [' 12 ', `${' '.repeat(12)}a`],
    ['1200', 'a'],
    ['x3', 'a'],
    ['3x', 'a'],
  ]) {
    expect(toText([line('a', indent)])).toBe(text);
  }
});

test('R7: what went away is only forgotten when it is back', () => {
  const query = queryOf('SELECT a\nLIMIT 10', { whys: { 2: 'Any ten' } });
  const change = (text, gone) => withText(query, text, () => 'new', gone);
  const lost = goneFrom(query, change('SELECT a'), []);
  expect(lost).toEqual([query.lines[1]]);
  // Nothing went, so the ones before stay, until their line is there again.
  expect(goneFrom(query, query, [{ text: 'x', why: 'y' }])).toEqual([
    { text: 'x', why: 'y' },
  ]);
  expect(goneFrom(query, query, [{ text: 'LIMIT 10', why: 'y' }])).toEqual([
    { text: 'LIMIT 10', why: 'y' },
  ]);
  expect(goneFrom(query, query, lost)).toEqual([]);
});
