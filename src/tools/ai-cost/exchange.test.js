import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem } from '../../lib/sheet/work.js';
import { STATUS, newEstimate, sheet } from './logic.js';
import samples from './sample.json';
import skill from './SKILL.md?raw';

const rowsOf = (...estimates) =>
  csvRows(sheet, { estimates, selectedId: null });
const csvOf = (...estimates) => toCsv(csvColumns(sheet), rowsOf(...estimates));
const plain = (estimate) => ({
  ...estimate,
  id: '',
  updatedAt: '',
  amounts: estimate.amounts.map((row) => ({ ...row, id: '' })),
});
const fresh = (fields) => ({
  ...newEstimate(createItem(sheet, 'i1', ''), () => 'x'),
  ...fields,
});
const withRows = (estimate, changes) => ({
  ...estimate,
  amounts: estimate.amounts.map((row) => ({ ...row, ...changes[row.what] })),
});
const readCsv = (text) => fromCsv(sheet, text).found;
const readText = (text) => fromText(sheet, text).found;
const guessesIn = (estimate) => rowsOf(estimate).map((row) => row.guess);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-01-10T12:00:00'));
});
afterEach(() => {
  vi.useRealTimers();
});

test('AC-47: 8 samples, with every status', () => {
  expect(samples.estimates).toHaveLength(8);
  expect(new Set(samples.estimates.map(sheet.status))).toEqual(
    new Set(Object.values(STATUS)),
  );
});

describe('AC-27 and AC-28: nothing gets lost', () => {
  test('every sample comes back from a CSV', () => {
    expect(
      readCsv(csvOf(...samples.estimates)).map(({ value }) => plain(value)),
    ).toEqual(samples.estimates.map(plain));
  });

  test('every sample comes back from its Markdown', () => {
    for (const estimate of samples.estimates) {
      const [{ value }] = readText(toMarkdown(sheet, estimate));
      expect(plain(value)).toEqual(plain(estimate));
    }
  });

  test('commas, quotes, a formula, an apostrophe, and the same title twice', () => {
    const hard = withRows(
      fresh({
        title: 'Same, "title"',
        what: '=1+1',
        source: "'Page 4', a | b",
        currency: 'EUR',
      }),
      { people: { likely: '1,000', from: '=SUM(A1:A3)' } },
    );
    const other = { ...hard, what: '@other' };
    expect(
      readCsv(csvOf(hard, other)).map(({ value }) => plain(value)),
    ).toEqual([hard, other].map(plain));
    expect(plain(readText(toMarkdown(sheet, hard))[0].value)).toEqual(
      plain(hard),
    );
  });

  test('a guess that does not count now, and that somebody wrote in', () => {
    const estimate = withRows(fresh({ pay: 'person', unit: 'tokens' }), {
      in: { likely: '500' },
      steps: { from: 'The old bot' },
      per100: { low: '', likely: '', high: '' },
    });
    expect(guessesIn(estimate)).toEqual([
      'People',
      'Goes in',
      'Tokens for 100 words',
      'Steps',
      'Minutes to check one answer',
    ]);
    expect(plain(readCsv(csvOf(estimate))[0].value)).toEqual(plain(estimate));
    expect(plain(readText(toMarkdown(sheet, estimate))[0].value)).toEqual(
      plain(estimate),
    );
  });
});

