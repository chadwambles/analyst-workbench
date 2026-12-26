import { afterEach, describe, expect, test, vi } from 'vitest';
import { rowsOf as cellsIn } from '../../lib/readCsv.js';
import { copyItem, createItem, newRow } from '../../lib/sheet/work.js';
import { valuesIn } from './kinds.js';
import { sheet } from './logic.js';
import { rowsCsv, rowsOf } from './rows.js';

// The lists of names are up to the code, so these check what holds for every value.

// columns: [[name, kind, other parts]].
const dataOf = (columns, fields = {}) => ({
  ...createItem(sheet, 'mine', '2027-06-01T09:00:00.000Z'),
  ...fields,
  columns: columns.map(([name, kind, parts = {}], index) =>
    newRow(sheet, 'columns', `c${index + 1}`, { name, kind, ...parts }),
  ),
});
const VERSIONS = ['1', '2', '3', '999999'];
const length = (text) => [...text].length;
const lower = (values) => values.map((value) => value.toLowerCase());

// The values of a data set with only this column.
const valuesOf = (kind, parts, fields) =>
  rowsOf(dataOf([['a', kind, parts]], fields)).rows.map(([value]) => value);
// What the awkward row with this id has in the only column.
function awkwardValue(id, kind, parts, fields) {
  const { rows, awkward } = rowsOf(dataOf([['a', kind, parts]], fields));
  return rows[awkward.find((one) => one.id === id).row - 1][0];
}
// The values of the rows that aren't awkward.
function ordinary(item) {
  const { rows, awkward } = rowsOf(item);
  const odd = awkward.map(({ row }) => row);
  return rows.filter((_, index) => !odd.includes(index + 1));
}

const WITH_TEXT = [
  'first',
  'last',
  'full',
  'email',
  'company',
  'street',
  'city',
  'text',
];
const DAYS = { low: '2027-05-20', high: '2028-03-01' };
// Every kind, with limits where it needs them.
const EVERY = [
  ['count', {}],
  ...WITH_TEXT.map((kind) => [kind, {}]),
  ['phone', {}],
  ['zip', {}],
  ['country', {}],
  ['whole', { low: '-5', high: '120' }],
  ['amount', { low: '-0.5', high: '999.99' }],
  ['date', DAYS],
  ['time', DAYS],
  ['yesno', {}],
  ['list', { list: 'open, paid' }],
];

describe('when there are rows', () => {
  test.each([
    ['no columns', [], {}],
    ['AC-11: a column without a kind', [['a', '']], {}],
    ['a column without a name', [['', 'yesno']], {}],
    ['AC-12: no limits', [['a', 'whole']], {}],
    [
      'AC-13: a lowest that is higher',
      [['a', 'whole', { low: '2', high: '1' }]],
      {},
    ],
    [
      'AC-13: a date that does not exist',
      [['a', 'date', { low: '2027-02-29', high: '2027-03-01' }]],
      {},
    ],
    ['AC-14: no choices', [['a', 'list']], {}],
    ['AC-15: too few values', [['a', 'yesno', { rule: 'unique' }]], {}],
    ['AC-20: 0 rows', [['a', 'yesno']], { rows: '0' }],
    ['AC-20: 10,001 rows', [['a', 'yesno']], { rows: '10001' }],
    ['a version that cannot be used', [['a', 'yesno']], { variant: '0' }],
    ['AC-27: 6 awkward rows in 5', [['a', 'text']], { rows: '5' }],
  ])('with %s there are none', (_, columns, fields) => {
    expect(rowsOf(dataOf(columns, fields))).toBeNull();
  });

  test.each(['1', '20', '10000'])('there are %s of them', (rows) => {
    const made = rowsOf(
      dataOf(
        [
          ['a', 'yesno'],
          ['b', 'phone'],
        ],
        { rows },
      ),
    );
    expect(made.rows).toHaveLength(Number(rows));
    expect(made.rows.every((row) => row.length === 2)).toBe(true);
    expect(made.awkward).toEqual([]);
  });

  test('AC-26: without a reason they are there, without the awkward ones', () => {
    const { rows, awkward } = rowsOf(
      dataOf([['a', 'text']], { awkward: 'no', rows: '500' }),
    );
    expect(rows).toHaveLength(500);
    expect(awkward).toEqual([]);
    expect(rows.flat().filter((value) => value.includes('\n'))).toEqual([]);
  });
});

