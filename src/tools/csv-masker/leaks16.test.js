import { describe, expect, test } from 'vitest';
import { maskText } from './testPlan.js';

// The smaller things that a thirteenth breaker found.

const inCsv = (text) => `"${text.replaceAll('"', '""')}"`;
const maskedWith = (heading, hidden, cell) =>
  maskText(
    `${inCsv(heading)},Other\n${inCsv(hidden)},\n,${inCsv(cell)}\n,cash\n`,
    [{ name: heading, use: 'mask', word: 'Zz' }, 'Other'],
  );

test.each([
  ['+45 12 34 56 71', '12345671'],
  ['+47 21 34 56 71', 'ring 21 34 56 71'],
  ['0065 6123 4567', '6123-4567'],
  ['+852 2123 4567', '21234567'],
])('AC-71: without its country code %s is whole in "%s"', (hidden, cell) => {
  expect(maskedWith('Phone', hidden, cell).matches).toMatchObject([
    { kind: 'whole', value: 'phone', canAnswer: false },
  ]);
});

test('a number without its area code can still be a coincidence', () => {
  for (const [hidden, cell] of [
    ['(212) 555-0142', '555-0142'],
    ['+44 20 7946 0958', '7946 0958'],
  ]) {
    expect(maskedWith('Phone', hidden, cell).matches).toMatchObject([
      { kind: 'tail', canAnswer: true },
    ]);
  }
});

test('each way to write a birth date has its own answer', () => {
  const { matches } = maskText(
    'Birth date,Batch\n1975-01-02,160889\n1989-08-16,16 Aug 1989\n1990-03-04,160889\n',
    [{ name: 'Birth date', use: 'remove' }, 'Batch'],
  );
  expect(matches.map(({ text, rows }) => [text, rows.length]).sort()).toEqual([
    ['16 Aug 1989', 1],
    ['160889', 2],
  ]);
  expect(new Set(matches.map(({ id }) => id)).size).toBe(2);
});

describe('a first name that is also a linking word', () => {
  test.each([
    ['Bin Zhang', 'bzhang'],
    ['Di Marchetti', 'dmarchetti'],
    ['Santa Okonkwo', 'okonkwos'],
    ['Zhang, Bin', 'bzhang'],
  ])('%s: %s', (hidden, login) => {
    expect(
      maskedWith('Name', hidden, login).matches.map(({ text }) => text),
    ).toEqual([login]);
  });
});

test.each([
  ['MSISDN', 'phone'],
  ['Dialed', 'phone'],
  ['Calling party', 'phone'],
  ['Callback #', 'phone'],
  ['Attending', 'name'],
  ['Attn', 'name'],
  ['Kunde', 'name'],
  ['Teller', 'name'],
])('"%s" is noticed as %s', (heading, kind) => {
  expect(maskedWith(heading, 'Okonkwo', 'x').found[heading]).toBe(kind);
});