describe('AC-23: the CSV', () => {
  test('it has the columns in the listed order', () => {
    expect(csvColumns(sheet).map(({ label }) => label)).toEqual([
      'estimate',
      'what it is for',
      'how you pay',
      'words or tokens',
      'several steps',
      'currency',
      'price in',
      'price out',
      'price from the cache',
      'price to write to the cache',
      'price for each person',
      'found at',
      'on',
      'why the price is fine',
      'cost of an hour',
      'answers that are checked',
      'guess',
      'low',
      'likely',
      'high',
      'where it comes from',
      'cost of one use',
      'cost of the AI in a month',
      'cost of the time to check',
      'cost of a month',
      'missing',
      'estimate number',
    ]);
  });

  test('a row for each guess that counts, and one without any', () => {
    expect(
      guessesIn(fresh({ pay: 'tokens', unit: 'tokens', several: 'no' })),
    ).toEqual([
      'People',
      'Uses',
      'Goes in',
      'Comes out',
      'Instructions',
      'From the cache',
      'Tried again',
      'Minutes to check one answer',
    ]);
    expect(
      guessesIn(fresh({ pay: 'tokens', unit: 'words', several: 'yes' })),
    ).toHaveLength(11);
    expect(rowsOf({ ...fresh(), amounts: [] })).toHaveLength(1);
  });
});

describe('what the tool worked out, in the files', () => {
  const costsOf = (row) => [
    row['cost of one use'],
    row['cost of the AI in a month'],
    row['cost of the time to check'],
    row['cost of a month'],
    row.missing,
  ];
  // One use is (2,000 x 2 + 500 x 8) / 1,000,000, and there are 1,500. Of those 150 are
  // checked, 4 minutes each.
  const example = withRows(
    fresh({
      pay: 'tokens',
      unit: 'tokens',
      several: 'no',
      currency: 'USD',
      priceIn: '2.00',
      priceOut: '8.00',
      source: 'A price page',
      day: '2027-01-02',
      hour: '40',
      checked: '10',
    }),
    {
      people: { likely: '1,000' },
      uses: { likely: '1.5' },
      in: { likely: '500' },
      out: { likely: '500' },
      instructions: { likely: '1,500' },
      cached: { likely: '0' },
      again: { likely: '0' },
      minutes: { likely: '4' },
    },
  );

  test('every row of the CSV has the four costs', () => {
    const rows = rowsOf(example);
    expect(rows).toHaveLength(8);
    for (const row of rows)
      expect(costsOf(row)).toEqual([
        'USD 0.008',
        'USD 12.00',
        'USD 400.00',
        'USD 412.00',
        '',
      ]);
  });

  test('for each person there is no cost of one use', () => {
    const item = { ...example, pay: 'person', pricePerson: '2.50' };
    expect(costsOf(rowsOf(item)[0])).toEqual([
      '',
      'USD 2,500.00',
      'USD 400.00',
      'USD 2,900.00',
      '',
    ]);
  });

  test('an unfinished one has no costs, and says what is missing', () => {
    expect(costsOf(rowsOf({ ...example, priceIn: '' })[0])).toEqual([
      '',
      '',
      '',
      '',
      'Type the prices',
    ]);
  });

  test('the sums are under the Markdown, only when it is finished', () => {
    expect(toMarkdown(sheet, example)).toContain(
      '\n\nCost of the AI in a month, likely: USD 12.00\nTime to check, likely: USD 400.00\nTogether: USD 412.00\n',
    );
    expect(toMarkdown(sheet, { ...example, priceIn: '' })).not.toMatch(
      /Together|Time to check/,
    );
  });
});

describe('R13: what a file leaves out', () => {
  test('the 11 guesses are there, in their order, each with an id', () => {
    const [{ value }] = readCsv(
      'estimate,likely,guess\nMail,4,minutes to check one answer\nMail,20,People',
    );
    expect(value.amounts.map(({ what }) => what)).toEqual([
      'people',
      'uses',
      'in',
      'out',
      'instructions',
      'per100',
      'cached',
      'again',
      'steps',
      'added',
      'minutes',
    ]);
    expect(new Set(value.amounts.map(({ id }) => id)).size).toBe(11);
    const likely = (what) =>
      value.amounts.find((row) => row.what === what).likely;
    expect(likely('people')).toBe('20');
    expect(likely('minutes')).toBe('4');
    expect(likely('uses')).toBe('');
    expect(likely('per100')).toBe('150');
    // The file doesn't say it, so it is asked for and not filled in.
    expect(value.checked).toBe('');
  });

  test('an estimate without guesses still comes back', () => {
    const text = toMarkdown(sheet, { ...fresh(), amounts: [] });
    expect(text).toContain('No guesses yet.');
    expect(readText(text)[0].value.amounts).toHaveLength(11);
  });
});

