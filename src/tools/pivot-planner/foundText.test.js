// "Copy what was found", from the rules of milestone 78.
import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { foundCopy, foundText } from './foundText.js';
import { findingsFor } from './found.js';
import { asSaid, sheet, withDecimals, withRows } from './logic.js';
import { prepare } from './rows.js';

const NOW = '2027-05-20T09:00:00.000Z';
const GONE = "The rows weren't open any more, so this has no values.";
const NOTHING =
  "None of the 10 things that this tool looks for was found. That doesn't mean that the numbers in the file are right.";
const EACH = { kind: 'each', measure: 'sum', value: 'Amount', by: 'Region' };
const COUNT = { kind: 'each', measure: 'count', by: 'Region' };
const TIME = {
  kind: 'time',
  measure: 'sum',
  value: 'Amount',
  date: 'Day',
  step: 'month',
};
const newPivot = () => createItem(sheet, 'p1', NOW);

// rows: the headings first. whys: the reason of each finding, by its id.
function build([headings, ...rows], { whys = {}, ...answers } = {}) {
  const table = prepare({ headings, rows });
  const item = withRows(
    {
      ...withRows(newPivot(), table),
      title: 'Sales for each region',
      ...answers,
    },
    table,
  );
  const keeps = item.keeps.map((keep) => ({
    ...keep,
    why: whys[keep.finding] ?? '',
  }));
  return { item: { ...item, keeps }, table };
}
const cut = (lines) => lines.map((line) => line.split('|'));
const copied = (rows, answers) => {
  const { item, table } = build(rows, answers);
  return foundText(item, table);
};
const refreshed = (rows, answers) =>
  foundText(JSON.parse(JSON.stringify(build(rows, answers).item)), null);
const linesOf = (text) => text.split(/\r\n|\r|\n/);
const times = (count, make) =>
  Array.from({ length: count }, (_, at) => make(at));

const AMOUNTS = cut([
  'Region|Amount',
  ...times(20, (at) => `North|${at % 5}`),
  'North|n/a',
  'North|later',
  '|7',
]);

test('AC-67: the title, the question, and each finding with its values and its reason', () => {
  const text = copied(AMOUNTS, {
    ...EACH,
    whys: { numbers: 'Orders without a price', empty: 'Sold online' },
  });
  const lines = linesOf(text);
  expect(lines[0]).toBe('What was found in "Sales for each region"');
  expect(lines[1]).toBe('');
  expect(lines[2]).toMatch(/^• /);
  // Each is behind the one before it.
  const order = [
    'The total of Amount for each Region',
    "2 amounts aren't numbers",
    'n/a',
    'later',
    'Orders without a price',
    '1 row has no Region.',
    'Sold online',
  ].map((words) => text.indexOf(words));
  expect(order).not.toContain(-1);
  expect(order).toEqual(order.toSorted((a, b) => a - b));
  expect(text).not.toContain(GONE);
});

describe('AC-67: each kind of finding', () => {
  test.each([
    [
      'a total of IDs',
      ['Region|Customer ID', 'North|101', 'South|102'],
      { ...EACH, value: 'Customer ID' },
      [
        'Customer ID is an ID. Adding up IDs gives a number that means nothing.',
      ],
    ],
    [
      'an average of averages',
      ['Region|Rate', 'North|3', 'South|4', 'North|3'],
      { ...EACH, value: 'Rate', measure: 'average' },
      ['Its average counts a small row as much as a large one.'],
    ],
    [
      'dates that cannot be read',
      [
        'Day|Amount',
        ...times(20, () => '2027-03-04|5'),
        'soon|5',
        '31/4/2027|5',
      ],
      TIME,
      ["2 dates can't be read", 'soon', '31/4/2027'],
    ],
    [
      'empty cells',
      ['Region|Amount', 'North|5', '|6', '|6'],
      EACH,
      ['2 rows have no Region. They are together in (blank).'],
    ],
    [
      'codes',
      ['Region|Amount', '0012|5', '0013|6', '1234567890123456|6'],
      EACH,
      [
        'Set the column to Text before you paste, or 0012 becomes 12',
        '0013',
        '1234567890123456',
      ],
    ],
    [
      'a space too many',
      ['Region|Amount', 'North|5', 'North |6'],
      EACH,
      ['North is there twice, once with a space at the end.'],
    ],
    [
      'too large to read',
      ['Region|Amount', ...times(51, (at) => `Region ${at}|5`)],
      EACH,
      ['This gives 51 rows. Nobody reads that.'],
    ],
    [
      'the day first and the month first',
      ['Day|Amount', '14/3/2027|5', '3/14/2027|6'],
      TIME,
      ['Day has the day first in some dates, and the month in others.'],
    ],
  ])('%s', (_, rows, answers, expected) => {
    const text = copied(cut(rows), answers);
    for (const words of expected) expect(text).toContain(words);
  });
  test('people counted twice, with only the IDs that are there more than once', () => {
    const text = copied(
      cut(['Region|Customer ID', 'a|C-771', 'a|C-771', 'a|C-882', 'a|C-993']),
      COUNT,
    );
    expect(text).toContain(
      'This counts rows, not customers. There are 4 rows and 3 different values in Customer ID',
    );
    expect(text).toContain('C-771');
    expect(text).not.toMatch(/C-882|C-993/);
  });
  test('a finding without a reason has no empty one', () => {
    const only = copied(AMOUNTS, { ...EACH, whys: { empty: '   ' } });
    expect(only).toBe(copied(AMOUNTS, EACH));
    expect(only).not.toMatch(/because:?\s*$/m);
  });
});

