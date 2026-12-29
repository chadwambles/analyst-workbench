import process from 'node:process';
import { describe, expect, test } from 'vitest';
import { finish } from '../../lib/readCsv.js';
import { maskInSteps } from './mask.js';
import { maskText, planOf, tableOf } from './testPlan.js';

// What the check finds in the columns that are kept. The words are in
// matches.words.test.js. All names, numbers and addresses are invented.

// A heading that looks like what is in the column, for each kind.
const HEADING = {
  name: 'last_name',
  email: 'email',
  phone: 'phone',
  card: 'card_number',
  id: 'member_id',
  birth: 'dob',
  address: 'street',
  '': 'thing',
};
const mask = (name, found = '', parts) => ({
  name,
  use: 'mask',
  found,
  ...parts,
});
const inCsv = (text) => `"${text.replaceAll('"', '""')}"`;

// The matches of these cells in the column "other". The hidden value is in row 2,
// with nothing next to it, and the cells are in row 3 and further.
const matchesOf = (hidden, found, cells, other = 'other') => {
  const lines = cells.map((cell) => `,${inCsv(cell)}\n`).join('');
  return maskText(`${HEADING[found]},other\n${inCsv(hidden)},\n${lines}`, [
    mask(HEADING[found], found),
    other,
  ]).matches;
};
const matchesIn = (hidden, cell, found = 'name') =>
  matchesOf(hidden, found, [cell]);
const kindAndText = (matches) => matches.map(({ kind, text }) => [kind, text]);
// Column, kind, text, rows, and those with the hidden value itself.
const inShort = (matches) =>
  matches.map(({ column, kind, text, rows, sameRows }) => [
    column,
    kind,
    text,
    rows,
    sameRows,
  ]);

describe('R12: the numbers of the rows', () => {
  test.each([
    ['the row under the headings is 2', 'city\nx\ny\n', true, [2, 3]],
    ['without headings the first is 1', 'x\ny\nz\n', false, [1, 2, 3]],
    ['an empty line counts', 'city\nx\n\ny\n', true, [2, 4]],
    ['a row with only empty cells counts', 'a,b\n1,2\n,\n3,4\n', true, [2, 4]],
    ['an empty line above the headings counts', '\ncity\nx\n', true, [3]],
    ['also without headings', '\nx\n\ny\n', false, [2, 4]],
    ['a title counts', 'My list\na,b\n1,2\n3,4\n', true, [3, 4]],
    ['a cell of two lines is one row', 'a,b\n"x\ny",1\nz,2\n', true, [2, 3]],
  ])('%s', (_, text, hasHeadings, numbers) => {
    expect(tableOf(text, hasHeadings).numbers).toEqual(numbers);
  });

  test('without numbers, the first row is 2', () => {
    const { names, rows } = tableOf('last_name,note\nOkonkwo,\n,Ask Okonkwo\n');
    const plan = planOf({}, [mask('last_name', 'name'), 'note']);
    const { matches } = finish(maskInSteps(plan, { names, rows }));
    expect(matches.map((match) => match.rows)).toEqual([[3]]);
  });
});

describe('R12a: a whole value', () => {
  test.each([
    ['Mary Okonkwo', 'name', 'Ask Mary Okonkwo first', 'Mary Okonkwo'],
    ['Mary Okonkwo', 'name', 'MARY OKONKWO', 'MARY OKONKWO'],
    ['Ann Lee', 'name', 'From Lee, Ann', 'Lee, Ann'],
    ['Jørgen Nygård', 'name', 'Ask Jorgen Nygard', 'Jorgen Nygard'],
    ['Dr. Mary Okonkwo', 'name', 'Ask Mary Okonkwo', 'Mary Okonkwo'],
    ['Mary B. Okonkwo', 'name', 'Ask Mary Okonkwo', 'Mary Okonkwo'],
    ['4823917 - Ann Lee', 'name', 'Ask Ann Lee', 'Ann Lee'],
    ['Ann Lee (Bo Yang)', 'name', 'Ask Bo Yang', 'Bo Yang'],
    [
      'mary.okonkwo@example.com',
      'email',
      'Mail mary.okonkwo@example.com today',
      'mary.okonkwo@example.com',
    ],
    ['555-010-1234', 'phone', 'Call 555 010 1234 now', '555 010 1234'],
    [
      'Home: 555-010-1234, Work: 555-010-0199',
      'phone',
      'Call 555-010-0199',
      '555-010-0199',
    ],
    [
      '5555555555554444',
      'card',
      'Paid with 5555 5555 5555 4444 today',
      '5555 5555 5555 4444',
    ],
    ['123456789', 'id', 'See 123456789', '123456789'],
    // Five digits, and three characters with a letter: just enough.
    ['12345', 'id', 'See 12345', '12345'],
    ['A12', 'id', 'See A12', 'A12'],
    ['12 Main Street', 'address', 'Send to 12 Main St today', '12 Main St'],
  ])('%s as %s is in "%s"', (hidden, found, cell, text) => {
    expect(matchesIn(hidden, cell, found)).toMatchObject([
      { column: 'other', kind: 'whole', value: found, text, rows: [3] },
    ]);
  });

  test('something around it is still the whole value', () => {
    expect(matchesIn('123456789', '123456789-old', 'id')).toMatchObject([
      { kind: 'whole', value: 'id' },
    ]);
    expect(matchesIn('555-010-1234', '(555) 010-1234', 'phone')).toMatchObject([
      { kind: 'whole', value: 'phone' },
    ]);
  });

  test('of a masked column that looks like nothing', () => {
    expect(matchesIn('AB-778899', 'See AB-778899', '')).toMatchObject([
      { kind: 'whole', value: '', text: 'AB-778899' },
    ]);
  });

  test.each([
    ['yes', '', 'yes'],
    ['unknown', '', 'unknown'],
    ['unassigned', 'name', 'Unassigned'],
    ['TBD', 'name', 'tbd'],
    ['2027-05-03', '', '2027-05-03'],
    // Two characters, and four digits: just not enough.
    ['A1', 'id', 'See A1'],
    ['1234', 'id', 'See 1234'],
    ['12 Main Street', 'address', '14 Main Street'],
    ['Ann Lee - Manager', 'name', 'Ask the manager'],
  ])('%s as %s is not in "%s"', (hidden, found, cell) => {
    expect(matchesIn(hidden, cell, found)).toEqual([]);
  });
});

