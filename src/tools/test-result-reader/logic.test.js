import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { counts, nextStep, sheet, STATUS } from './logic.js';
import { PAY, resultOf } from './testResult.js';

const ALL = [
  'Say what you changed',
  'Fill in the number of people',
  'Check the planned split',
  'Add what people did',
  'Name every number',
  'Fill in the counts',
  'Check the smallest difference',
  'Pick the main number',
  'Say how many people you planned',
  'Say if anyone looked early',
  'Say when you picked the number',
  'Check the group sizes',
  'Get more people',
  'Look at how it ended',
  'Look at when you picked the number',
  'Ready',
];
const REASON = 'We looked into it';
const ONE = undefined; // "Paid for an order", 480 and 560.
const UNEVEN = { new: '3,600', planned: '7,600' };

const statusOf = (...parts) => sheet.status(resultOf(...parts));
const messageOf = (...parts) => nextStep(resultOf(...parts))?.message;

test('the sheet has the names, limits and choices of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'results',
    item: 'test result',
    items: 'test results',
    untitled: 'Untitled test result',
    column: 'test result',
    ready: 'Ready',
    fields: {
      changed: { name: 'what you changed', limit: 200 },
      old: { name: 'people with the old version', limit: 13 },
      new: { name: 'people with the new version', limit: 13 },
      split: { name: 'planned for the new version', limit: 5, start: '50' },
      matters: { name: 'smallest difference that matters', limit: 6 },
      planned: { name: 'people you planned', limit: 13 },
      looked: {
        name: 'did anyone look before the end',
        choices: {
          no: 'Nobody looked',
          looked: 'Someone looked, and we kept going',
          stopped: 'We stopped because of what we saw',
          unknown: "I don't know",
        },
      },
      picked: {
        name: 'when you picked the main number',
        choices: {
          before: 'Before the test',
          after: 'After seeing the results',
        },
      },
      whySize: { name: 'why the group sizes are fine', limit: 200 },
      whyFew: { name: 'why so few people is fine', limit: 200 },
      whyEnd: { name: 'why the end is fine', limit: 200 },
      whyPicked: { name: 'why picking it later is fine', limit: 200 },
    },
    tables: {
      numbers: {
        item: 'number',
        items: 'numbers',
        limit: 20,
        parts: {
          what: { name: 'what people did', limit: 100 },
          oldCount: { name: 'old version', limit: 13 },
          newCount: { name: 'new version', limit: 13 },
          good: {
            name: 'better is',
            choices: { more: 'More people', fewer: 'Fewer people' },
            start: 'more',
          },
          main: {
            name: 'main number',
            choices: { yes: 'Yes', no: 'No' },
            start: 'no',
          },
        },
      },
    },
  });
});

test('a new test result has a split of 50, and nothing else', () => {
  expect(createItem(sheet, 'a', 'now')).toEqual({
    id: 'a',
    title: 'Untitled test result',
    changed: '',
    old: '',
    new: '',
    split: '50',
    planned: '',
    matters: '',
    looked: '',
    picked: '',
    whySize: '',
    whyFew: '',
    whyEnd: '',
    whyPicked: '',
    numbers: [],
    updatedAt: 'now',
  });
});

test('R1: these are all the statuses', () => {
  expect(Object.values(STATUS).sort()).toEqual([...ALL].sort());
});

