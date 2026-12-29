import process from 'node:process';
import { describe, expect, test } from 'vitest';
import { acrossBrackets } from './names.js';
import { maskText } from './testPlan.js';

// What the review of the tables in asked.test.js and lookedFor.test.js found: hidden
// values that R12a names, and that weren't looked for.

const inCsv = (text) => `"${text.replaceAll('"', '""')}"`;
function asked(heading, found, hidden, cell) {
  const { matches, problem } = maskText(
    // Many short cells, because one long one alone is text that people typed.
    `${inCsv(heading)},Other\n${inCsv(hidden)},\n,${inCsv(cell)}\n${'Bo Yang,\n'.repeat(found ? 0 : 20)}`,
    [{ name: heading, use: 'mask', found, word: 'Zz' }, 'Other'],
  );
  expect(problem).toBeUndefined();
  return matches.map(({ kind, text }) => `${kind}: ${text}`);
}

describe('more people in a cell, with something in brackets behind each', () => {
  const LINES =
    'Tove Quimby (VIP)\nIlkka Pell (VIP)\nZorba Arden (VIP)\nRavi Garrick (VIP)';
  test.each([
    ['thing', '', LINES],
    ['thing', '', LINES.replaceAll('\n', ' ')],
    ['email', 'email', LINES.replaceAll('(VIP)', '<t@example.com>')],
    ['Owner', 'name', LINES],
    ['Owner', 'name', LINES.replaceAll('\n', ' ')],
  ])('%s (%s): %j', (heading, found, hidden) => {
    for (const login of ['tquimby', 'ipell', 'zarden', 'rgarrick']) {
      expect(asked(heading, found, hidden, login)).toEqual([
        `username: ${login}`,
      ]);
    }
    for (const last of ['Quimby', 'Pell', 'Arden', 'Garrick']) {
      expect(asked(heading, found, hidden, `${last} rang`)).toEqual([
        `part: ${last}`,
      ]);
    }
  });

  test.each([
    'Okonkwo, Mary (mother)\nPell, Ann (aunt)',
    'Okonkwo, Mary (mother) Pell, Ann (aunt)',
  ])('%j', (hidden) => {
    for (const login of ['mokonkwo', 'apell']) {
      expect(asked('Owner', 'name', hidden, login)).toEqual([
        `username: ${login}`,
      ]);
    }
  });
});

test.each(['Mary (Mimi) Okonkwo', 'Mary [Mimi] Okonkwo', 'Mary <x> Okonkwo'])(
  'the whole name of %s with a number behind it',
  (hidden) => {
    expect(asked('Owner', 'name', hidden, 'maryokonkwo84')).toEqual([
      'username: maryokonkwo84',
    ]);
  },
);

test('a whole name next to a phone number, with a number behind it', () => {
  expect(
    asked('phone', 'phone', 'Raj Patel, 212-555-0143', 'rajpatel84'),
  ).toEqual(['username: rajpatel84']);
});

test.each(['212-555-0142x204x', '212-555-0142ext204b', '2125550142x204x'])(
  'a whole phone number with an extension and a letter behind it: %s',
  (cell) => {
    for (const hidden of ['212-555-0142x204', '212-555-0142']) {
      const { matches } = maskText(`member_id,Other\n${hidden},\n,${cell}\n`, [
        { name: 'member_id', use: 'mask', found: 'id', word: 'Zz' },
        'Other',
      ]);
      expect(matches).toMatchObject([{ canAnswer: false }]);
    }
  },
);

describe('a name next to a date, in a column of email addresses', () => {
  const hidden = 'born 26 Apr 1967 Okonkwo, Mary';
  test.each([
    ['Okonkwo rang', ['part: Okonkwo']],
    ['mokonkwo', ['username: mokonkwo']],
    ['born in April', []],
  ])('%s', (cell, expected) => {
    expect(asked('email', 'email', hidden, cell)).toEqual(expected);
  });
});

test('the digits of an ID under a heading for people', () => {
  expect(asked('Contact', 'phone', 'AB-778899', '778899')).toEqual([
    'whole: 778899',
  ]);
  expect(asked('Owner', 'name', 'Mary Okonkwo AB-778899', '778899')).toEqual([
    'whole: 778899',
  ]);
});

test('each login in a cell counts, also when another part has a space', () => {
  expect(asked('member_id', 'id', 'a b;bpatel', 'bpatel')).toEqual([
    'whole: bpatel',
  ]);
});

