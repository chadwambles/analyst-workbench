import process from 'node:process';
import { describe, expect, test } from 'vitest';
import { hasFourDigits } from './matches.js';
import { maskText } from './testPlan.js';

// What the last review of milestone 68 got out without a question.

const inCsv = (text) => `"${text.replaceAll('"', '""')}"`;
function asked(heading, found, hidden, cell) {
  const { matches, problem } = maskText(
    `${inCsv(heading)},Other\n${inCsv(hidden)},\n,${inCsv(cell)}\n${'Bo Yang,\n'.repeat(20)}`,
    [{ name: heading, use: 'mask', found, word: 'Zz' }, 'Other'],
  );
  expect(problem).toBeUndefined();
  return matches.map(({ kind, text }) => `${kind}: ${text}`);
}

test.each([
  ['Mary Okonkwo 212-555-0143/212-555-0187', '212-555-0143'],
  ['Mary Okonkwo 212-555-0143/212-555-0187', '212-555-0187'],
  ['212-555-0143 / 212-555-0187 Mary Okonkwo', '(212) 555-0143'],
  ['Mary Okonkwo (212) 555-0143/(212) 555-0187', '2125550143'],
])('both phone numbers around a "/" next to a name: %s', (hidden, cell) => {
  for (const [heading, found] of [
    ['Phone', 'phone'],
    ['Owner', 'name'],
    ['Remark', ''],
  ]) {
    const { matches, problem } = maskText(
      `${heading},Other\n${inCsv(hidden)},\n,${inCsv(cell)}\n`,
      [{ name: heading, use: 'mask', found, word: 'Zz' }, 'Other'],
    );
    expect([problem ?? '', ...matches.map(({ kind }) => kind)]).toEqual([
      '',
      'whole',
    ]);
  }
});

describe('last 4 digits that the file already cut', () => {
  test.each([
    ['Cardholder', 'name', 'Mary Okonkwo Visa 7014', '7014'],
    ['Cardholder', 'name', 'Visa 7014 Mary Okonkwo', '7014'],
    ['Cardholder', 'name', 'Visa 7014 Garcia Lopez, Maria', '7014'],
    ['Cardholder', 'name', '****7014 Mary Okonkwo', '7014'],
    ['Payment', '', '****7014 declined', '7014'],
    ['Payment', '', '****7014 and ****8822 declined', '7014'],
    ['Payment', '', '****7014 and ****8822 declined', '8822'],
    ['Notes', 'text', '****7014 declined, called back', '7014'],
  ])('%s (%s): %s', (heading, found, hidden, end) => {
    expect(asked(heading, found, hidden, `ending in ${end}`)).toEqual([
      `last4: ${end}`,
    ]);
  });

  test.each([
    ['Notes', 'text', 'Visa 2027, approved by the bank', '2027'],
    ['Notes', 'text', 'We waited... 2027 was better', '2027'],
    ['Cardholder', 'name', 'Mary Okonkwo Visa 4539 1104 3090 9134', '4539'],
    ['Card number', 'card', '4111 1111 1111 1111, 12/27', '1227'],
    ['Card number', 'card', '4111 1111 1111 1111  12/27', '1227'],
    ['Card number', 'card', '4111 1111 1111 1111, exp 12/27', '1227'],
  ])('not in %s (%s): %s', (heading, found, hidden, end) => {
    expect(asked(heading, found, hidden, `ending in ${end}`)).toEqual([]);
  });

  test.each([
    ["'0412", "'0977"],
    ['[0412]', '"0977"'],
    ['SSN 6789', 'SSN: 0412'],
    ['Acct 6789', 'account #0412'],
  ])('a column with %s has 4-digit values', (...cells) => {
    expect(hasFourDigits(cells)).toBe(true);
  });
});

test.each([
  ['Phone', 'phone', 'Garcia Lopez, Maria: 212-555-0143', 'mgarcia'],
  ['Phone', 'phone', 'Garcia Lopez, Maria: 212-555-0143', 'Maria'],
  ['Owner', 'name', 'Garcia Lopez, Maria: 212-555-0143', 'mgarcia'],
])('%s (%s): a name in front of ":", %s, %s', (heading, found, hidden, one) => {
  expect(asked(heading, found, hidden, one)).toHaveLength(1);
});

test.each([
  ['Owner', 'name', 'Okonkwo/TBD', 'TBD'],
  ['Patient', 'name', '4823917^^^HOSP^PI~OKONKWO^MARY', 'HOSP'],
])('%s (%s): %s says nothing about "%s"', (heading, found, hidden, cell) => {
  expect(asked(heading, found, hidden, cell)).toEqual([]);
});

test('the name behind such an ID is still looked for', () => {
  for (const hidden of [
    '4823917^^^HOSP^PI~OKONKWO^MARY',
    '4823917^OKONKWO^MARY',
  ]) {
    expect(asked('Patient', 'name', hidden, 'mokonkwo')).toEqual([
      'username: mokonkwo',
    ]);
  }
});

test.skipIf(process.env.TOOL)('many cut numbers in a cell take no time', () => {
  const start = performance.now();
  for (const one of ['**** 7014 ', '...7014 ', 'Visa 7014 ', 'Visa ']) {
    asked('Payment', 'card', one.repeat(100_000 / one.length), 'x');
  }
  expect(performance.now() - start).toBeLessThan(5000);
});
