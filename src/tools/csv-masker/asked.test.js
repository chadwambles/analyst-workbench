import { describe, expect, test } from 'vitest';
import { maskText } from './testPlan.js';

// What the visitor is asked about, one hidden value and one cell at a time. Each of these
// once showed a small change in the code that no other test noticed, and the answers were
// read next to R12a. An empty list means that nothing is asked.
// "for sure": it can't be called a coincidence.

const inCsv = (text) => `"${text.replaceAll('"', '""')}"`;
const line = (cells) => `${cells.map(inCsv).join(',')}\n`;
const says = ({ kind, text, value, canAnswer, inHeading }) =>
  [
    `${kind}: ${text}`,
    value ? ` (${value})` : '',
    canAnswer ? '' : ', for sure',
    inHeading ? ', in the heading' : '',
  ].join('');
function askedFor(text, columns) {
  const { matches, problem } = maskText(text, columns);
  expect(problem).toBeUndefined();
  return matches.map(says);
}

describe('names', () => {
  // The heading, the hidden value, and a cell of another column.
  test.each([
    ['Owner', '28A Mary Okonkwo', 'amary', []],
    [
      'Owner',
      'Okonkwo, Mary, Tove',
      'Mary Okonkwo Tove',
      ['part: Mary', 'part: Okonkwo', 'part: Tove'],
    ],
    ['Owner', 'Mary St. Clair', 'scmary', []],
    ['Contact', 'Okonkwo / Mary', 'omary', ['username: omary']],
    ['Owner', 'Mary [Mimi] Okonkwo', 'omary', ['username: omary']],
    ['Owner', 'Mary St. Clair', 'sts', []],
    [
      'Owner',
      'Mary [Mimi] Okonkwo',
      'okonkwo_mary19840325',
      ['part: okonkwo', 'username: mary19840325'],
    ],
    ['last_name', 'Al Ruiz', 'al2', ['username: al2']],
    ['Owner', '0012345A', '0012345A', ['whole: 0012345A']],
    ['Owner', 'Ana Garcia-Lopez', 'anagl', ['username: anagl']],
    ['Contact', 'Mary St. Clair', 'st.clair', ['part: clair']],
    ['Contact', 'Mary [Mimi] Okonkwo', 'Mimi', ['part: Mimi']],
    ['Owner', 'born 26 Apr 1967 Okonkwo, Mary', 'aoborn', []],
    [
      'Owner',
      'Zorba Ilkka Tove Wim Quimby Pell Arden',
      'Arden',
      ['part: Arden'],
    ],
    [
      'last_name',
      'Tessa Drummond (tdrum4)',
      'for Drummond tdrum 4',
      ['part: Drummond', 'whole: tdrum 4 (id)'],
    ],
    ['Owner', 'Mary Okonkwo', 'Mary​ Okonkwo', ['whole: Mary​ Okonkwo (name)']],
  ])('%s: %s, and then: %s', (heading, hidden, cell, asked) => {
    const text =
      line([heading, 'other']) + line([hidden, '']) + line(['', cell]);
    const own = { name: heading, use: 'mask', found: 'name', word: 'Zz' };
    expect(askedFor(text, [own, 'other'])).toEqual(asked);
  });
});

describe('email addresses', () => {
  // The heading, the hidden value, and a cell of another column.
  test.each([
    ['email', '+shop@example.com', 'example com shop', ['whole: example com']],
  ])('%s: %s, and then: %s', (heading, hidden, cell, asked) => {
    const text =
      line([heading, 'other']) + line([hidden, '']) + line(['', cell]);
    const own = { name: heading, use: 'mask', found: 'email', word: 'Zz' };
    expect(askedFor(text, [own, 'other'])).toEqual(asked);
  });
});

describe('phone numbers', () => {
  // The heading, the hidden value, and a cell of another column.
  test.each([
    [
      'phone',
      'Mary Okonkwo, Raj Patel, Tove Quimby',
      'raj_patel19840325',
      ['common: raj', 'username: patel19840325'],
    ],
    ['Contact', 'AB-778899', '778899 778899', []],
    [
      'phone',
      '004512345671',
      '12345671',
      ['whole: 12345671 (phone), for sure'],
    ],
  ])('%s: %s, and then: %s', (heading, hidden, cell, asked) => {
    const text =
      line([heading, 'other']) + line([hidden, '']) + line(['', cell]);
    const own = { name: heading, use: 'mask', found: 'phone', word: 'Zz' };
    expect(askedFor(text, [own, 'other'])).toEqual(asked);
  });
});

