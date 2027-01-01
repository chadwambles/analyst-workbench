// "Copy what was found", from the rules of milestone 78.
import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { foundCopy, foundText } from './foundText.js';
import { cleaned, sheet, withAnswer, withKind, withPaste } from './logic.js';

const NOW = '2027-05-20T09:00:00.000Z';
const GONE = "The values weren't there any more, so this has none of them.";
const newColumn = () => createItem(sheet, 'c1', NOW);

// answers: what the visitor said, such as { order: 'dmy' }. parts: the title and the reason.
function build(values, { kind = 'date', answers = {}, ...parts } = {}) {
  let item = withPaste(newColumn(), values);
  if (kind) item = withKind(item, kind, values);
  for (const [id, answer] of Object.entries(answers))
    item = withAnswer(item, id, answer, values);
  item = { ...item, title: 'Order dates', ...parts };
  return { item, found: cleaned(item, values) };
}
const copied = (...given) => {
  const { item, found } = build(...given);
  return foundText(item, found);
};
const refreshed = (...given) =>
  foundText(JSON.parse(JSON.stringify(build(...given).item)), null);
const linesOf = (text) => text.split(/\r\n|\r|\n/);

describe('AC-65: what is in it', () => {
  // Nine that are clean, a heading on line 1, and an empty line 11.
  const VALUES = [
    'Order date',
    '3/4/2027',
    ...Array(8).fill('14/3/2027'),
    '',
    '31/4/2027',
    'Quokka 7',
  ];
  test('the title, how it was read, the counts, what is left and the reason', () => {
    const text = copied(VALUES, { keep: 'Cancelled orders' });
    const lines = linesOf(text);
    expect(lines[0]).toBe('What was found in "Order dates"');
    expect(lines[1]).toBe('');
    expect(lines[2]).toMatch(/^• /);
    expect(text).toContain(
      '14/3/2027 on line 3 proves that the day comes first.',
    );
    // 13 lines, without the heading and the empty one.
    for (const count of ['11 values', '9 clean', '2 left'])
      expect(text).toContain(count);
    expect(text).toContain("Doesn't exist");
    expect(text).toContain('line 12, 31/4/2027');
    expect(text).toContain('Has letters in it');
    expect(text).toContain('line 13, Quokka 7');
    expect(text).not.toMatch(/line 1,|line 11,/);
    expect(text.lastIndexOf('Cancelled orders')).toBeGreaterThan(
      Math.max(text.indexOf('31/4/2027'), text.indexOf('Quokka 7')),
    );
    expect(text).not.toContain(GONE);
  });
  test('what it was read as when it was an answer', () => {
    expect(copied(['3/4/2027'], { answers: { order: 'dmy' } })).toContain(
      'The day comes first. So a date such as 3/4/2027 is April 3. Nothing in the column proves it.',
    );
  });
  const FILL = ['1.5', '2.5'];
  test.each([
    [
      'both orders',
      ['14/3/2027', '3/14/2027', '5/6/2027'],
      {},
      [
        'This column has both orders. No formula can fix this',
        'Unclear',
        'line 3, 5/6/2027',
      ],
    ],
    [
      'before 1900',
      ['2027-03-04', '1899-12-31'],
      {},
      ['Before 1900', 'line 2, 1899-12-31'],
    ],
    [
      '29 February',
      ['2028-02-29', '2027-02-29'],
      {},
      ["Doesn't exist", 'line 2, 2027-02-29'],
    ],
    [
      'an ID',
      [...FILL, '00123', '1234567890123456'],
      { kind: 'number' },
      ['Looks like an ID', 'line 3, 00123', 'line 4, 1234567890123456'],
    ],
    [
      'letters',
      [...FILL, '5 kg'],
      { kind: 'number' },
      ['Has letters in it', 'line 3, 5 kg'],
    ],
    [
      'two currencies',
      ['$1.50', '€3.50'],
      { kind: 'number' },
      [
        "There are different currencies in this column: $ and €. The clean values don't say which is which.",
      ],
    ],
    [
      'more than 15 digits',
      ['0.30000000000000004', '1.5'],
      { kind: 'number' },
      [
        'Some numbers have more than 15 digits. A sheet keeps 15, so the last ones become 0.',
      ],
    ],
    [
      'a short year beside dates that do not show where it is',
      ['14/3/2027', '27-03-14'],
      { answers: { years: '2000' } },
      [
        'Paste the short dates by themselves to say which.',
        'Unclear',
        'line 2, 27-03-14',
      ],
    ],
  ])('%s', (_, values, parts, expected) => {
    const text = copied(values, parts);
    for (const words of expected) expect(text).toContain(words);
  });
  test('the same value twice has both lines', () => {
    const text = copied(['2027-03-04', 'soon 1', '2027-03-05', 'soon 1']);
    expect(text).toContain('line 2, soon 1');
    expect(text).toContain('line 4, soon 1');
  });
  test('nothing is left', () => {
    const text = copied(['2027-03-04', '2027-03-05']);
    expect(linesOf(text)[0]).toBe('What was found in "Order dates"');
    for (const count of ['2 values', '2 clean', '0 left'])
      expect(text).toContain(count);
    expect(text).not.toMatch(/correct|line \d/i);
  });
  test('only spaces are no reason', () => {
    const values = ['2027-03-04', 'soon 1'];
    expect(copied(values, { keep: '   ' })).toBe(copied(values, { keep: '' }));
  });
});