describe('R12a: a birth date', () => {
  test.each([
    ['1984-03-25', 'Born March 25, 1984 in Leeds', 'March 25, 1984'],
    ['1984-03-25', 'Born 25 March 1984', '25 March 1984'],
    ['1984-03-25', '3/25/84', '3/25/84'],
    ['1984-03-25', '25/03/1984', '25/03/1984'],
    ['2000-02-29', 'Born 29 February 2000', '29 February 2000'],
  ])('%s is in "%s"', (hidden, cell, text) => {
    expect(matchesIn(hidden, cell, 'birth')).toMatchObject([
      { kind: 'birth', text, rows: [3], canAnswer: true },
    ]);
  });

  test('written in the same way it is a match too', () => {
    expect(matchesIn('1984-03-25', 'Born 1984-03-25', 'birth')).toHaveLength(1);
  });

  test.each([
    ['1984-03-25', 'March 1984'],
    ['1984-03-25', '03/1984'],
    ['1984-03-25', '1984-03-26'],
    ['2000-02-29', '28 February 2000'],
    ['2000-02-29', '1 March 2000'],
  ])('%s is not in "%s"', (hidden, cell) => {
    expect(matchesIn(hidden, cell, 'birth')).toEqual([]);
  });
});

describe('R12a: a short or common word', () => {
  test.each([
    ['Bo Yang', 'Ask Bo', 'Bo'],
    ['Mary Lee', 'Lee called back', 'Lee'],
    ['Ann Okonkwo', 'Ann called back', 'Ann'],
    ['Will Carter', 'Will called back', 'Will'],
    // Letter case does not matter.
    ['Will Carter', 'We will call back', 'will'],
    ['May Quimby', 'Paid in May', 'May'],
    ['April Quimby', 'Paid in April', 'April'],
    ['Mark Quimby', 'Mark it as done', 'Mark'],
    ['Olu Price', 'The price is fine', 'price'],
    ['Olu Young', 'A young team', 'young'],
    ['Olu Brown', 'A brown box', 'brown'],
    ['Olu King', 'King Street', 'King'],
    ['Grace Quimby', 'A grace period', 'grace'],
    ['Hope Quimby', 'We hope so', 'hope'],
    ['Rose Quimby', 'Rose garden', 'Rose'],
    // A single word in a column of names is never a whole value.
    ['Will', 'Will called back', 'Will'],
  ])('AC-65: "%s" is maybe in "%s"', (hidden, cell, text) => {
    expect(matchesIn(hidden, cell)).toMatchObject([
      { kind: 'common', text, rows: [3], canAnswer: true },
    ]);
  });

  test.each([
    // One letter.
    ['J. Quimby', 'Plan J is fine'],
    ['Olu B Quimby', 'Plan B is fine'],
    // A part of a longer word.
    ['Bo Yang', 'Boston'],
    ['Mary Lee', 'Leeds'],
    ['Will Carter', 'Goodwill store'],
    ['Will Carter', 'Willow Lane'],
    ['May Quimby', 'Maybe later'],
    ['Olu Price', 'Prices went up'],
  ])('"%s" is not in "%s"', (hidden, cell) => {
    expect(matchesIn(hidden, cell)).toEqual([]);
  });

  test('AC-65: it is there once for a word in a column, with all its rows', () => {
    const matches = matchesOf('Will Carter', 'name', [
      'Will called',
      'We will call',
      'Nothing',
      'WILL and will',
    ]);
    expect(inShort(matches)).toEqual([
      ['other', 'common', 'Will', [3, 4, 6], []],
    ]);
  });
});

describe('R12a: a part of a name', () => {
  test.each([
    ['Mary Okonkwo', 'Okonkwo called back', 'Okonkwo'],
    ['Mary Okonkwo', 'Ask Mary', 'Mary'],
    ['Mary Okonkwo', 'OKONKWO', 'OKONKWO'],
    ['Mary Okonkwo', "Okonkwo's order", 'Okonkwo'],
    ['Okonkwo', 'Ask Okonkwo', 'Okonkwo'],
    ['J. Okonkwo', 'Ask Okonkwo', 'Okonkwo'],
    ['Ana Garcia-Lopez', 'Ask Lopez', 'Lopez'],
    ['Ana Garcia-Lopez', 'Ask Garcia', 'Garcia'],
    ["Siobhan O'Brien", "Ask O'Brien", "O'Brien"],
    ["Siobhan O'Brien", 'Ask OBrien', 'OBrien'],
    ['Karl Nygård', 'Ask Nygard', 'Nygard'],
    ['Pawel Wojcik', 'Ask Wójcik', 'Wójcik'],
    ['Piet van Dijk', 'Ask Dijk', 'Dijk'],
    // What is around it does not matter.
    ['Mary Okonkwo', '=Okonkwo', 'Okonkwo'],
    ['Mary Okonkwo', '+Okonkwo', 'Okonkwo'],
    ['Mary Okonkwo', '-Okonkwo', 'Okonkwo'],
    ['Mary Okonkwo', '@Okonkwo', 'Okonkwo'],
    ['Mary Okonkwo', '\u{1F44B}Okonkwo\u{1F44B}', 'Okonkwo'],
    ['Mary Okonkwo', 'Called back.\nOkonkwo\nDone', 'Okonkwo'],
  ])('AC-64: a word of "%s" is in %j', (hidden, cell, text) => {
    expect(matchesIn(hidden, cell)).toMatchObject([
      { kind: 'part', text, rows: [3], inHeading: false, canAnswer: true },
    ]);
  });

  test.each([
    ['Mary Okonkwo', 'Maryland'],
    ['Mary Okonkwo', 'Rosemary'],
    ['Mary Okonkwo', 'Okonkwoville'],
    ["Siobhan O'Brien", 'Ask Brien'],
    // Titles, and words that link names.
    ['Dr. Mary Okonkwo', 'Ask the Dr. today'],
    ['Mary Okonkwo Jr.', 'Jr. team'],
    ['Piet van Dijk', 'The van is late'],
    ['Ana de Quimby', 'Rio de Janeiro'],
    ['Omar bin Quimby', 'In the bin'],
    // One ordinary word next to a name.
    ['Mary Okonkwo - Manager', 'Ask the manager'],
    ['Mary Okonkwo', ''],
    ['Mary Okonkwo', '   '],
  ])('AC-64: no word of "%s" is in "%s"', (hidden, cell) => {
    expect(matchesIn(hidden, cell)).toEqual([]);
  });

  test('AC-64: also when the column of names is removed', () => {
    const { matches } = maskText('last_name,other\nOkonkwo,\n,Ask Okonkwo\n', [
      { name: 'last_name', use: 'remove', found: 'name' },
      'other',
    ]);
    expect(kindAndText(matches)).toEqual([['part', 'Okonkwo']]);
  });

  test('AC-64: a column that is less exact is looked at too', () => {
    // The first 3 characters of "Annandale" are the name.
    const { matches } = maskText('last_name,other\nAnn,\n,Annandale\n', [
      mask('last_name', 'name'),
      { name: 'other', use: 'start' },
    ]);
    expect(inShort(matches)).toEqual([['other', 'common', 'Ann', [3], []]]);
  });
});