describe('card numbers', () => {
  // The heading, the hidden value, and a cell of another column.
  test.each([
    ['Card last 4', '4111 1111 1111 1111 12/27', 'x1227', ['last4: 1227']],
    ['card_number', '…7014', ' 7014.0 ', ['last4: 7014']],
    ['card_number', '7014', 'ab7014cd', ['last4: ab7014cd']],
    [
      'card_number',
      '1234 5678 9012',
      '1123456789012',
      ['whole: 1123456789012 (phone), for sure'],
    ],
  ])('%s: %s, and then: %s', (heading, hidden, cell, asked) => {
    const text =
      line([heading, 'other']) + line([hidden, '']) + line(['', cell]);
    const own = { name: heading, use: 'mask', found: 'card', word: 'Zz' };
    expect(askedFor(text, [own, 'other'])).toEqual(asked);
  });
});

describe('IDs and usernames', () => {
  // The heading, the hidden value, and a cell of another column.
  test.each([
    [
      'member_id',
      '212-555-0142x204',
      '212-555-0142x204 212-555-0142x204',
      [
        'whole: 212-555-0142 (phone), for sure',
        'number: x204 212-555-0142 (phone), for sure',
      ],
    ],
    ['member_id', 'AC-774123-7', 'AC-774123-7x', ['number: 774123-7x (id)']],
    ['Ref', 'jwhitcombe;bpatel;jwu', 'b.jwu', []],
    ['Username', 'AB 778899 x', 'xabx', []],
    [
      'member_id',
      'GB29 NWBK 6016 1331 9268 19',
      'GB29 NWBK 6016 1331 9268 19x',
      ['end: 6016 1331 9268 19x'],
    ],
    ['member_id', '**** 7014', '**** 7014', ['last4: 7014']],
    ['member_id', '212-555-0142x204', '212-555-0142x204x', []],
    [
      'Ref',
      'adawhitlock@example.com',
      'Thanks, Ada Whitlock',
      ['part: Ada Whitlock'],
    ],
    ['member_id', '1234', ' 1234.0 ', ['last4: 1234']],
  ])('%s: %s, and then: %s', (heading, hidden, cell, asked) => {
    const text =
      line([heading, 'other']) + line([hidden, '']) + line(['', cell]);
    const own = { name: heading, use: 'mask', found: 'id', word: 'Zz' };
    expect(askedFor(text, [own, 'other'])).toEqual(asked);
  });
});

describe('birth dates', () => {
  // The heading, the hidden value, and a cell of another column.
  test.each([
    ['dob', 'Ann and Raj Patel', 'Patel x Raj', ['whole: Patel x Raj (name)']],
    [
      'dob',
      'Okonkwo, Mary, Tove',
      'Tove Mary Okonkwo',
      ['whole: Mary Okonkwo (name)'],
    ],
    ['dob', '840325', '840325x', ['birth: 840325x']],
    ['dob', 'A B Okonkwo', 'ab', []],
    ['dob', '840325', '"840325"', ['whole: 840325']],
    ['dob', 'A B Okonkwo', 'xA B Okonkwo', ['part: Okonkwo']],
    ['dob', 'card 4111111111111111 of Mary Okonkwo', 'ofmokonkwo', []],
    [
      'dob',
      'Mary Okonkwo 3/25/1984',
      'mary_okonkwo19840325',
      ['part: mary', 'birth: okonkwo19840325'],
    ],
  ])('%s: %s, and then: %s', (heading, hidden, cell, asked) => {
    const text =
      line([heading, 'other']) + line([hidden, '']) + line(['', cell]);
    const own = { name: heading, use: 'mask', found: 'birth', word: 'Zz' };
    expect(askedFor(text, [own, 'other'])).toEqual(asked);
  });
});

