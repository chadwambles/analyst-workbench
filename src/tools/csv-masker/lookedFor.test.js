import { describe, expect, test } from 'vitest';
import { aroundIn, addGroups, hasFourDigits, matchesIn } from './matches.js';
import { addNames, nameGroups, namesIn, partOfName } from './names.js';
import { placesIn } from './plain.js';
import {
  addValue,
  createHidden,
  hiddenIn,
  runsIn,
  showsOne,
  valueOf,
} from './search.js';

// What is looked for, before anything is found: the whole list, for one hidden value. A
// value that is missing here can get out without a question, and one too many asks too
// much. Each of these once showed a small change in the code that no other test noticed.
// The answers were read next to R12a.

// Without the lists that stay empty.
const shown = (hidden) =>
  Object.fromEntries(
    Object.entries(hidden)
      .map(([name, own]) => {
        if (own instanceof Map) {
          return [name, [...own].map((one) => one.join('=')).sort()];
        }
        return [name, own instanceof Set ? [...own].sort() : own];
      })
      .filter(([, own]) => !Array.isArray(own) || own.length > 0),
  );
const hiddenOf = (heading, found, text) => {
  const hidden = createHidden();
  addValue(hidden, text, { name: heading, found, use: 'mask' });
  return hidden;
};

describe('a hidden value', () => {
  // The heading, what the column looks like, and the value.
  test.each([
    [
      'Owner',
      '',
      'mum: Sunita, dad: Vikram',
      {
        keys: [
          'dadvikram=name',
          'mumsunita=name',
          'mumsunitadadvikram=name',
          'sunitadadvikrammum=name',
          'sunitamum=name',
          'vikramdad=name',
          'vikrammumsunitadad=name',
        ],
        words: ['sunita', 'vikram'],
        longest: 18,
      },
    ],
    [
      'member_id',
      'id',
      'a b;bpatel',
      { keys: ['abbpatel=id', 'bpatel=id'], longest: 8 },
    ],
    [
      'Owner',
      '',
      '123456789012345 6789 0',
      {
        keys: [
          '12345678901234567890=',
          '1234567890123456789=',
          '67890123456789012345=',
        ],
        lasts: ['2345'],
        longest: 20,
      },
    ],
    ['thing', '', 'jwu;bpatel', { keys: ['jwubpatel='], longest: 9 }],
    [
      'dob',
      'birth',
      'Mr Thornbury',
      {
        keys: ['mrthornbury=', 'thornbury=word'],
        words: ['thornbury'],
        longest: 11,
      },
    ],
    [
      'thing',
      '',
      'Okonkwo, Mary 1967-04-26',
      {
        keys: ['maryokonkwo=name', 'okonkwomary19670426=', 'okonkwomary=name'],
        words: ['mary', 'okonkwo'],
        usernames: ['maryo', 'mokonkwo', 'okonkwom', 'omary'],
        longest: 19,
      },
    ],
    [
      'Owner',
      '',
      '12 Main St, Leeds',
      {
        keys: [
          '12mainst=name',
          '12mainstleeds=name',
          'leeds12mainst=name',
          'leedsmainst=name',
          'mainst12=name',
          'mainst=name',
          'mainstleeds12=name',
          'mainstleeds=name',
          'st12main=name',
          'stleedsmain=name',
          'stmain=name',
        ],
        words: ['leeds', 'main', 'st'],
        usernames: [
          'leedsm',
          'leedsmain',
          'leedsmains',
          'leedsms',
          'leedsmst',
          'leedss',
          'lmain',
          'lmainst',
          'lmst',
          'mainl',
          'mains',
          'mainst',
          'mainstl',
          'mleeds',
          'sleeds',
          'sleedsmain',
          'smain',
          'smleeds',
          'stlm',
        ],
        shortNames: ['lst', 'mst', 'stl', 'stm'],
        longest: 13,
      },
    ],
    [
      'member_id',
      'id',
      'a.b@example.com',
      { keys: ['abexamplecom=email'], longest: 12 },
    ],
    [
      'card_number',
      'card',
      '1 212 555 0142 24 7',
      {
        keys: [
          '12125550142247=card',
          '1212555014224=card',
          '12125550142=phone',
          '2125550142247=card',
          '212555014224=phone',
          '2125550142=phone',
          '5550142247=phone',
          '555014224=phone',
        ],
        ends: ['125550142=phone', '550142247=phone', '555014224=phone'],
        tails: [
          '0142247',
          '25550142',
          '5014224',
          '50142247',
          '55014224',
          '5550142',
        ],
        lasts: ['0142', '2247', '4224'],
        longest: 14,
      },
    ],
    [
      'Contact',
      'phone',
      '3782 822463 10005',
      {
        keys: [
          '100053782822463=',
          '10005822463=',
          '378282246310005=card',
          '3782822463=phone',
          '822463100053782=',
          '82246310005=phone',
          '8224633782=',
          '822463=id',
        ],
        ends: ['246310005=phone', '782822463=phone'],
        tails: ['2822463', '46310005', '6310005', '82822463'],
        lasts: ['0005', '2463'],
        numberEnds: [
          '2246310005',
          '246310005',
          '282246310005',
          '378282246310005',
          '46310005',
          '78282246310005',
          '82246310005',
          '8282246310005',
        ],
        longest: 15,
      },
    ],
    [
      'member_id',
      'id',
      '4111 1111 1111 1111 / 4242 4242 4242 4242',
      {
        keys: [
          '1111111111114242=phone',
          '111111111111=phone',
          '1111111142424242=phone',
          '111111114242=phone',
          '1111424242424242=phone',
          '111142424242=phone',
          '41111111111111114242424242424242=phone',
          '4111111111111111=card',
          '411111111111=phone',
          '4242424242424242=card',
          '424242424242=phone',
        ],
        ends: [
          '111111111=phone',
          '111114242=phone',
          '142424242=phone',
          '242424242=phone',
        ],
        tails: [
          '1111111',
          '11111111',
          '11114242',
          '1114242',
          '2424242',
          '42424242',
        ],
        lasts: ['1111', '4242'],
        numberEnds: [
          '242424242',
          '24242424242',
          '2424242424242',
          '242424242424242',
          '42424242',
          '4242424242',
          '424242424242',
          '42424242424242',
          '4242424242424242',
        ],
        longest: 32,
      },
    ],
    [
      'Card last 4',
      'id',
      '1234 ',
      { lasts: ['1234'], shorts: ['1234'], longest: 0 },
    ],
    [
      'thing',
      '',
      'Mary Okonkwo ab1',
      {
        keys: ['maryokonkwo=name', 'maryokonkwoab1=', 'okonkwomary=name'],
        words: ['mary', 'okonkwo'],
        usernames: ['maryo', 'mokonkwo', 'okonkwom', 'omary'],
        longest: 14,
      },
    ],
    [
      'email',
      'email',
      'born 26 Apr 1967 Okonkwo, Mary',
      {
        keys: [
          'born26apr1967okonkwo=',
          'born26apr1967okonkwomary=',
          'maryokonkwo=name',
          'okonkwomary=name',
        ],
        words: ['mary', 'okonkwo'],
        usernames: ['maryo', 'mokonkwo', 'okonkwom', 'omary'],
        longest: 24,
      },
    ],
    ['thing', '', 'a12345', { keys: ['12345=', 'a12345='], longest: 6 }],
    ['thing', '', 'CORP7\\mary', { keys: ['mary='], longest: 4 }],
    [
      'thing',
      '',
      'Mr Thornbury',
      { keys: ['mrthornbury='], words: ['thornbury'], longest: 11 },
    ],
    ['thing', '', '004512345671', { keys: ['4512345671='], longest: 12 }],
    [
      'Owner',
      '',
      'jane_whitcombe84',
      {
        keys: ['janewhitcombe84=name', 'whitcombe84jane=name'],
        words: ['jane', 'whitcombe'],
        usernames: [
          'janew',
          'janewhitcombe',
          'janewhitcombe84',
          'jwhitcombe',
          'whitcombej',
          'wjane',
        ],
        longest: 15,
      },
    ],
    [
      'Owner',
      '',
      'Mary Okonkwo t2027',
      {
        keys: [
          'maryokonkwo=name',
          'maryokonkwot2027=name',
          'okonkwomary=name',
          'okonkwot2027mary=name',
          't2027=id',
          't2027maryokonkwo=name',
        ],
        words: ['mary', 'okonkwo'],
        usernames: ['maryo', 'mokonkwo', 'okonkwom', 'omary'],
        longest: 16,
      },
    ],
    ['Owner', '', 'A12', { keys: ['a12='], longest: 3 }],
    [
      'thing',
      '',
      'XXXX-7014 ',
      { keys: ['xxxx7014='], lasts: ['7014'], longest: 8 },
    ],
    [
      'thing',
      '',
      'others Mary',
      {
        keys: ['maryothers=name', 'othersmary=name'],
        words: ['mary', 'others'],
        usernames: ['maryo', 'mothers', 'omary', 'othersm'],
        longest: 10,
      },
    ],
    [
      'Owner',
      '',
      '+4512345671 ',
      {
        keys: ['12345671=phone', '4512345671=phone'],
        ends: ['512345671=phone'],
        tails: ['12345671', '2345671'],
        lasts: ['5671'],
        longest: 10,
      },
    ],
    [
      'thing',
      '',
      '4823917-Mary',
      {
        keys: ['4823917=', '4823917mary='],
        words: ['mary'],
        usernames: ['mary'],
        longest: 11,
      },
    ],
    [
      'thing',
      '',
      '0045 12345670',
      {
        keys: ['12345670=phone', '4512345670=phone'],
        ends: ['512345670=phone'],
        tails: ['12345670', '2345670'],
        lasts: ['5670'],
        longest: 12,
      },
    ],
    [
      'Owner',
      '',
      'a1st Mary Okonkwo',
      {
        keys: [
          'a1st=id',
          'a1stmaryokonkwo=name',
          'maryokonkwo=name',
          'maryokonkwoa1st=name',
          'okonkwoa1stmary=name',
          'okonkwomary=name',
        ],
        words: ['mary', 'okonkwo'],
        usernames: ['maryo', 'mokonkwo', 'okonkwom', 'omary'],
        longest: 15,
      },
    ],
    [
      'thing',
      '',
      'jane_whitcombe84 ',
      {
        keys: ['janewhitcombe84='],
        words: ['jane', 'whitcombe'],
        usernames: [
          'janew',
          'janewhitcombe',
          'janewhitcombe84',
          'jwhitcombe',
          'whitcombej',
          'wjane',
        ],
        longest: 15,
      },
    ],
    [
      'Owner',
      '',
      'Mary Okonkwo 21st22',
      {
        keys: [
          '21st22=id',
          '21st22maryokonkwo=name',
          'maryokonkwo21st22=name',
          'maryokonkwo=name',
          'okonkwo21st22mary=name',
          'okonkwomary=name',
        ],
        words: ['mary', 'okonkwo'],
        usernames: ['maryo', 'mokonkwo', 'okonkwom', 'omary'],
        longest: 17,
      },
    ],
    [
      'phone',
      'phone',
      '4111111111111111',
      {
        keys: ['4111111111111111=card'],
        ends: ['111111111=phone'],
        tails: ['1111111', '11111111'],
        lasts: ['1111'],
        numberEnds: [
          '11111111',
          '111111111',
          '1111111111',
          '11111111111',
          '111111111111',
          '1111111111111',
          '11111111111111',
          '111111111111111',
          '4111111111111111',
        ],
        longest: 16,
      },
    ],
    [
      'phone',
      'phone',
      '796-78-7442 12/27',
      {
        keys: ['7967874421227=phone', '79678744212=phone', '796787442=phone'],
        ends: ['678744212=phone', '796787442=phone', '874421227=phone'],
        tails: [
          '4421227',
          '6787442',
          '74421227',
          '78744212',
          '8744212',
          '96787442',
        ],
        lasts: ['1227', '7442'],
        longest: 13,
      },
    ],
    [
      'thing',
      '',
      'x 4539 1104 3090 9134 y',
      {
        keys: [
          '110430909134=phone',
          '4539110430909134=card',
          '453911043090=phone',
          'x4539110430909134y=phone',
        ],
        ends: ['430909134=phone', '911043090=phone'],
        tails: ['0909134', '1043090', '11043090', '30909134'],
        lasts: ['3090', '9134'],
        longest: 18,
      },
    ],
    [
      'thing',
      '',
      '12 Elm St. Mary Okonkwo',
      { keys: ['12elmstmaryokonkwo='], longest: 18 },
    ],
    [
      'member_id',
      'id',
      '12 34 56 78 90 12 34 56 78 90',
      {
        keys: [
          '12345678901234567890=phone',
          '123456789012345678=phone',
          '1234567890123456=phone',
          '12345678901234=phone',
          '123456789012=phone',
          '1234567890=phone',
          '34567890123456=card',
          '345678901234=phone',
          '3456789012=phone',
          '5678901234567890=phone',
          '56789012345678=phone',
          '567890123456=phone',
          '5678901234=phone',
          '78901234567890=phone',
          '789012345678=phone',
          '7890123456=phone',
          '901234567890=phone',
          '9012345678=phone',
        ],
        ends: [
          '012345678=phone',
          '234567890=phone',
          '456789012=phone',
          '678901234=phone',
          '890123456=phone',
        ],
        tails: [
          '0123456',
          '12345678',
          '2345678',
          '34567890',
          '4567890',
          '56789012',
          '6789012',
          '78901234',
          '8901234',
          '90123456',
        ],
        lasts: ['1234', '3456', '5678', '7890', '9012'],
        numberEnds: [
          '01234567890',
          '1234567890',
          '12345678901234567890',
          '234567890',
          '2345678901234567890',
          '34567890',
          '345678901234567890',
          '45678901234567890',
          '5678901234567890',
          '678901234567890',
          '78901234567890',
          '8901234567890',
          '901234567890',
        ],
        longest: 20,
      },
    ],
    [
      'Owner',
      '',
      'mail mary.okonkwo@example.com or 4823917',
      {
        keys: [
          '4823917=',
          '4823917mailmaryokonkwoexamplecomor=name',
          '4823917mailor=name',
          '4823917or=name',
          'commaryokonkwoexample=name',
          'mailmaryokonkwoexamplecomor4823917=email',
          'mailor4823917=name',
          'maryokonkwo=name',
          'maryokonkwoexamplecom=email',
          'maryokonkwoexamplecomor4823917mail=name',
          'okonkwoexamplecommary=name',
          'okonkwomary=name',
          'or4823917=name',
          'or4823917mail=name',
        ],
        words: ['mail', 'mary', 'okonkwo', 'or'],
        usernames: ['maryo', 'maryokonkwo', 'mokonkwo', 'okonkwom', 'omary'],
        lasts: ['3917'],
        longest: 34,
      },
    ],
    [
      'thing',
      '',
      'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
      {
        keys: ['xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx='],
        longest: 60,
      },
    ],
  ])('%s (%s): %s', (heading, found, text, expected) => {
    expect(shown(hiddenOf(heading, found, text))).toEqual(expected);
  });

  test('is found in another text', () => {
    expect(showsOne('home', hiddenOf('email', 'email', '@home'))).toBe(true);
  });

  test.each([
    ['a@b', '', 'email'],
    ['a b@c.example d', '', 'email'],
  ])('%s in a column of "%s" is: %s', (text, found, expected) => {
    expect(valueOf(text, found)).toBe(expected);
  });
});