test('AC-67: the result is not in it', () => {
  // 40,123 and 8,087 are 48,210 together.
  const text = copied(
    cut(['Region|Amount', 'Quokka|40123', 'Wombat|8087', 'Wombat|n/a']),
    EACH,
  );
  expect(text).toContain('n/a');
  expect(text).not.toMatch(/48,?210|40,?123|8,?087|Quokka|Wombat/);
});

describe('AC-67: how many values, and how long', () => {
  const NAMES = times(51, (at) => String(1001 + at));
  const CASES = [
    [
      'amounts',
      (names) => [
        'Region|Amount',
        ...times(300, () => 'North|5'),
        ...names.map((name) => `North|v${name}`),
      ],
      EACH,
      'v',
    ],
    [
      'dates',
      (names) => [
        'Day|Amount',
        ...times(300, () => '2027-03-04|5'),
        ...names.map((name) => `v${name}|5`),
      ],
      TIME,
      'v',
    ],
    [
      'IDs',
      (names) => [
        'Region|Customer ID',
        ...[...names, ...names].map((name) => `North|v${name}`),
      ],
      COUNT,
      'v',
    ],
    [
      'codes',
      (names) => ['Region|Amount', ...names.map((name) => `00${name}|5`)],
      EACH,
      '00',
    ],
  ];
  test.each(CASES)('50 %s are all there', (_, make, answers, start) => {
    const names = NAMES.slice(0, 50);
    const text = copied(cut(make(names)), answers);
    for (const name of names) expect(text).toContain(`${start}${name}`);
    expect(text).not.toMatch(/and \d+ more/);
  });
  test.each(CASES)(
    'of 51 %s, the first 50 are there',
    (_, make, answers, start) => {
      const text = copied(cut(make(NAMES)), answers);
      for (const name of NAMES.slice(0, 50))
        expect(text).toContain(`${start}${name}`);
      expect(text).not.toContain(`${start}1051`);
      expect(text).toContain('and 1 more');
    },
  );
  const own = (value) =>
    copied(
      cut(['Region|Amount', 'North|5', 'North|6', `North|${value}`]),
      EACH,
    );
  test('a value of 40 characters is whole, and one of 41 is cut', () => {
    expect(own('x'.repeat(40))).toMatch(/x{40}(?!x|\.\.\.)/);
    const text = own('x'.repeat(41));
    expect(text).toMatch(/x{30}/);
    expect(text).not.toContain('x'.repeat(41));
    expect(text).toMatch(/x(\.\.\.|…)/);
  });
  test('no emoji is cut in half', () => {
    const emoji = own(`a${'😀'.repeat(30)}`);
    expect(emoji).toContain('a😀😀');
    expect(emoji.isWellFormed()).toBe(true);
  });
});

