import { describe, expect, test } from 'vitest';
import { maskText } from './testPlan.js';

// What a seventh breaker got past the check, and its false alarms.

const inCsv = (text) => `"${text.replaceAll('"', '""')}"`;
// rows: [hidden cell, kept cell].
function matchesFor(heading, rows, use = 'mask', other = 'Other') {
  const { matches, problem } = maskText(
    `${inCsv(heading)},${other}\n${rows.map((cells) => `${cells.map(inCsv).join(',')}\n`).join('')}`,
    [{ name: heading, use, word: 'Zz' }, other],
  );
  expect(problem).toBeUndefined();
  return matches;
}

describe('the last 4 digits in a column of their own', () => {
  describe.each(['mask', 'remove'])('with "%s"', (use) => {
    test.each([
      ['Card Last4', '4242'],
      ['last4', '4242'],
      ['card_last_4', '4242'],
      ['last_four', '4242'],
      ['ssn_last_4', '4242'],
      ['SSN4', '4242'],
      ['Card', '4242'],
      ['Card No', '4242'],
      ['Card', 'Visa 4242'],
      ['Card No', '**** 4242'],
    ])('%s: %s', (heading, hidden) => {
      const rows = [
        [hidden, ''],
        ['', 'Paid with Visa ending in 4242'],
        ['', 'cash'],
        ['', 'cash'],
      ];
      expect(matchesFor(heading, rows, use)).toMatchObject([
        { kind: 'last4', text: '4242' },
      ]);
    });
  });

  test('"Visa 4242" under a heading that says nothing', () => {
    expect(
      matchesFor('Payment method', [
        ['Visa 4242', ''],
        ['', 'ending in 4242'],
      ]),
    ).toMatchObject([{ kind: 'last4', text: '4242' }]);
  });
});

describe('text that people typed, with a phone number in it', () => {
  test.each(['3586437', '4500991234'])(
    'the order number %s can be a coincidence',
    (order) => {
      expect(
        matchesFor(
          'Last public comment',
          [
            [
              `Hi, order ${order} has not arrived. Call me at 212-555-0142.`,
              order,
            ],
            ['Thanks, all fine now', '4400912'],
          ],
          'remove',
          'Order number',
        ),
      ).toMatchObject([{ text: order, canAnswer: true }]);
    },
  );

  test('the phone number in it still never can', () => {
    expect(
      matchesFor(
        'Last public comment',
        [['Call me at 212-555-0142.', '+1 212 555 0142']],
        'remove',
      ),
    ).toMatchObject([{ value: 'phone', canAnswer: false }]);
  });

  test.each(['Notes', 'Agent reply', 'Field 7'])(
    'its other words are no names, under "%s"',
    (heading) => {
      expect(
        matchesFor(
          heading,
          [
            ['tracking says delivered, call 212-555-0142', 'Not delivered'],
            ['Your case was closed. Regards, Amy', 'Case closed'],
            ['Spoke to Rosa, order done, she is happy now', 'Assigned to'],
          ],
          'remove',
          'Assigned to',
        ),
      ).toEqual([]);
    },
  );

  test('a name with a phone number is still a name', () => {
    expect(
      matchesFor('Contact', [
        ['Raj Patel 212-555-0143', ''],
        ['', 'call Patel'],
      ]),
    ).toMatchObject([{ kind: 'part', text: 'Patel' }]);
  });
});

test('a date in a hidden claim number is no ID', () => {
  expect(matchesFor('Claim no', [['CLM-20260401-0031', '20260401']])).toEqual(
    [],
  );
});

test.each([
  [
    'José Peña',
    'https://crm.example.com/s?q=Jos%C3%A9%20Pe%C3%B1a',
    'Jos%C3%A9%20Pe%C3%B1a',
  ],
  [
    'Zoltán Horváth',
    'https://crm.example.com/s?q=Horv%c3%a1th',
    'Horv%c3%a1th',
  ],
])('%s in the link %s', (name, link, text) => {
  expect(
    matchesFor('Customer', [
      [name, ''],
      ['', link],
    ]),
  ).toMatchObject([{ text }]);
});

test('half an email address does not make a city one', () => {
  expect(
    matchesFor(
      'Seller note',
      [
        ['Charge jordan@\u2026 for the order that came in', ''],
        ['', 'Jordan'],
      ],
      'remove',
    ).filter(({ canAnswer }) => !canAnswer),
  ).toEqual([]);
});

test.each([
  ['Employee #', '4101', 'id'],
  ['Teacher code', 'KLM', 'id'],
  ['Sibling IDs', '20113', 'id'],
  ['Patient notes', 'fine', 'text'],
  ['Seller Message', 'Payment complete.', 'text'],
])('"%s" with "%s" holds %s', (heading, cell, kind) => {
  expect(
    maskText(`${heading}\n${cell}\n${cell}\n`, [heading]).found[heading],
  ).toBe(kind);
});