test.each([
  ['phone', 'phone', '796-78-7442 12/27', '7442'],
  ['card_number', 'card', '1 212 555 0142 24 7', '0142'],
  ['card_number', 'card', '4111 1111 1111 1111 12/27', '1111'],
])('%s (%s): the last 4 digits of "%s"', (heading, found, hidden, last) => {
  expect(asked(heading, found, hidden, `ending in ${last}`)).toEqual([
    `last4: ${last}`,
  ]);
});
test('an expiry date is no last 4 digits', () => {
  expect(
    asked('Card', 'card', '4111 1111 1111 1111 12/27', 'ending in 1227'),
  ).toEqual([]);
});

test.each([
  ['Okonkwo, Mary, Tove', 'Tove'],
  ['Mr Thornbury', 'Thornbury'],
  ['Mr Thornbury 3/25/1984', 'Thornbury'],
])('one word of a name under "dob": %s', (hidden, word) => {
  expect(asked('dob', 'birth', hidden, `${word} rang`)).toEqual([
    `part: ${word}`,
  ]);
});

test('AC-81: a kept part of a name is not asked about by itself', () => {
  const ask = (text, columns) =>
    maskText(text, columns).matches.map(({ text }) => text);
  const middle = { name: 'mname', use: 'mask', found: 'name', word: 'Zz' };
  expect(
    ask('first-name,mname,x\nAna Maria,T.,\n,,anamariat\n', [
      'first-name',
      middle,
      'x',
    ]),
  ).toEqual(['anamariat']);
  expect(
    ask('last name,mname,x\nQuimby,C,\n,,Quimby\n', ['last name', middle, 'x']),
  ).toEqual([]);
});

test('the website of a hidden address without a mailbox', () => {
  expect(asked('Ref', 'id', '+shop@example.com', 'example com')).toEqual([]);
});

test('AC-81: a kept last name next to an empty first name that is hidden', () => {
  const { matches } = maskText('first_name,last_name\n,Quimby\n ,Pell\n', [
    { name: 'first_name', use: 'mask', found: 'name', word: 'Zz' },
    'last_name',
  ]);
  expect(matches).toEqual([]);
});

describe('the smallest that counts', () => {
  test('a phone number of 9 digits, without its first one', () => {
    expect(asked('phone', 'phone', '912 345 678', '12 345 678')).toEqual([
      'tail: 12 345 678',
    ]);
  });
  test('a card number of 19 digits with an expiry date', () => {
    const card = '4111 1111 1111 1111 110';
    expect(asked('thing', '', `${card} 12/27`, `my ${card}`)).toEqual([
      `whole: ${card}`,
    ]);
  });
});

// What the second reading found: names that the first repair lost again.
describe('something in brackets in the middle of a name, and more in the cell', () => {
  test.each([
    ['phone', 'phone', 'Mary (Mimi) Okonkwo 212-555-0143'],
    ['thing', '', 'Mary (Mimi) Okonkwo 4823917'],
    ['Owner', 'name', 'Mary (Mimi) Okonkwo 4823917'],
    ['Owner', 'name', 'Mary (Mimi) Okonkwo; Tove Quimby'],
    ['Owner', 'name', 'Tove Quimby, Mary (Mimi) Okonkwo'],
    ['email', 'email', 'Mary (Mimi) Okonkwo <mo@example.com>'],
  ])('%s (%s): %s', (heading, found, hidden) => {
    expect(asked(heading, found, hidden, 'mokonkwo')).toEqual([
      'username: mokonkwo',
    ]);
    expect(asked(heading, found, hidden, 'Okonkwo rang')).toEqual([
      'part: Okonkwo',
    ]);
  });

  test('two words on each side', () => {
    const hidden = 'Juan Carlos (JC) Garrick Quimby';
    expect(asked('Owner', 'name', hidden, 'jgarrick')).toEqual([
      'username: jgarrick',
    ]);
  });
});

test.each(['mary okonkwo (ext 12) <mo@example.com>', 'mary okonkwo 12'])(
  'small letters and a number in a column of email addresses: %s',
  (hidden) => {
    expect(asked('email', 'email', hidden, 'mokonkwo')).toEqual([
      'username: mokonkwo',
    ]);
  },
);
test('a last name that is a word of an address, among email addresses', () => {
  const hidden = 'Tove Lane (ext 12) <tl@example.com>';
  expect(asked('email', 'email', hidden, 'tlane')).toEqual(['username: tlane']);
  expect(asked('email', 'email', hidden, 'Tove rang')).toEqual(['part: Tove']);
});

test.each([
  ['member_id', 'id', 'Raj Patel, 4823917'],
  ['Address', 'address', 'Raj Patel, 12 Elm Street'],
])(
  'a whole name with a number behind it, under %s (%s)',
  (heading, found, hidden) => {
    expect(asked(heading, found, hidden, 'rajpatel84')).toEqual([
      'username: rajpatel84',
    ]);
  },
);

