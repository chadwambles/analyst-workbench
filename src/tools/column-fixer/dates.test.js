import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { cleanColumn, REASONS } from './clean.js';

const clean = (values, choices = {}) =>
  cleanColumn(values, {
    kind: 'date',
    order: '',
    mark: '',
    years: '',
    serial: '',
    ...choices,
  });
const becomes = (values, choices) =>
  clean(values, choices).rows.map((row) => row.becomes);
const reasons = (values, choices) =>
  clean(values, choices).rows.map((row) => row.reason);
const one = (value, choices) => clean([value], choices).rows[0];
// For what the spec doesn't name: read right, or left as it is. Never another date.
const expectRightOrLeft = (value, right, choices) =>
  expect(['', right]).toContain(one(value, choices).becomes);

describe('AC-9: one value proves the order of all', () => {
  test('14/3/2027 proves that the day comes first', () => {
    const found = clean(['3/4/2027', '14/3/2027', '5/6/2027', '15/3/2027']);
    expect(found).toMatchObject({
      order: 'dmy',
      orderProof: { line: 2, value: '14/3/2027' },
      isMixed: false,
      asks: [],
      counts: { values: 4, clean: 4, left: 0 },
    });
    expect(found.rows).toEqual([
      { line: 1, value: '3/4/2027', becomes: '2027-04-03', reason: '' },
      { line: 2, value: '14/3/2027', becomes: '2027-03-14', reason: '' },
      { line: 3, value: '5/6/2027', becomes: '2027-06-05', reason: '' },
      { line: 4, value: '15/3/2027', becomes: '2027-03-15', reason: '' },
    ]);
  });
  test('3/14/2027 proves that the month comes first', () => {
    const found = clean(['3/4/2027', '3/14/2027']);
    expect(found).toMatchObject({
      order: 'mdy',
      orderProof: { line: 2, value: '3/14/2027' },
      asks: [],
    });
    expect(becomes(['3/4/2027', '3/14/2027'])).toEqual([
      '2027-03-04',
      '2027-03-14',
    ]);
  });
  test('the line of the proof counts the heading and empty lines', () => {
    const values = ['Order date', '', '3/4/2027', '14/3/2027'];
    expect(clean(values).orderProof).toEqual({ line: 4, value: '14/3/2027' });
  });
  test('13 is a proof and 12 is not', () => {
    expect(clean(['13/12/2027']).order).toBe('dmy');
    expect(clean(['12/13/2027']).order).toBe('mdy');
    expect(clean(['12/11/2027']).orderProof).toBe(null);
    expect(clean(['12/11/2027']).asks).toEqual(['order']);
  });
  test('another sign between the parts proves it too', () => {
    expect(becomes(['3/4/2027', '14.3.2027'])).toEqual([
      '2027-04-03',
      '2027-03-14',
    ]);
  });
  test('a proof wins over an answer', () => {
    const found = clean(['3/4/2027', '14/3/2027'], { order: 'mdy' });
    expect(found.order).toBe('dmy');
    expect(found.orderProof).toEqual({ line: 2, value: '14/3/2027' });
    expect(found.rows[0].becomes).toBe('2027-04-03');
  });
});

describe('AC-10: without proof it asks', () => {
  const VALUES = ['3/4/2027', '5/6/2027', '5/6/2027'];
  test('nothing is changed until it is answered, and it asks once', () => {
    const found = clean(VALUES);
    expect(found).toMatchObject({
      order: '',
      orderProof: null,
      isMixed: false,
      asks: ['order'],
      counts: { values: 3, clean: 0, left: 3 },
    });
    expect(becomes(VALUES)).toEqual(['', '', '']);
  });
  test.each([
    ['dmy', ['2027-04-03', '2027-06-05', '2027-06-05']],
    ['mdy', ['2027-03-04', '2027-05-06', '2027-05-06']],
  ])('the answer %s changes all of them', (order, expected) => {
    const found = clean(VALUES, { order });
    expect(found).toMatchObject({ order, orderProof: null, asks: [] });
    expect(becomes(VALUES, { order })).toEqual(expected);
  });
  test('dates that say it themselves are clean, and prove nothing', () => {
    const values = ['2027-03-14', '14 March 2027', '3/4/2027'];
    expect(becomes(values)).toEqual(['2027-03-14', '2027-03-14', '']);
    expect(clean(values).asks).toEqual(['order']);
  });
});

