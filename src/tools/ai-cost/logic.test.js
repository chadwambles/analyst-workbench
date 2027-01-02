import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createItem, newRow, renameItem } from '../../lib/sheet/work.js';
import { costOf } from './cost.js';
import {
  counts,
  isCounted,
  isOld,
  newEstimate,
  nextStep,
  readNumber,
  sheet,
} from './logic.js';

const NOW = '2027-01-01T00:00:00.000Z';
const WHATS = [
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
];
const same = (text) => [text, text, text];

// The example in the layout of the spec: USD 412.00 in a month.
const DONE = {
  pay: 'tokens',
  unit: 'tokens',
  several: 'no',
  currency: 'USD',
  priceIn: '2.00',
  priceOut: '8.00',
  priceCached: '',
  priceWrite: '',
  pricePerson: '',
  source: 'The price page of our supplier',
  day: '2027-01-02',
  hour: '40',
  checked: '10',
  keep: '',
};
const AMOUNTS = {
  people: ['500', '1,000', '3,000'],
  uses: ['1', '1.5', '3'],
  in: same('500'),
  out: same('500'),
  instructions: same('1,500'),
  per100: ['130', '150', '200'],
  cached: same('0'),
  again: same('0'),
  steps: same(''),
  added: same(''),
  minutes: same('4'),
};

const done = (fields = {}, amounts = {}) => ({
  ...createItem(sheet, 'i1', NOW),
  ...DONE,
  ...fields,
  amounts: Object.entries({ ...AMOUNTS, ...amounts }).map(
    ([what, [low, likely, high]], nr) =>
      newRow(sheet, 'amounts', `a${nr + 1}`, { what, low, likely, high }),
  ),
});
const perPerson = (fields = {}, amounts = {}) =>
  done(
    {
      pay: 'person',
      several: '',
      priceIn: '',
      priceOut: '',
      pricePerson: '25',
      ...fields,
    },
    amounts,
  );

// The status asks for a price again after 90 days, so the day is fixed.
const setToday = (day) => vi.setSystemTime(new Date(`${day}T12:00:00`));
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  setToday('2027-01-10');
});
afterEach(() => {
  vi.useRealTimers();
});

const expectStep = (item, [status, message, action]) => {
  expect(sheet.status(item)).toBe(status);
  expect(nextStep(item)).toMatchObject({ message, action });
};

const HOW = [
  'Say how you pay',
  'Do you pay for what goes in and out, or for each person and month?',
  'Go to "How do you pay?"',
];
const GUESSES = [
  'Fill in the guesses',
  'How many people will use it? A guess is fine.',
  'Go to "People"',
];
const LOW_HIGH = [
  'Check low and high',
  'For "People", low is higher than likely.',
  'Go to "People"',
];
const PRICES = [
  'Type the prices',
  'What does a million tokens that go in cost? Look at the price page of the maker.',
  'Go to "Going in"',
];
const FOUND = [
  'Say where the price is from',
  'Where did you find this price, and when?',
  'Go to "Found at"',
];
const MINUTES = [
  'Count the time to check',
  'How many minutes does somebody need to check one answer? If nobody does, type 0.',
  'Go to "Minutes to check one answer"',
];
const HOUR = [
  'Count the time to check',
  'What does an hour of the person who checks cost?',
  'Go to "Cost of an hour"',
];

