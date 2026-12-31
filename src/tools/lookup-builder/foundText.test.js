// "Copy what was found", from the rules of milestone 78.
import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { foundCopy, foundText } from './foundText.js';
import { sheet, withChoice, withFound, withTable } from './logic.js';
import { workOut } from './match.js';

const NOW = '2027-05-20T09:00:00.000Z';
const GONE = "The rows weren't open any more, so this has no values.";
const NUMBERS = { findKind: 'number', matchKind: 'number' };
const STEPS = { mode: 'steps', ...NUMBERS };
const newLookup = () => createItem(sheet, 'l1', NOW);

// values: those to find. second: rows of [ID, what comes back].
function build(values, second, parts = {}) {
  const { heads = ['ID', 'Price'], find = 'ID', ...choices } = parts;
  const tables = {
    first: { columns: [find], rows: values.map((value) => [value]) },
    second: { columns: heads, rows: second },
  };
  const pasted = withTable(
    withTable(newLookup(), 'first', tables.first),
    'second',
    tables.second,
  );
  const item = withFound(
    {
      ...pasted,
      title: 'Prices for the orders',
      find,
      match: 'ID',
      ...choices,
      columns: pasted.columns.map((column) => ({
        ...column,
        bring:
          column.table === 'second' && column.name === 'Price' ? 'yes' : 'no',
      })),
    },
    tables,
  );
  return { item, tables, result: workOut(item, tables) };
}
const copied = (...given) => {
  const { item, result } = build(...given);
  return foundText(item, result);
};
const refreshed = (...given) =>
  foundText(JSON.parse(JSON.stringify(build(...given).item)), null);
const list = (...ids) => ids.map((id, at) => [id, `b${at + 1}`]);
const linesOf = (text) => text.split(/\r\n|\r|\n/);
const names = (count) =>
  Array.from({ length: count }, (_, at) => `P-${1001 + at}`);

test('AC-60: the text of the example in the rules', () => {
  const text = copied(
    ['P-17', 'P-04', 'P-20', 'P-31'],
    list('P-04', 'P-01', 'P-04'),
    { keep: 'these are gift cards, without a price' },
  );
  const lines = linesOf(text);
  expect(lines[0]).toBe('What was found in "Prices for the orders"');
  expect(lines[1]).toBe('');
  expect(lines[2]).toMatch(/^• /);
  expect(lines).toContain('• 3 values have no match: P-17; P-20; P-31.');
  expect(lines).toContain(
    '• P-04 is there 2 times, and the rows differ. Only the first one is found.',
  );
  expect(lines).toContain(
    'Keep it because: these are gift cards, without a price',
  );
  expect(text).not.toContain(GONE);
});

describe('AC-60: each kind of finding', () => {
  const long = 'y'.repeat(256);
  const TEXT_IN_SECOND = { findKind: 'number', matchKind: 'text' };
  test.each([
    ['no match', ['P-09'], list('P-01'), {}, ['1 value has no match: P-09.']],
    [
      'there twice, and the same',
      ['P-04'],
      [
        ['P-04', '7'],
        ['P-04', '7'],
      ],
      {},
      ['P-04', 'It makes no difference here, because they say the same.'],
    ],
    [
      'two that are there twice',
      ['P-04', 'P-05'],
      list('P-04', 'P-05', 'P-04', 'P-05'),
      {},
      ['P-04', 'P-05'],
    ],
    [
      'a space',
      ['P-09'],
      list('P-09 '),
      {},
      [
        'P-09 has a space at the end in the second table. Without it, it matches.',
      ],
    ],
    [
      'number and text',
      ['1', '2'],
      list('1', '2'),
      TEXT_IN_SECOND,
      [
        'ID is a number in the first table and text in the second, so nothing matches. Make them the same.',
      ],
    ],
    [
      'both in one column',
      ['1', 'x2', 'x3'],
      list('1'),
      NUMBERS,
      ["2 of the 3 values in ID are text. Those don't match a number."],
    ],
    [
      'steps out of order',
      ['7'],
      list('0', '10,000', '5,000'),
      STEPS,
      ['The steps have to go up. 5,000 comes after 10,000.'],
    ],
    [
      'below the first step',
      ['-17', '-23', '5'],
      list('0', '10'),
      STEPS,
      ['2 values are below the first step', '-17', '-23'],
    ],
    [
      'a sign with a meaning',
      ['A*'],
      list('A*'),
      {},
      [
        'A* finds the first value that starts with A in VLOOKUP and MATCH. XLOOKUP looks for the sign itself.',
      ],
    ],
    [
      'to the left',
      ['P-01'],
      [['4.50', 'P-01']],
      { heads: ['Price', 'ID'] },
      [
        "VLOOKUP can't look to the left, so it isn't offered for a column to the left of ID.",
      ],
    ],
    [
      'too long',
      [long],
      list(long),
      {},
      ['In Excel, VLOOKUP and MATCH give #VALUE! for it', 'yyyyyyyy'],
    ],
  ])('%s', (_, values, second, parts, expected) => {
    const text = copied(values, second, parts);
    for (const words of expected) expect(text).toContain(words);
  });
});