describe('AC-11: both orders in one column', () => {
  const VALUES = ['3/4/2027', '14/3/2027', '3/14/2027', '2027-03-05'];
  test.each(['', 'dmy', 'mdy'])('the answer "%s" changes nothing', (order) => {
    const found = clean(VALUES, { order });
    expect(found.isMixed).toBe(true);
    expect(found.asks).toEqual([]);
    expect(found.counts).toEqual({ values: 4, clean: 3, left: 1 });
    expect(found.rows.map((row) => [row.becomes, row.reason])).toEqual([
      ['', 'unclear'],
      ['2027-03-14', ''],
      ['2027-03-14', ''],
      ['2027-03-05', ''],
    ]);
  });
  test('3/3/2027 and 4 March 2027 are clear in it', () => {
    const values = ['14/3/2027', '3/14/2027', '3/3/2027', '4 March 2027'];
    expect(becomes(values).slice(2)).toEqual(['2027-03-03', '2027-03-04']);
  });
  test('an unclear one is called "Unclear"', () => {
    expect(REASONS.unclear).toBe('Unclear');
  });
});

describe('AC-12: each way of writing', () => {
  test.each([
    ['2027-03-04', '2027-03-04'],
    ['2027/3/4', '2027-03-04'],
    ['2027.3.4', '2027-03-04'],
    ['2027 03 04', '2027-03-04'],
    ['2027-03-14', '2027-03-14'],
    ['20270304', '2027-03-04'],
    ['4 March 2027', '2027-03-04'],
    ['4-Mar-2027', '2027-03-04'],
    ['04/Mar/2027', '2027-03-04'],
    ['March 4, 2027', '2027-03-04'],
    ['Mar 4 2027', '2027-03-04'],
    ['Thursday, March 4, 2027', '2027-03-04'],
    ['14/3/2027', '2027-03-14'],
    ['14.3.2027', '2027-03-14'],
    ['14-03-2027', '2027-03-14'],
    ['14 3 2027', '2027-03-14'],
    ['3/14/2027', '2027-03-14'],
    ['03/14/2027', '2027-03-14'],
    ['31/12/9999', '9999-12-31'],
  ])('%s becomes %s, and nothing is asked', (value, expected) => {
    expect(one(value)).toEqual({
      line: 1,
      value,
      becomes: expected,
      reason: '',
    });
    expect(clean([value]).asks).toEqual([]);
  });

  test.each([
    ['January', 'Jan', '01'],
    ['February', 'Feb', '02'],
    ['March', 'Mar', '03'],
    ['April', 'Apr', '04'],
    ['May', 'May', '05'],
    ['June', 'Jun', '06'],
    ['July', 'Jul', '07'],
    ['August', 'Aug', '08'],
    ['September', 'Sep', '09'],
    ['October', 'Oct', '10'],
    ['November', 'Nov', '11'],
    ['December', 'Dec', '12'],
  ])('%s and %s, in any letter case', (long, short, month) => {
    const values = [long, short].flatMap((name) => [
      `9 ${name} 2027`,
      `${name} 9, 2027`,
      `9-${name.toUpperCase()}-2027`,
      `9 ${name.toLowerCase()} 2027`,
    ]);
    expect(becomes(values)).toEqual(values.map(() => `2027-${month}-09`));
  });

  // 1 March 2027 is a Monday.
  test.each([
    'Monday, March 1, 2027',
    'Tuesday, March 2, 2027',
    'Wednesday, March 3, 2027',
    'Thursday, March 4, 2027',
    'Friday, March 5, 2027',
    'Saturday, March 6, 2027',
    'Sunday, March 7, 2027',
  ])('%s', (value) => {
    expect(one(value).becomes).toBe(`2027-03-0${value.match(/\d/)[0]}`);
  });

  test.each([
    '\u00a014/3/2027',
    '14/3/2027\u00a0',
    '  14/3/2027 ',
    '14\u00a0March\u00a02027',
    '14\u202fMarch\u202f2027',
    '14\u2009March\u20092027',
  ])('a space that does not show is no problem in %j', (value) => {
    expect(one(value).becomes).toBe('2027-03-14');
  });

  test('45000 is a date only when I say so', () => {
    const asked = clean(['45000', '2027-03-04']);
    expect(asked.asks).toEqual(['serial']);
    expect(asked.rows[0].becomes).toBe('');
    expect(one('45000', { serial: 'no' }).becomes).toBe('');
    expect(clean(['45000'], { serial: 'no' }).asks).toEqual([]);
    const said = clean(['45000', '46450'], { serial: 'yes' });
    expect(said.rows.map((row) => row.becomes)).toEqual([
      '2023-03-15',
      '2027-03-04',
    ]);
    expect(said.asks).toEqual([]);
    expect(said.finds).toContain('serial-1904');
  });
  test('20270304 is never a number of days', () => {
    expect(clean(['20270304']).asks).toEqual([]);
    expect(one('20270304', { serial: 'yes' }).becomes).toBe('2027-03-04');
  });

  test.each([
    ['14/3-2027', '2027-03-14'],
    ['2027-3/14', '2027-03-14'],
    ['Thu 4 March 2027', '2027-03-04'],
    ['4th March 2027', '2027-03-04'],
    ['4 Sept 2027', '2027-09-04'],
    ['4March2027', '2027-03-04'],
  ])('%s is read right or left, and never another date', (value, right) => {
    expectRightOrLeft(value, right);
  });
});