describe('a new estimate', () => {
  const made = () => {
    let nr = 0;
    return newEstimate(createItem(sheet, 'i1', NOW), () => `n${(nr += 1)}`);
  };

  test('AC-1: it is called "Untitled estimate"', () => {
    expect(made().title).toBe('Untitled estimate');
  });

  test('R7: it has one row for each of the 11 guesses', () => {
    const { amounts } = made();
    expect(amounts.map(({ what }) => what)).toEqual(WHATS);
    expect(new Set(amounts.map(({ id }) => id)).size).toBe(11);
  });

  test('R7: it has 130, 150 and 200 tokens for 100 words', () => {
    const row = made().amounts.find(({ what }) => what === 'per100');
    expect(row).toMatchObject({ low: '130', likely: '150', high: '200' });
  });

  test('R7: all answers are checked', () => {
    expect(made().checked).toBe('100');
  });

  test('AC-10: it has no price, no currency and no source', () => {
    expect(made()).toMatchObject({
      currency: '',
      priceIn: '',
      priceOut: '',
      priceCached: '',
      priceWrite: '',
      pricePerson: '',
      source: '',
      day: '',
      hour: '',
    });
  });

  test('AC-16: it asks how you pay', () => {
    expectStep(made(), HOW);
  });
});

describe('the sheet', () => {
  test('it has the names of the spec', () => {
    expect(sheet).toMatchObject({
      key: 'estimates',
      untitled: 'Untitled estimate',
      ready: 'Worked out',
    });
  });

  test.each([
    ['what', 400],
    ['currency', 3],
    ['priceIn', 13],
    ['priceOut', 13],
    ['priceCached', 13],
    ['priceWrite', 13],
    ['pricePerson', 13],
    ['source', 300],
    ['hour', 13],
    ['checked', 5],
    ['keep', 200],
  ])('"%s" has up to %d characters', (part, limit) => {
    expect(sheet.fields[part].limit).toBe(limit);
  });

  test.each([
    ['low', 13],
    ['likely', 13],
    ['high', 13],
    ['from', 200],
  ])('"%s" of a guess has up to %d characters', (part, limit) => {
    expect(sheet.tables.amounts.parts[part].limit).toBe(limit);
  });

  test.each(['', '   '])('AC-5: the title "%s" is untitled again', (title) => {
    expect(renameItem(sheet, done(), title).title).toBe('Untitled estimate');
  });
});