describe('R12a: which names', () => {
  test.each([
    ['two words', 'Zorba Quimby'],
    ['four words', 'Zorba Ilkka Tove Quimby'],
    // A tenth breaker got such a name into the copy.
    ['a digit next to them', 'Zorba Quimby 2'],
  ])('%s in a masked column that looks like nothing', (_, hidden) => {
    expect(kindAndText(matchesIn(hidden, 'Ask Quimby', ''))).toEqual([
      ['part', 'Quimby'],
    ]);
  });

  test.each([['five words', 'Zorba Ilkka Tove Wim Quimby']])(
    'not with %s',
    (_, hidden) => {
      expect(matchesIn(hidden, 'Ask Quimby', '')).toEqual([]);
    },
  );

  test('one word there is a whole value, and in a column of names a part', () => {
    expect(kindAndText(matchesIn('Quimby', 'Ask Quimby', ''))).toEqual([
      ['whole', 'Quimby'],
    ]);
    expect(kindAndText(matchesIn('Quimby', 'Ask Quimby'))).toEqual([
      ['part', 'Quimby'],
    ]);
  });

  test.each([
    ['mary.okonkwo@example.com', 'Ask Okonkwo', 'part', 'Okonkwo'],
    ['mary.okonkwo@example.com', 'Ask Mary Okonkwo', 'whole', 'Mary Okonkwo'],
    ['m.okonkwo@example.com', 'Ask Okonkwo', 'part', 'Okonkwo'],
    // Four letters, just enough.
    ['b.yang@example.com', 'Ask Yang', 'part', 'Yang'],
    ['Mary Okonkwo', 'Ask Okonkwo', 'part', 'Okonkwo'],
  ])('in a column of emails, %s is in "%s"', (hidden, cell, kind, text) => {
    expect(matchesIn(hidden, cell, 'email')).toMatchObject([
      { kind, text, canAnswer: true },
    ]);
  });

  test('a word of 3 letters in such an email is left alone', () => {
    expect(matchesIn('m.lee@example.com', 'Ask Lee', 'email')).toEqual([]);
  });
});

describe('R12a: a username', () => {
  test.each([
    ['Mary Okonkwo', 'mokonkwo'],
    ['Mary Okonkwo', 'm.okonkwo'],
    ['Mary Okonkwo', 'm_okonkwo'],
    ['Mary Okonkwo', 'okonkwom'],
    ['Mary Okonkwo', 'okonkwo.m'],
    ['Mary Okonkwo', 'maryo'],
    ['Mary Okonkwo', 'MOkonkwo'],
    ['Mary Okonkwo', 'mokonkwo2'],
    ['Mary Okonkwo', 'm.okonkwo1984'],
    ['Mary Okonkwo', 'okonkwo7'],
    ['Okonkwo, Mary', 'mokonkwo'],
    // The first letter of a middle name in between.
    ['Mary Ann Okonkwo', 'maokonkwo'],
    ['Mary Ann Okonkwo', 'mokonkwo'],
    ['Karl Nygård', 'knygard'],
    ["Siobhan O'Brien", 'sobrien'],
    ['Will Carter', 'wcarter'],
    // Four letters, just enough.
    ['Bo Lee', 'blee'],
  ])('AC-66: of "%s" is "%s"', (hidden, username) => {
    for (const cell of [username, `Signed in as ${username} today`]) {
      expect(matchesIn(hidden, cell)).toMatchObject([
        { kind: 'username', text: username, rows: [3], canAnswer: true },
      ]);
    }
  });

  test('AC-66: in the email address of a column that is kept', () => {
    expect(
      matchesIn('Mary Okonkwo', 'Mail mokonkwo@example.com'),
    ).toMatchObject([{ kind: 'username' }]);
  });

  test.each([
    ['quuxz@example.com', 'quuxz'],
    ['zorbaquimby@example.com', 'ZorbaQuimby'],
  ])('AC-66: the part of %s before the "@" is "%s"', (hidden, username) => {
    expect(
      kindAndText(matchesIn(hidden, `Login ${username}`, 'email')),
    ).toEqual([['username', username]]);
  });

  test.each([
    ['Mary Okonkwo', 'mokonkwoski'],
    ['Mary Okonkwo', 'smokonkwo'],
    ['Mary Okonkwo', 'bokonkwo'],
    // Three letters count only as a whole cell, also with a number behind them.
    ['Bo Lee', 'sent to bol'],
    ['Bo Lee', 'sent to lee7'],
    ['info@example.com', 'info', 'email'],
    ['sales@example.com', 'Ask sales', 'email'],
    ['support@example.com', 'Ask support', 'email'],
  ])('AC-66: of "%s" is not "%s"', (hidden, cell, found) => {
    expect(matchesIn(hidden, cell, found)).toEqual([]);
  });
});