describe('AC-16: each value fits its kind', () => {
  const isDay = (text) => {
    const day = new Date(`${text}T00:00:00Z`);
    return (
      !Number.isNaN(day.getTime()) && day.toISOString().slice(0, 10) === text
    );
  };
  const between = (low, high) => (value) =>
    Number(value) >= low && Number(value) <= high;
  const checks = {
    count: (value) => /^[1-9]\d*$/.test(value),
    email: (value) => /^[^@\s]+@([a-z.]+\.)?example\.(com|org)$/.test(value),
    phone: (value) => /^\(\d{3}\) 555-01\d\d$/.test(value),
    zip: (value) => /^\d{5}$/.test(value),
    whole: (value) => /^-?\d+$/.test(value) && between(-5, 120)(value),
    amount: (value) =>
      /^-?\d+\.\d\d$/.test(value) && between(-0.5, 999.99)(value),
    date: (value) =>
      /^\d{4}-\d\d-\d\d$/.test(value) &&
      isDay(value) &&
      value >= '2027-05-20' &&
      value <= '2028-03-01',
    time: (value) =>
      /^\d{4}-\d\d-\d\d ([01]\d|2[0-3])(:[0-5]\d){2}$/.test(value) &&
      isDay(value.slice(0, 10)) &&
      value >= '2027-05-20 00:00:00' &&
      value <= '2028-03-01 23:59:59',
    yesno: (value) => ['true', 'false'].includes(value),
    list: (value) => ['open', 'paid'].includes(value),
  };

  test.each(EVERY)('%s, with %j', (kind, parts) => {
    for (const variant of VERSIONS) {
      const values = valuesOf(kind, parts, { variant, rows: '1000' });
      expect(values).not.toContain('');
      expect(
        values.filter((value) => !(checks[kind]?.(value) ?? true)),
      ).toEqual([]);
    }
  });

  test('a full name has two names, and a street has a number', () => {
    for (const [name, street] of ordinary(
      dataOf(
        [
          ['a', 'full'],
          ['b', 'street'],
        ],
        { rows: '1000' },
      ),
    )) {
      expect(name).toMatch(/^\S+ \S/);
      expect(street).toMatch(/^\d+ \S/);
    }
  });

  test('a counter goes up from 1, or from its lowest, whatever its rule', () => {
    expect(valuesOf('count', {}, { rows: '3' })).toEqual(['1', '2', '3']);
    expect(
      valuesOf('count', { low: '998', rule: 'empty' }, { rows: '3' }),
    ).toEqual(['998', '999', '1000']);
  });

  test('zero has no minus, and an amount always has two decimals', () => {
    const parts = { low: '-0.02', high: '0.02', rule: 'unique' };
    expect(
      valuesOf('amount', parts, { rows: '5' }).sort((a, b) => a - b),
    ).toEqual(['-0.02', '-0.01', '0.00', '0.01', '0.02']);
  });

  test('R8: choices have no spaces around them, and all are used before one comes back', () => {
    const list = ' open, =1+1 ,, caf\u00e9 \u{1F680},open,x ';
    for (const variant of VERSIONS) {
      const values = valuesOf('list', { list }, { variant, rows: '8' });
      expect(values.slice(0, 4).sort()).toEqual(
        ['=1+1', 'caf\u00e9 \u{1F680}', 'open', 'x'].sort(),
      );
    }
  });
});

describe('R10: the longest', () => {
  const FITS = WITH_TEXT.flatMap((kind) =>
    (kind === 'email'
      ? ['16', '17', '20', '40']
      : ['1', '2', '7', '12', '30']
    ).map((most) => [kind, most]),
  );
  test.each(FITS)('AC-16: %s is never longer than %s', (kind, most) => {
    const values = valuesOf(kind, { most }, { rows: '500' });
    expect(values).not.toContain('');
    expect(values.filter((value) => length(value) > Number(most))).toEqual([]);
    // Half an emoji would show as a broken character.
    expect(values.every((value) => value.isWellFormed())).toBe(true);
  });

  test.each(['16', '17', '20', '254', ''])(
    'AC-18: an address of up to %j characters still ends at a reserved domain',
    (most) => {
      for (const value of valuesOf('email', { most }, { rows: '1000' })) {
        expect(value).toMatch(/^[^@\s]+@([a-z.]+\.)?example\.(com|org)$/);
      }
    },
  );
});

