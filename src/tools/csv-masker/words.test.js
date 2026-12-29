import { describe, expect, test } from 'vitest';
import { linesOf, rowsOf, whatItIs } from './findings.js';
import { kindOf } from './look.js';
import { hidesNothingIn, maskInSteps } from './mask.js';
import { checkedPlan, maskText, planOf, tableOf } from './testPlan.js';

// Words, lists and turns of the page. Each of these once showed a small change in the
// code that no other test noticed.

const range = (many) => Array.from({ length: many }, (_, at) => at + 1);

describe('R12: what the copy still gives away', () => {
  test('the number of rows is only read at the start of the line about the file', () => {
    const plan = checkedPlan({ file: 'About 40 rows, 2 columns.' }, ['city'], {
      unique: 3,
    });
    expect(linesOf(plan, [])[0]).toBe(
      '3 rows have a mix of values that no other row has: city.',
    );
  });

  // Up to 20 columns are named.
  const typed = (many) => {
    const columns = range(many).map((at) => ({
      name: ` notes ${at} `,
      use: 'remove',
      found: 'text',
    }));
    return linesOf(checkedPlan({}, ['city', ...columns]), []).find((line) =>
      line.startsWith('People typed'),
    );
  };
  const names = (many) => range(many).map((at) => `"notes ${at}"`);
  test.each([
    [1, '"notes 1"'],
    [2, '"notes 1" and "notes 2"'],
    [20, `${names(19).join(', ')} and "notes 20"`],
    [21, `${names(20).join(', ')} and 1 more`],
    [25, `${names(20).join(', ')} and 5 more`],
  ])('%i columns with typed text', (many, expected) => {
    expect(typed(many)).toBe(
      `People typed the text in ${expected}. Names in it weren't looked for in the other columns.`,
    );
  });

  test('a removed column that looks like nothing has only the line about that', () => {
    const lines = linesOf(
      checkedPlan({}, ['city', { name: 'Notes', use: 'remove', found: '' }]),
      [],
    );
    expect(lines.filter((line) => line.startsWith('People typed'))).toEqual([]);
    expect(lines.filter((line) => line.includes('looked for'))).toHaveLength(1);
  });

  test('the names of columns are read without the spaces around them', () => {
    const lines = linesOf(checkedPlan({}, [' city ', 'town']), ['city']);
    expect(lines).toContain('Not in this file: town.');
  });
});

describe('R12a: the words of a match', () => {
  test.each([
    ['email', "It's a whole email address that you hide."],
    [
      'phone',
      "It's a whole phone number that you hide, or a number written like one.",
    ],
    ['', "It's a whole value that you hide."],
  ])('a whole value: "%s"', (value, words) => {
    expect(whatItIs({ kind: 'whole', value })).toBe(words);
  });

  test('as many rows as there is room for', () => {
    const rows = range(10);
    expect(rowsOf({ rows, inHeading: false }, 10)).toBe(
      'Rows 1, 2, 3, 4, 5, 6, 7, 8, 9 and 10',
    );
    expect(rowsOf({ rows: range(11), inHeading: true }, 10)).toBe(
      'The heading, and rows 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 and 1 more',
    );
  });
});

test('R9: an address of a store is no name, also when it ends with an owner', () => {
  expect(kindOf('Store address owner', ['x'])).toBe('address');
  expect(kindOf('Address owner', ['x'])).toBe('name');
});

test('R13: the note does not name a removed column with a common name in it', () => {
  const { hiddenValues } = maskText('who,Will\nWill Carter,\n', [
    { name: 'who', use: 'mask', found: 'name', word: 'Zz' },
    { name: 'Will', use: 'remove' },
  ]);
  expect(hidesNothingIn('Will', hiddenValues)).toBe(false);
  expect(hidesNothingIn('city', hiddenValues)).toBe(true);
});

describe('R11: made-up values', () => {
  test('spaces between words count, and how many there are does not', () => {
    const { rows } = maskText('who\nAnn Lee\nAnnlee\nann   lee\n', [
      { name: 'who', use: 'mask', word: 'Person' },
    ]);
    expect(rows).toEqual([['Person 1'], ['Person 2'], ['Person 1']]);
  });
});

test('names in typed text with one email address in it are not looked for', () => {
  const typed =
    'Mary Okonkwo wrote that the parcel never came, so mail mary@example.com';
  const { matches } = maskText(`info,city\n"${typed}",Leeds\n,Okonkwo\n`, [
    { name: 'info', use: 'mask', found: 'email' },
    'city',
  ]);
  expect(matches).toEqual([]);
});

// It works a bit at a time, so the page keeps answering.
describe('how often the page gets its turn', () => {
  const turns = (rows) => {
    const text = `city,town\n${'Leeds,York\n'.repeat(rows)}`;
    const steps = maskInSteps(planOf({}, ['city', 'town']), tableOf(text));
    let count = 0;
    while (!steps.next().done) count += 1;
    return count;
  };
  test('once for each 2,500 rows of two columns that stay', () => {
    // Four turns come from the two columns themselves.
    const few = turns(1);
    expect(few).toBe(4);
    // Looking for matches, once for each 1,000 cells. From 2,500 rows on also once while
    // the rows are copied.
    expect(turns(2499) - few).toBe(4);
    expect(turns(2500) - few).toBe(1 + 5);
  });
});