describe('AC-16: the status and the callout', () => {
  test('everything is missing, and is filled in from the top down', () => {
    const empty = Object.fromEntries(WHATS.map((what) => [what, same('')]));
    const nothing = {
      ...Object.fromEntries(Object.keys(DONE).map((part) => [part, ''])),
      unit: 'tokens',
    };
    const filled = { ...AMOUNTS, minutes: same('') };
    const wrong = { ...filled, people: ['2,000', '1,000', '3,000'] };
    const pay = { ...nothing, pay: 'tokens' };
    const several = { ...pay, several: 'no' };
    const prices = {
      ...several,
      currency: 'USD',
      priceIn: '2.00',
      priceOut: '8.00',
    };
    const old = { ...prices, source: 'A price page', day: '2026-01-02' };
    const fine = { ...old, keep: 'A contract with a fixed price' };

    expectStep(done(nothing, empty), HOW);
    expectStep(done(pay, empty), GUESSES);
    expectStep(done(several, wrong), LOW_HIGH);
    expectStep(done(several, filled), PRICES);
    expectStep(done(prices, filled), FOUND);
    expect(sheet.status(done(old, filled))).toBe('Look the price up again');
    expectStep(done(fine, filled), MINUTES);
    expectStep(done(fine, AMOUNTS), HOUR);
    expect(sheet.status(done({ ...fine, hour: '40', checked: '10' }))).toBe(
      'Worked out',
    );
  });

  test.each([
    ['no number of people', { people: ['500', '', '3,000'] }],
    ['people of only spaces', { people: ['', '   ', ''] }],
    ['people that is no number', { people: ['', 'many', ''] }],
    ['a low number that is no number', { people: ['few', '1,000', ''] }],
    ['people below 0', { people: ['', '-1', ''] }],
  ])('%s', (_, amounts) => {
    expectStep(done({}, amounts), GUESSES);
  });

  test.each(['uses', 'in', 'out', 'instructions', 'cached', 'again'])(
    'no likely number for "%s"',
    (what) => {
      const item = done({}, { [what]: same('') });
      expect(sheet.status(item)).toBe('Fill in the guesses');
      expect(nextStep(item)).not.toBeNull();
    },
  );

  test('one step or several has no answer', () => {
    expect(sheet.status(done({ several: '' }))).toBe('Fill in the guesses');
    expect(sheet.status(perPerson())).toBe('Worked out');
  });

  test.each([
    ['steps', ['', '', ''], same('600')],
    ['0 steps', same('0'), same('600')],
    ['a part of a step', same('1.5'), same('600')],
    ['added with each step', same('3'), same('')],
  ])('%s, with several steps', (_, steps, added) => {
    const item = done({ several: 'yes' }, { steps, added });
    expect(sheet.status(item)).toBe('Fill in the guesses');
    const single = done({ several: 'no' }, { steps, added });
    expect(sheet.status(single)).toBe('Worked out');
  });

  test('tokens for 100 words, only when words are counted', () => {
    const amounts = { per100: same('') };
    expect(sheet.status(done({ unit: 'words' }, amounts))).toBe(
      'Fill in the guesses',
    );
    expect(sheet.status(done({ unit: 'tokens' }, amounts))).toBe('Worked out');
  });

  test.each(['cached', 'again'])('"%s" goes up to 100 percent', (what) => {
    const fields = { priceCached: '0.20' };
    expect(sheet.status(done(fields, { [what]: same('100') }))).toBe(
      'Worked out',
    );
    expect(sheet.status(done(fields, { [what]: same('101') }))).toBe(
      'Fill in the guesses',
    );
  });

  test('low is higher than likely', () => {
    expectStep(done({}, { people: ['1,001', '1,000', '3,000'] }), LOW_HIGH);
    expectStep(done({}, { uses: ['2', '1.5', '3'] }), [
      'Check low and high',
      'For "Uses", low is higher than likely.',
      'Go to "Uses"',
    ]);
  });

  test('likely is higher than high', () => {
    const item = done({}, { people: ['500', '1,000', '999'] });
    expect(sheet.status(item)).toBe('Check low and high');
    expect(nextStep(item).action).toBe('Go to "People"');
  });

  test.each([
    ['all the same', same('1,000')],
    ['low is empty', ['', '1,000', '3,000']],
    ['high is empty', ['500', '1,000', '']],
    ['low is 0', ['0', '1,000', '3,000']],
    ['numbers and not text', ['900', '1,000', '10,000']],
  ])('low and high are fine: %s', (_, people) => {
    expect(sheet.status(done({}, { people }))).toBe('Worked out');
  });

  test('low and high of a guess that does not count are not looked at', () => {
    const item = done({}, { steps: ['9', '5', '1'] });
    expect(sheet.status(item)).toBe('Worked out');
  });

  test.each([
    ['no price in', { priceIn: '' }],
    ['a price in of only spaces', { priceIn: '  ' }],
    ['a price in with a decimal comma', { priceIn: '0,15' }],
    ['a price in below 0', { priceIn: '-1' }],
  ])('%s', (_, fields) => {
    expectStep(done(fields), PRICES);
  });

  test.each([
    ['no price out', { priceOut: '' }],
    ['a price out that is no number', { priceOut: 'free' }],
    ['no currency', { currency: '' }],
    ['a currency of only spaces', { currency: '  ' }],
  ])('%s', (_, fields) => {
    const item = done(fields);
    expect(sheet.status(item)).toBe('Type the prices');
    expect(nextStep(item)).not.toBeNull();
  });

  test('no price for each person', () => {
    const item = perPerson({ pricePerson: '' });
    expect(sheet.status(item)).toBe('Type the prices');
    expect(nextStep(item)).not.toBeNull();
  });

  test.each([
    ['0', '', 'Worked out'],
    ['', '', 'Type the prices'],
    ['cheap', '', 'Type the prices'],
    ['2.00', '', 'Worked out'],
    ['2.01', '', 'Type the prices'],
    ['0.20', '0.20', 'Worked out'],
    ['0.21', '0.20', 'Type the prices'],
    ['0.20', 'cheap', 'Type the prices'],
  ])('"%s" from the cache and "%s" to write to it', (from, write, status) => {
    const fields = { priceCached: from, priceWrite: write };
    expect(sheet.status(done(fields, { cached: ['0', '0', '10'] }))).toBe(
      status,
    );
    // Without a share from the cache these prices don't count.
    expect(sheet.status(done(fields))).toBe('Worked out');
  });

  test('a price of 0 is a price', () => {
    expect(sheet.status(done({ priceIn: '0', priceOut: '0' }))).toBe(
      'Worked out',
    );
  });

  test.each([
    ['no source', { source: '' }],
    ['a source of only spaces', { source: '  ' }],
  ])('%s', (_, fields) => {
    expectStep(done(fields), FOUND);
  });

  test('only no day', () => {
    expectStep(done({ day: '' }), [FOUND[0], FOUND[1], 'Go to "On"']);
  });

  test('no minutes to check', () => {
    expectStep(done({}, { minutes: same('') }), MINUTES);
    expectStep(perPerson({}, { minutes: same('') }), MINUTES);
  });

  test('minutes to check, and no cost of an hour', () => {
    expectStep(done({ hour: '' }), HOUR);
    expectStep(done({ hour: '  ' }), HOUR);
  });

  test('minutes to check, and no share that is checked', () => {
    const item = done({ checked: '' });
    expect(sheet.status(item)).toBe('Count the time to check');
    expect(nextStep(item)).not.toBeNull();
  });

  test('0 minutes need no hour and no share', () => {
    const item = done({ hour: '', checked: '' }, { minutes: same('0') });
    expect(sheet.status(item)).toBe('Worked out');
  });
});