describe('the rule', () => {
  const TYPES = EVERY.filter(([kind]) => kind !== 'count');

  test.each(TYPES)('R10: about one in ten is empty in %s', (kind, parts) => {
    const values = valuesOf(
      kind,
      { ...parts, rule: 'empty' },
      { rows: '10000' },
    );
    const empty = values.filter((value) => value === '').length;
    // One in ten of 10,000 is 1,000.
    expect(empty).toBeGreaterThan(800);
    expect(empty).toBeLessThan(1200);
  });

  const SPAN = { low: '1000-01-01', high: '9999-12-31' };
  test.each([
    ['count', {}],
    ['email', {}],
    ['whole', { low: '1', high: '10,000' }],
    ['amount', { low: '0.01', high: '100' }],
    ['date', SPAN],
    ['time', SPAN],
  ])(
    'AC-17: 10,000 rows of %s have no value twice, and none is empty',
    (kind, parts) => {
      const values = valuesOf(
        kind,
        { ...parts, rule: 'unique' },
        { rows: '10000' },
      );
      expect(new Set(lower(values)).size).toBe(10_000);
      expect(values).not.toContain('');
    },
    60_000,
  );

  test.each(
    EVERY.filter(([kind]) => kind !== 'count').concat([
      ['email', { most: '16' }],
      ['city', { most: '5' }],
      ['list', { list: 'a, A, b' }],
    ]),
  )(
    'AC-15: %s, with %j, can fill as many rows as it has values',
    (kind, parts) => {
      const column = newRow(sheet, 'columns', 'c1', {
        name: 'a',
        kind,
        ...parts,
        rule: 'unique',
      });
      const most = valuesIn(column);
      const rows = Math.min(most, 10_000);
      const item = (number) => ({
        ...dataOf([], { rows: `${number}` }),
        columns: [column],
      });
      const values = rowsOf(item(rows)).rows.flat();
      expect(new Set(lower(values)).size).toBe(rows);
      expect(values).not.toContain('');
      if (most < 10_000) expect(rowsOf(item(rows + 1))).toBeNull();
    },
    60_000,
  );

  test('every value is used when there are as many rows', () => {
    const parts = { low: '1', high: '20', rule: 'unique' };
    for (const variant of VERSIONS) {
      expect(
        valuesOf('whole', parts, { variant }).sort((a, b) => a - b),
      ).toEqual(Array.from({ length: 20 }, (_, index) => `${index + 1}`));
    }
  });
});

describe('AC-21: a name and an email address belong together', () => {
  test.each([
    ['a full name', [['a', 'full']]],
    [
      'a first and a last name',
      [
        ['a', 'first'],
        ['b', 'last'],
      ],
    ],
    ['a first name', [['a', 'first']]],
  ])('%s is in the address', (_, names) => {
    for (const rule of ['filled', 'unique']) {
      const rows = ordinary(
        dataOf([...names, ['mail', 'email', { rule }]], { rows: '500' }),
      );
      for (const row of rows) {
        const [address] = row.at(-1).split('@');
        const words = row
          .slice(0, -1)
          .join(' ')
          .toLowerCase()
          .split(/[^\p{L}]+/u);
        for (const word of words) expect(address).toContain(word);
      }
    }
  });
});

const WATCH = {
  empty: 'Does it show something odd, such as "null"?',
  longest: 'Is it cut off, or does it push other things off the screen?',
  shortest: 'Is it refused?',
  accents: 'Do the letters still look right after you save them?',
  quotes: 'Does it break a file, a search or a page?',
  alphabet: 'Do you see question marks or boxes instead of letters?',
  line: 'Does one row become two?',
  lowest: 'Is it refused?',
  highest: 'Is it refused, or too wide to fit?',
  leap: 'Is it refused, or does it become March 1?',
};