describe('AC-68: after a refresh', () => {
  test.each([
    [
      'amounts',
      ['Region|Amount', 'Wombat|5', 'Wombat|6', 'Wombat|Quokka'],
      EACH,
      'numbers',
    ],
    [
      'dates',
      ['Day|Amount', '2027-03-04|5', '2027-03-05|5', 'Quokka|5'],
      TIME,
      'dates',
    ],
    [
      'IDs that are there twice',
      ['Region|Customer ID', 'Wombat|Quokka-1', 'Wombat|Quokka-1'],
      COUNT,
      'twice',
    ],
    ['codes', ['Region|Amount', '008675309|5', '008675308|5'], EACH, 'code'],
    [
      'a space too many',
      ['Region|Amount', 'Quokka|5', 'Quokka |5'],
      EACH,
      'space',
    ],
    ['empty cells', ['Region|Amount', 'Quokka|5', '|5'], EACH, 'empty'],
    [
      'a total of IDs',
      ['Region|Customer ID', 'Quokka|8675309', 'Wombat|8675308'],
      { ...EACH, value: 'Customer ID' },
      'ids',
    ],
  ])('no value is there: %s', (_, rows, answers, finding) => {
    const why = 'I asked Finance';
    const text = refreshed(cut(rows), {
      ...answers,
      whys: { [finding]: why },
    });
    expect(text).not.toMatch(/Quokka|Wombat|86753|2027-03/);
    const lines = linesOf(text.trimEnd());
    expect(lines[0]).toBe('What was found in "Sales for each region"');
    const measure = answers === COUNT ? 'count' : 'total';
    expect(text.toLowerCase()).toContain(measure);
    expect(text).toContain(answers.value ?? answers.by);
    expect(text).toContain(why);
    expect(lines.at(-1)).toBe(GONE);
  });
});

test('nothing found, in the words of the page', () => {
  const text = copied(cut(['Region|Amount', 'North|5', 'South|6']), EACH);
  expect(linesOf(text)[0]).toBe('What was found in "Sales for each region"');
  expect(text).toContain('The total of Amount for each Region');
  expect(text).toContain(NOTHING);
  expect(text).not.toMatch(/correct/i);
});

describe('there is nothing to copy', () => {
  test('a new pivot', () => {
    expect(foundText(newPivot(), null)).toBe('');
  });
  const ROWS = cut(['Region|Amount', 'North|5', 'South|6', 'South|n/a']);
  test.each([
    ['no kind of question', ROWS, { kind: '' }],
    ['no amounts', ROWS, { ...EACH, value: '' }],
    ['no "for each"', ROWS, { ...EACH, by: '' }],
    [
      'the order of day and month is still asked',
      cut(['Day|Amount', '3/4/2027|5', '5/6/2027|n/a']),
      TIME,
    ],
    [
      'what the period means is still asked',
      cut(['Region|Amount', 'North|1.234', '|5.678']),
      EACH,
    ],
  ])('%s', (_, rows, answers) => {
    expect(copied(rows, answers)).toBe('');
    expect(refreshed(rows, answers)).toBe('');
  });
});

describe('AC-69: nothing in it runs in a sheet', () => {
  // "zq" is in no word of the tool, so no line may start with it.
  const expectSafe = (text) => {
    expect(text).toMatch(/zq/i);
    expect(text).not.toContain('\t');
    for (const line of linesOf(text).filter((one) => one !== ''))
      expect(line).toMatch(/^(•|(?!zq)[a-z])/i);
  };
  const rowsWith = (region, ...amounts) => [
    ['Region', 'Amount', 'Customer ID'],
    [region, '5', 'C-1'],
    [region, '6', 'C-2'],
    [region, '7', 'C-3'],
    ...amounts.map((amount) => ['', amount, 'C-4']),
  ];
  const BAD = [
    ...['=zq', '+zq', '-zq', '@zq', '＝zq', '＋zq', '－zq', '＠zq'],
    ...['\t=zq', '\n=zq', '\r=zq', '\r\n=zq', 'zq\tzq', 'zq\nzq', 'zq\n\nzq'],
    ...['"zq\n=zq"', ' =zq'],
  ];
  test.each(BAD)('%j as a title, a value, a reason and a heading', (bad) => {
    const rows = rowsWith('North', 'n/a');
    for (const make of [copied, refreshed]) {
      expectSafe(make(rows, { ...EACH, title: bad }));
      expectSafe(make(rows, { ...EACH, whys: { numbers: bad, empty: bad } }));
    }
    expectSafe(copied(rowsWith('North', bad), EACH));
    // The same group with a space behind it.
    const spaced = rowsWith(`zq${bad}`);
    expectSafe(copied([...spaced, [`zq${bad} `, '5', 'C-5']], EACH));
    // An ID that is there twice, and the value of the filter.
    const twice = [
      ['Region', 'Customer ID', 'Status'],
      ['North', bad, bad],
      ['North', bad, bad],
    ];
    expectSafe(copied(twice, COUNT));
    expectSafe(
      copied(twice, { ...COUNT, filter: 'Status', keepOnly: bad.trim() }),
    );
    const { table } = build([['Region', bad], ...rows.slice(1)]);
    const name = table.columns[1].name;
    for (const make of [copied, refreshed])
      expectSafe(
        make(
          [['Region', bad], ...rows.slice(1).map((row) => row.slice(0, 2))],
          {
            ...EACH,
            value: name,
          },
        ),
      );
  });
  test('a tab and a line break become a space', () => {
    const text = copied(rowsWith('North', 'not\tyet', 'not\nnow'), {
      ...EACH,
      title: 'Sales\tof\nMay',
      whys: { numbers: 'two\toffices\nand a shop' },
    });
    expect(linesOf(text)[0]).toBe('What was found in "Sales of May"');
    expect(text).toContain('not yet');
    expect(text).toContain('not now');
    expect(text).toContain('two offices and a shop');
  });
  test('with any title, values and reasons', async () => {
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
        bad,
        fc.array(bad, { minLength: 1, maxLength: 2 }),
        bad,
        (title, region, amounts, why) => {
          const given = [
            rowsWith(region, ...amounts),
            { ...EACH, title, whys: { numbers: why, empty: why } },
          ];
          expectSafe(copied(...given));
          expectSafe(refreshed(...given));
        },
      ),
      { numRuns: 300 },
    );
  });
});