describe('AC-65: how many values, and how long', () => {
  const odd = (count) =>
    Array.from({ length: count }, (_, at) => `soon ${1001 + at}`);
  test('50 are all there, with their lines', () => {
    const text = copied(['2027-03-04', ...odd(50)]);
    odd(50).forEach((value, at) =>
      expect(text).toContain(`line ${at + 2}, ${value}`),
    );
    expect(text).toContain('50 left');
    expect(text).not.toMatch(/and \d+ more/);
  });
  test('of 51, the first 50 are there', () => {
    const text = copied(['2027-03-04', ...odd(51)]);
    for (const value of odd(50)) expect(text).toContain(value);
    expect(text).not.toContain('soon 1051');
    expect(text).toContain('51 left');
    expect(text).toContain('and 1 more');
  });
  test('the limit is for each reason', () => {
    const text = copied([
      '2027-03-04',
      ...odd(51),
      ...Array(62).fill('31/4/2027'),
    ]);
    expect(text).toContain('soon 1050');
    expect(text).not.toContain('soon 1051');
    expect(text).toContain('and 1 more');
    // Line 53 is the first of these, and line 102 the 50th.
    expect(text).toContain('line 102, 31/4/2027');
    expect(text).not.toContain('line 103,');
    expect(text).toContain('and 12 more');
  });
  test('a value of 40 characters is whole, and one of 41 is cut', () => {
    const whole = `1${'x'.repeat(39)}`;
    expect(copied(['2027-03-04', whole])).toMatch(/1x{39}(?!x|\.\.\.)/);
    const text = copied(['2027-03-04', `${whole}x`]);
    expect(text).toContain(`line 2, ${whole}...`);
    expect(text).not.toContain(`${whole}x`);
  });
  test('no emoji is cut in half', () => {
    const text = copied(['2027-03-04', `1${'😀'.repeat(30)}`]);
    expect(text).toContain('1😀😀');
    expect(text.isWellFormed()).toBe(true);
  });
});

describe('AC-66: after a refresh', () => {
  test.each([
    [
      'dates with a proof',
      ['Wombat', '17/3/2027', '5/6/2027', '31/9/2027', 'Quokka 7'],
      {},
      ["Doesn't exist", 'Has letters in it', '4 values', '2 clean', '2 left'],
    ],
    [
      'both orders',
      ['17/3/2027', '3/17/2027', '5/6/2027'],
      {},
      ['This column has both orders.', 'Unclear', '1 left'],
    ],
    [
      'numbers with a proof',
      ['8,5', '867,53', '0086753', 'Quokka 7'],
      { kind: 'number' },
      ['Looks like an ID', 'Has letters in it', '2 left'],
    ],
    [
      'two currencies',
      ['$867.53', '€8675.30', 'Quokka 7'],
      { kind: 'number' },
      ['Has letters in it', '1 left'],
    ],
  ])('no value is there: %s', (_, values, parts, expected) => {
    const keep = 'I asked Finance';
    const text = refreshed(values, { ...parts, keep });
    for (const value of values) expect(text).not.toContain(value);
    expect(text).not.toMatch(/Quokka|Wombat|8675|2027-0|line \d/);
    const lines = linesOf(text.trimEnd());
    expect(lines[0]).toBe('What was found in "Order dates"');
    for (const words of [...expected, keep]) expect(text).toContain(words);
    expect(lines.at(-1)).toBe(GONE);
  });
});