describe('AC-11: a price of more than 90 days', () => {
  test.each([
    ['the same day', '2027-01-02', '2027-01-02', false],
    // 29 days to 31 January, 28 in February, 31 in March and 2 in April
    ['90 days', '2027-01-02', '2027-04-02', false],
    ['91 days', '2027-01-02', '2027-04-03', true],
    ['90 days, in two years', '2026-12-31', '2027-03-31', false],
    ['91 days, in two years', '2026-12-31', '2027-04-01', true],
    // 31 in March, 30 in April and 29 in May
    ['90 days from 29 February', '2028-02-29', '2028-05-29', false],
    ['91 days from 29 February', '2028-02-29', '2028-05-30', true],
    // 29 days to 31 January, 29 in February, 31 in March and 1 in April
    ['90 days in a leap year', '2028-01-02', '2028-04-01', false],
    ['91 days in a leap year', '2028-01-02', '2028-04-02', true],
    ['no day', '', '2027-04-03', false],
  ])('%s', (_, day, today, old) => {
    expect(isOld(done({ day }), today)).toBe(old);
  });

  test('the status asks after 91 days, and not after 90', () => {
    setToday('2027-04-02');
    expect(sheet.status(done())).toBe('Worked out');
    setToday('2027-04-03');
    expect(sheet.status(done())).toBe('Look the price up again');
  });

  test('the callout says the day, and how long ago that is', () => {
    // 29 + 28 + 31 + 16 = 104
    setToday('2027-04-16');
    expectStep(done(), [
      'Look the price up again',
      'This price is from 2 January, 104 days ago. Is it still the same?',
      'Go to "Found at"',
    ]);
  });

  test('a reason closes it, and spaces are no reason', () => {
    setToday('2027-04-16');
    const closed = done({ keep: 'A contract with a fixed price' });
    expect(sheet.status(closed)).toBe('Worked out');
    expect(nextStep(closed)).toBeNull();
    expect(sheet.status(done({ keep: '   ' }))).toBe('Look the price up again');
  });
});