describe('AC-68: the line says which values are in the copy', () => {
  const ROWS = cut(['Region|Status|Amount', 'North|Paid|5', 'South|Open|6']);
  const ONLY = { ...EACH, filter: 'Status', keepOnly: 'Paid' };
  const line = (rows, answers, isGone) => {
    const { item, table } = build(rows, answers);
    return foundCopy(item, isGone ? null : table).line;
  };
  test('with the rows', () => {
    expect(line(ROWS, EACH)).toBe('The copy has no values from your sheet.');
    expect(line(ROWS, ONLY)).toBe('The copy has values from your sheet.');
  });
  test('without them, only the one in the question is left', () => {
    expect(line(ROWS, ONLY, true)).toBe(
      'Your rows are gone. The copy has only the value in your question.',
    );
    const text = refreshed(ROWS, ONLY);
    expect(text).toContain('Paid');
    expect(text).toContain(
      "The rows weren't open any more, so this has only the value in the question.",
    );
    expect(text).not.toContain(GONE);
    expect(line(ROWS, EACH, true)).not.toContain('question');
  });
});
test('dates that can be read are not listed with one that can not', () => {
  const text = copied(
    cut([
      'Day|Amount',
      'soon|1',
      '1899-12-31|2',
      '2027-03-04T10:30:00|3',
      '2027-03-05|4',
    ]),
    { ...TIME, program: 'excel' },
  );
  expect(text).toContain("1 date can't be read.");
  expect(text).toContain('soon');
  expect(text).not.toContain('1899');
  expect(text).not.toContain('T10:30');
});
test('one value that its sentence names is not there twice', () => {
  const text = copied(cut(['Region|Amount', 'North|5', 'South|n/a']), EACH);
  expect(text.split('n/a')).toHaveLength(2);
  expect(text).not.toContain('These are');
});

test('what somebody said about 1.234 is in the copy, also after a refresh', () => {
  const rows = cut(['Region|Amount', 'North|1.234', 'South|5.678']);
  const { item, table } = build(rows, EACH);
  const said = (decimals) => withDecimals(item, decimals, table);
  const words =
    'is read as the sign for thousands, so 1.234 is more than 1 thousand. Nothing in the column proves it.';
  expect(foundText(said('comma'), table)).toContain(
    `The period in Amount ${words}`,
  );
  expect(foundText(said('comma'), null)).toContain(words);
  expect(foundText(said('period'), table)).toContain(
    'so 1.234 is a little more than 1.',
  );
  expect(copied(cut(['Region|Amount', 'North|1.5']), EACH)).not.toContain(
    '1.234',
  );
  expect(
    foundText({ ...said('comma'), measure: 'count' }, table),
  ).not.toContain('1.234');
});

test('dates before 1900 are only counted, and the line says so', () => {
  const rows = (...days) => [
    ['Day', 'Amount'],
    ...days.map((day) => [day, '5']),
  ];
  const line = (own) => {
    const { item, table } = build(own, { ...TIME, program: 'excel' });
    return foundCopy(item, table, findingsFor(asSaid(table, item), item)).line;
  };
  expect(line(rows('1887-03-14', '1888-04-15'))).toBe(
    'The copy has no values from your sheet.',
  );
  expect(line(rows('2027-03-14', 'soon'))).toBe(
    'The copy has values from your sheet.',
  );
});

test('only after a refresh it says that most can only be seen with the rows', () => {
  const NOT_SEEN =
    '• Most of what this tool looks for can only be seen with the rows.';
  expect(linesOf(refreshed(AMOUNTS, EACH))).toContain(NOT_SEEN);
  expect(linesOf(copied(AMOUNTS, EACH))).not.toContain(NOT_SEEN);
});