describe('R12a: a name in more columns', () => {
  const matchesFor = (first, last, cells, uses = ['mask', 'mask']) =>
    maskText(
      `${first},${last},other\nMary,Okonkwo,\nBo,Yang,\n${cells
        .map((cell) => `,,${inCsv(cell)}\n`)
        .join('')}`,
      [
        { name: first, use: uses[0], found: 'name', why: 'Fine' },
        { name: last, use: uses[1], found: 'name', why: 'Fine' },
        'other',
      ],
    ).matches;

  test.each([
    ['first_name', 'last_name'],
    ['First name', 'Last name'],
    ['given name', 'surname'],
    ['fname', 'lname'],
    ['patient_first', 'patient_last'],
  ])('AC-66: "%s" and "%s" are put together for each row', (first, last) => {
    expect(
      kindAndText(matchesFor(first, last, ['mokonkwo', 'Ask Mary Okonkwo'])),
    ).toEqual([
      ['username', 'mokonkwo'],
      ['whole', 'Mary Okonkwo'],
    ]);
  });

  test('AC-66: not those of two rows', () => {
    // "myang" is of Mary in row 2 and Yang in row 3.
    expect(matchesFor('first_name', 'last_name', ['myang'])).toEqual([]);
  });

  test('columns with other words in their headings do not belong together', () => {
    expect(matchesFor('patient_first', 'doctor_last', ['mokonkwo'])).toEqual(
      [],
    );
  });

  test('a middle name is in between', () => {
    const { matches } = maskText(
      'first_name,middle_name,last_name,other\nMary,Ann,Okonkwo,\n,,,maokonkwo\n',
      [
        ...['first_name', 'middle_name', 'last_name'].map((name) =>
          mask(name, 'name'),
        ),
        'other',
      ],
    );
    expect(kindAndText(matches)).toEqual([['username', 'maokonkwo']]);
  });

  const CELLS = ['Mary called', 'Okonkwo called', 'mokonkwo', 'Mary Okonkwo'];

  test('AC-81: with only the last name hidden, the first name is no match', () => {
    const matches = matchesFor('first_name', 'last_name', CELLS, [
      'keep',
      'mask',
    ]);
    // The cells are in rows 4 to 7.
    expect(inShort(matches)).toEqual([
      ['other', 'part', 'Okonkwo', [5], []],
      ['other', 'username', 'mokonkwo', [6], []],
      ['other', 'whole', 'Mary Okonkwo', [7], []],
    ]);
  });

  test('AC-81: with only the first name hidden, the last name is no match', () => {
    const matches = matchesFor('first_name', 'last_name', CELLS, [
      'mask',
      'keep',
    ]);
    expect(inShort(matches)).toEqual([
      ['other', 'part', 'Mary', [4], []],
      ['other', 'username', 'mokonkwo', [6], []],
      ['other', 'whole', 'Mary Okonkwo', [7], []],
    ]);
  });
});

describe('R12a: the last 4 digits', () => {
  const OTHERS = ['1200', '3310', '8842'];

  test.each([
    ['555-010-6789', 'phone', '6789'],
    ['5555555555554444', 'card', '4444'],
    ['123456789', 'id', '6789'],
    // Five digits in a row at its end, just enough.
    ['AB-12345', 'id', '2345'],
    // A shorter number has zeros in front.
    ['555-010-0042', 'phone', '42'],
    ['555-010-0042', 'phone', '0042'],
  ])('AC-67: of %s as %s is %s', (hidden, found, cell) => {
    expect(
      inShort(matchesOf(hidden, found, [...OTHERS, cell, ...OTHERS])),
    ).toEqual([['other', 'last4', cell, [6], []]]);
  });

  test.each([
    ['half of the filled cells', ['6789', '1200', 'red', 'blue', '', ''], 1],
    ['less than half', ['6789', '1200', 'red', 'blue', 'pink'], 0],
    ['marks in front count too', ['6789', '****1200', 'x3310', 'red'], 1],
    ['so do words', ['6789', 'ending in 1200', 'red', 'blue'], 1],
    ['prices', ['6789', '12.50', '120', '99.95', '15000'], 0],
    ['five digits', ['67890', ...OTHERS], 0],
  ])('AC-67: a column with 4 digits in %s', (_, cells, many) => {
    const matches = matchesOf('555-010-6789', 'phone', cells);
    expect(matches).toHaveLength(many);
    expect(matches.every(({ kind }) => kind === 'last4')).toBe(true);
  });

  test.each([
    'Card ending in 6789',
    'It ends in 6789, I think',
    'The last 4: 6789',
    'Card ****6789 was used',
    'Card xxxx6789 was used',
  ])('AC-67: in a text, "%s" says enough', (cell) => {
    const matches = matchesOf('5555555555556789', 'card', [cell, 'a', 'b']);
    expect(matches).toMatchObject([
      { kind: 'last4', rows: [3], canAnswer: true },
    ]);
    expect(matches[0].text).toContain('6789');
  });

  test.each([
    ['555-010-6789', 'phone', 'Order 6789 is late'],
    ['555-010-6789', 'phone', 'Card ending in 6788'],
    ['555-010-6789', 'phone', '6789 boxes'],
    // Four digits at the end, and digits that aren't at the end.
    ['AB-6789', 'id', 'Badge ending in 6789'],
    ['1236789B', 'id', 'Badge ending in 6789'],
    // Not an ID, a phone number or a card number.
    ['12346789', '', 'Card ending in 6789'],
  ])('AC-67: %s as %s is not in "%s"', (hidden, found, cell) => {
    expect(matchesOf(hidden, found, [cell, 'a', 'b'])).toEqual([]);
  });

  test('AC-67: a column with "Only the year" is left alone', () => {
    const year = { name: 'other', use: 'year' };
    // The copy has 1984 twice, and 2001.
    const cells = ['1984-03-25', '1984-05-06', '2001-07-08'];
    expect(matchesOf('555-010-1984', 'phone', cells, year)).toEqual([]);
  });
});