describe('R1 and R3: the status and the callout', () => {
  const field = (part, label, message) => ({
    message,
    action: `Go to "${label}"`,
    goTo: { part },
  });
  const inNumber = (number, part, message) => ({
    message,
    action: `Go to number ${number}`,
    goTo: { row: `n${number}`, part },
  });
  const CHANGED = field(
    'changed',
    'What you changed',
    "What did people with the new version see that the others didn't?",
  );
  const people = (version, part) =>
    field(
      part,
      `People with the ${version} version`,
      `How many people were in the test with the ${version} version? Use a whole number, such as 4,000. Count people, not visits.`,
    );
  const OLD = people('old', 'old');
  const NEW = people('new', 'new');
  const SPLIT = field(
    'split',
    'Planned for the new version',
    'What percent of people were supposed to get the new version? Use a number from 1 to 99. An even split is 50.',
  );
  const NAME = inNumber(2, 'what', 'Number 2 has no name. What did people do?');
  const countOf = (version, part) =>
    inNumber(
      2,
      part,
      `How many of the 4,000 people with the ${version} version did this: "Paid for an order"? Use a whole number, up to 4,000.`,
    );
  const OLD_COUNT = countOf('old', 'oldCount');
  const NEW_COUNT = countOf('new', 'newCount');
  const MATTERS = field(
    'matters',
    'Smallest difference that matters',
    'How many points does a difference have to be before it matters to you? Use a number from 0.01 to 100, such as 1, or leave it empty. From 10 to 12 percent is 2 points.',
  );
  const PLANNED = field(
    'planned',
    'People you planned',
    'How many people did you plan to include, both versions together? Use a whole number. If nobody planned it, use 0.',
  );
  const LOOKED = field(
    'looked',
    'Did anyone look before the end',
    'Did anyone look at the results before the test ended? A test that is stopped at a good moment looks better than it is.',
  );
  const PICKED = field(
    'picked',
    'When you picked the main number',
    'You counted 3 numbers. When did you pick "Paid for an order" as the main one?',
  );
  const SIZES = field(
    'whySize',
    'Why the group sizes are fine',
    '4,000 people had the old version, and 3,600 had the new one. With your split it should be about 3,800 and 3,800. Chance alone rarely makes a gap that big, so something may have gone wrong. If you know why it\'s fine, say so under "Why the group sizes are fine".',
  );
  const FEW = field(
    'whyFew',
    'Why so few people is fine',
    '"Paid for an order" has fewer than 10 people who did it, or who didn\'t, with one of the versions. With so few, one or two more change a lot. Get more people, or say why this is enough under "Why so few people is fine".',
  );
  const end = (message) => field('whyEnd', 'Why the end is fine', message);
  const STOPPED = end(
    'Someone stopped the test because of what they saw. A good moment can be luck. Run it again, or say why this is fine under "Why the end is fine".',
  );
  const NO_PLAN = end(
    'Nobody planned how many people to include, so nobody can tell if the test ran long enough. Run it again with a plan, or say why this is fine under "Why the end is fine".',
  );
  const EARLY = end(
    'You planned for 10,000 people, and there were 7,600. Let the test run to the end, or say why this is fine under "Why the end is fine".',
  );
  const LATER = field(
    'whyPicked',
    'Why picking it later is fine',
    'You picked "Paid for an order" after seeing the results. With 3 numbers, one can look good by luck. Test it again, or say why this is fine under "Why picking it later is fine".',
  );
  const THREE = ['Paid for an order', 'B', 'C'];
  const SHORT = { old: '3,800', new: '3,800', planned: '10,000' };

  test.each([
    ['AC-11: nothing changed', [{ changed: '' }], ALL[0], CHANGED],
    ['only spaces', [{ changed: '   ' }], ALL[0], CHANGED],
    ['AC-11: 0 people', [{ old: '0' }], ALL[1], OLD],
    ['AC-11: 4.5 people', [{ new: '4.5' }], ALL[1], NEW],
    ['neither', [{ old: '', new: '' }], ALL[1], OLD],
    ['AC-12: a split of 0', [{ split: '0' }], ALL[2], SPLIT],
    ['AC-12: a split of 100', [{ split: '100' }], ALL[2], SPLIT],
    [
      'no numbers',
      [{}, []],
      ALL[3],
      {
        message:
          'What did you count? Start with the number that decides, such as "Paid for an order".',
        action: 'Add a number',
        goTo: 'numbers',
      },
    ],
    ['no name', [{}, ['A', { what: '' }]], ALL[4], NAME],
    ['a name of only spaces', [{}, ['A', { what: '  ' }]], ALL[4], NAME],
    [
      'no count with the old version',
      [{}, ['A', { oldCount: '' }]],
      ALL[5],
      OLD_COUNT,
    ],
    [
      'AC-13: more than there were',
      [{}, ['A', { newCount: '4,001' }]],
      ALL[5],
      NEW_COUNT,
    ],
    [
      'neither count, with people typed without a comma',
      [{ old: '4000' }, ['A', { oldCount: '', newCount: '' }]],
      ALL[5],
      OLD_COUNT,
    ],
    ['AC-15: 0 matters', [{ matters: '0' }], ALL[6], MATTERS],
    ['AC-15: a word', [{ matters: 'one' }], ALL[6], MATTERS],
    ['AC-15: nothing', [{ matters: '' }], ALL[15], null],
    ['AC-15: only spaces', [{ matters: '  ' }], ALL[15], null],
    [
      'AC-16: no main number',
      [{}, [{ main: 'no' }, 'B']],
      ALL[7],
      inNumber(
        1,
        'main',
        'Which number decides? Choose "Yes" under "Main number" for one of them.',
      ),
    ],
    [
      'AC-16: both are the main one',
      [{}, ['A', { main: 'yes' }]],
      ALL[7],
      inNumber(
        2,
        'main',
        'There are 2 main numbers. Only one can decide. Which one did you pick before the test?',
      ),
    ],
    ['AC-16: one number that says "No"', [{}, ONE], ALL[15], null],
    [
      'AC-16: one number that says "Yes"',
      [{}, [{ main: 'yes' }]],
      ALL[15],
      null,
    ],
    ['AC-27: no plan typed', [{ planned: '' }], ALL[8], PLANNED],
    ['a plan that is no number', [{ planned: 'many' }], ALL[8], PLANNED],
    ['nothing chosen about looking', [{ looked: '' }], ALL[9], LOOKED],
    ['AC-30: nothing chosen', [{ picked: '' }, THREE], ALL[10], PICKED],
    ['AC-30: one number', [{ picked: '' }, ONE], ALL[15], null],
    ['AC-24: 4,000 and 3,600', [UNEVEN], ALL[11], SIZES],
    [
      'AC-24: a reason of only spaces',
      [{ ...UNEVEN, whySize: ' ' }],
      ALL[11],
      SIZES,
    ],
    ['AC-24: a reason', [{ ...UNEVEN, whySize: REASON }], ALL[15], null],
    ['AC-26: 9 people', [{}, [{ oldCount: '9' }]], ALL[12], FEW],
    [
      'AC-26: a reason of only spaces',
      [{ whyFew: ' ' }, [{ oldCount: '9' }]],
      ALL[12],
      FEW,
    ],
    [
      'AC-26: a reason',
      [{ whyFew: REASON }, [{ oldCount: '9' }]],
      ALL[15],
      null,
    ],
    ['AC-28: stopped', [{ looked: 'stopped' }], ALL[13], STOPPED],
    [
      'stopped comes before no plan',
      [{ looked: 'stopped', planned: '0' }],
      ALL[13],
      STOPPED,
    ],
    ['AC-27: 0 planned', [{ planned: '0' }], ALL[13], NO_PLAN],
    ['AC-28: too early', [SHORT], ALL[13], EARLY],
    [
      'AC-28: a reason of only spaces',
      [{ ...SHORT, whyEnd: ' ' }],
      ALL[13],
      EARLY,
    ],
    ['AC-28: a reason', [{ ...SHORT, whyEnd: REASON }], ALL[15], null],
    ['AC-29: looked', [{ looked: 'looked' }], ALL[15], null],
    ['AC-29: nobody knows', [{ looked: 'unknown' }], ALL[15], null],
    ['AC-30: picked after', [{ picked: 'after' }, THREE], ALL[14], LATER],
    [
      'AC-30: a reason of only spaces',
      [{ picked: 'after', whyPicked: ' ' }, THREE],
      ALL[14],
      LATER,
    ],
    [
      'AC-30: a reason',
      [{ picked: 'after', whyPicked: REASON }, THREE],
      ALL[15],
      null,
    ],
    ['one number, picked after', [{ picked: 'after' }, ONE], ALL[15], null],
    ['the same name twice', [{}, ['A', 'A']], ALL[15], null],
  ])('%s', (_, parts, status, next) => {
    expect(statusOf(...parts)).toBe(status);
    expect(nextStep(resultOf(...parts))).toEqual(next);
  });

  test('AC-35: the example of the spec is ready', () => {
    expect(sheet.status(PAY)).toBe('Ready');
    expect(nextStep(PAY)).toBeNull();
  });

  test('the first status that fits wins, whatever comes after it', () => {
    // Each step puts right what the one before it says.
    const steps = [
      [
        {
          changed: '',
          old: '4,000',
          new: '',
          split: '0',
          matters: '0',
          planned: '',
          looked: '',
          picked: '',
        },
        [],
      ],
      [{ changed: 'A new button' }],
      [{ new: '3,600' }],
      [{ split: '50' }],
      [{}, [{ main: 'no', oldCount: '', what: '' }, 'B']],
      [{}, [{ main: 'no', oldCount: '' }, 'B']],
      [{}, [{ main: 'no', oldCount: '9' }, 'B']],
      [{ matters: '' }],
      [{}, [{ main: 'yes', oldCount: '9' }, 'B']],
      [{ planned: '10,000' }],
      [{ looked: 'stopped' }],
      [{ picked: 'after' }],
      [{ whySize: REASON }],
      [{ whyFew: REASON }],
      [{ whyEnd: REASON }],
      [{ whyPicked: REASON }],
    ];
    let [fields, numbers] = [{}, []];
    const found = steps.map(([more, next = numbers]) => {
      fields = { ...fields, ...more };
      numbers = next;
      return statusOf(fields, numbers);
    });
    expect(found).toEqual(ALL);
  });

  test('the first number with the problem counts', () => {
    expect(messageOf({}, ['A', { what: '' }, { what: '' }])).toBe(NAME.message);
    // Both are "Fill in the counts".
    const numbers = ['A', { newCount: '' }, { oldCount: '' }];
    expect(messageOf({}, numbers)).toBe(NEW_COUNT.message);
  });

  test('R3: the callout says how many main numbers there are', () => {
    const yes = { main: 'yes' };
    expect(messageOf({}, [yes, 'B', yes, yes])).toBe(
      'There are 3 main numbers. Only one can decide. Which one did you pick before the test?',
    );
  });

  test('AC-13: the most it can be is of its own version', () => {
    const fields = { old: '80', new: '70' };
    const fine = { oldCount: '48', newCount: '56' };
    expect(messageOf(fields, [{ ...fine, oldCount: '81' }])).toContain(
      'How many of the 80 people with the old version',
    );
    expect(messageOf(fields, [{ ...fine, newCount: '71' }])).toMatch(
      /^How many of the 70 people with the new version .* up to 70\.$/,
    );
  });

  test('R11: the expected sizes go by the split, the old version first', () => {
    // 7,600 x 0.75 = 5,700 and 7,600 x 0.25 = 1,900
    expect(messageOf({ ...UNEVEN, split: '25' })).toContain(
      'With your split it should be about 5,700 and 1,900.',
    );
  });

  test('the main number is named, wherever it is', () => {
    const numbers = [{ what: 'Asked for help', main: 'no' }, { main: 'yes' }];
    expect(messageOf({ picked: '' }, numbers)).toBe(
      'You counted 2 numbers. When did you pick "Paid for an order" as the main one?',
    );
    expect(messageOf({ picked: 'after' }, numbers)).toMatch(
      /^You picked "Paid for an order" after seeing the results\. With 2 numbers,/,
    );
  });

  test.each([
    ['x'.repeat(60), 'x'.repeat(60)],
    ['x'.repeat(61), `${'x'.repeat(60)}...`],
  ])('R7: a name is cut at 60: %s', (what, shown) => {
    expect(messageOf({}, [{ what, oldCount: '' }])).toContain(`"${shown}"`);
    expect(messageOf({}, [{ what, oldCount: '9' }])).toContain(`"${shown}"`);
  });
});