describe('there is nothing to copy', () => {
  test('a new column', () => {
    expect(foundText(newColumn(), null)).toBe('');
  });
  test.each([
    ['only spaces are pasted', ['  ', ''], { kind: '' }],
    ['dates or numbers is still asked', ['45000', '45001'], { kind: '' }],
    ['the order is still asked', ['3/4/2027', '31/4/2027'], {}],
    ['the order is still asked, with a reason', ['3/4/2027'], { keep: 'Fine' }],
    ['the century is still asked', ['14/3/31'], {}],
    ['the sign is still asked', ['1,234', '5 kg'], { kind: 'number' }],
    [
      'what a short date starts with is still asked',
      ['27-03-14', '26-01-02'],
      {},
    ],
  ])('%s', (_, values, parts) => {
    expect(copied(values, parts)).toBe('');
    expect(refreshed(values, parts)).toBe('');
  });
});

describe('AC-67: nothing in it runs in a sheet', () => {
  // "zq" is in no word of the tool, so no line may start with it.
  const expectSafe = (text) => {
    expect(text).toMatch(/zq/i);
    expect(text).not.toContain('\t');
    for (const line of linesOf(text).filter((one) => one !== ''))
      expect(line).toMatch(/^(•|(?!zq)[a-z])/i);
  };
  // A paste has one value on each line, so none has a tab or line break in it. These are put
  // in what was found, for a value that ever gets there in another way.
  const withValues = (all, parts) => {
    const safe = all.map((_, at) => `soon ${at + 1}`);
    const { item, found } = build(['2027-03-04', ...safe], parts);
    const rows = found.rows.map((row) =>
      row.line > 1 ? { ...row, value: all[row.line - 2] } : row,
    );
    return foundText(item, { ...found, rows });
  };
  const BAD = [
    ...['=zq', '+zq', '-zq', '@zq', '＝zq', '＋zq', '－zq', '＠zq'],
    ...['\t=zq', '\n=zq', '\r=zq', '\r\n=zq', 'zq\tzq', 'zq\nzq', 'zq\n\nzq'],
    ...['"zq\n=zq"', ' =zq'],
  ];
  test.each(BAD)('%j as a title, a value and a reason', (bad) => {
    const values = ['2027-03-04', 'soon 1'];
    for (const make of [copied, refreshed]) {
      expectSafe(make(values, { title: bad }));
      expectSafe(make(values, { keep: bad }));
    }
    expectSafe(withValues([bad]));
  });
  test.each(BAD.filter((bad) => !/[\t\r\n]/.test(bad)))(
    '%j as a value that is pasted',
    (bad) => {
      expectSafe(copied(['2027-03-04', bad]));
      expectSafe(copied(['1.5', bad], { kind: 'number' }));
    },
  );
  test('a tab and a line break become a space', () => {
    const text = withValues(['soon\t1', 'soon\n2'], {
      title: 'Order\tdates\nof May',
      keep: 'two\toffices\nand a shop',
    });
    expect(linesOf(text)[0]).toBe('What was found in "Order dates of May"');
    expect(text).toContain('line 2, soon 1');
    expect(text).toContain('line 3, soon 2');
    expect(text).toContain('two offices and a shop');
  });
  test('with any title, values and reason', async () => {
    const bad = fc
      .array(
        fc.constantFrom(
          ...['=', '+', '-', '@', '＝', '\t', '\n', '\r', ' ', '"', '•', 'zq'],
        ),
        { minLength: 1, maxLength: 8 },
      )
      .map((parts) => `${parts.join('')}zq`);
    await fc.assert(
      fc.property(
        bad,
        fc.array(bad, { minLength: 1, maxLength: 5 }),
        bad,
        (title, values, keep) => {
          expectSafe(withValues(values, { title, keep }));
          expectSafe(refreshed(['2027-03-04', 'soon 1'], { title, keep }));
        },
      ),
      { numRuns: 300 },
    );
  });
});