describe('AC-13: dates that do not exist', () => {
  test.each([
    '31/4/2027',
    '4/31/2027',
    '29/2/2027',
    '2/29/2027',
    '30/2/2028',
    '32/1/2027',
    '13/13/2027',
    '29/2/2100',
    '29/2/1900',
    '2027-02-29',
    '2027-04-31',
    '2027-13-01',
    '31 April 2027',
    'February 29, 2027',
  ])('%s is left', (value) => {
    expect(one(value)).toMatchObject({ becomes: '', reason: 'not-real' });
    expect(clean([value]).counts).toEqual({ values: 1, clean: 0, left: 1 });
  });
  test('the reason is called "Doesn\'t exist"', () => {
    expect(REASONS['not-real']).toBe("Doesn't exist");
  });
  test.each([
    ['29/2/2028', '2028-02-29'],
    ['2/29/2028', '2028-02-29'],
    ['29/2/2000', '2000-02-29'],
    ['2028-02-29', '2028-02-29'],
    ['20280229', '2028-02-29'],
    ['29 February 2028', '2028-02-29'],
    ['30/4/2027', '2027-04-30'],
    ['31/12/2027', '2027-12-31'],
  ])('%s exists', (value, expected) => {
    expect(one(value).becomes).toBe(expected);
  });
  test.each(['0/3/2027', '14/0/2027', '2027-00-04', '20271304', '20270230'])(
    '%s is never a date',
    (value) => {
      for (const order of ['dmy', 'mdy'])
        expect(one(value, { order, serial: 'yes' }).becomes).toBe('');
    },
  );
  test.each([
    ['31/12/1899', '', 'old'],
    ['1899-12-31', '', 'old'],
    ['14 March 1815', '', 'old'],
    ['1900-01-01', '1900-01-01', ''],
    ['31/1/1900', '1900-01-31', ''],
  ])('%s, around 1900', (value, expected, reason) => {
    expect(one(value)).toMatchObject({ becomes: expected, reason });
  });
});

