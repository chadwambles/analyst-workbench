import process from 'node:process';
import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  dayWords,
  MOST,
  periodsFor,
  readDate,
  readNumber,
  RUNS,
  runsFor,
} from './runs.js';
import { same, WEEKS } from './testForecast.js';

test('there are 10,000 runs of at most 260 periods', () => {
  expect(RUNS).toBe(10000);
  expect(MOST).toBe(260);
});

describe('R7: reading a number', () => {
  test.each([
    ['0', 0],
    ['1', 1],
    ['40', 40],
    ['7.5', 7.5],
    ['7.25', 7.25],
    ['0.01', 0.01],
    ['7.50', 7.5],
    ['99999', 99999],
    ['99999.99', 99999.99],
    ['  40  ', 40],
  ])('"%s" is a number', (text, number) => {
    expect(readNumber(text)).toBe(number);
  });

  test.each([
    '',
    '   ',
    'ten',
    'about 40',
    '40 points',
    '1,5',
    '1,000',
    '1 000',
    '-1',
    '-0.5',
    '7.555',
    '7.5.1',
    '100000',
    '99999.999',
    '1e3',
    '0x10',
    'Infinity',
    'NaN',
    '=1+1',
    '@5',
    '4 0',
    '\u{1F680}',
  ])('"%s" is not', (text) => {
    expect(readNumber(text)).toBeNull();
  });
});

describe('R7: reading a date', () => {
  test.each([
    ['1970-01-01', 0],
    ['1970-01-02', 1],
    // 30 x 365 + 7 leap days
    ['2000-01-01', 10957],
    ['2000-02-29', 11016],
    // 57 x 365 + 14 leap days
    ['2027-01-01', 20819],
    // 31 + 28 + 31 + 30 + 2 days later
    ['2027-05-03', 20941],
    ['2027-12-31', 21183],
    // 365 + 31 + 28 days after 1 January 2027
    ['2028-02-29', 21243],
    ['2028-03-01', 21244],
    ['  2027-05-03  ', 20941],
  ])('"%s" is a date', (text, days) => {
    expect(readDate(text)).toBe(days);
  });

  test.each([
    '',
    '   ',
    'May',
    '2027',
    '2027-05',
    '2027-02-29',
    '2027-02-30',
    '2100-02-29',
    '2027-04-31',
    '2027-13-01',
    '2027-00-10',
    '2027-05-00',
    '2027-05-32',
    '03-05-2027',
    '3/5/2027',
    'May 3, 2027',
    '20270503',
    '2027-05-03x',
    '2027-05-03 2027-05-04',
    '-2027-05-03',
    '=2027-05-03',
  ])('"%s" is not', (text) => {
    expect(readDate(text)).toBeNull();
  });
});

test.each([
  [0, 'January 1, 1970'],
  [20941, 'May 3, 2027'],
  [20968, 'May 30, 2027'],
  [20999, 'June 30, 2027'],
  [21183, 'December 31, 2027'],
  [21243, 'February 29, 2028'],
])('day %i is %s', (days, words) => {
  expect(dayWords(days)).toBe(words);
});

// In how many of the runs all was done in n periods or fewer.
const doneBy = (counts, n) =>
  counts.slice(0, n + 1).reduce((sum, count) => sum + count, 0);

// How far 10,000 fair draws may be from what is expected: 6 times the standard
// deviation, and a few more for chances close to 0. A fair generator is outside
// this less than once in 100 million times, whatever number it starts from.
const marginOf = (chance) => 6 * Math.sqrt(RUNS * chance * (1 - chance)) + 6;

const expectChance = (count, chance, words) => {
  const off = Math.abs(count - RUNS * chance);
  expect(off, `${words}: ${count} for ${chance}`).toBeLessThanOrEqual(
    marginOf(chance),
  );
};