describe('R11: the awkward rows', () => {
  const NAMES = ['longest', 'shortest', 'accents', 'quotes', 'alphabet'];
  const EDGES = ['lowest', 'highest'];
  test.each([
    ['first', NAMES],
    ['last', NAMES],
    ['full', NAMES],
    ['company', NAMES],
    ['city', NAMES],
    ['email', ['longest', 'shortest', 'quotes']],
    ['street', ['longest', 'shortest', 'accents', 'quotes']],
    ['country', ['accents']],
    ['text', [...NAMES, 'line']],
    ['zip', EDGES],
    ['whole', EDGES],
    ['amount', EDGES],
    ['date', [...EDGES, 'leap']],
    ['time', [...EDGES, 'leap']],
    ['phone', []],
    ['yesno', []],
    ['list', []],
  ])(
    'AC-23: %s has the rows %j, and one that can be empty has one more',
    (kind, ids) => {
      const [, parts] = EVERY.find(([one]) => one === kind);
      const found = (rule) =>
        rowsOf(dataOf([['a', kind, { ...parts, rule }]])).awkward;
      expect(
        found('filled')
          .map(({ id }) => id)
          .sort(),
      ).toEqual(ids.toSorted());
      expect(
        found('empty')
          .map(({ id }) => id)
          .sort(),
      ).toEqual([...ids, 'empty'].sort());
      for (const { id, columns, watch } of found('empty')) {
        expect(columns).toEqual(['a']);
        expect(watch).toBe(
          id === 'lowest' && kind === 'zip'
            ? 'Is it refused? Did the zero at the start disappear?'
            : WATCH[id],
        );
      }
    },
  );

  test('one row has the awkward values of several columns', () => {
    const { rows, awkward } = rowsOf(
      dataOf([
        ['name', 'full', { most: '60', rule: 'empty' }],
        ['paid', 'yesno'],
        ['city', 'city', { most: '30' }],
        ['note', 'text', { most: '80', rule: 'empty' }],
      ]),
    );
    const of = (id) => awkward.find((one) => one.id === id);
    expect(awkward).toHaveLength(7);
    expect(of('empty').columns).toEqual(['name', 'note']);
    expect(of('longest').columns).toEqual(['name', 'city', 'note']);
    expect(of('line').columns).toEqual(['note']);
    const row = (id) => rows[of(id).row - 1];
    expect([row('empty')[0], row('empty')[3]]).toEqual(['', '']);
    expect(row('empty')[2]).not.toBe('');
    expect([0, 2, 3].map((at) => length(row('longest')[at]))).toEqual([
      60, 30, 80,
    ]);
  });

  test.each([
    ...WITH_TEXT.map((kind) => [kind, '60', 60]),
    ['text', '1000', 1000],
    ['city', '1', 1],
    ['email', '16', 16],
    ['email', '254', 254],
    ['email', '', 254],
    ['text', '', 255],
    ['full', '', 255],
  ])(
    'AC-22: the longest %s, up to %j, has exactly %i',
    (kind, most, number) => {
      for (const variant of VERSIONS) {
        expect(
          length(awkwardValue('longest', kind, { most }, { variant })),
        ).toBe(number);
      }
    },
  );

  test.each(WITH_TEXT)('the shortest %s', (kind) => {
    const value = awkwardValue('shortest', kind, {});
    if (kind === 'email') expect(value).toHaveLength(16);
    else expect(value).toMatch(/^\p{L}$/u);
  });

  const isOther = (letter) =>
    /\p{L}/u.test(letter) && !/\p{Script=Latin}/u.test(letter);
  test.each(['first', 'last', 'full', 'company', 'city', 'text'])(
    'AC-25: %s has accents, quotes and another alphabet',
    (kind) => {
      expect(awkwardValue('accents', kind, {})).toMatch(
        /(?![A-Za-z])\p{Script=Latin}/u,
      );
      expect(awkwardValue('quotes', kind, {})).toMatch(/['",]/);
      expect([...awkwardValue('alphabet', kind, {})].some(isOther)).toBe(true);
    },
  );

  test('a sentence has an emoji, and one on two lines', () => {
    expect(awkwardValue('alphabet', 'text', {})).toMatch(
      /\p{Extended_Pictographic}/u,
    );
    expect(awkwardValue('line', 'text', {})).toMatch(/^[^\n]+\n[^\n]+$/);
  });

  test.each([
    ['whole', { low: '-5', high: '120' }, '-5', '120'],
    ['whole', { low: '7', high: '7' }, '7', '7'],
    ['amount', { low: '0.5', high: '20' }, '0.50', '20.00'],
    ['date', DAYS, '2027-05-20', '2028-03-01'],
    ['time', DAYS, '2027-05-20 00:00:00', '2028-03-01 23:59:59'],
  ])('AC-24: %s with %j has %s and %s', (kind, parts, lowest, highest) => {
    expect(awkwardValue('lowest', kind, parts)).toBe(lowest);
    expect(awkwardValue('highest', kind, parts)).toBe(highest);
  });

  test('a number with commas and 12 digits keeps its value', () => {
    const parts = { low: '-999,999,999,999', high: '999,999,999,999' };
    const number = (id) =>
      Number(awkwardValue(id, 'whole', parts).replaceAll(',', ''));
    expect(number('lowest')).toBe(-999999999999);
    expect(number('highest')).toBe(999999999999);
  });

  test('the lowest ZIP code starts with a zero, and none is under it', () => {
    expect(awkwardValue('lowest', 'zip', {})).toBe('00501');
    const values = valuesOf('zip', {}, { rows: '10000' }).sort();
    expect(values[0]).toBe('00501');
    expect(values.at(-1)).toBe(awkwardValue('highest', 'zip', {}));
  });

  test.each([
    ['1920-01-01', '2009-12-31', '1920-02-29'],
    ['2028-02-29', '2028-02-29', '2028-02-29'],
    ['2028-03-01', '2040-01-01', '2032-02-29'],
    // 2100 is not a leap year.
    ['2096-03-01', '2104-12-31', '2104-02-29'],
    ['2096-03-01', '2104-02-28', null],
    ['2027-01-01', '2028-02-28', null],
  ])('AC-24: the first February 29 from %s to %s is %s', (low, high, leap) => {
    for (const kind of ['date', 'time']) {
      const { rows, awkward } = rowsOf(dataOf([['a', kind, { low, high }]]));
      const found = awkward.find(({ id }) => id === 'leap');
      expect(found ? rows[found.row - 1][0].slice(0, 10) : null).toBe(leap);
    }
  });

  // With every awkward row there is: 10 of them.
  const ALL_TEN = [
    ['note', 'text', { rule: 'empty' }],
    ['day', 'date', DAYS],
  ];
  test('they are spread over the first 100 rows', () => {
    for (const variant of VERSIONS) {
      const { awkward } = rowsOf(dataOf(ALL_TEN, { variant, rows: '10000' }));
      const places = awkward.map(({ row }) => row).sort((a, b) => a - b);
      expect(new Set(places).size).toBe(10);
      expect(places[0]).toBeGreaterThanOrEqual(1);
      expect(places.at(-1)).toBeGreaterThan(50);
      expect(places.at(-1)).toBeLessThanOrEqual(100);
    }
  });

  test('AC-27: they fit when there are as many rows', () => {
    const { rows, awkward } = rowsOf(dataOf(ALL_TEN, { rows: '10' }));
    expect(rows).toHaveLength(10);
    expect(awkward.map(({ row }) => row).sort((a, b) => a - b)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
    ]);
    expect(rowsOf(dataOf(ALL_TEN, { rows: '9' }))).toBeNull();
  });
});

describe('R12: the same rows again', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });
  const COLUMNS = EVERY.map(([kind, parts], index) => [
    `${kind}_col`,
    kind,
    { ...parts, rule: ['filled', 'empty'][index % 2] },
  ]);
  const base = dataOf(COLUMNS, { rows: '200' });

  test('AC-19: the same settings give the same rows, also in a copy', () => {
    let count = 0;
    const copy = copyItem(
      sheet,
      base,
      () => `new${(count += 1)}`,
      '2030-01-01T00:00:00.000Z',
    );
    expect(rowsOf(base)).toEqual(rowsOf(base));
    expect(rowsOf(copy)).toEqual(rowsOf(base));
  });

  test('AC-19: another version gives other rows', () => {
    const { rows } = rowsOf(base);
    for (const variant of ['2', '3', '999999']) {
      expect(rowsOf({ ...base, variant }).rows).not.toEqual(rows);
    }
  });

  test('the title and the fields for the SQL change nothing', () => {
    const other = {
      ...base,
      title: 'Another',
      table: 'shop.orders',
      database: 'mysql',
      script: 'table',
    };
    expect(rowsOf(other)).toEqual(rowsOf(base));
  });

  test('the order of the columns changes nothing in the values', () => {
    const { rows } = rowsOf({ ...base, columns: base.columns.toReversed() });
    expect(rows.map((row) => row.toReversed())).toEqual(rowsOf(base).rows);
  });

  test('a column that is added changes nothing in the others', () => {
    const more = dataOf([['new', 'phone'], ...COLUMNS, ['new too', 'yesno']], {
      rows: '200',
    });
    expect(rowsOf(more).rows.map((row) => row.slice(1, -1))).toEqual(
      rowsOf(base).rows,
    );
  });

  test('the time zone of the device changes nothing', () => {
    const made = ['UTC', 'America/New_York', 'Pacific/Auckland'].map((zone) => {
      vi.stubEnv('TZ', zone);
      return rowsOf(structuredClone(base));
    });
    expect(made[1]).toEqual(made[0]);
    expect(made[2]).toEqual(made[0]);
  });
});

