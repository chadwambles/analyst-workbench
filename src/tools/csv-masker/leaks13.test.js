import { describe, expect, test } from 'vitest';
import { maskText } from './testPlan.js';

// What an eleventh breaker found: how other systems write logins and names.

const inCsv = (text) => `"${text.replaceAll('"', '""')}"`;
function maskedWith(heading, hidden, cell) {
  const result = maskText(
    `${inCsv(heading)},Other\n${inCsv(hidden)},\n,${inCsv(cell)}\n,cash\n`,
    [{ name: heading, use: 'mask', word: 'Zz' }, 'Other'],
  );
  expect(result.problem).toBeUndefined();
  return result;
}
const matchesFor = (...args) => maskedWith(...args).matches;
const textsOf = (...args) => matchesFor(...args).map(({ text }) => text);

describe('a login with its domain in front', () => {
  test.each([
    'Login',
    'User',
    'Username',
    'Account',
    'SAM account',
    'Performed by',
    'Run as',
    'Employee',
    'Object',
  ])('under %s', (heading) => {
    const path = 'C:\\Users\\jwhitcombe\\Desktop';
    expect(textsOf(heading, 'CORP\\jwhitcombe', path)).toEqual(['jwhitcombe']);
    expect(
      textsOf(heading, 'corp.example\\okonkma1', 'okonkma1 was locked'),
    ).toEqual(['okonkma1']);
  });

  test('with a name in it', () => {
    expect(textsOf('Login', 'CORP\\jane.whitcombe', 'Jane Whitcombe')).toEqual([
      'Jane Whitcombe',
    ]);
  });

  test('the domain itself is no login', () => {
    expect(matchesFor('Login', 'CORP\\jwhitcombe', 'CORP office')).toEqual([]);
  });

  test.each([
    ['Login', 'jwhitcombe / 4823917'],
    ['Usernames', 'jwhitcombe;bpatel'],
    ['Usernames', 'bpatel|jwhitcombe'],
  ])('and one of more in a cell under %s: %s', (heading, hidden) => {
    expect(textsOf(heading, hidden, 'jwhitcombe was locked')).toEqual([
      'jwhitcombe',
    ]);
  });
});

describe('a last name with another sign behind it', () => {
  test.each([
    'WHITCOMBE^JANE',
    'WHITCOMBE^JANE^M',
    'WHITCOMBE^JANE^^^DR',
    'Whitcombe; Jane',
    'Whitcombe|Jane',
  ])('%s', (hidden) => {
    for (const heading of ['Pt', 'Patient ID', 'Subject ID', 'Ref', 'Client']) {
      expect(textsOf(heading, hidden, 'Keiko Whitcombe')).toEqual([
        'Whitcombe',
      ]);
      expect(textsOf(heading, hidden, 'jwhitcombe')).toEqual(['jwhitcombe']);
      expect(textsOf(heading, hidden, 'for Jane Whitcombe')).toEqual([
        'Jane Whitcombe',
      ]);
    }
  });

  test('"08:40 WHITCOMBE J"', () => {
    expect(textsOf('Slot label', '08:40 WHITCOMBE J', 'Mrs Whitcombe')).toEqual(
      ['Whitcombe'],
    );
  });
});

test.each(['D of B', 'BIRTHDT', 'Birth dt', 'PT_BIRTH_DT', 'DOB_DT'])(
  '"%s" holds birth dates',
  (heading) => {
    const { found, matches } = maskedWith(heading, '16-Apr-10', '2010-04-16');
    expect(found[heading]).toBe('birth');
    expect(matches).toMatchObject([{ kind: 'birth' }]);
  },
);

test('"Pt" holds names, and "Pt no" doesn\'t', () => {
  expect(maskedWith('Pt', 'x', 'y').found.Pt).toBe('name');
  expect(maskedWith('Pt no', 'x', 'y').found['Pt no']).not.toBe('name');
});

test('the last 4 digits of a card with its expiry date under any heading', () => {
  const cards = maskedWith('Instrument', '4539863753520553 12/28', 'Card 0553');
  expect(cards.found.Instrument).toBe('card');
  expect(cards.matches).toMatchObject([{ kind: 'last4', text: '0553' }]);
});
