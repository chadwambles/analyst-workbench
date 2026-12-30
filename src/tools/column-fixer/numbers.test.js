import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { cleanColumn, REASONS } from './clean.js';

const clean = (values, choices = {}) =>
  cleanColumn(values, {
    kind: 'number',
    order: '',
    mark: '',
    years: '',
    serial: '',
    ...choices,
  });
const becomes = (values, choices) =>
  clean(values, choices).rows.map((row) => row.becomes);
const one = (value, choices) => clean([value], choices).rows[0];

describe('AC-17: each way of writing', () => {
  test.each([
    // Both signs are there, so the last one is for decimals.
    ['1.234,56', '1234.56'],
    ['1,234.56', '1234.56'],
    ['1.234,5', '1234.5'],
    ['1.234,567', '1234.567'],
    ['1,234.567', '1234.567'],
    ['1,234,567.89', '1234567.89'],
    ['1.234.567,89', '1234567.89'],
    // The sign is there twice, so it is for thousands.
    ['1,234,567', '1234567'],
    ['1.234.567', '1234567'],
    // Not three digits behind it, a zero alone in front, or more than three in front.
    ['1,5', '1.5'],
    ['1.5', '1.5'],
    ['0,75', '0.75'],
    ['0.75', '0.75'],
    ['0,750', '0.75'],
    ['0.750', '0.75'],
    ['0,125', '0.125'],
    ['12,3456', '12.3456'],
    ['12.3456', '12.3456'],
    ['1234,567', '1234.567'],
    ['1234.567', '1234.567'],
    ['1,50', '1.5'],
    // Spaces and apostrophes.
    ['1 200', '1200'],
    ["1'200", '1200'],
    ['1 234 567', '1234567'],
    ["1'234'567", '1234567'],
    ['1 200,50', '1200.5'],
    // As in accounting.
    ['(500)', '-500'],
    ['500-', '-500'],
    ['-500', '-500'],
    ['(1.234,56)', '-1234.56'],
    ['1,234.56-', '-1234.56'],
    ['-0,5', '-0.5'],
    // Percent.
    ['12%', '0.12'],
    ['-5%', '-0.05'],
    ['12,5%', '0.125'],
    ['100%', '1'],
    ['7%', '0.07'],
    ['57%', '0.57'],
    ['0.07%', '0.0007'],
    // Signs of a currency.
    ['$1,200.00', '1200'],
    ['1.200,00 €', '1200'],
    ['USD 1,200.00', '1200'],
    ['1.200,00 EUR', '1200'],
    ['€1.200,50', '1200.5'],
    ['£5', '5'],
    ['($1,200.00)', '-1200'],
    ['-$1,200.00', '-1200'],
    // A number from a sheet that was too wide.
    ['1.2E+05', '120000'],
    // Nothing to do.
    ['0', '0'],
    ['1200', '1200'],
    ['1200.00', '1200'],
  ])('%s becomes %s, and nothing is asked', (value, expected) => {
    expect(one(value)).toEqual({
      line: 1,
      value,
      becomes: expected,
      reason: '',
    });
    expect(clean([value]).asks).toEqual([]);
  });
  test('-0 is zero, and not left', () => {
    const { becomes: text, reason } = one('-0');
    expect(text).toMatch(/^-?0$/);
    expect(reason).toBe('');
  });
  test('the same value twice is clean twice', () => {
    expect(becomes(['1,5', '1,5'])).toEqual(['1.5', '1.5']);
  });

  // A minus sign that is no hyphen. The spec doesn't name it. It is never lost.
  test.each(['\u2212500', '\u2013500', '500\u2212'])(
    '%s is -500 or left, and never 500',
    (value) => {
      expect(['', '-500']).toContain(one(value).becomes);
    },
  );
  test.each([
    ['1\u2019200', '1200'],
    ['$ 1,200.00', '1200'],
    ['1,2E+05', '120000'],
    ['+5', '5'],
    ['(5%)', '-0.05'],
    ['.5', '0.5'],
  ])('%s is read right or left, and never another number', (value, right) => {
    expect(['', right]).toContain(one(value).becomes);
  });
});