describe('AC-14: a year of two digits', () => {
  test('3/4/31 asks which century, once', () => {
    const found = clean(['3/4/31', '5/6/31', '14/3/31']);
    expect(found.asks).toEqual(['years']);
    expect(found.counts.clean).toBe(0);
  });
  test('3/4/31 alone also asks which comes first', () => {
    expect([...clean(['3/4/31']).asks].sort()).toEqual(['order', 'years']);
    expect(one('3/4/31', { order: 'dmy' }).becomes).toBe('');
    expect(one('3/4/31', { years: '2000' }).becomes).toBe('');
  });
  test.each([
    ['14/3/00', '2000-03-14', '2000-03-14'],
    ['14/3/29', '2029-03-14', '2029-03-14'],
    ['14/3/30', '1930-03-14', '2030-03-14'],
    ['14/3/31', '1931-03-14', '2031-03-14'],
    ['14/3/99', '1999-03-14', '2099-03-14'],
    ['3/14/31', '1931-03-14', '2031-03-14'],
    ['4-Mar-31', '1931-03-04', '2031-03-04'],
    ['March 4, 31', '1931-03-04', '2031-03-04'],
    ['29/2/32', '1932-02-29', '2032-02-29'],
    ['29/2/00', '2000-02-29', '2000-02-29'],
  ])('%s is %s, or %s when all are in the 2000s', (value, split, late) => {
    expect(clean([value]).asks).toEqual(['years']);
    expect(one(value).becomes).toBe('');
    expect(one(value, { years: '1900' }).becomes).toBe(split);
    expect(one(value, { years: '2000' }).becomes).toBe(late);
    expect(clean([value], { years: '2000' }).asks).toEqual([]);
  });
  test('29/2/31 does not exist in either century', () => {
    for (const years of ['1900', '2000'])
      expect(one('29/2/31', { years })).toMatchObject({
        becomes: '',
        reason: 'not-real',
      });
  });
  test.each([
    ['14.3.27', '2027-03-14'],
    ['27.3.14', '2014-03-27'],
    ['27-03-04', '2004-03-27'],
    ['04-27-03', '2003-04-27'],
  ])('in %s the year is last, and never first', (value, expected) => {
    expect(one(value, { years: '2000' }).becomes).toBe(expected);
  });
  test('a year of four digits asks nothing', () => {
    expect(clean(['14/3/2027', '2031-03-04']).asks).toEqual([]);
  });
});

test('AC-15: 3/3/2027 only asks nothing', () => {
  const found = clean(['3/3/2027', '12/12/2027']);
  expect(found.asks).toEqual([]);
  expect(found.orderProof).toBe(null);
  expect(found.rows.map((row) => row.becomes)).toEqual([
    '2027-03-03',
    '2027-12-12',
  ]);
});

describe('AC-16: a time is kept', () => {
  test.each([
    ['2027-03-04 14:30', '2027-03-04 14:30'],
    ['14/3/2027 14:30', '2027-03-14 14:30'],
    ['14/3/2027 2:30 PM', '2027-03-14 14:30'],
    ['14/3/2027 2:30 AM', '2027-03-14 02:30'],
    ['3/14/2027 09:05', '2027-03-14 09:05'],
    ['4 March 2027 14:30', '2027-03-04 14:30'],
    ['March 4, 2027 2:30 PM', '2027-03-04 14:30'],
    ['14/3/2027 12:00 PM', '2027-03-14 12:00'],
    ['14/3/2027 12:30 PM', '2027-03-14 12:30'],
    ['14/3/2027 12:00 AM', '2027-03-14 00:00'],
    ['14/3/2027 12:30 AM', '2027-03-14 00:30'],
    ['14/3/2027 11:59 PM', '2027-03-14 23:59'],
    ['14/3/2027 00:00', '2027-03-14 00:00'],
    ['14/3/2027 23:59', '2027-03-14 23:59'],
    ['14/3/2027\u00a014:30', '2027-03-14 14:30'],
    ['14/3/2027 2:30\u202fPM', '2027-03-14 14:30'],
  ])('%s', (value, expected) => {
    expect(one(value)).toMatchObject({ becomes: expected, reason: '' });
  });
  test('it proves the order like any other date', () => {
    expect(becomes(['3/4/2027 9:00', '14/3/2027 14:30'])).toEqual([
      '2027-04-03 09:00',
      '2027-03-14 14:30',
    ]);
  });
  test.each(['14/3/2027 24:30', '14/3/2027 25:00', '14/3/2027 14:60'])(
    '%s is no time, so it is left',
    (value) => {
      expect(one(value).becomes).toBe('');
    },
  );
  test.each([
    ['2027-03-04T14:30', '2027-03-04 14:30'],
    ['2027-03-04T14:30Z', '2027-03-04 14:30'],
    ['14/3/2027 2:30pm', '2027-03-14 14:30'],
    ['14/3/2027 2:30 p.m.', '2027-03-14 14:30'],
    ['14/3/2027, 14:30', '2027-03-14 14:30'],
  ])('%s is read right or left, and never another time', (value, right) => {
    expectRightOrLeft(value, right);
  });
});