describe('AC-60: how many values, and how long', () => {
  test('50 are all there', () => {
    const text = copied(names(50), list('P-01'));
    for (const name of names(50)) expect(text).toContain(name);
    expect(text).toContain('50 values have no match');
    expect(text).not.toMatch(/and \d+ more/);
  });
  test.each([
    [51, 'and 1 more'],
    [62, 'and 12 more'],
  ])('of %i, the first 50 are there', (count, more) => {
    const text = copied(names(count), list('P-01'));
    for (const name of names(50)) expect(text).toContain(name);
    expect(text).not.toContain('P-1051');
    expect(text).toContain(more);
    expect(text).toContain(`${count} values have no match`);
  });
  test('the limit is for each finding', () => {
    // 51 without a match, and 51 that are there twice.
    const twice = Array.from({ length: 51 }, (_, at) => `Q-${1001 + at}`);
    const text = copied([...names(51), ...twice], list(...twice, ...twice));
    for (const start of ['P', 'Q']) {
      expect(text).toContain(`${start}-1050`);
      expect(text).not.toContain(`${start}-1051`);
    }
    expect(text.match(/and 1 more\b/g)).toHaveLength(2);
  });
  test('a value of 40 characters is whole, and one of 41 is cut', () => {
    expect(copied(['x'.repeat(40)], list('P-01'))).toMatch(/x{40}(?!x|\.\.\.)/);
    const text = copied(['x'.repeat(41)], list('P-01'));
    expect(text).toMatch(/x{30}/);
    expect(text).not.toContain('x'.repeat(41));
    expect(text).toMatch(/x(\.\.\.|…)/);
  });
  test('a long value is cut in the other findings too', () => {
    const value = 'x'.repeat(60);
    for (const text of [
      copied([value], list(value, value)),
      copied([value], list(`${value} `)),
      copied([`${value}*`], list('P-01')),
    ])
      expect(text).not.toContain('x'.repeat(41));
  });
  test('no emoji is cut in half', () => {
    const text = copied([`a${'😀'.repeat(30)}`], list('P-01'));
    expect(text).toContain('a😀😀');
    expect(text.isWellFormed()).toBe(true);
  });
  test('accents and emoji stay', () => {
    expect(copied(['Zürich 👍'], list('P-01'))).toContain('Zürich 👍');
  });
});

describe('AC-60: the reason', () => {
  const given = [['P-09'], list('P-01')];
  test('is not there when it is empty or only spaces', () => {
    const without = copied(...given);
    expect(without).not.toContain('Keep it because');
    expect(copied(...given, { keep: '   ' })).toBe(without);
  });
  test('is whole at 200 characters', () => {
    const keep = 'r'.repeat(200);
    expect(copied(...given, { keep })).toContain(keep);
  });
});

describe('AC-61: after a refresh', () => {
  // Each value to find stands out, and none is in a word of the tool.
  test.each([
    ['no match', ['Quokka-17', 'Quokka-20'], list('Wombat'), {}],
    ['there twice', ['Quokka-1'], list('Quokka-1', 'Quokka-1'), {}],
    ['a space', ['Quokka-1'], list('Quokka-1 '), {}],
    ['a sign', ['Quokka*'], list('Wombat'), {}],
    ['too long', ['Quokka'.repeat(50)], list('Wombat'), {}],
    ['steps out of order', ['8675309'], list('8675308', '8675307'), STEPS],
    ['below the first step', ['8675301'], list('8675309'), STEPS],
    [
      'both in one column',
      ['8675309', 'Quokka'],
      list('8675309', '8675308'),
      NUMBERS,
    ],
  ])('no value is there: %s', (_, values, second, parts) => {
    const keep = 'I asked Finance';
    expect(copied(values, second, parts)).toMatch(/Quokka|867530/);
    const text = refreshed(values, second, { ...parts, keep });
    expect(text).not.toMatch(/Quokka|Wombat|867530|b1|b2/);
    const lines = linesOf(text.trimEnd());
    expect(lines[0]).toBe('What was found in "Prices for the orders"');
    expect(lines.some((line) => line.startsWith('• '))).toBe(true);
    expect(text).toContain(keep);
    expect(lines.at(-1)).toBe(GONE);
  });
  test('it still says how many', () => {
    const text = refreshed(['a', 'c', 'd', 'e'], list('a', 'a'));
    expect(text).toContain('3 values have no match');
    expect(text).toContain('1 value is in the second table more than once.');
  });
});

test.each([
  [
    'an exact match',
    ['P-01', 'P-02'],
    list('P-01', 'P-02'),
    {},
    'Every value has exactly one match, in the 2 rows you pasted.',
  ],
  [
    'steps',
    ['5', '7', '12'],
    list('0', '10'),
    STEPS,
    'Every value has a step, in the 3 rows you pasted.',
  ],
])('nothing found, for %s', (_, values, second, parts, words) => {
  const text = copied(values, second, parts);
  expect(linesOf(text)[0]).toBe('What was found in "Prices for the orders"');
  expect(text).toContain(words);
  expect(text).not.toMatch(/correct/i);
});