describe('AC-17: everything that is needed is there', () => {
  test.each([
    ['for tokens', done()],
    ['for each person', perPerson()],
    [
      'for each person, and nobody checks',
      perPerson({}, { minutes: same('0'), uses: same('') }),
    ],
    [
      'with several steps',
      done({ several: 'yes' }, { steps: ['1', '3', '10'], added: same('600') }),
    ],
    [
      'only likely numbers',
      done({}, { people: ['', '1,000', ''], uses: ['', '2', ''] }),
    ],
  ])('%s', (_, item) => {
    expect(sheet.status(item)).toBe('Worked out');
    expect(nextStep(item)).toBeNull();
    expect(costOf(item)).not.toBeNull();
  });
});

describe('R7: when a guess counts', () => {
  const ALWAYS = ['people', 'minutes'];
  const TOKENS = [
    ...ALWAYS,
    'uses',
    'in',
    'out',
    'instructions',
    'cached',
    'again',
  ];
  const NOBODY = { minutes: same('0') };
  test.each([
    ['tokens', done(), TOKENS],
    ['tokens, and nobody checks', done({}, NOBODY), TOKENS],
    ['words', done({ unit: 'words' }), [...TOKENS, 'per100']],
    ['several steps', done({ several: 'yes' }), [...TOKENS, 'steps', 'added']],
    ['each person, with minutes', perPerson(), [...ALWAYS, 'uses']],
    ['each person, and nobody checks', perPerson({}, NOBODY), ALWAYS],
    [
      'each person, with words and steps from before',
      perPerson({ unit: 'words', several: 'yes' }, NOBODY),
      ALWAYS,
    ],
  ])('%s', (_, item, counted) => {
    expect(WHATS.filter((what) => isCounted(item, what))).toEqual(
      WHATS.filter((what) => counted.includes(what)),
    );
  });
});

describe('R7: reading a number', () => {
  test.each([
    ['0', 0],
    ['0.00', 0],
    ['7', 7],
    ['1.5', 1.5],
    ['0.15', 0.15],
    ['1000', 1000],
    ['1,000', 1000],
    ['12,345.678', 12345.678],
    ['1,234,567', 1234567],
    // The largest one with 13 characters, with and without commas.
    ['9,999,999,999', 9999999999],
    ['9999999999999', 9999999999999],
  ])('"%s" is a number', (text, number) => {
    expect(readNumber(text)).toBe(number);
  });

  test.each([
    '',
    '   ',
    '0,15',
    '1,5',
    '1,00',
    '12,34',
    '1,0000',
    '1000,000',
    '1,00,000',
    '1.234,56',
    '1.2.3',
    '1,,000',
    '-1',
    '-0.5',
    '1e3',
    '0x10',
    'Infinity',
    'NaN',
    'many',
    'USD 5',
    '5%',
    '5 to 10',
    '=5',
    '@5',
    '1 000',
    '5\n6',
    'é',
    '😀',
  ])('"%s" is no number', (text) => {
    expect(readNumber(text)).toBeNull();
  });
});

describe('R4: the counts', () => {
  const shown = (item) =>
    counts(item).map(
      ({ count, words }) => `${count.toLocaleString('en-US')} ${words}`,
    );

  test('the likely cost of a month, and the range', () => {
    // Low 4 + 133.33, likely 12 + 400, high 72 + 2,400
    expect(shown(done())).toEqual([
      'USD 412 a month, likely, with the time to check',
      'USD 137 to 2,472',
    ]);
  });

  test.each([
    [1, done({ priceOut: '' })],
    [1, done({}, { people: same('') })],
    [2, done({ priceIn: '' }, { in: same('') })],
    [3, done({ priceIn: '', priceOut: '' }, { out: same('') })],
    [1, perPerson({ pricePerson: '' })],
  ])('%d to fill in', (missing, item) => {
    expect(shown(item)).toEqual([`${missing} to fill in`]);
  });
});