describe('AC-28: the CSV', () => {
  const linesOf = (item) =>
    rowsCsv(item)
      .replace(/^\uFEFF/, '')
      .split('\r\n');

  test('has names on top, and an apostrophe only in front of a formula', () => {
    // A list with one choice, and a lowest that is the highest, have one value.
    const same = (value) => ({ low: value, high: value });
    const item = dataOf(
      [
        ['=sum', 'list', { list: '=1+1' }],
        ['say, "what"', 'list', { list: 'say "hi"' }],
        ['at', 'list', { list: '@home' }],
        ['name', 'list', { list: "O'Dell" }],
        ['age', 'whole', same('-5')],
        ['price', 'amount', same('0.5')],
        ['day', 'date', same('2027-05-20')],
      ],
      { rows: '2' },
    );
    const row = `'=1+1,"say ""hi""",'@home,O'Dell,-5,0.50,2027-05-20`;
    expect(linesOf(item)).toEqual([
      `'=sum,"say, ""what""",at,name,age,price,day`,
      row,
      row,
      '',
    ]);
  });

  test('has every row with every value', () => {
    const item = dataOf(
      EVERY.map(([kind, parts], index) => [
        `${kind}_col`,
        kind,
        { ...parts, rule: ['empty', 'filled'][index % 2] },
      ]),
      { rows: '300' },
    );
    const text = rowsCsv(item)
      .replace(/^\uFEFF/, '')
      .replaceAll('\r\n', '\n');
    const [header, ...rows] = [...cellsIn(text, ',')].map(({ cells }) => cells);
    expect(header).toEqual(EVERY.map(([kind]) => `${kind}_col`));
    expect(rows).toEqual(rowsOf(item).rows);
  });
});