describe('R1 and R7: which numbers are good', () => {
  test.each([
    ['1', true],
    ['4000', true],
    ['AC-14', true, '4,000'],
    ['1,000,000,000', true],
    ['1000000000', true],
    ['', false],
    ['   ', false],
    ['0', false],
    ['-5', false],
    ['4.5', false],
    ['4,00', false],
    ['4,0000', false],
    ['1,000,000,001', false],
    ['1000000001', false],
    ['four', false],
    ['1e3', false],
    ['=1+1', false],
  ])('people: %s', (name, isGood, old = name) => {
    const isAsked = statusOf({ old }) === 'Fill in the number of people';
    expect(isAsked).toBe(!isGood);
  });

  test.each([
    ['1', true],
    ['99', true],
    ['33.33', true],
    ['0.99', false],
    ['99.01', false],
    ['33.3', true],
    ['5.123', false],
    ['33,3', false],
    ['-50', false],
    ['half', false],
    ['', false],
  ])('AC-12: a split of "%s"', (split, isGood) => {
    const isAsked = statusOf({ split }) === 'Check the planned split';
    expect(isAsked).toBe(!isGood);
  });

  test.each([
    ['0', true],
    ['4000', true],
    ['4,000', true],
    ['4001', false],
    ['4,001', false],
    ['-1', false],
    ['1.5', false],
    ['some', false],
    ['', false],
    ['  ', false],
  ])('AC-13: a count of "%s" of 4,000', (newCount, isGood) => {
    const isAsked = statusOf({}, [{ newCount }]) === 'Fill in the counts';
    expect(isAsked).toBe(!isGood);
  });

  test.each([
    ['0.01', true],
    ['1', true],
    ['2.25', true],
    ['100', true],
    ['0', false],
    ['0.00', false],
    ['0.001', false],
    ['100.01', false],
    ['101', false],
    ['-1', false],
    ['1,5', false],
  ])('AC-15: a smallest difference of "%s"', (matters, isGood) => {
    const isAsked = statusOf({ matters }) === 'Check the smallest difference';
    expect(isAsked).toBe(!isGood);
  });

  test.each([
    ['0', true],
    ['1', true],
    ['1,000,000,000', true],
    ['1,000,000,001', false],
    ['-1', false],
    ['8000.5', false],
    ['8,00', false],
    ['  ', false],
  ])('AC-27: "%s" planned', (planned, isGood) => {
    const isAsked = statusOf({ planned }) === 'Say how many people you planned';
    expect(isAsked).toBe(!isGood);
  });
});