describe('R12a: a number with text around it', () => {
  test.each([
    ['123456789', 'id', 'id123456789'],
    ['123456789', 'id', 'see ref123456789x'],
    ['123456789', 'id', '123456789x'],
    ['123-45-6789', 'id', 'ssn123456789'],
    ['12345', 'id', 'id12345'],
    ['5550101234', 'phone', 'tel5550101234'],
    ['5555555555554444', 'card', 'card5555555555554444x'],
  ])('AC-68: %s as %s is in "%s"', (hidden, found, cell) => {
    const matches = matchesIn(hidden, cell, found);
    expect(matches).toMatchObject([
      { kind: 'number', value: found, rows: [3] },
    ]);
    expect(matches[0].text).toContain(hidden.replaceAll('-', ''));
  });

  test.each(['#123456789#', '(123456789)', 'id_123456789', '123456789-old'])(
    'AC-68: with signs around it, "%s" is a match of some kind',
    (cell) => {
      expect(matchesIn('123456789', cell, 'id')).toMatchObject([
        { value: 'id', rows: [3] },
      ]);
    },
  );

  test.each([
    ['123456789', 'id', '91234567890'],
    ['123456789', 'id', 'id1234567890'],
    ['123456789', 'id', 'ref9123456789x'],
    ['123456789', 'id', 'id12345678'],
    // Four digits.
    ['1234', 'id', 'id1234'],
  ])('AC-68: %s as %s is not in "%s"', (hidden, found, cell) => {
    expect(matchesIn(hidden, cell, found)).toEqual([]);
  });
});

describe('R12a: what fits more kinds', () => {
  test.each([
    ['Mary Okonkwo', 'name', 'Mary Okonkwo', 'whole'],
    ['Mary Okonkwo', 'name', 'm.okonkwo', 'username'],
    ['mokonkwo@example.com', 'email', 'mokonkwo@example.com', 'whole'],
    ['mary.okonkwo@example.com', 'email', 'mary.okonkwo@example.com', 'whole'],
  ])('of "%s", as %s, "%s" is one match: %s', (hidden, found, cell, kind) => {
    expect(kindAndText(matchesIn(hidden, cell, found))).toEqual([[kind, cell]]);
  });

  test('a hidden number in a column of 4 digits is whole, not its last 4', () => {
    const cells = ['555-010-6789', '1200', '3310', '8842'];
    expect(matchesOf('555-010-6789', 'phone', cells)).toMatchObject([
      { kind: 'whole', value: 'phone' },
    ]);
  });
});

describe("R12a: what can't be a coincidence", () => {
  test.each([
    // The value itself decides, not the column.
    ['mary@example.com', '', 'mary@example.com', 'email', false],
    ['mary@localhost', '', 'mary@localhost', 'email', false],
    ['555-010-1234', '', '555-010-1234', 'phone', false],
    ['555-010-1234', 'id', '555-010-1234', 'phone', false],
    ['5555555555554444', 'id', '5555555555554444', 'card', false],
    // The check digit is wrong, so only a column of cards makes it one.
    ['5555555555554445', 'id', '5555555555554445', 'id', true],
    ['5555555555554445', 'card', '5555555555554445', 'card', false],
    // 13 digits is just enough there.
    ['4222222222223', 'card', '4222222222223', 'card', false],
    // 7 digits in a column of phone numbers is just enough.
    ['5550142', 'phone', '5550142', 'phone', false],
    ['5550142', 'id', '5550142', 'id', true],
    ['Mary Okonkwo', 'name', 'Mary Okonkwo', 'name', true],
    ['12 Main Street', 'address', '12 Main Street', 'address', true],
  ])('AC-71: "%s" as "%s"', (hidden, found, cell, value, canAnswer) => {
    expect(matchesIn(hidden, cell, found)).toMatchObject([
      { kind: 'whole', value, canAnswer },
    ]);
  });

  test.each([
    ['555014', 'phone'],
    ['555555555555', 'card'],
  ])('AC-71: %s has a digit too few for a %s', (hidden, found) => {
    expect(matchesIn(hidden, hidden, found)).toMatchObject([
      { kind: 'whole', canAnswer: true },
    ]);
  });

  test.each([
    ['5550101234', 'phone', 'tel5550101234', false],
    ['5555555555554444', 'card', 'card5555555555554444', false],
    ['123456789', 'id', 'id123456789', true],
  ])(
    'AC-71: also with text around it, %s as %s',
    (hidden, found, cell, can) => {
      expect(matchesIn(hidden, cell, found)).toMatchObject([
        { kind: 'number', canAnswer: can },
      ]);
    },
  );
});

describe('R12a: where a match is', () => {
  test('AC-69: it is there once, as it is written in its first row', () => {
    const cells = ['Okonkwo called', '', 'nothing', 'OKONKWO and okonkwo'];
    // The empty one is in row 4, and has no cells with anything in them.
    expect(inShort(matchesOf('Mary Okonkwo', 'name', cells))).toEqual([
      ['other', 'part', 'Okonkwo', [3, 6], []],
    ]);
  });

  test('AC-69: the rows are those of a spreadsheet, also without headings', () => {
    const columns = [mask('Column 1', 'name'), 'Column 2'];
    const { matches } = maskText(
      'Mary Okonkwo,Okonkwo called\n\nBo Yang,Ask Okonkwo\n',
      columns,
      false,
    );
    expect(inShort(matches)).toEqual([
      ['Column 2', 'part', 'Okonkwo', [1, 3], [1]],
    ]);
  });

  test('AC-69: by column in the order of the plan, then the same row, then the first row', () => {
    const { matches } = maskText(
      [
        'customer_name,city,note',
        'Mary Okonkwo,Yang,Ask Dlamini',
        'Bo Yang,x,Ask Okonkwo',
        'Tove Quimby,Dlamini,Quimby called',
        'Piet Dlamini,x,Quimby called',
      ].join('\n'),
      ['note', mask('customer_name', 'name'), 'city'],
    );
    expect(inShort(matches)).toEqual([
      ['note', 'part', 'Quimby', [4, 5], [4]],
      ['note', 'part', 'Dlamini', [2], []],
      ['note', 'part', 'Okonkwo', [3], []],
      ['city', 'part', 'Yang', [2], []],
      ['city', 'part', 'Dlamini', [4], []],
    ]);
  });

  test('AC-69: the text around it has at most 120 characters', () => {
    const x = 'x'.repeat(300);
    const smile = '\u{1F600}'.repeat(300);
    for (const cell of [
      `${x} Okonkwo ${x}`,
      `${'word '.repeat(100)}Okonkwo${' word'.repeat(100)}`,
      `${smile} Okonkwo ${smile}`,
    ]) {
      const [{ around }] = matchesIn('Mary Okonkwo', cell);
      expect(around).toContain('Okonkwo');
      expect([...around].length).toBeLessThanOrEqual(120);
      expect(around.isWellFormed()).toBe(true);
    }
  });

  test('AC-69: a short text is there whole, and comes from the first row', () => {
    const [{ around }] = matchesOf('Mary Okonkwo', 'name', [
      'Ask Okonkwo first',
      'Okonkwo called',
    ]);
    expect(around).toBe('Ask Okonkwo first');
  });

  test('AC-69: a found text of 200 characters does not make it longer', () => {
    const long = `A${'x'.repeat(199)}`;
    const [{ around }] = matchesIn(long, `See ${long} now`, 'id');
    expect(around.length).toBeLessThanOrEqual(120);
  });

  test('a row counts once in the check, and columns without any have 0', () => {
    const { check } = maskText(
      'customer_name,city,note\nMary Okonkwo,x,\nBo Yang,x,Okonkwo and Yang\n,x,Okonkwo\n',
      [mask('customer_name', 'name'), 'city', 'note'],
    );
    expect(check.hidden).toEqual({ city: 0, note: 2 });
  });
});