describe('nobody real, and nobody to call', () => {
  test('two parts of a last name never make a known one', () => {
    const names = valuesOf('last', { rule: 'unique' }, { rows: '90' });
    expect(names.join(' ')).not.toMatch(/field|copper/i);
  });

  test('an area code is never one for free or paid calls', () => {
    const codes = valuesOf('phone', {}, { rows: '10000' })
      .filter(Boolean)
      .map((phone) => phone.slice(1, 4));
    expect(new Set(codes).size).toBeGreaterThan(700);
    for (const code of [
      '800',
      '833',
      '888',
      '880',
      '900',
      '500',
      '521',
      '411',
    ]) {
      expect(codes).not.toContain(code);
    }
  });

  test('a full name has a period in the address too', () => {
    const { rows } = rowsOf(
      dataOf(
        [
          ['a', 'full'],
          ['b', 'email'],
        ],
        { awkward: 'no', whyNone: 'x' },
      ),
    );
    for (const [, email] of rows) expect(email).toMatch(/^[a-z]+\.[a-z]+\d+@/);
  });

  test('February 29 is there once when it is the lowest and never twice', () => {
    const idsOf = (rule) =>
      rowsOf(
        dataOf([
          ['a', 'date', { low: '2028-02-29', high: '2028-12-31', rule }],
        ]),
      ).awkward.map(({ id }) => id);
    expect(idsOf('unique')).toEqual(['lowest', 'highest']);
    expect(idsOf('filled')).toEqual(['lowest', 'highest', 'leap']);
  });

  test('only a ZIP code asks about the zero at the start', () => {
    const watchOf = (kind) =>
      rowsOf(dataOf([['a', kind, { low: '1', high: '5' }]])).awkward.find(
        ({ id }) => id === 'lowest',
      ).watch;
    expect(watchOf('whole')).toBe('Is it refused?');
    expect(watchOf('zip')).toBe(
      'Is it refused? Did the zero at the start disappear?',
    );
  });
});