describe('R10 to R12: how the test was run', () => {
  test.each([
    ['9', '560', false],
    ['10', '560', true],
    ['480', '9', false],
    ['480', '10', true],
    ['0', '560', false],
    // 4,000 - 3,991 = 9 who didn't.
    ['3991', '3900', false],
    ['3990', '3900', true],
    ['3900', '3991', false],
    ['3900', '3990', true],
    ['4000', '3900', false],
  ])('AC-26: %s and %s of 4,000', (oldCount, newCount, isEnough) => {
    expect(statusOf({}, [{ oldCount, newCount }])).toBe(
      isEnough ? 'Ready' : 'Get more people',
    );
  });

  test('R10: too few people for another number is not flagged', () => {
    const few = { oldCount: '9' };
    expect(statusOf({}, ['A', few])).toBe('Ready');
    expect(statusOf({}, [{ main: 'no' }, { ...few, main: 'yes' }])).toBe(
      'Get more people',
    );
  });

  test.each([
    ['5,164', '4,836', '50', true],
    ['5,165', '4,835', '50', false],
    ['4,835', '5,165', '50', false],
    // 131² ÷ 8000 + 131² ÷ 2000 = 10.73, and with 132 it is 10.89.
    ['8,131', '1,869', '20', true],
    ['8,132', '1,868', '20', false],
  ])('AC-25: %s and %s with a split of %s', (old, added, split, isFine) => {
    const fields = { old, new: added, split, planned: '10,000' };
    expect(statusOf(fields)).toBe(isFine ? 'Ready' : 'Check the group sizes');
  });

  test.each([
    // 8,421 x 0.95 = 7,999.95 and 8,422 x 0.95 = 8,000.9
    ['8,421', '4,000', '4,000', true],
    ['8,422', '4,000', '4,000', false],
    // 8,000 x 0.95 = 7,600, and exactly as many is not fewer.
    ['8,000', '3,800', '3,800', true],
    ['8,000', '3,800', '3,799', false],
    ['1', '4,000', '4,000', true],
  ])('AC-28: %s planned, with %s and %s', (planned, old, added, isFine) => {
    expect(statusOf({ planned, old, new: added })).toBe(
      isFine ? 'Ready' : 'Look at how it ended',
    );
  });
});