describe('the names in a cell', () => {
  test.each([
    [
      'Okonkwo /Mary x',
      [[['okonkwo'], ['x']], [['okonkwo']], [['mary'], ['x']]],
    ],
    ['x-12345-Mary', [[['mary']], [['mary'], ['x']]]],
    ['a b@c.example d', []],
    [
      'https://example.com/u/4823917',
      [[['https']], [['example'], ['com']], [['u']]],
    ],
    ['[Mimi Pell]', [[['mimi'], ['pell']]]],
    ['jwhitcombe / 4823917', [[['jwhitcombe']], [['jwhitcombe']]]],
  ])('%s', (text, expected) => {
    expect(namesIn(text)).toEqual(expected);
  });

  // Also with parts of one letter, which come first in many usernames.
  test.each([
    [[['st']], { words: ['st'] }],
    [
      [['al'], ['b', 'wu'], ['b']],
      {
        words: ['al', 'bwu', 'wu'],
        usernames: [
          'abwu',
          'abwub',
          'albb',
          'albw',
          'albwu',
          'albwub',
          'awub',
          'balbwu',
          'bbal',
          'bbwu',
          'bwal',
          'bwua',
          'bwub',
          'bwuba',
          'wuba',
        ],
        shortNames: [
          'abb',
          'alb',
          'alw',
          'awu',
          'bab',
          'bal',
          'bbw',
          'bwb',
          'bwu',
          'wal',
          'wua',
          'wub',
        ],
      },
    ],
    [
      [['de'], ['b', 'wu']],
      { words: ['bwu', 'debwu', 'wu'], usernames: ['bwud', 'dbwu'] },
    ],
    [
      [['de'], ['b'], ['x']],
      {
        words: ['deb'],
        usernames: ['debx', 'xdeb'],
        shortNames: ['dbx', 'xdb'],
      },
    ],
  ])('the usernames of %j', (units, expected) => {
    const { words, usernames, shortNames, joined } = createHidden();
    const own = { words, usernames, shortNames, joined };
    addNames(units, own);
    expect(shown(own)).toEqual(expected);
  });

  test.each([
    ['fname', { part: 'first', rest: '' }],
    ['fnamex', null],
  ])('the heading "%s" says which part it is', (heading, expected) => {
    expect(partOfName(heading)).toEqual(expected);
  });

  test('more columns with a first name, and one with a whole name', () => {
    const columns = [
      'Name',
      'FirstName',
      'First name',
      'name first',
      '(first) name',
      'Forename(s)',
    ].map((name) => ({ name, isHidden: true }));
    expect(
      nameGroups(columns).map((group) => group.map(({ name }) => name)),
    ).toEqual([
      ['FirstName', 'Name'],
      ['First name', 'Name'],
      ['name first', 'Name'],
      ['(first) name', 'Name'],
      ['First name', 'Name'],
      ['name first', 'Name'],
      ['(first) name', 'Name'],
    ]);
  });
});