describe('AC-18: what the comma means', () => {
  test('1,234 and 5,678 ask it once', () => {
    const found = clean(['1,234', '5,678', '1,234']);
    expect(found).toMatchObject({
      mark: '',
      markProof: null,
      asks: ['mark'],
      counts: { values: 3, clean: 0, left: 3 },
    });
    expect(becomes(['1,234', '5,678'])).toEqual(['', '']);
  });
  test('with 1,5 it does not ask', () => {
    const found = clean(['1,234', '5,678', '1,5']);
    expect(found).toMatchObject({
      mark: 'comma',
      markProof: { line: 3, value: '1,5' },
      isMixedMark: false,
      asks: [],
    });
    expect(found.rows.map((row) => row.becomes)).toEqual([
      '1.234',
      '5.678',
      '1.5',
    ]);
  });
  test.each([
    ['1,234', 'period', '1234'],
    ['1,234', 'comma', '1.234'],
    ['1.234', 'period', '1.234'],
    ['1.234', 'comma', '1234'],
    ['$1,200', 'period', '1200'],
    ['$1,200', 'comma', '1.2'],
    ['(1,234)', 'period', '-1234'],
    ['123,456', 'period', '123456'],
    ['123,456', 'comma', '123.456'],
  ])('%s with a %s for decimals is %s', (value, mark, expected) => {
    expect(clean([value]).asks).toEqual(['mark']);
    expect(one(value).becomes).toBe('');
    expect(one(value, { mark }).becomes).toBe(expected);
    expect(clean([value], { mark })).toMatchObject({
      mark,
      markProof: null,
      asks: [],
    });
  });
  test.each([
    ['1.234,56', '1.234', '1234'],
    ['1,234.56', '1.234', '1.234'],
    ['1,234.56', '1,234', '1234'],
    ['1,234,567', '1,234', '1234'],
    ['1.234.567', '1.234', '1234'],
    ['0,750', '1,234', '1.234'],
    ['0.750', '1,234', '1234'],
    ['12,3456', '1.234', '1234'],
    ['1234,567', '1,234', '1.234'],
    ['-5,5%', '1,234', '1.234'],
  ])('%s proves it for %s', (proof, value, expected) => {
    const found = clean([value, proof]);
    expect(found.markProof).toEqual({ line: 2, value: proof });
    expect(found.rows[0].becomes).toBe(expected);
    expect(found.asks).toEqual([]);
  });
  test.each(['1200', '1 200', "1'200", '(500)', '12%', '00123'])(
    '%s proves nothing',
    (value) => {
      const found = clean(['1,234', value]);
      expect(found.markProof).toBe(null);
      expect(found.asks).toEqual(['mark']);
    },
  );
  test('a proof wins over an answer', () => {
    const found = clean(['1,234', '1,5'], { mark: 'period' });
    expect(found.mark).toBe('comma');
    expect(found.rows[0].becomes).toBe('1.234');
  });
});

describe('AC-18: two ways in one column, by R9', () => {
  test.each(['', 'period', 'comma'])(
    'clear ones are clean, the others are left, with the answer "%s"',
    (mark) => {
      const found = clean(['1.234,56', '1,234.56', '1,234', '1.234'], { mark });
      expect(found.isMixedMark).toBe(true);
      expect(found.asks).toEqual([]);
      expect(found.rows.map((row) => [row.becomes, row.reason])).toEqual([
        ['1234.56', ''],
        ['1234.56', ''],
        ['', 'unclear'],
        ['', 'unclear'],
      ]);
      expect(found.counts).toEqual({ values: 4, clean: 2, left: 2 });
    },
  );
  test('AC-17: 12.3456 stays 12.3456 beside proof the other way', () => {
    const found = clean(['12.3456', '1.234,56']);
    expect(found.isMixedMark).toBe(true);
    expect(found.rows.map((row) => row.becomes)).toEqual([
      '12.3456',
      '1234.56',
    ]);
  });
});