test.each([
  ['4111 1111 1111 1111, 212 555 0142', '0142'],
  ['4111 1111 1111 1111 12/27, 212 555 0142', '0142'],
  ['4111 1111 1111 1111, 212 555 0142', '1111'],
])('more numbers under "Card number": %s', (hidden, last) => {
  expect(asked('card_number', 'card', hidden, `ending in ${last}`)).toEqual([
    `last4: ${last}`,
  ]);
});
test('an expiry date under "Card last 4"', () => {
  const hidden = '4111 1111 1111 1111 12/27';
  expect(asked('Card last 4', 'id', hidden, 'x1227')).toEqual([]);
  expect(asked('Card last 4', 'id', hidden, 'x1111')).toEqual(['last4: 1111']);
});

test.each([
  ['Raj Patel; manager', 'Manager'],
  ['on call; family', 'the family'],
  ['a b;unassigned', 'unassigned'],
])("an ordinary word among IDs isn't looked for: %s", (hidden, cell) => {
  expect(asked('member_id', 'id', hidden, cell)).toEqual([]);
});
test('"TBD" next to a name under a birth date heading', () => {
  expect(asked('dob', 'birth', 'Okonkwo, Mary, TBD', 'TBD')).toEqual([]);
});

test.skipIf(process.env.TOOL)('cells with many spaces take no time', () => {
  const start = performance.now();
  const spaces = ' '.repeat(100_000);
  asked('email', 'email', `Room 2${spaces}Okonkwo <m@example.com>`, 'x');
  asked('dob', 'birth', `Mary${spaces}Okonkwo 3/25/1984`, 'x');
  asked('Owner', 'name', `Mary${spaces}(Mimi)${spaces}Okonkwo 2`, 'x');
  expect(performance.now() - start).toBeLessThan(1500);
});
test('two names with many spaces between them are two', () => {
  const hidden = 'Mary Okonkwo      Raj Patel';
  expect(asked('Owner', 'name', hidden, 'rpatel')).toEqual([
    'username: rpatel',
  ]);
});

describe('which names have something in brackets in the middle', () => {
  test.each([
    ['Mary (Mimi) Okonkwo', ['Mary Okonkwo']],
    ['Mary Okonkwo (Mimi)', []],
    ['Mary (Mimi) <mo@example.com> [VIP] Okonkwo', ['Mary Okonkwo']],
    ['Ann Lee (VIP) Bo Yang (VIP) Raj Patel', []],
    ['Mary (a) Okonkwo Quimby (b) Tove Pell', ['Mary Okonkwo Quimby']],
    ['Tove Pell (a) Okonkwo Quimby (b) Mary', ['Okonkwo Quimby Mary']],
    // Nobody can tell whose name "Quimby" is.
    [
      'Ann Lee (a) Quimby (b) Tove Pell',
      ['Ann Lee Quimby', 'Quimby Tove Pell'],
    ],
    ['Okonkwo, Mary (a) Pell, Ann (b)', []],
    ['Okonkwo, Mary (a) Pell', ['Mary Pell']],
    ['Okonkwo, Mary (a) Pell; Bo Yang', ['Mary Pell']],
    ['Mary (a) Okonkwo, Ann', ['Mary Okonkwo']],
    ['Raj Patel; Mary (a) Okonkwo, Ann', ['Mary Okonkwo']],
    ['Mary (a) 4823917 Okonkwo', []],
    ['Mary 4823917 (a) Okonkwo', []],
    ['Mary (a)\nOkonkwo', []],
  ])('%j', (text, expected) => {
    expect(acrossBrackets(text)).toEqual(expected);
  });
});

test.each([
  ['Mary Okonkwo AB-778-899', '778899'],
  ['Mary Okonkwo AB-77-889', '77889'],
])('the digits of an ID in groups: %s', (hidden, digits) => {
  expect(asked('Owner', 'name', hidden, digits)).toEqual([`whole: ${digits}`]);
});
test('one word next to a birth date, and one behind a comma elsewhere', () => {
  expect(asked('dob', 'birth', 'Thornbury 3/25/1984', 'Thornbury')).toEqual([]);
  expect(asked('thing', '', 'Okonkwo, Mary, Leeds 4823917', 'Leeds')).toEqual(
    [],
  );
});

test('a last name that is a word next to dates, with a phone number', () => {
  const hidden = 'May Born 212-555-0143';
  expect(asked('phone', 'phone', hidden, 'mborn')).toEqual(['username: mborn']);
});

test('spaces around a new line still keep two people apart', () => {
  const hidden = 'Mary (Mimi)    \n    Okonkwo';
  expect(asked('Owner', 'name', hidden, 'mokonkwo')).toEqual([]);
});

test('the mailbox behind a label, without what is added to it', () => {
  expect(
    asked('email', 'email', 'Raj: ravi+work@example.com', 'ravi@example.com'),
  ).toEqual(['whole: ravi@example.com']);
});