describe('the words of a text', () => {
  test('with their place', () => {
    expect(placesIn('0045 12345671')).toEqual([
      { word: '0045', from: 0, to: 4 },
      { word: '12345671', from: 5, to: 13 },
    ]);
  });

  // [from, to] of each run of words.
  test.each([
    [
      ['xxxxxxxxxxxxxxxxxxxxxxxxxxxxxx', 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxx', 'y'],
      5,
      [
        [0, 0],
        [1, 1],
        [2, 2],
      ],
    ],
    [
      ['xxxxxxxxxxxxxxxxxxxxxxxxxxxxxx', 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxx', 'y'],
      40,
      [
        [0, 0],
        [0, 1],
        [1, 1],
        [1, 2],
        [2, 2],
      ],
    ],
  ])(
    'the runs of %j, when the longest hidden value has %i letters',
    (words, longest, expected) => {
      const runs = [...runsIn(words, { longest, starts: new Set() })];
      expect(runs.map(({ from, to }) => [from, to])).toEqual(expected);
    },
  );

  test.each([
    [[], false],
    [['1234', ' ', ' '], true],
  ])('mostly 4 digits: %j', (cells, expected) => {
    expect(hasFourDigits(cells)).toBe(expected);
  });

  test('the text around a match never has half of an emoji', () => {
    const face = '\u{1f600}';
    expect(aroundIn(face.repeat(61), 1, 118)).toBe(`...${face.repeat(56)}...`);
  });
});

// R12: it works a bit at a time, so the page keeps answering.
describe('how often the page gets its turn', () => {
  const turnsOf = (steps) => {
    let turns = 0;
    for (;;) {
      const { done, value } = steps.next();
      if (done) return [turns, value];
      turns += 1;
    }
  };
  function count(uses, found, cells, many, others) {
    const columns = uses.map((use, place) => ({
      name: `c${place}`,
      place,
      use,
      found: found[place],
    }));
    const rows = Array.from({ length: many }, (_, row) =>
      cells.map((cell) => cell.replace('#', String(row % others))),
    );
    const textsOf = ({ place }) => rows.map((row) => row[place]);
    const [search, hidden] = turnsOf(hiddenIn(columns, textsOf, () => false));
    const [names] = turnsOf(addGroups(hidden, columns, rows));
    const numbers = rows.map((_, row) => row + 2);
    const [matches] = turnsOf(
      matchesIn({ columns, rows, numbers, hidden, textsOf }),
    );
    return { search, names, matches };
  }
  test.each([
    [
      ['mask', 'keep'],
      ['id', ''],
      ['48239#', '48239#'],
      2500,
      700,
      { search: 0, names: 0, matches: 8 },
    ],
    [
      ['mask'],
      ['name'],
      ['Mary Pell'],
      5000,
      5000,
      { search: 1, names: 0, matches: 0 },
    ],
    [
      ['mask', 'keep'],
      ['name', ''],
      ['Pell#', 'x'],
      1000,
      1000,
      { search: 0, names: 0, matches: 1 },
    ],
  ])(
    '%j that look like %j, with %j: %i rows, %i different',
    (uses, found, cells, many, others, expected) => {
      expect(count(uses, found, cells, many, others)).toEqual(expected);
    },
  );
});