describe('AC-19: never a number', () => {
  test.each([
    '00123',
    '007',
    '0123456789',
    '1234567890123456',
    '12345678901234567890',
    '1,234,567,890,123,456',
    '9'.repeat(100),
  ])('%s looks like an ID', (value) => {
    expect(one(value)).toMatchObject({ value, becomes: '', reason: 'id' });
  });
  test('zeros in front with decimals behind are an ID too', () => {
    expect(one('007,5')).toMatchObject({ becomes: '', reason: 'id' });
  });
  test('the reason is called "Looks like an ID"', () => {
    expect(REASONS.id).toBe('Looks like an ID');
  });
  test('15 digits are a number', () => {
    expect(one('123456789012345').becomes).toBe('123456789012345');
    expect(one('123,456,789,012,345').becomes).toBe('123456789012345');
  });
  test('no answer makes a number of it', () => {
    for (const mark of ['period', 'comma'])
      expect(becomes(['00123', '1234567890123456'], { mark })).toEqual([
        '',
        '',
      ]);
  });
});

describe('AC-20: what is named', () => {
  test.each([
    ['$ and €', ['$5', '€5'], 'currencies'],
    ['a sign and a word', ['$5.00', 'EUR 5.00'], 'currencies'],
    ['12% and 12', ['12%', '12'], 'percent'],
    ['1.2E+05', ['1.2E+05'], 'science'],
  ])('%s', (_, values, id) => {
    const { finds } = clean(values);
    expect(finds).toContain(id);
    expect(finds.filter((find) => find === id)).toHaveLength(1);
  });
  test.each([
    ['one currency', ['$5', '$7.50'], 'currencies'],
    ['only percent', ['12%', '13%'], 'percent'],
    ['only numbers', ['12', '13'], 'percent'],
    ['a plain number', ['120000'], 'science'],
  ])('%s is no reason to', (_, values, id) => {
    expect(clean(values).finds).not.toContain(id);
  });
  test('the values are clean all the same', () => {
    expect(becomes(['12%', '12'])).toEqual(['0.12', '12']);
    expect(becomes(['$5', '€5'])).toEqual(['5', '5']);
  });
});

describe('AC-21: what is left and counted', () => {
  test.each([
    '5 kg',
    'abc',
    '#N/A',
    '#DIV/0!',
    '=A1*2',
    '=1+1',
    '5a',
    'é',
    '@5a',
    '-abc',
  ])('%s has letters in it', (value) => {
    const found = clean(['12', value]);
    expect(found.rows[1]).toEqual({
      line: 2,
      value,
      becomes: '',
      reason: 'letters',
    });
    expect(found.counts).toEqual({ values: 2, clean: 1, left: 1 });
  });
  test('the reason is called "Has letters in it"', () => {
    expect(REASONS.letters).toBe('Has letters in it');
  });
  test.each([
    '5 👍',
    '--5',
    '(5',
    '5)',
    '1.2.3,4,5',
    '1,234.56.78',
    '14/3/2027',
    '10:30',
    '$',
    '%',
    ',',
    '.',
    '-',
    '5 5 5',
    '1,,5',
  ])('%s is never guessed', (value) => {
    for (const mark of ['', 'period', 'comma']) {
      const found = clean(['12', value], { mark });
      expect(found.rows[1].becomes).toBe('');
      expect(found.counts.left).toBe(1);
    }
  });
});

describe('AC-22: a hidden space', () => {
  test.each([
    ['160', '1\u00a0200'],
    ['8239', '1\u202f200'],
    ['8201', '1\u2009200'],
    ['160, in front and behind', '\u00a01200\u00a0'],
    ['160, before a sign', '1\u00a0200,00\u00a0€'],
  ])('character %s', (_, value) => {
    expect(one(value).becomes).toBe('1200');
  });
});

describe('AC-6: headings and empty lines', () => {
  test('they keep their place and are not counted', () => {
    const found = clean(['Amount', '', '5', ' ', 'abc']);
    expect(
      found.rows.map((row) => [row.line, row.becomes, row.reason]),
    ).toEqual([
      [1, '', 'heading'],
      [2, '', 'empty'],
      [3, '5', ''],
      [4, '', 'empty'],
      [5, '', 'letters'],
    ]);
    expect(found.counts).toEqual({ values: 2, clean: 1, left: 1 });
  });
});