describe('there is nothing to copy', () => {
  test('a new lookup', () => {
    expect(foundText(newLookup(), null)).toBe('');
  });
  test('only one table', () => {
    const one = { columns: ['ID'], rows: [['P-01']] };
    for (const which of ['first', 'second'])
      expect(foundText(withTable(newLookup(), which, one), null)).toBe('');
  });
  test.each([
    ['no column to match', ['P-09'], { match: '' }],
    ['number or text is still asked', ['1', '9'], {}],
    ['one of the two is still asked', ['1', '9'], { findKind: 'number' }],
    ['it has a reason, and is still asked', ['1', '9'], { keep: 'Fine' }],
    [
      'the order of the dates is still asked',
      ['3/4/2027'],
      { findKind: 'date', matchKind: 'date' },
    ],
  ])('%s', (_, values, parts) => {
    const second = values[0].includes('/')
      ? list('5/6/2027')
      : values[0] === '1'
        ? list('1')
        : list('P-01');
    expect(copied(values, second, parts)).toBe('');
    expect(refreshed(values, second, parts)).toBe('');
  });
  test('AC-61: a lookup that was not checked after a change', () => {
    const { item } = build(['1', '9'], list('1'), NUMBERS);
    const changed = withChoice(
      item,
      { mode: 'steps' },
      { first: null, second: null },
    );
    expect(foundText(changed, null)).toBe('');
  });
});

describe('AC-62: nothing in it runs in a sheet', () => {
  // "zq" is in no word of the tool, so no line may start with it.
  const expectSafe = (text) => {
    expect(text).toMatch(/zq/i);
    expect(text).not.toContain('\t');
    for (const line of linesOf(text).filter((one) => one !== ''))
      expect(line).toMatch(/^(•|(?!zq)[a-z])/i);
  };
  const BAD = [
    ...['=zq', '+zq', '-zq', '@zq', '＝zq', '＋zq', '－zq', '＠zq'],
    ...['\t=zq', '\n=zq', '\r=zq', '\r\n=zq', 'zq\tzq', 'zq\nzq', 'zq\n\nzq'],
    ...['"zq\n=zq"', ' =zq'],
  ];
  test.each(BAD)('%j as a title, a value, a reason and a heading', (bad) => {
    const second = list('P-01');
    for (const make of [copied, refreshed]) {
      expectSafe(make(['P-09'], second, { title: bad }));
      expectSafe(make(['P-09'], second, { keep: bad }));
    }
    expectSafe(copied([bad], second));
    expectSafe(copied([bad], list(bad, bad)));
    expectSafe(
      copied(['1'], list('1'), {
        find: `${bad.trim().replace(/\s+/g, ' ')}`,
        findKind: 'number',
        matchKind: 'text',
      }),
    );
  });
  test.each(['=zq*', '+zq*', '-zq*', '@zq*', '\t=zq?', 'zq\n=zq~'])(
    '%j as a value with a sign that has a meaning',
    (bad) => expectSafe(copied([bad], list('P-01'))),
  );
  test('a tab and a line break become a space', () => {
    const lines = linesOf(
      copied(['P\t1', 'P\n2'], list('P-01'), {
        title: 'Prices\tfor\nthe orders',
        keep: 'gift\tcards\nwithout a price',
      }),
    );
    expect(lines[0]).toBe('What was found in "Prices for the orders"');
    expect(lines).toContain('• 2 values have no match: P 1; P 2.');
    expect(lines).toContain('Keep it because: gift cards without a price');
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
          const given = [values, list('P-01', values[0], values[0])];
          expectSafe(copied(...given, { title, keep }));
          expectSafe(refreshed(...given, { title, keep }));
        },
      ),
      { numRuns: 300 },
    );
  });
});

describe('the line at the button says whether the copy has values', () => {
  const lineFor = (...given) => {
    const { item, result } = build(...given);
    return foundCopy(item, result).line;
  };
  test('one finding with values is enough', () => {
    expect(lineFor(['P-09'], list('P-01'))).toBe(
      'The copy has values from your sheet.',
    );
    // P-04 is there twice. That finding has a value, and "2 match" has none.
    expect(lineFor(['P-04', 'P-01'], list('P-04', 'P-01', 'P-04'))).toBe(
      'The copy has values from your sheet.',
    );
  });
  test('none, when everything matches', () => {
    expect(lineFor(['P-01'], list('P-01'))).toBe(
      'The copy has no values from your sheet.',
    );
  });
});
test('after a refresh a lookup without findings says that nothing was found', () => {
  expect(linesOf(refreshed(['P-01'], list('P-01')))).toContain(
    '• Nothing was found, the last time you pasted the rows.',
  );
  expect(refreshed(['P-09'], list('P-01'))).not.toContain('Nothing was found');
});