describe('AC-21: which name goes into the address', () => {
  const PLAIN = { awkward: 'no', whyNone: 'x', rows: '200' };
  const letters = (text) =>
    text
      .normalize('NFD')
      .toLowerCase()
      .replace(/[^a-z ]/g, '')
      .split(' ');

  test('a last name on its own is in the address', () => {
    const columns = [
      ['a', 'last'],
      ['mail', 'email'],
    ];
    for (const [name, address] of rowsOf(dataOf(columns, PLAIN)).rows) {
      expect(address).toContain(letters(name).join(''));
    }
  });

  test.each([
    [['full', 'full']],
    [['full', 'first']],
    [['full', 'last']],
    [['full', 'first', 'last']],
    [['first', 'first']],
    [['last', 'last']],
    [['first', 'first', 'last']],
    [['first', 'last', 'last']],
    [['full', 'email']],
    [['first', 'last', 'email']],
  ])('with %j and an address, nobody can say which, so none is', (kinds) => {
    const columns = [...kinds, 'email'].map((kind, at) => [`c${at}`, kind]);
    for (const row of rowsOf(dataOf(columns, PLAIN)).rows) {
      const names = row.filter((_, at) => columns[at][1] !== 'email');
      const address = row.at(-1);
      expect(address).toMatch(/^[a-z]+\d+@example\.(com|org)$/);
      for (const word of names.flatMap(letters)) {
        // Any two letters can be in an address by chance.
        if (word.length > 2) expect(address).not.toContain(word);
      }
    }
  });

  const NAMED = (parts) => [
    ['a', 'first'],
    ['b', 'last'],
    ['mail', 'email', parts],
  ];

  test('an address with a name in it is never longer than "Longest"', () => {
    for (const most of ['16', '20', '24', '30']) {
      const { rows } = rowsOf(dataOf(NAMED({ most }), { rows: '500' }));
      const long = rows.filter((row) => row[2].length > Number(most));
      expect(long).toEqual([]);
    }
  });

  test('AC-17: 10,000 addresses with a first name in them are never the same', () => {
    const columns = [
      ['a', 'first'],
      ['mail', 'email', { rule: 'unique' }],
    ];
    const { rows } = rowsOf(dataOf(columns, { rows: '10000' }));
    expect(new Set(rows.map((row) => row[1].toLowerCase())).size).toBe(10_000);
  });

  test('names with accents or from another alphabet still give a real address', () => {
    for (const variant of VERSIONS) {
      const { rows, awkward } = rowsOf(dataOf(NAMED({}), { variant }));
      const rowOf = (id) => rows[awkward.find((one) => one.id === id).row - 1];
      const isAddress = /^[a-z]+(\.[a-z]+)*\d+@example\.(com|org)$/;
      expect(rowOf('accents')[2]).toMatch(isAddress);
      expect(rowOf('accents')[2]).toMatch(/^zoe\.munoz/);
      expect(rowOf('alphabet')[2]).toMatch(isAddress);
    }
  });
});

describe('R11: awkward values that are cut', () => {
  const idsOf = (kind, parts) =>
    rowsOf(dataOf([['a', kind, parts]])).awkward.map(({ id }) => id);

  test.each([
    ['accents', 'full', '10', 'Zoë Muñoz-'],
    // Without the space that is left at the end.
    ['accents', 'text', '4', 'Zoë'],
    ['quotes', 'last', '6', "O'Dell"],
    ['alphabet', 'first', '1', 'Ю'],
    ['line', 'text', '13', 'One line.\nAnd'],
  ])('%s in %s, up to %s, is %j', (id, kind, most, value) => {
    expect(awkwardValue(id, kind, { most })).toBe(value);
  });

  test.each([
    ['accents', 'street', '2'],
    ['quotes', 'first', '1'],
    ['line', 'text', '10'],
    ['quotes', 'email', '20'],
  ])(
    '%s in %s, up to %s, has nothing left to show, so it has no row',
    (id, kind, most) => {
      expect(idsOf(kind, { most })).not.toContain(id);
      expect(idsOf(kind, {})).toContain(id);
    },
  );

  test('R7: a country does not use "Longest"', () => {
    expect(awkwardValue('accents', 'country', { most: '3' })).toBe(
      "Côte d'Ivoire",
    );
  });

  test('one that would be there twice gets no second row', () => {
    // The longest and the shortest are both one letter.
    const parts = { most: '1', rule: 'unique' };
    const { rows, awkward } = rowsOf(
      dataOf([['a', 'city', parts]], { rows: '8' }),
    );
    expect(new Set(lower(rows.flat())).size).toBe(8);
    const ids = awkward.map(({ id }) => id);
    expect(ids).toContain('longest');
    expect(ids).not.toContain('shortest');
    for (const { columns } of awkward) expect(columns).toEqual(['a']);
  });
});