describe('R12a: a heading', () => {
  const inHeadings = (line, columns) =>
    maskText(`${line}\nMary Okonkwo,5,x\nWill Carter,6,x\n`, columns);
  const NAMES = mask('customer_name', 'name');

  test.each([
    ['okonkwo_score', 'part'],
    ['Score of Okonkwo', 'part'],
    ['mokonkwo', 'username'],
    ['will_score', 'common'],
  ])('AC-77: "%s" is a match in it: %s', (name, kind) => {
    const { matches, check } = inHeadings(`customer_name,${name},city`, [
      NAMES,
      name,
      'city',
    ]);
    expect(matches).toMatchObject([
      { column: name, kind, rows: [], sameRows: [], inHeading: true },
    ]);
    expect(check.hidden).toEqual({ [name]: 1, city: 0 });
  });

  test('AC-77: also when that column is masked', () => {
    const { matches, check } = inHeadings('customer_name,okonkwo_score,city', [
      NAMES,
      // Without a word of its own, its made-up name would be the heading.
      mask('okonkwo_score', '', { word: 'Score' }),
      'city',
    ]);
    expect(matches).toMatchObject([
      { column: 'okonkwo_score', kind: 'part', inHeading: true },
    ]);
    expect(check.hidden).toEqual({ okonkwo_score: 1, city: 0 });
  });

  test('AC-77: not when it is removed', () => {
    const { matches, check } = inHeadings('customer_name,okonkwo_score,city', [
      NAMES,
      { name: 'okonkwo_score', use: 'remove' },
      'city',
    ]);
    expect(matches).toEqual([]);
    expect(check.hidden).toEqual({ city: 0 });
  });

  test('AC-77: a longer word is no match', () => {
    const { matches } = inHeadings('customer_name,okonkwoville,willow', [
      NAMES,
      'okonkwoville',
      'willow',
    ]);
    expect(matches).toEqual([]);
  });

  test('AC-77: a last name that is the whole heading does not stop the check', () => {
    const { problem, matches } = maskText('last_name,okonkwo\nOkonkwo,5\n', [
      mask('last_name', 'name'),
      'okonkwo',
    ]);
    expect(problem).toBeUndefined();
    expect(matches).toMatchObject([{ kind: 'part', inHeading: true }]);
  });
});

describe('R12a: the id of a match', () => {
  const TEXT = 'last_name,note\nOkonkwo,\nYang,\n,Ask Okonkwo\n';
  const COLUMNS = [mask('last_name', 'name'), 'note'];
  const idOf = (text, columns = COLUMNS) => {
    const { matches } = maskText(text, columns);
    expect(matches).toHaveLength(1);
    return matches[0].id;
  };
  const own = () => idOf(TEXT);

  test('AC-79: is the same after another check', () => {
    expect(own()).toBeTruthy();
    expect(idOf(TEXT)).toBe(own());
    // Also with another made-up name.
    expect(
      idOf(TEXT, [mask('last_name', 'name', { word: 'Client' }), 'note']),
    ).toBe(own());
  });

  test.each([
    ['another text', 'last_name,note\nOkonkwo,\nYang,\n,Ask Yang\n'],
    ['another row', 'last_name,note\nOkonkwo,\nYang,\n,x\n,Ask Okonkwo\n'],
    [
      'a row more',
      'last_name,note\nOkonkwo,\nYang,\n,Ask Okonkwo\n,Ask Okonkwo\n',
    ],
    [
      'the hidden value in the same row',
      'last_name,note\nOkonkwo,\nYang,\nOkonkwo,Ask Okonkwo\n',
    ],
  ])('AC-79: is another one with %s', (_, text) => {
    expect(idOf(text)).not.toBe(own());
  });

  test('AC-79: is another one in another column, or of another kind', () => {
    const inColumn = idOf(TEXT.replace('note', 'remark'), [
      mask('last_name', 'name'),
      'remark',
    ]);
    // One word is whole in a column that looks like nothing.
    const whole = idOf(TEXT.replace('last_name', 'thing'), [
      mask('thing'),
      'note',
    ]);
    expect(inColumn).not.toBe(own());
    expect(whole).not.toBe(own());
  });

  // The mutation tests, which set TOOL, take fewer. More only makes them slow.
  const MANY = process.env.TOOL ? 60 : 5000;
  test('AC-75: with 5,000 matches, each has its own id and row', () => {
    // Four letters for each number, such as "abcd" behind "zq".
    const letters = (number) =>
      [17576, 676, 26, 1]
        .map((size) =>
          String.fromCharCode(97 + (Math.floor(number / size) % 26)),
        )
        .join('');
    const lines = Array.from({ length: MANY }, (_, i) => {
      const name = `zq${letters(i)}`;
      return `${name},Ask ${name}\n`;
    });
    const { matches } = maskText(`last_name,note\n${lines.join('')}`, COLUMNS);
    expect(matches).toHaveLength(MANY);
    expect(new Set(matches.map(({ id }) => id)).size).toBe(MANY);
    expect(matches.at(-1)).toMatchObject({
      rows: [MANY + 1],
      sameRows: [MANY + 1],
    });
  });
});