describe('AC-17 to AC-22: random numbers never become another number', () => {
  const OTHER = { ',': '.', '.': ',' };
  // whole: the digits in front. part: up to four digits behind.
  const numbers = fc.record({
    whole: fc.nat(99_999_999),
    part: fc.stringMatching(/^\d{0,4}$/),
    group: fc.constantFrom('', 'sign', ' ', '\u00a0', '\u202f', "'"),
    look: fc.constantFrom(
      ['', '', 1],
      ['-', '', -1],
      ['(', ')', -1],
      ['', '-', -1],
      ['$', '', 1],
      ['USD ', '', 1],
      ['', ' €', 1],
      ['-$', '', -1],
    ),
  });
  // decimal: the sign for decimals in this column.
  function write({ whole, part, group, look: [front, behind] }, decimal) {
    const sign = group === 'sign' ? OTHER[decimal] : group;
    const digits = String(whole).replace(/\B(?=(\d{3})+$)/g, sign);
    return front + digits + (part && decimal + part) + behind;
  }
  function right({ whole, part, look }) {
    const kept = part.replace(/0+$/, '');
    const isZero = whole === 0 && kept === '';
    const minus = look[2] === -1 && !isZero ? '-' : '';
    return `${minus}${whole}${kept && `.${kept}`}`;
  }
  // The spec doesn't say how zero with a minus is written.
  const some = numbers.filter(
    ({ whole, part, look }) => look[2] === 1 || whole > 0 || /[1-9]/.test(part),
  );
  const columns = fc.array(some, { minLength: 1, maxLength: 12 });
  const signs = fc.constantFrom(',', '.');

  test('without an answer, each is right or left', async () => {
    await fc.assert(
      fc.property(columns, signs, (all, decimal) => {
        const found = becomes(all.map((own) => write(own, decimal)));
        found.forEach((text, nr) =>
          expect(['', right(all[nr])]).toContain(text),
        );
      }),
      { numRuns: 2000 },
    );
  });
  test('with an answer, all are right', async () => {
    // A space for thousands and three digits behind a sign can be read in two ways.
    const clear = columns.map((all) =>
      all.map((own) =>
        [' ', '\u00a0', '\u202f', "'"].includes(own.group)
          ? { ...own, part: own.part.length === 3 ? '25' : own.part }
          : own,
      ),
    );
    await fc.assert(
      fc.property(clear, signs, (all, decimal) => {
        const values = all.map((own) => write(own, decimal));
        const mark = decimal === ',' ? 'comma' : 'period';
        expect(becomes(values, { mark })).toEqual(all.map(right));
      }),
      { numRuns: 2000 },
    );
  });
  test('with two ways in one column, each is right or left', async () => {
    const mixed = fc.array(fc.tuple(some, signs), { maxLength: 12 });
    const answers = fc.constantFrom('', 'period', 'comma');
    await fc.assert(
      fc.property(mixed, answers, (all, mark) => {
        const values = [
          '1.234,56',
          '1,234.56',
          ...all.map(([own, decimal]) => write(own, decimal)),
        ];
        const found = becomes(values, { mark }).slice(2);
        found.forEach((text, nr) =>
          expect(['', right(all[nr][0])]).toContain(text),
        );
      }),
      { numRuns: 2000 },
    );
  });
  test('percent', async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 0, max: 99_999 }), (hundredths) => {
        // 1234 is 12.34%, which is 0.1234.
        const digits = String(hundredths).padStart(5, '0');
        const written = `${Number(digits.slice(0, 3))}.${digits.slice(3)}%`;
        const expected = `${digits[0]}.${digits.slice(1)}`.replace(
          /\.?0+$/,
          '',
        );
        expect(one(written).becomes).toBe(expected);
      }),
      { numRuns: 1000 },
    );
  });
});