// The exact chance that all is done in n periods or fewer, for each n. It keeps
// the chance of every amount that can be finished by then, so it draws nothing.
// For whole numbers only.
function exactChances(left, history) {
  let open = new Map([[0, 1]]);
  const chances = [0];
  for (let n = 1; n <= MOST; n += 1) {
    const next = new Map();
    let done = chances.at(-1);
    for (const [amount, chance] of open) {
      for (const finished of history) {
        const total = amount + finished;
        const part = chance / history.length;
        if (total >= left) done += part;
        else next.set(total, (next.get(total) ?? 0) + part);
      }
    }
    chances.push(done);
    open = next;
  }
  return chances;
}

describe('R9: the runs', () => {
  test.each([
    ['ten weeks', 40, WEEKS],
    ['one period', 5, [1]],
    ['too much work', 99999.99, [0.01, 0.02]],
    ['nothing finished', 5, [0, 0]],
  ])('each one ends somewhere: %s', (_, left, history) => {
    const counts = runsFor(left, history);
    expect(counts).toHaveLength(262);
    expect(counts.every((one) => Number.isInteger(one) && one >= 0)).toBe(true);
    expect(doneBy(counts, MOST + 1)).toBe(10000);
    // Something is left, so it takes a period at least.
    expect(counts[0]).toBe(0);
  });

  // With the same number each time there is nothing to chance.
  test.each([
    ['just enough in one', 10, 10, 1],
    ['more than enough in one', 1, 10, 1],
    ['a bit more than one', 10.01, 10, 2],
    ['four of them', 40, 10, 4],
    ['one more than four', 41, 10, 5],
    // 10 x 0.1 = 1, also for a computer that adds 0.1 ten times
    ['tenths', 1, 0.1, 10],
    ['more tenths', 0.8, 0.1, 8],
    ['hundredths', 2.6, 0.01, 260],
    ['the largest number', 99999.99, 99999.99, 1],
    ['just 260', 260, 1, 260],
    // Place 261 has those that are not done.
    ['one more than 260', 261, 1, 261],
    ['a bit more than 260', 260.01, 1, 261],
    ['nothing finished', 1, 0, 261],
  ])('%s', (_, left, finished, place) => {
    expect(runsFor(left, same(finished, 5))[place]).toBe(10000);
  });

  test.each([
    // Two periods are not enough only with 1 and 1: 1/2 x 1/2.
    ['3 left, from 1 and 2', 3, [1, 2], { 1: 0, 2: 3 / 4, 3: 1 / 4 }],
    // A coin: 1/2, then 1/2 x 1/2, and so on.
    [
      '1 left, from 0 and 1',
      1,
      [0, 1],
      { 1: 1 / 2, 2: 1 / 4, 3: 1 / 8, 4: 1 / 16 },
    ],
    // 1 in 5 each time, also when four periods are the same.
    [
      '10 left, from four times 0 and 10',
      10,
      [0, 0, 0, 0, 10],
      { 1: 1 / 5, 2: 4 / 25, 3: 16 / 125 },
    ],
    // Dice. Two make 7 or more in 21 of 36 ways. Three make 6 or less in 20 of
    // 216, four in 15 of 1,296 and five in 6 of 7,776.
    [
      '7 left, from 1 to 6',
      7,
      [1, 2, 3, 4, 5, 6],
      {
        1: 0,
        2: 21 / 36,
        3: 15 / 36 - 20 / 216,
        4: 20 / 216 - 15 / 1296,
        5: 15 / 1296 - 6 / 7776,
      },
    ],
    // 0.99 to the power of 260 is 0.0733, for those not done after 260.
    ['1 left, from 99 times 0 and 1', 1, [...same(0, 99), 1], { 261: 0.0733 }],
  ])('chances by hand: %s', (_, left, history, chances) => {
    const counts = runsFor(left, history);
    for (const [place, chance] of Object.entries(chances)) {
      if (chance === 0) expect(counts[place]).toBe(0);
      else expectChance(counts[place], chance, `${place} periods`);
    }
  });

  test.each([
    ['ten weeks', 40, WEEKS],
    ['ten weeks and more work', 300, WEEKS],
    ['weeks that differ a lot', 20, [2, 0, 5, 1, 3, 8]],
    ['mostly nothing', 30, [0, 0, 0, 0, 0, 0, 0, 20]],
    ['a coin, many times', 60, [0, 1]],
    ['a full history', 100, Array.from({ length: 100 }, (_, i) => i % 13)],
  ])('exact chances for every number of periods: %s', (_, left, history) => {
    const counts = runsFor(left, history);
    for (const [n, chance] of exactChances(left, history).entries()) {
      expectChance(doneBy(counts, n), Math.min(chance, 1), `${n} periods`);
    }
  });

  test('every period in the history has the same chance', () => {
    // With 1 to 10 finished, one period is enough for 10 left 1 in 10 times, for
    // 9 left 2 in 10 times, and so on.
    const history = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    for (const left of history) {
      const [, one] = runsFor(left, history);
      if (left === 1) expect(one).toBe(10000);
      else expectChance(one, (11 - left) / 10, `${left} left`);
    }
  });

  test('parts of a number are drawn as whole ones are', () => {
    // 0.3 left from 0.1 and 0.2 is 3 left from 1 and 2.
    const counts = runsFor(0.3, [0.1, 0.2]);
    expect(counts[1]).toBe(0);
    expectChance(counts[2], 3 / 4, '2 periods');
    expectChance(counts[3], 1 / 4, '3 periods');
    expect(counts[2] + counts[3]).toBe(10000);
  });
});

