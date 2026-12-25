import process from 'node:process';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { forecastOf, toTable } from './forecast.js';
import { runsFor } from './runs.js';
import { make, same, WEEKS } from './testForecast.js';

const datesOf = (forecast) => forecastOf(forecast).rows.map(({ date }) => date);
const periodsOf = (forecast) =>
  forecastOf(forecast).rows.map(({ periods }) => periods);
const sum = (numbers) => numbers.reduce((a, b) => a + b, 0);

describe('R10: the dates', () => {
  test('AC-18: four of them, and how sure each is', () => {
    // The exact chances are 45, 63, 77, 87, 93 and 97 percent for 6 to 11
    // periods. None is close to 50, 70, 85 or 95.
    const { rows, isSame, target } = forecastOf(
      make([2, 0, 5, 1, 3, 8], { left: '20' }),
    );
    // 3 May + 7 x 7 - 1 days = 20 June
    expect(rows).toEqual([
      { percent: 50, periods: 7, date: 'June 20, 2027' },
      { percent: 70, periods: 8, date: 'June 27, 2027' },
      { percent: 85, periods: 9, date: 'July 4, 2027' },
      { percent: 95, periods: 11, date: 'July 18, 2027' },
    ]);
    expect(isSame).toBe(false);
    expect(target).toBeNull();
  });

  test('AC-20: are all the last day of the first week when nothing differs', () => {
    const { rows, isSame } = forecastOf(make(same(10, 5), { left: '10' }));
    expect(rows).toEqual(
      [50, 70, 85, 95].map((percent) => ({
        percent,
        periods: 1,
        date: 'May 9, 2027',
      })),
    );
    expect(isSame).toBe(true);
  });

  test.each([
    // 20 left takes 2 periods: 2 x 7, 14, 21 or 28 days, less one.
    ['week', 'May 16, 2027'],
    ['two', 'May 30, 2027'],
    ['three', 'June 13, 2027'],
    ['four', 'June 27, 2027'],
  ])('AC-21: with a period of "%s" are that much later', (period, date) => {
    const forecast = make(same(10, 5), { left: '20', period });
    expect(datesOf(forecast)).toEqual(same(date, 4));
    expect(periodsOf(forecast)).toEqual(same(2, 4));
  });

  test.each([
    ['over February 29', '2028-02-28', 'March 5, 2028'],
    ['over a February without it', '2027-02-24', 'March 2, 2027'],
    ['over the end of a year', '2027-12-30', 'January 5, 2028'],
    ['over a change of the clock', '2027-03-25', 'March 31, 2027'],
  ])('are right %s', (_, start, date) => {
    const forecast = make(same(10, 5), { left: '10', start });
    expect(datesOf(forecast)).toEqual(same(date, 4));
  });

  test('are there for all of 260 periods', () => {
    const forecast = make(same(1, 5), { left: '260' });
    expect(periodsOf(forecast)).toEqual(same(260, 4));
    // 260 x 7 - 1 = 1,819 days. 3 May 2032 is 5 x 365 + 2 = 1,827 days away.
    expect(datesOf(forecast)).toEqual(same('April 25, 2032', 4));
  });

  test.each([
    [5, true],
    [9, true],
    [10, false],
    [100, false],
  ])('%i periods, little history: %s', (number, isLittle) => {
    expect(forecastOf(make(same(7, number))).isLittle).toBe(isLittle);
  });

  test.each([
    ['AC-11: no number left', make(WEEKS, { left: 'about 40' })],
    ['AC-12: no start', make(WEEKS, { start: '2027-02-30' })],
    ['AC-14: a period to fix', make([...WEEKS, 'ten'])],
    ['AC-15: 4 periods', make([6, 7, 8, 9])],
    ['AC-16: nothing finished', make(same(0, 5))],
    ['AC-22: too much work', make(same(1, 5), { left: '261' })],
    ['AC-26: a date to fix', make(WEEKS, { target: 'June' })],
    ['an empty forecast', make([], { left: '', start: '' })],
  ])('are not there with %s', (_, forecast) => {
    expect(forecastOf(forecast)).toBeNull();
  });
});

describe('AC-19 and R9: the same dates each time', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });
  const forecast = make(WEEKS, { target: '2027-06-13' });
  const first = () => forecastOf(forecast);

  test('whatever it is called, and in any order', () => {
    const other = {
      ...make(
        WEEKS.toReversed().map((done, index) => [`Week ${index}`, done]),
        { target: '2027-06-13' },
      ),
      id: 'other',
      title: 'Copy of Web shop',
      updatedAt: '2031-01-01T00:00:00.000Z',
    };
    expect(forecastOf(other)).toEqual(first());
  });

  test('another start or length moves the dates and not the runs', () => {
    const later = make(WEEKS, { start: '2028-01-03', period: 'three' });
    expect(periodsOf(later)).toEqual(
      first().rows.map(({ periods }) => periods),
    );
  });

  test('a number typed in another way is the same number', () => {
    const typed = make(
      WEEKS.map((done) => ` ${done}.0 `),
      { left: ' 40.00 ', target: '2027-06-13' },
    );
    expect(forecastOf(typed)).toEqual(first());
  });

  // The mutation tests run in threads, which can't change their time zone.
  test
    .skipIf(process.env.TOOL)
    .each(['Pacific/Kiritimati', 'Pacific/Pago_Pago', 'Europe/Amsterdam'])(
    'on a computer in %s',
    (zone) => {
      const before = first();
      vi.stubEnv('TZ', zone);
      expect(new Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(zone);
      expect(forecastOf(forecast)).toEqual(before);
    },
  );
});