describe('AC-21: what is no date is left and counted', () => {
  test.each(['soon', '#N/A', '#VALUE!', '=TODAY()', '@home', 'é'])(
    '%s has letters in it',
    (value) => {
      const found = clean(['14/3/2027', value]);
      expect(found.rows[1]).toEqual({
        line: 2,
        value,
        becomes: '',
        reason: 'letters',
      });
      expect(found.counts).toEqual({ values: 2, clean: 1, left: 1 });
    },
  );
  // Months in other languages are out of scope, also when they start like an English one.
  test.each([
    '4 mars 2027',
    '4 marzo 2027',
    '4 maart 2027',
    '4 Mai 2027',
    '4 augustus 2027',
    '4 décembre 2027',
    'März 4, 2027',
    '4 Marching 2027',
  ])('%s is no month in English', (value) => {
    expect(one(value, { order: 'dmy', years: '2000' }).becomes).toBe('');
  });
  test.each([
    'March 4',
    '3/4',
    '3/14/227',
    '14/3/20271',
    '14/3/2027/5',
    '14//3/2027',
    '14/3/2027 👍',
    '1'.repeat(100),
  ])('%s is never guessed', (value) => {
    for (const order of ['dmy', 'mdy'])
      expect(one(value, { order, years: '2000', serial: 'yes' }).becomes).toBe(
        '',
      );
  });
});

describe('AC-6: headings and empty lines, by R7', () => {
  test('they keep their place and are not counted', () => {
    const found = clean(['Order date', '', '14/3/2027', '   ', 'later']);
    expect(
      found.rows.map((row) => [row.line, row.becomes, row.reason]),
    ).toEqual([
      [1, '', 'heading'],
      [2, '', 'empty'],
      [3, '2027-03-14', ''],
      [4, '', 'empty'],
      [5, '', 'letters'],
    ]);
    expect(found.rows[0].value).toBe('Order date');
    expect(found.counts).toEqual({ values: 2, clean: 1, left: 1 });
  });
  test('a first line with a digit is no heading', () => {
    expect(reasons(['Dates of 2027', '14/3/2027'])[0]).toBe('letters');
  });
  test('nothing at all', () => {
    expect(clean([])).toMatchObject({
      rows: [],
      asks: [],
      isMixed: false,
      counts: { values: 0, clean: 0, left: 0 },
    });
  });
});

describe('AC-10: dates that a sheet may have changed, by R8', () => {
  test('unclear dates beside dates written in another way are named', () => {
    expect(clean(['3/4/2027', '2027-03-14']).finds).toContain('changed');
    expect(clean(['3/4/2027', '14 March 2027']).finds).toContain('changed');
  });
  test('without unclear dates, or without another way, it says nothing', () => {
    expect(clean(['3/4/2027', '5/6/2027']).finds).not.toContain('changed');
    expect(clean(['2027-03-04', '4 March 2027']).finds).not.toContain(
      'changed',
    );
  });
});