describe('AC-19 and R9: the same forecast has the same runs', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  test('each time', () => {
    const first = runsFor(40, WEEKS);
    runsFor(41, WEEKS);
    expect(runsFor(40, WEEKS)).toEqual(first);
  });

  test('in any order', () => {
    const first = runsFor(40, WEEKS);
    expect(runsFor(40, WEEKS.toReversed())).toEqual(first);
    expect(
      runsFor(
        40,
        WEEKS.toSorted((a, b) => a - b),
      ),
    ).toEqual(first);
    expect(runsFor(40, [...WEEKS.slice(3), ...WEEKS.slice(0, 3)])).toEqual(
      first,
    );
  });

  test('without the time or the random numbers of the computer', () => {
    const first = runsFor(40, WEEKS);
    vi.spyOn(Math, 'random').mockReturnValue(0.123);
    vi.useFakeTimers({ now: new Date('2031-01-01T00:00:00Z') });
    expect(runsFor(40, WEEKS)).toEqual(first);
    expect(Math.random).not.toHaveBeenCalled();
  });

  test('and the history stays as it was', () => {
    const history = [10, 9, 1, 100];
    runsFor(40, history);
    expect(history).toEqual([10, 9, 1, 100]);
  });
});

// The mutation tests, which set TOOL, put counters in the code. A time says
// nothing about the tool there.
test.skipIf(process.env.TOOL)('R9: 100 periods and 260 to go are quick', () => {
  // The best of a few tries, because the computer may be busy.
  const history = Array.from({ length: 100 }, (_, i) => (5 + (i % 11)) / 10);
  const times = [1, 2, 3, 4, 5].map((extra) => {
    const before = performance.now();
    // About 1 is finished in each, so most runs go on until around 260.
    runsFor(255 + extra, history);
    return performance.now() - before;
  });
  expect(Math.min(...times)).toBeLessThan(300);
});

describe('R10: in how many periods', () => {
  // counts for runsFor, from { [periods]: runs }.
  const countsOf = (runs) =>
    Array.from({ length: 262 }, (_, n) => runs[n] ?? 0);

  test.each([
    ['all in one', { 1: 10000 }, [1, 1, 1, 1]],
    ['one for each', { 2: 5000, 4: 2000, 5: 1500, 9: 1500 }, [2, 4, 5, 9]],
    [
      'one run short of each',
      { 2: 4999, 3: 2000, 5: 1500, 9: 1000, 10: 501 },
      [3, 5, 9, 10],
    ],
    ['just enough in 260', { 7: 9499, 260: 1, 261: 500 }, [7, 7, 7, 260]],
  ])('%s', (_, runs, periods) => {
    const counts = countsOf(runs);
    expect([50, 70, 85, 95].map((one) => periodsFor(counts, one))).toEqual(
      periods,
    );
  });
});