describe('R11: a date that was asked for', () => {
  const askedFor = (target, parts = {}, periods = WEEKS) =>
    forecastOf(make(periods, { ...parts, target })).target;
  const counts = () => runsFor(40, WEEKS);

  test.each([
    // The sixth week ends on 3 May + 42 - 1 days = 13 June.
    ['the last day of week 6', '2027-06-13', 'June 13, 2027', 6],
    ['the day before it', '2027-06-12', 'June 12, 2027', 5],
    ['the day after it', '2027-06-14', 'June 14, 2027', 6],
    ['the day before week 7 ends', '2027-06-19', 'June 19, 2027', 6],
    ['the last day of week 7', '2027-06-20', 'June 20, 2027', 7],
  ])('AC-24: only whole periods count: %s', (_, target, date, weeks) => {
    expect(askedFor(target)).toMatchObject({
      date,
      runs: sum(counts().slice(0, weeks + 1)),
    });
  });

  test('a period of 2 weeks counts once both are over', () => {
    // 6 x 14 - 1 days after 3 May is 25 July.
    const runs = (target) => askedFor(target, { period: 'two' }).runs;
    expect(runs('2027-07-24')).toBe(sum(counts().slice(0, 6)));
    expect(runs('2027-07-25')).toBe(sum(counts().slice(0, 7)));
  });

  test('AC-24: says how many percent, rounded down', () => {
    // The exact chance of 6 weeks is 72 percent. 6 times the standard deviation
    // is 270 runs.
    const { runs, words } = askedFor('2027-06-13');
    expect(runs).toBeGreaterThan(6926);
    expect(runs).toBeLessThan(7466);
    expect(words).toBe(`${String(runs).slice(0, 2)} percent`);
  });

  test('the words fit the number of runs', () => {
    // 1 of 50 each time, so the numbers go up slowly from 2 percent.
    const history = [...same(0, 98), 1, 1];
    // After 1 week, 6 weeks, and so on to 256.
    const seen = Array.from({ length: 52 }, (_, index) => {
      const day = new Date(Date.UTC(2027, 4, 9 + 35 * index));
      const target = day.toISOString().slice(0, 10);
      return askedFor(target, { left: '1' }, history);
    });
    const said = seen.map(({ runs, words }) => {
      if (words === 'more than 99 percent') return runs > 9900;
      const percent = Number(words.match(/^([1-9]\d?) percent$/)?.[1]);
      return (
        percent < 99 && percent * 100 <= runs && runs < percent * 100 + 100
      );
    });
    expect(said).not.toContain(false);
    // From the first weeks to nearly all of them.
    expect(seen[0].runs).toBeLessThan(400);
    expect(seen.at(-1).runs).toBeGreaterThan(9900);
  });

  test.each([
    ['the start itself', '2027-05-03'],
    ['the day before the first week ends', '2027-05-08'],
  ])('AC-25: %s has no runs, and less than 1 percent', (_, target) => {
    expect(askedFor(target, { left: '10' }, same(10, 5))).toMatchObject({
      runs: 0,
      words: 'less than 1 percent',
    });
  });

  test('AC-25: some runs can still be less than 1 percent', () => {
    // Four weeks of 10 in a row is 1 in 10,000, so 4 weeks are at most a few.
    const { runs, words } = askedFor('2027-05-30');
    expect(runs).toBeLessThan(20);
    expect(words).toBe('less than 1 percent');
  });

  test.each([
    ['the day the first week ends', '2027-05-09'],
    ['long after it', '2099-12-31'],
  ])('AC-25: %s is never 100 percent', (_, target) => {
    expect(askedFor(target, { left: '10' }, same(10, 5))).toMatchObject({
      runs: 10000,
      words: 'more than 99 percent',
    });
  });

  test('a run that stopped after 260 periods is never done', () => {
    const history = [...same(0, 98), 1, 1];
    const { runs } = askedFor('2099-12-31', { left: '1' }, history);
    const notDone = runsFor(1, history)[261];
    expect(notDone).toBeGreaterThan(0);
    expect(runs).toBe(10000 - notDone);
  });
});

test('AC-23: the table is copied as Markdown', () => {
  const forecast = make([2, 0, 5, 1, 3, 8], { left: '20' });
  expect(toTable(forecast).trimEnd().split('\n')).toEqual([
    '| At least this sure | Done by | Periods |',
    '| --- | --- | --- |',
    '| 50 percent, an even chance | June 20, 2027 | 7 |',
    '| 70 percent | June 27, 2027 | 8 |',
    '| 85 percent, a date you can promise | July 4, 2027 | 9 |',
    '| 95 percent, almost certain | July 18, 2027 | 11 |',
  ]);
});

test('exactly 99 percent is not more than that', () => {
  const words = (left, history) =>
    forecastOf(
      make(history, { left, target: '2027-05-09', start: '2027-05-03' }),
    ).target;
  for (let left = 1; left <= 60; left += 1) {
    const { runs, words: said } = words(
      String(left),
      Array.from({ length: 100 }, (_, i) => String(i === 0 ? 0 : 60)),
    );
    expect(said).toBe(
      runs > 9900
        ? 'more than 99 percent'
        : `${Math.floor(runs / 100)} percent`,
    );
  }
});

test('all four dates count for "the same", not only the first two', () => {
  const { rows, isSame } = forecastOf(make(WEEKS, { left: '40' }));
  expect(rows.map(({ periods }) => periods)).toEqual([6, 6, 7, 7]);
  expect(isSame).toBe(false);
});