describe('R11: the longest', () => {
  test('AC-22: a short one is exactly as long as fits', () => {
    for (const kind of ['full', 'text']) {
      for (let most = 1; most <= 40; most += 1) {
        const value = awkwardValue('longest', kind, { most: `${most}` });
        expect(value).toHaveLength(most);
        expect(value).toBe(value.trim());
      }
    }
  });

  test('ends with END from 10 characters on', () => {
    for (const most of ['10', '11', '255', '1000']) {
      expect(awkwardValue('longest', 'text', { most })).toMatch(/ END$/);
      expect(awkwardValue('longest', 'full', { most })).toMatch(/ END$/);
    }
  });

  test('is a sentence for a sentence, and not for a name', () => {
    expect(awkwardValue('longest', 'text', {})).toMatch(/\bsentence\b/);
    expect(awkwardValue('longest', 'full', {})).not.toMatch(/\bsentence\b/);
  });

  test('AC-18: an address of every length is one that a mail server takes', () => {
    for (let most = 16; most <= 254; most += 1) {
      const value = awkwardValue('longest', 'email', { most: `${most}` });
      expect(value).toHaveLength(most);
      const [name, host] = value.split('@');
      expect(name).toMatch(/^[a-z]{1,64}$/);
      expect(host).toMatch(/^([a-z]{1,63}\.)*example\.com$/);
    }
  });
});

test('two columns of the same kind have values of their own', () => {
  const { rows } = rowsOf(
    dataOf([
      ['home', 'phone'],
      ['work', 'phone'],
    ]),
  );
  expect(rows.filter(([home, work]) => home === work).length).toBeLessThan(5);
});

test('choices that only differ in letter case are never both there', () => {
  const parts = { list: 'a, A, b, B, c, C, d', rule: 'unique' };
  for (let variant = 1; variant <= 50; variant += 1) {
    const values = valuesOf('list', parts, {
      variant: `${variant}`,
      rows: '4',
    });
    expect(lower(values).sort()).toEqual(['a', 'b', 'c', 'd']);
  }
});

test('spaces around the name of a column are not in the file or the list', () => {
  const item = dataOf([[' city ', 'city']]);
  expect(rowsCsv(item).replace(/^\uFEFF/, '')).toMatch(/^city\r\n/);
  expect(rowsOf(item).awkward[0].columns).toEqual(['city']);
});

test('without rows there is no CSV', () => {
  expect(rowsCsv(dataOf([]))).toBe('');
  expect(rowsCsv(dataOf([['a', 'yesno']], { rows: '0' }))).toBe('');
});

test('R11: a ZIP code asks about its zero next to other columns too', () => {
  const { awkward } = rowsOf(
    dataOf([
      ['age', 'whole', { low: '18', high: '120' }],
      ['zip', 'zip'],
    ]),
  );
  expect(awkward.find(({ id }) => id === 'lowest').watch).toBe(
    'Is it refused? Did the zero at the start disappear?',
  );
});

test('R9: spaces around a number with a minus do not count', () => {
  const parts = { low: ' -5 ', high: ' -2 ' };
  expect(awkwardValue('lowest', 'whole', parts)).toBe('-5');
  expect(awkwardValue('highest', 'whole', parts)).toBe('-2');
});

test('R12: these settings always give these rows, on every device', () => {
  const data = dataOf(
    [
      ['id', 'count'],
      ['name', 'full'],
      ['mail', 'email'],
      ['day', 'date', { low: '2027-01-01', high: '2027-12-31' }],
    ],
    { awkward: 'no' },
  );
  const { rows } = rowsOf(data);
  // Held as they are, so that nobody's test data changes by accident.
  expect([rows[0], rows.at(-1)]).toMatchInlineSnapshot(`
    [
      [
        "1",
        "Gina Bramblelowe",
        "gina.bramblelowe88@example.org",
        "2027-09-13",
      ],
      [
        "20",
        "David Thistlebourne",
        "david.thistlebourne12@example.org",
        "2027-02-03",
      ],
    ]
  `);
});
