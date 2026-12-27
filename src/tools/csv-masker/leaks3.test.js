import { describe, expect, test } from 'vitest';
import { linesOf } from './findings.js';
import { maskText, planOf } from './testPlan.js';

// What a third breaker got past the check.

const inCsv = (text) => `"${text.replaceAll('"', '""')}"`;
function matchesFor(heading, all, cells) {
  const { matches, problem } = maskText(
    `${inCsv(heading)},Note\n${[all]
      .flat()
      .map((one) => `${inCsv(one)},\n`)
      .join('')}${[cells]
      .flat()
      .map((one) => `,${inCsv(one)}\n`)
      .join('')}`,
    [{ name: heading, use: 'mask', word: 'Zz' }, 'Note'],
  );
  expect(problem).toBeUndefined();
  return matches;
}
const textsFor = (...all) => matchesFor(...all).map(({ text }) => text);

describe('a last name with only an initial or a title', () => {
  test.each([
    'MR J THORNBURY',
    'Thornbury J',
    'J Thornbury',
    'J. Thornbury',
    'Mr Thornbury',
    'Mr J Thornbury 30192913',
    'Mrs K Thornbury 212-555-0143',
  ])('"%s" under a heading that says nothing', (hidden) => {
    expect(textsFor('Column 1', hidden, 'RENT THORNBURY')).toEqual([
      'THORNBURY',
    ]);
  });

  test('its username', () => {
    expect(textsFor('Column 1', 'MR J THORNBURY', 'jthornbury')).toEqual([
      'jthornbury',
    ]);
  });
});

test.each([
  'Payee',
  'Payer',
  'Beneficiary',
  'Counterparty',
  'Cardholder',
  'Raised by',
  'Closed By',
  'Approver',
  'Reports To',
  'Form Tutor',
  'Carer',
  'Mother',
  'Next of Kin',
  'Clinician',
  'GP',
  'Seen By',
  'Caller',
  'Attendee',
  'Passenger',
  'Landlord',
  'Donor',
  'Pupil',
  'Child',
  'Case Worker',
  'Policyholder',
  'Known As',
  'Account Holder',
  'Account Name',
])('"%s" holds names', (heading) => {
  const { found } = maskText(`${heading}\nThornbury\nRabinowitz\n`, [heading]);
  expect(found[heading]).toBe('name');
});

test.each([
  ['Card', '**** **** **** 7014', 'VISA DEBIT ENDING 7014'],
  ['Card number', 'XXXX-XXXX-XXXX-7014', '7014'],
  ['Card last 4', '7014', 'refund to card ending 7014'],
  ['Employee ID', '1042', '1042'],
])('the last 4 digits under "%s": %s is in "%s"', (heading, hidden, cell) => {
  expect(matchesFor(heading, hidden, cell)).toMatchObject([
    { kind: 'last4', text: cell.slice(-4) },
  ]);
});

test.each(['25okonkwom', '24mokonkwo', '23okonkwo.m', '2024okonkwo'])(
  'the username "%s", with a year in front',
  (cell) => {
    expect(textsFor('Pupil', 'Mary Okonkwo', cell)).toEqual([cell]);
  },
);

test('a phone number keeps its first bracket', () => {
  expect(textsFor('Phone', '212-555-0188', 'on (212) 555-0188')).toEqual([
    '(212) 555-0188',
  ]);
});

test('columns that were not looked for are in one line', () => {
  const plan = planOf({ unique: '0' }, [
    { name: 'one', use: 'remove' },
    { name: 'two', use: 'remove' },
    { name: 'three', use: 'remove' },
    'city',
  ]);
  expect(linesOf(plan, ['one', 'two', 'three', 'city'])).toContain(
    '"one", "two" and "three" are removed and weren\'t looked for in the other columns. If one has names or numbers in it, choose "Mask" and check the copy. Then you can remove it.',
  );
});
