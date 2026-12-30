import process from 'node:process';
import { describe, expect, test } from 'vitest';
import { linesOf } from './findings.js';
import { withCheck } from './mask.js';
import { maskText, planOf } from './testPlan.js';

// What the second review found, mostly in the fixes for the breakers.

const inCsv = (text) => `"${text.replaceAll('"', '""')}"`;
// hidden: one cell or more. cell: of the column that stays.
function matchesFor(heading, hidden, cell, use = 'mask') {
  const { matches, problem } = maskText(
    `${inCsv(heading)},Other\n${[hidden]
      .flat()
      .map((one) => `${inCsv(one)},cash\n`)
      .join('')},${inCsv(cell)}\n,cash\n`,
    [{ name: heading, use, word: 'Zz' }, 'Other'],
  );
  expect(problem).toBeUndefined();
  return matches;
}
const foundFor = (heading, cells) =>
  maskText(
    `${inCsv(heading)}\n${cells.map((one) => `${inCsv(one)}\n`).join('')}`,
    [heading],
  ).found[heading];

describe('people under a heading that also has a word for text', () => {
  test.each([
    'Comment author',
    'Message sender',
    'Review author',
    'Contact details',
    'Customer details',
    'Payee details',
    'Reply to',
  ])('%s, also with an email address in the column', (heading) => {
    for (const other of [[], ['ann@example.com']]) {
      expect(
        matchesFor(heading, ['Ngozi Okonkwo', ...other], 'Mrs Okonkwo rang'),
      ).toMatchObject([{ kind: 'part', text: 'Okonkwo' }]);
    }
  });

  test.each(['Patient notes', 'Customer message', 'Employee comments'])(
    '%s is text',
    (heading) => {
      expect(foundFor(heading, ['fine', 'all good'])).toBe('text');
    },
  );
});

test.each([
  'Parent birthday',
  "Mother's birthday",
  'Partner birthdate',
  'Geboortedatum partner',
  'Geburtsdatum Mutter',
])('"%s" holds birth dates', (heading) => {
  expect(matchesFor(heading, '1984-05-12', 'born 12 May 1984')).toMatchObject([
    { kind: 'birth' },
  ]);
});

test('AC-71: a bare phone number, next to an email address in its column', () => {
  expect(
    matchesFor('Phone', ['2125550142', 'ann@example.com'], '2125550142'),
  ).toMatchObject([{ value: 'phone', canAnswer: false }]);
});

describe('a number with another number behind it', () => {
  test.each([
    ['Please call 212-555-0142 24/7 if you can do that', '212-555-0142'],
    ['Please call 212-555-0142 2pm if you can do that', '212-555-0142'],
    ['Room 12 212-555-0142 is the best way to call', '212-555-0142'],
    ['My card 4111 1111 1111 1111 12/27 was charged twice', '4111111111111111'],
  ])('%s', (hidden, cell) => {
    for (const heading of ['Message', 'Phone']) {
      expect(matchesFor(heading, hidden, cell, 'remove')).toMatchObject([
        { kind: 'whole', canAnswer: false },
      ]);
    }
  });

  test('its own last 4 digits count', () => {
    expect(
      matchesFor('Phone', '212-555-0142 24/7', 'ending in 0142'),
    ).toMatchObject([{ kind: 'last4', text: '0142' }]);
  });
});

test.each([
  ['Contact details', ['2125550142', '2125550187']],
  ['Notes', ['20264411', '20264412']],
  ['Details', ['482391', '482392']],
])('"%s" with long numbers still looks private', (heading, cells) => {
  expect(foundFor(heading, cells)).not.toBe('');
});

describe('numbers in groups are no words', () => {
  test.each([
    ['Portable', '+33 6 12 34 56 78', 'phone'],
    ['Konto', 'DE89 3704 0044 0532 0130 00', 'id'],
    ['Lead', 'Raj Patel +44 20 7946 0958', 'phone'],
  ])('%s: %s is %s', (heading, cell, kind) => {
    expect(foundFor(heading, [cell])).toBe(kind);
  });

  test('so the name next to one is found', () => {
    expect(
      matchesFor('Lead', 'Raj Patel +44 20 7946 0958', 'Patel rang'),
    ).toMatchObject([{ text: 'Patel' }]);
  });
});

test.each([
  ['anna.lane@example.com', 'send to anna.lane+shop@example.com'],
  [
    'mary.okonkwo@example.com',
    'https://crm.example.com/?u=mary.okonkwo+shop@example.com',
  ],
])('%s is the mailbox in "%s"', (hidden, cell) => {
  expect(matchesFor('Email', hidden, cell)).toMatchObject([
    { value: 'email', canAnswer: false },
  ]);
});

test('"cardLast4" is "Card Last4"', () => {
  expect(matchesFor('cardLast4', '4242', 'Visa ending in 4242')).toMatchObject([
    { kind: 'last4', text: '4242' },
  ]);
});

test.skipIf(process.env.TOOL)(
  'a long cell without a space takes no time',
  () => {
    const start = performance.now();
    matchesFor('Email', 'ann@example.com', 'a'.repeat(100_000));
    expect(performance.now() - start).toBeLessThan(2000);
  },
);

test('AC-82: the line about typed text is only for typed text', () => {
  const lines = (heading, cell) => {
    const columns = [{ name: heading, use: 'remove' }, 'Other'];
    const result = maskText(
      `${heading},Other\n${cell},x\n${cell},y\n`,
      columns,
    );
    return linesOf(withCheck(planOf({}, columns), result), [
      heading,
      'Other',
    ]).filter((line) => line.startsWith('People typed')).length;
  };
  expect(lines('Message ID', 'AB-1234567')).toBe(0);
  expect(lines('Contact details', 'Ngozi Okonkwo')).toBe(0);
  expect(lines('Notes', 'see ann@example.com')).toBe(1);
});

test('one long cell in ten makes it typed text', () => {
  const cells = Array(9).fill('ok');
  expect(
    foundFor('Log', [
      'she wrote from ann@example.com about the late fee',
      ...cells,
    ]),
  ).toBe('text');
});

test('"Premium payer" holds names', () => {
  expect(foundFor('Premium payer', ['Ngozi Okonkwo'])).toBe('name');
});