describe('AC-64 to AC-71: files as people have them', () => {
  test('a staff list', () => {
    const { matches, check } = maskText(
      [
        'badge_number,first_name,last_name,email,username,office,note',
        '48213,Mary,Okonkwo,mary.okonkwo@example.com,mokonkwo,Leeds,Works from home on Fridays',
        '48214,Bo,Yang,bo.yang@example.com,byang2,Boston,Shares a desk with Okonkwo',
        '48215,Will,Carter,will.carter@example.com,carterw,Leeds,Will be back on Monday',
        '48216,Ines,Garcia-Lopez,ines.garcia@example.com,ilopez,Boston,Locker key id48213',
      ].join('\n'),
      [
        mask('badge_number', 'id'),
        mask('first_name', 'name'),
        mask('last_name', 'name'),
        { name: 'email', use: 'remove', found: 'email' },
        'username',
        'office',
        'note',
      ],
    );
    expect(inShort(matches)).toEqual([
      ['username', 'username', 'mokonkwo', [2], [2]],
      ['username', 'username', 'byang2', [3], [3]],
      ['username', 'username', 'carterw', [4], [4]],
      ['username', 'username', 'ilopez', [5], [5]],
      ['note', 'common', 'Will', [4], [4]],
      ['note', 'part', 'Okonkwo', [3], []],
      ['note', 'number', expect.stringContaining('48213'), [5], []],
    ]);
    expect(check.hidden).toEqual({ username: 4, office: 0, note: 3 });
  });

  test('support tickets', () => {
    const { matches } = maskText(
      [
        'ticket,customer_name,phone,pin,message',
        'T-1,Priya Raman,555-010-0142,0142,Called about the bill',
        'T-2,Tom Price,555-010-0187,3310,What is the price of the plan?',
        'T-3,Ada Novak,555-010-0163,8842,Please call 555-010-0142 instead',
        'T-4,Owen Blythe,555-010-0199,163,Same fault as Raman',
      ].join('\n'),
      [
        'ticket',
        mask('customer_name', 'name'),
        mask('phone', 'phone'),
        'pin',
        'message',
      ],
    );
    expect(inShort(matches)).toEqual([
      ['pin', 'last4', '0142', [2], [2]],
      // "163" is "0163" in a column of 4 digits.
      ['pin', 'last4', '163', [5], []],
      ['message', 'common', 'price', [3], [3]],
      ['message', 'whole', '555-010-0142', [4], []],
      ['message', 'part', 'Raman', [5], []],
    ]);
    expect(matches.map(({ canAnswer }) => canAnswer)).toEqual([
      true,
      true,
      true,
      false,
      true,
    ]);
  });

  test('clinic visits', () => {
    const { matches } = maskText(
      [
        'patient_first,patient_last,dob,member_id,clinic,summary',
        'Grace,Adeyemi,1984-03-25,700123456,North,Grace felt better after a week',
        'Tomasz,Wójcik,1990-11-02,700123457,South,Referred by Adeyemi',
        'Hana,Sato,2000-02-29,700123458,North,"DOB 29 February 2000, seen twice"',
        'Luis,Ortega,1975-07-14,700123459,South,File ref700123456x was merged with this one',
        ',,,,North,Wojcik did not come',
      ].join('\n'),
      [
        mask('patient_first', 'name'),
        mask('patient_last', 'name'),
        { name: 'dob', use: 'year', found: 'birth' },
        mask('member_id', 'id'),
        'clinic',
        'summary',
      ],
    );
    expect(inShort(matches)).toEqual([
      ['summary', 'common', 'Grace', [2], [2]],
      ['summary', 'birth', '29 February 2000', [4], [4]],
      ['summary', 'part', 'Adeyemi', [3], []],
      ['summary', 'number', expect.stringContaining('700123456'), [5], []],
      ['summary', 'part', 'Wojcik', [6], []],
    ]);
  });

  test('school records', () => {
    const { matches } = maskText(
      [
        'student_name,guardian_email,student_id,login,house,remark',
        'Olu Bankole,f.bankole@example.com,S-90211,obankole,King,Plays the violin',
        'Rose King,hking@example.com,S-90212,kingr,Rose,Moved from Maryland',
        'Mary Dlamini,info@example.com,S-90213,student4,Rose,Send letters to info',
        'Piet van Dijk,pvandijk@example.com,S-90214,pdijk,King,Left the van at school',
      ].join('\n'),
      [
        mask('student_name', 'name'),
        { name: 'guardian_email', use: 'remove', found: 'email' },
        mask('student_id', 'id'),
        'login',
        'house',
        'remark',
      ],
    );
    expect(inShort(matches)).toEqual([
      ['login', 'username', 'obankole', [2], [2]],
      ['login', 'username', 'kingr', [3], [3]],
      ['login', 'username', 'pdijk', [5], [5]],
      // Rose King is in row 3, where the house is Rose.
      ['house', 'common', 'Rose', [3, 4], [3]],
      ['house', 'common', 'King', [2, 5], []],
    ]);
  });

  test('bank payments', () => {
    const { matches } = maskText(
      [
        'account_holder,card_number,account_number,payment_ref,amount,memo',
        'Femi Adeola,4111111111111111,20045678,FA-1,6789.00,Card ending in 1111',
        'Ingrid Solberg,5555555555554444,20045679,IS-2,1111,Rent for June',
        'June Marsh,4222222222222,20045680,JM-3,250.00,isolberg paid',
        'Karl Østby,6011000990139424,20045681,KO-4,94.24,120045678 is another account',
      ].join('\n'),
      [
        mask('account_holder', 'name'),
        mask('card_number', 'card'),
        mask('account_number', 'id'),
        'payment_ref',
        'amount',
        'memo',
      ],
    );
    // 1111 is also an amount, but only one of the four amounts has 4 digits.
    expect(inShort(matches)).toEqual([
      ['memo', 'last4', expect.stringContaining('1111'), [2], [2]],
      ['memo', 'common', 'June', [3], []],
      ['memo', 'username', 'isolberg', [4], []],
    ]);
  });
});