describe('a column that looks like nothing', () => {
  // The heading, the hidden value, and a cell of another column.
  test.each([
    ['Owner', '4823917 Mary', 'ab4823917cd12', ['number: ab4823917cd12']],
    ['Card', '12345', '١٢٣٤٥٪', ['whole: ١٢٣٤٥']],
    [
      'Card',
      'Mary Okonkwo 12 Main Street',
      'Street Okonkwo Main',
      ['part: Okonkwo'],
    ],
    [
      'Owner',
      '4823917;5512044',
      '48239175512044x22',
      ['whole: 48239175512044'],
    ],
    ['Card', '+45 12 34 56 71', '%40', []],
    ['thing', '+44 20 7946 0958', '+45 79460958', []],
    ['Card', 'Mary Okonkwo - 4 - Raj Patel', 'pmary', []],
    [
      'Contact',
      'Zorba Ilkka Tove Wim Quimby',
      'qwtove9',
      ['username: qwtove9'],
    ],
    ['thing', 'Mary Okonkwo LS1 4AB', 'mls2', []],
    [
      'Owner',
      'XYZ-884213009-01',
      '884213009 884213009',
      ['whole: 884213009 (phone), for sure'],
    ],
    [
      'thing',
      'j.wu@example.com',
      'j.wu+blue@example.com',
      ['whole: j.wu+blue@example.com (email), for sure'],
    ],
    [
      'Card',
      'Tue 14:00 Mary Okonkwo',
      'Tue 14:00 Mary Okonkwox',
      ['part: Mary'],
    ],
  ])('%s: %s, and then: %s', (heading, hidden, cell, asked) => {
    const text =
      line([heading, 'other']) + line([hidden, '']) + line(['', cell]);
    const own = { name: heading, use: 'mask', found: '', word: 'Zz' };
    expect(askedFor(text, [own, 'other'])).toEqual(asked);
  });
});

describe('a name in more columns', () => {
  // The headings, with a "*" on the ones that are hidden, a row of them, and a cell.
  test.each([
    [
      ['*Member first name', 'Family name', 'mname', '*Middle name'],
      ['', 'Quimby', 'C', 'C'],
      'qc',
      ['part: Quimby'],
    ],
    [
      [
        '*Middle name',
        '*Preferred name',
        '*Nurse last name',
        '*Legal first name',
      ],
      ['', 'Will Carter', 'Carter', 'Will'],
      ' Will Carter Carter Will',
      ['whole: Will Carter (name)', 'whole: Carter Will (name)'],
    ],
    [
      ['Forename(s)', '*Patient first name', '*mname', '*Name', '*Last name'],
      [
        'Ana Maria',
        'Ana Maria',
        'T.',
        'Ana Maria Garcia-Lopez',
        'Garcia-Lopez',
      ],
      'Ana Maria Ana Maria T. Ana Maria Garcia-Lopez Garcia-Lopez',
      [
        'whole: Ana Maria (name)',
        'whole: Ana Maria (name)',
        'whole: Ana Maria T. Ana Maria Garcia-Lopez (name)',
        'whole: Garcia-Lopez (name)',
      ],
    ],
    [['first-name', '*mname'], ['Bo, Jr', 'yes'], 'byes', []],
    [
      ['first-name', '*mname'],
      ['Ana Maria', 'T.'],
      'amt',
      ['whole: Ana Maria (name)'],
    ],
    [
      ['*Birth name', '*last_name_new'],
      ['Garcia-Lopez', 'Garcia-Lopez'],
      'gllopez',
      [],
    ],
    [
      ['first_name', 'middle_initial', '*names'],
      ['Mary', 'B', 'Mary'],
      'mbmary',
      ['part: Mary'],
    ],
    [
      ['Patient last name', 'Preferred name', '*mname'],
      ['Yang', 'Bo, Jr Yang', 'yes'],
      'Okonkwo Mary B',
      [],
    ],
  ])('%s: %s, and then: %s', (headings, person, cell, asked) => {
    const names = headings.map((one) => one.replace('*', ''));
    const text =
      line([...names, 'other']) +
      line([...person, '']) +
      line([...person.map(() => ''), cell]);
    const columns = headings.map((one, at) => ({
      name: names[at],
      use: one.startsWith('*') ? 'mask' : 'keep',
      found: 'name',
      word: `Zz${at}`,
    }));
    expect(askedFor(text, [...columns, 'other'])).toEqual(asked);
  });
});

describe('a heading', () => {
  test.each([
    ['phone', 'phone', '07946 095 812', 'ending in 7946', 'fine'],
    ['member_id', 'id', '0012345', '2345', 'fine'],
    ['last_name', 'name', '王小明', '%E7%8E%8B%E5%B0%8F%E6%98%8E', 'stops'],
  ])('%s (%s): %s, and then: %s', (heading, found, hidden, other, result) => {
    const { matches, problem } = maskText(
      line([heading, other]) + line([hidden, '']) + line(['', 'x']),
      [{ name: heading, use: 'mask', found, word: 'Zz' }, other],
    );
    if (result === 'fine') expect(matches).toEqual([]);
    else expect(problem).toContain('has a value in it that you hide');
  });
});
