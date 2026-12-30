import process from 'node:process';
import { describe, expect, test } from 'vitest';
import { linesOf } from './findings.js';
import { withCheck } from './mask.js';
import { maskText, planOf } from './testPlan.js';

// What the third review found, mostly in the fixes for the last breakers.

const inCsv = (text) => `"${text.replaceAll('"', '""')}"`;
function maskedWith(heading, hidden, cell, use = 'mask') {
  const result = maskText(
    `${inCsv(heading)},Other\n${[hidden]
      .flat()
      .map((one) => `${inCsv(one)},cash\n`)
      .join('')},${inCsv(cell)}\n,cash\n`,
    [{ name: heading, use, word: 'Zz' }, 'Other'],
  );
  expect(result.problem).toBeUndefined();
  return result;
}
const matchesFor = (...args) => maskedWith(...args).matches;
const textsOf = (...args) => matchesFor(...args).map(({ text }) => text);
const foundFor = (heading, cells) =>
  maskedWith(heading, cells, 'x').found[heading];

test.each([
  ['Phone', '212-555-0142\\212-555-0187', '212-555-0142'],
  ['Email', 'ann.lee@example.com\\bo.yang@example.com', 'ann.lee@example.com'],
  ['Member ID', '4823917\\01', '4823917'],
  ['Name', 'Okonkwo\\Mary', 'Okonkwo'],
])('%s: nothing in front of a backslash is lost', (heading, hidden, cell) => {
  expect(textsOf(heading, hidden, cell)).toEqual([cell]);
});

describe('typed text under a heading with one more word', () => {
  const CELLS = ['Call me on 212-555-0142.', 'fine', 'all good'];
  test.each([
    'User comments',
    'User feedback',
    'Account notes',
    'Device description',
    'Phone notes',
    'Customer reviews',
    'Student answers',
    'Patient reason',
    'Patient notes (internal)',
    'Comments from customer',
  ])('%s', (heading) => {
    expect(matchesFor(heading, CELLS, '212-555-0142', 'remove')).toMatchObject([
      { value: 'phone', canAnswer: false },
    ]);
    const columns = [{ name: heading, use: 'remove' }, 'Other'];
    const result = maskText(
      `${inCsv(heading)},Other\n${CELLS.map((one) => `${one},x\n`).join('')}`,
      columns,
    );
    expect(
      linesOf(withCheck(planOf({}, columns), result), [
        heading,
        'Other',
      ]).filter((line) => line.startsWith('People typed')),
    ).toHaveLength(1);
    expect(matchesFor(heading, 'Great service, thanks', 'Great')).toEqual([]);
  });

  test.each(['.', '!', '?', ':', '/'])(
    'a phone number in a column of IDs with "%s" behind it',
    (sign) => {
      expect(
        matchesFor('Cust ID', `Rang 212-555-0142${sign}`, '212-555-0142'),
      ).toMatchObject([{ value: 'phone', canAnswer: false }]);
    },
  );
});

test.each([
  [
    'anna.lane@example.com',
    'https://crm.example.com/?u=anna.lane%2Bshop%40example.com',
  ],
  [
    'hxk2291@example.com',
    'https://crm.example.com/?u=hxk2291%2Bshop%40example.com&x=1',
  ],
  [
    'hxk2291@example.com',
    'https://crm.example.com/?u=hxk2291%2bshop@example.com',
  ],
])('AC-71: %s with a tag in "%s"', (hidden, cell) => {
  expect(matchesFor('Email', hidden, cell)).toMatchObject([
    { value: 'email', canAnswer: false },
  ]);
});

test('comments with mostly short answers are still text', () => {
  const cells = ['Yes', 'No', 'Yes', '5'];
  const long = 'Mary Okonkwo paid with 4111111111111111 last week';
  expect(foundFor('Comments', [...cells, long])).toBe('text');
  expect(
    matchesFor('Comments', [...cells, long], '4111111111111111', 'remove'),
  ).toMatchObject([{ value: 'card' }]);
  expect(foundFor('Reply count', ['12', '5'])).toBe('');
});

describe('birth dates of somebody else', () => {
  test.each([
    'Mother birth dt',
    'Parent birth',
    'Partner geb',
    'Father d of b',
    'Patient name / birth',
  ])('%s', (heading) => {
    const { found, matches } = maskedWith(
      heading,
      '1984-05-12',
      'born 12 May 1984',
    );
    expect(found[heading]).toBe('birth');
    expect(matches).toMatchObject([{ kind: 'birth' }]);
  });

  test('also next to a name', () => {
    const hidden = 'Mary Okonkwo 4/26/1967';
    const heading = 'Patient name / birth';
    expect(matchesFor(heading, hidden, '1967-04-26')).toMatchObject([
      { kind: 'birth' },
    ]);
    expect(textsOf(heading, hidden, 'mokonkwo')).toEqual(['mokonkwo']);
  });
});

test.each(['jwhitcombe;bpatel;', 'jwu;bpatel', ';bpatel; jwhitcombe'])(
  'each login in "%s" counts',
  (hidden) => {
    expect(textsOf('Usernames', hidden, 'bpatel was locked')).toEqual([
      'bpatel',
    ]);
  },
);

test.each([
  'Mary Okonkwo, DOB 4/26/1967',
  'Mary Okonkwo born 4/26/1967',
  'Mary Okonkwo (born 26 April 1967)',
  'Okonkwo, April 4/26/1967',
  '4/26/1967 June Okonkwo',
])('the name in "%s"', (hidden) => {
  expect(textsOf('DOB', hidden, 'Mrs Okonkwo')).toEqual(['Okonkwo']);
});

test('a name behind a street', () => {
  expect(
    textsOf('Ship to', 'Unit 4, Elm Street, Mary Okonkwo', 'Mrs Okonkwo'),
  ).toEqual(['Okonkwo']);
});

test.each([
  ['4 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1', '4111111111111111'],
  [
    '212 555 0101 212 555 0102 212 555 0103 212 555 0104 212 555 0142',
    '212-555-0142',
  ],
])('many groups of digits: %s', (hidden, cell) => {
  expect(matchesFor('Notes', hidden, cell, 'remove')).toMatchObject([
    { kind: 'whole', canAnswer: false },
  ]);
});

test.skipIf(process.env.TOOL)('a long text with one "^" takes no time', () => {
  const start = performance.now();
  matchesFor('Ref', `See^${'she rang about it '.repeat(1700)}7`, 'cash');
  expect(performance.now() - start).toBeLessThan(1500);
});

test('"Location manager" with staff numbers holds IDs', () => {
  expect(foundFor('Location manager', ['4823917', '4823918'])).toBe('id');
  expect(foundFor('Location manager', ['Ngozi Okonkwo'])).toBe('name');
});

test('a date in an ID has no last 4 digits', () => {
  expect(matchesFor('Visit ID', 'Visit 2027-05-03', 'ending in 0503')).toEqual(
    [],
  );
});