describe('what the first tests asked about', () => {
  const FULL = { name: 'who', use: 'mask', found: 'name', word: 'Person' };

  test.each([
    ['123-45-6789', 'id', 'last four 6789'],
    ['123-45-6789', 'id', 'ending in 6789'],
    ['555.010.6789', 'phone', 'last 4: 6789'],
  ])('AC-67: the end of %s is found with its dashes', (hidden, found, cell) => {
    const { matches } = maskText(`secret,other\n${hidden},\n,${cell}\n`, [
      { name: 'secret', use: 'mask', found },
      'other',
    ]);
    expect(matches).toMatchObject([{ kind: 'last4', text: '6789' }]);
  });

  test('AC-77: a heading in one word has its two words', () => {
    const { matches } = maskText('who,okonkwoScore\nMary Okonkwo,5\n', [
      FULL,
      'okonkwoScore',
    ]);
    expect(matches).toMatchObject([{ kind: 'part', inHeading: true }]);
  });

  test.each(['id123456789', 'ref 123456789'])(
    'AC-78: a hidden number in the heading "%s" stops the check',
    (heading) => {
      const { problem } = maskText(`secret,${heading}\n123456789,5\n`, [
        { name: 'secret', use: 'mask', found: 'id' },
        heading,
      ]);
      expect(problem).toContain(`The heading "${heading}" has a value in it`);
    },
  );
});

describe('what the reviewer found', () => {
  const WHO = { name: 'who', use: 'mask', found: 'name', word: 'Person' };
  const TEXT = { name: 'notes', use: 'keep' };

  test.each([
    'okonkwo_555-010-1234',
    'okonkwo5550101234',
    'okonkwo-5550101234',
    'mary okonkwo 555-010-1234',
  ])('AC-71: a phone number with a name stuck to it, "%s"', (cell) => {
    const { matches } = maskText(
      `who,phone,notes\nMary Okonkwo,555-010-1234,\n,,${cell}\n`,
      [WHO, { name: 'phone', use: 'remove', found: 'phone' }, TEXT],
    );
    expect(matches).toContainEqual(
      expect.objectContaining({ value: 'phone', canAnswer: false }),
    );
  });

  test('AC-71: a phone number inside a longer ID', () => {
    const { matches } = maskText(
      'id,phone,notes\nAB 5550101234,5550101234,\n,,See AB 5550101234\n',
      [
        { name: 'id', use: 'mask', found: 'id' },
        { name: 'phone', use: 'remove', found: 'phone' },
        TEXT,
      ],
    );
    expect(matches).toContainEqual(
      expect.objectContaining({ value: 'phone', canAnswer: false }),
    );
  });

  test('AC-78: a whole name in one word of a heading stops the check', () => {
    const { problem } = maskText('who,MaryOkonkwoScore\nMary Okonkwo,5\n', [
      WHO,
      'MaryOkonkwoScore',
    ]);
    expect(problem).toContain('The heading "MaryOkonkwoScore" has a value');
  });

  test('AC-68: a number in a column with names is a number', () => {
    const { matches } = maskText(
      'who,notes\n4823917 - Ann Quux,\n5823918,\n,id4823917\n,see 5823918\n',
      [WHO, TEXT],
    );
    expect(matches).toMatchObject([
      { kind: 'number', text: 'id4823917' },
      { kind: 'whole', value: '', text: '5823918' },
    ]);
  });

  test.each([
    ['"Garcia Lopez, Maria"', 'Maria called', 'part'],
    ['"Garcia Lopez, Maria"', 'mgarcia', 'username'],
    ['"Garcia Lopez, Maria Elena"', 'mgarcia', 'username'],
    ['"van Dijk, Pieter"', 'Pieter called', 'part'],
    ['Mary Okonkwo', 'maryokonkwo84', 'username'],
  ])('AC-64 and AC-66: %s is in "%s"', (name, cell, kind) => {
    const { matches } = maskText(`who,notes\n${name},\n,${cell}\n`, [
      WHO,
      TEXT,
    ]);
    expect(matches).toMatchObject([{ kind }]);
  });

  test('AC-73: the same row, also when the row has only a part of the name', () => {
    const { matches } = maskText(
      'who,notes\nOkonkwo,Mary Okonkwo called\nMary Okonkwo,\n',
      [WHO, TEXT],
    );
    expect(matches).toMatchObject([{ kind: 'whole', sameRows: [2] }]);
  });

  // Not in the mutation tests, which set TOOL. They run it again for nearly every
  // change to the code, and each time takes half a minute there. It is about size:
  // the test with 5,000 matches notices a wrong rule.
  test.skipIf(process.env.TOOL)(
    'AC-75: every row can have a match of its own',
    () => {
      const LETTERS = 'bcdfghjklm';
      const nameOf = (index) =>
        `zq${[...String(index).padStart(6, '0')].map((one) => LETTERS[one]).join('')}`;
      const rows = Array.from(
        { length: 75000 },
        (_, index) =>
          `${nameOf(index)},${nameOf(index + 75000)},${nameOf(index)} and ${nameOf(index + 75000)}`,
      );
      const { matches } = maskText(`who,boss,notes\n${rows.join('\n')}\n`, [
        WHO,
        { ...WHO, name: 'boss' },
        TEXT,
      ]);
      expect(matches).toHaveLength(150000);
    },
    30000,
  );

  test('a long hidden text is found inside a longer one', () => {
    const long = 'The visitor called about the parking near the clinic '.repeat(
      6,
    );
    const { matches } = maskText(
      `notes,comment\n${long},\n,So: ${long} and more\n,${long.slice(0, 200)}\n`,
      [{ name: 'notes', use: 'remove', found: 'text' }, 'comment'],
    );
    expect(matches).toMatchObject([{ kind: 'whole', rows: [3] }]);
  });

  // The mutation tests put counters in the code, so a time says nothing there.
  test.skipIf(process.env.TOOL)('long texts do not stop the page', () => {
    const cell = (seed) =>
      Array.from(
        { length: 400 },
        (_, index) => `w${(seed * 7 + index) % 90}`,
      ).join(' ');
    const plan = planOf({}, [
      { name: 'notes', use: 'remove', found: 'text' },
      { name: 'comment', use: 'keep' },
    ]);
    const steps = maskInSteps(plan, {
      names: ['notes', 'comment'],
      rows: Array.from({ length: 200 }, (_, row) => [
        `${row} ${cell(row)}`,
        cell(row + 40),
      ]),
    });
    let slowest = 0;
    let last = performance.now();
    while (!steps.next().done) {
      slowest = Math.max(slowest, performance.now() - last);
      last = performance.now();
    }
    // Before, it was seconds.
    expect(slowest).toBeLessThan(1000);
  });
});