test('the line at the button says whether the copy has values', () => {
  const line = (values, answers = {}) => {
    const start = withPaste(createItem(sheet, 'c1', NOW), values);
    const item = Object.entries(answers).reduce(
      (own, [id, said]) => withAnswer(own, id, said, values),
      start,
    );
    return foundCopy(item, cleaned(item, values)).line;
  };
  const NONE = 'The copy has no values from your column.';
  const SOME = 'The copy has values from your column.';
  expect(line(['2027-03-04', '2027-03-05'])).toBe(NONE);
  expect(line(['3/4/2027', '5/6/2027'], { order: 'dmy' })).toBe(NONE);
  expect(line(['14/3/2027'])).toBe(SOME);
  expect(line(['2027-03-04', '31/4/2027'])).toBe(SOME);
});
test('after a refresh it never asks to paste the column again', () => {
  const short = ['27-03-14', '26-01-02'];
  const first = withPaste(createItem(sheet, 'c1', NOW), short);
  const said = withAnswer(
    withAnswer(first, 'order', 'ymd', short),
    'years',
    '2000',
    short,
  );
  const next = withPaste(said, ['2027-03-04', '2027-03-05']);
  expect(foundText(next, null)).toContain('2 values, 2 clean, 0 left.');
  expect(foundText(next, null)).not.toContain('Paste the column again');
});

describe('an answer is said so that somebody else understands it', () => {
  const PROOF = 'Nothing in the column proves it.';
  test.each([
    [['27-03-14', '26-01-02'], 'ymd', 'March 14, 2027'],
    [['27-03-14', '26-01-02'], 'dmy', 'March 27, 2014'],
    [['3/4/2027'], 'dmy', 'April 3'],
    [['3/4/2027'], 'mdy', 'March 4'],
    [['05-03-04'], 'mdy', 'May 3, 2004'],
  ])('%j, %s', (values, order, date) => {
    const answers = { order, years: '2000' };
    const text = copied(values, { answers });
    expect(text).toMatch(
      new RegExp(`So a date such as .* is ${date}\\. ${PROOF}`),
    );
    expect(text).not.toContain('You said so');
    expect(refreshed(values, { answers })).toContain(`${date}. ${PROOF}`);
  });
  test.each([
    ['comma', 'So 1.234 is more than 1 thousand.'],
    ['period', 'So 1.234 is a little more than 1.'],
  ])('amounts, %s', (mark, words) => {
    const parts = { kind: 'number', answers: { mark } };
    expect(copied(['1.234', '5.678'], parts)).toContain(`${words} ${PROOF}`);
  });
  test('the century, only with years of two digits', () => {
    const answers = { order: 'dmy', years: '1900' };
    expect(copied(['3/4/31'], { answers })).toContain(
      'up to 29 is in the 2000s, and the rest in the 1900s.',
    );
    expect(copied(['3/4/2027'], { answers })).not.toContain('two digits');
  });
});

test('the value that proves the year is in the copy, and the line says so', () => {
  const { item, found } = build(['85-03-14', '3/3/2027'], {
    answers: { years: '2000' },
  });
  expect(foundText(item, found)).toContain('85-03-14 on line 1');
  expect(foundCopy(item, found).line).toBe(
    'The copy has values from your column.',
  );
});
test('the century is said for 03-03-03, and never for numbers', () => {
  const answers = { years: '2000' };
  expect(copied(['14/3/2027', '03-03-03'], { answers })).toContain(
    'Years of two digits: all are in the 2000s.',
  );
  const numbers = copied(['(500 )', '(750 )'], { kind: 'number', answers });
  expect(numbers).not.toContain('two digits');
});

test('one value is not "1 values"', () => {
  expect(linesOf(copied(['14/3/2027']))).toContain(
    '• 1 value, 1 clean, 0 left.',
  );
});