describe('AC-10 to AC-16: random dates never become another date', () => {
  const MONTHS =
    'January February March April May June July August September October November December'.split(
      ' ',
    );
  const two = (number) => String(number).padStart(2, '0');
  const inOrder = (order, [year, month, day], sign, last = year) =>
    (order === 'dmy' ? [day, month, last] : [month, day, last]).join(sign);
  // Each takes [year, month, day] and the order, and writes it.
  const WAYS = [
    ([y, m, d]) => `${y}-${two(m)}-${two(d)}`,
    ([y, m, d]) => `${y}/${m}/${d}`,
    ([y, m, d]) => `${y}${two(m)}${two(d)}`,
    ([y, m, d]) => `${d} ${MONTHS[m - 1]} ${y}`,
    ([y, m, d]) => `${d}-${MONTHS[m - 1].slice(0, 3)}-${y}`,
    ([y, m, d]) => `${MONTHS[m - 1]} ${d}, ${y}`,
    ([y, m, d]) => `${MONTHS[m - 1].slice(0, 3)} ${d} ${y}`,
    ...['/', '-', '.', ' '].map(
      (sign) => (date, order) => inOrder(order, date, sign),
    ),
    ([y, m, d], order) => inOrder(order, [y, two(m), two(d)], '/'),
    (date, order) => inOrder(order, date, '/', two(date[0] % 100)),
    ([y, m, d]) => `${d}-${MONTHS[m - 1].slice(0, 3)}-${two(y % 100)}`,
  ];
  const TIMES = [
    ['', ''],
    [' 14:30', ' 14:30'],
    [' 2:30 PM', ' 14:30'],
    [' 12:05 AM', ' 00:05'],
    [' 12:05 PM', ' 12:05'],
  ];
  // Days up to 31, and only those that exist.
  const longest = (year, month) =>
    month === 2
      ? year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
        ? 29
        : 28
      : [4, 6, 9, 11].includes(month)
        ? 30
        : 31;
  const dates = (from, to) =>
    fc
      .record({
        date: fc.tuple(
          fc.integer({ min: from, max: to }),
          fc.integer({ min: 1, max: 12 }),
          fc.integer({ min: 1, max: 31 }),
        ),
        way: fc.constantFrom(...WAYS),
        time: fc.constantFrom(...TIMES),
      })
      .filter(
        ({ date: [year, month, day], way, time: [written] }) =>
          day <= longest(year, month) &&
          // The spec shows 20270304 without a time.
          (way !== WAYS[2] || written === ''),
      );
  const orders = fc.constantFrom('dmy', 'mdy');
  const write = ({ date, way, time }, order) => way(date, order) + time[0];
  const right = ({ date: [y, m, d], time }) =>
    `${y}-${two(m)}-${two(d)}${time[1]}`;
  const columns = (from, to) =>
    fc.array(dates(from, to), { minLength: 1, maxLength: 12 });
  const expectRightOrEmpty = (all, order, choices) =>
    becomes(
      all.map((own) => write(own, order)),
      choices,
    ).forEach((found, nr) => expect(['', right(all[nr])]).toContain(found));

  test('without an answer, each is right or left', async () => {
    await fc.assert(
      fc.property(columns(1900, 2099), orders, (all, order) => {
        expectRightOrEmpty(all, order, {});
      }),
      { numRuns: 1000 },
    );
  });
  test.each([
    ['1900', 1930, 2029],
    ['2000', 2000, 2099],
  ])('with every answer, all are right (%s)', async (years, from, to) => {
    await fc.assert(
      fc.property(columns(from, to), orders, (all, order) => {
        const values = all.map((own) => write(own, order));
        expect(becomes(values, { order, years })).toEqual(all.map(right));
      }),
      { numRuns: 1000 },
    );
  });
  test('with both orders in one column, each is right or left', async () => {
    const parts = fc.array(fc.tuple(dates(2000, 2099), orders), {
      maxLength: 12,
    });
    await fc.assert(
      fc.property(parts, orders, (all, order) => {
        const values = [
          '14/3/2027',
          '3/14/2027',
          ...all.map(([own, by]) => write(own, by)),
        ];
        const found = becomes(values, { order, years: '2000' }).slice(2);
        found.forEach((text, nr) =>
          expect(['', right(all[nr][0])]).toContain(text),
        );
      }),
      { numRuns: 1000 },
    );
  });
});