describe('R13: the preview', () => {
  const table = (...rows) =>
    `| Guess | Low | Likely | High |\n| --- | --- | --- | --- |\n${rows.map((cells) => `| ${cells} |\n`).join('')}`;

  test('a guess that is there twice is refused', () => {
    const [{ problem, value }] = readText(
      `## Mail\n\n${table('People | 1 | 2 | 3', 'Uses | 1 | 2 | 3', 'People | 4 | 5 | 6')}`,
    );
    expect(problem).toContain('"People"');
    expect(value).toBeUndefined();
  });

  test('a guess that the tool does not have is refused', () => {
    expect(
      readText(`## Mail\n\n${table('Cats | 1 | 2 | 3')}`)[0].problem,
    ).toContain('Cats');
  });

  test('each decimal comma is named, and nothing is guessed', () => {
    const [{ detail, value }] = readText(
      `## Mail\n\n- **Price in:** 0,15\n- **Price out:** 1,500\n- **Cost of an hour:** 37,5\n\n${table('People | 1 | 2 | 3', 'Uses | 0,5 | 1,25 | 2,75')}`,
    );
    for (const [typed, where] of [
      ['0,15', 'Price in'],
      ['37,5', 'Cost of an hour'],
      ['0,5', 'Uses'],
      ['1,25', 'Uses'],
      ['2,75', 'Uses'],
    ])
      expect(detail).toContain(`"${typed}" under "${where}"`);
    expect(detail).not.toContain('1,500');
    expect(detail).not.toContain('People');
    expect(detail).toContain('. "37,5"');
    expect(value.priceIn).toBe('0,15');
    expect(value.amounts[1]).toMatchObject({
      low: '0,5',
      likely: '1,25',
      high: '2,75',
    });
  });

  test('it counts the guesses that somebody filled in', () => {
    const detail = (...rows) =>
      readText(`## Mail\n\n${table(...rows)}`)[0].detail;
    const untouched = 'Tokens for 100 words | 130 | 150 | 200';
    expect(detail('People | | 2 | ', 'Uses | | | ', untouched)).toBe(
      '1 guess.',
    );
    expect(detail('People | | 2 | ', 'Tokens for 100 words | | 300 | ')).toBe(
      '2 guesses.',
    );
  });

  test('AC-32: a text that is too long is not cut', () => {
    const [good, title, from] = readCsv(
      `estimate,guess,likely,where it comes from\n${'a'.repeat(80)},People,5,${'b'.repeat(200)}\n${'a'.repeat(81)},People,5,\nMail,People,5,${'b'.repeat(201)}`,
    );
    expect(good.problem).toBeUndefined();
    expect(title.problem).toContain('80');
    expect(from.problem).toContain('200');
  });
});

describe('the skill', () => {
  const example = skill.match(/```\n(## [\s\S]*?\n)```/)[1];
  const { found, leftOut } = fromText(sheet, example);

  test('AC-39: its example gives one estimate with nothing missing', () => {
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ status: STATUS.ready, ready: true });
    expect(leftOut).toBe(false);
  });

  test('its example is what the tool writes, with the same sums', () => {
    expect(toMarkdown(sheet, found[0].value)).toBe(example);
  });

  test.each([
    /never name a price from memory/i,
    /price with its source and its day/i,
    /count every step/i,
    /thinks as what comes out/i,
    /add the time that somebody needs to check/i,
  ])('AC-40: it says %s', (words) => {
    expect(skill).toMatch(words);
  });
});