describe('R4: the counts', () => {
  const wordsOf = (item) =>
    counts(item).map((one) => `${one.count} ${one.words}`);
  const FLAGGED = { ...UNEVEN, planned: '10,000', picked: 'after' };
  const NUMBERS = [{ oldCount: '9' }, 'B', 'C'];

  test.each([
    [
      'AC-35: nothing to look at',
      resultOf(),
      ['1 number', '8,000 people', '0 to look at'],
    ],
    [
      'a new one',
      createItem(sheet, 'a', ''),
      ['0 numbers', '0 people', '0 to look at'],
    ],
    [
      'one group that is not good',
      resultOf({ new: 'x' }),
      ['1 number', '0 people', '0 to look at'],
    ],
    [
      'the most people',
      resultOf({
        old: '1,000,000,000',
        new: '1,000,000,000',
        planned: '1,000,000,000',
      }),
      ['1 number', '2,000,000,000 people', '0 to look at'],
    ],
    [
      'all four',
      resultOf(FLAGGED, NUMBERS),
      ['3 numbers', '7,600 people', '4 to look at'],
    ],
    [
      'without the ones with a reason',
      resultOf({ ...FLAGGED, whySize: REASON, whyEnd: REASON }, NUMBERS),
      ['3 numbers', '7,600 people', '2 to look at'],
    ],
    [
      'an end with two problems counts once',
      resultOf({ looked: 'stopped', planned: '0' }),
      ['1 number', '8,000 people', '1 to look at'],
    ],
    [
      'few people for another number',
      resultOf({}, ['A', { oldCount: '9' }]),
      ['2 numbers', '8,000 people', '0 to look at'],
    ],
    [
      'one number that was picked after',
      resultOf({ picked: 'after' }),
      ['1 number', '8,000 people', '0 to look at'],
    ],
  ])('%s', (_, item, expected) => {
    expect(wordsOf(item)).toEqual(expected);
  });

  test('have ids of their own', () => {
    expect(new Set(counts(PAY).map(({ id }) => id)).size).toBe(3);
  });
});
