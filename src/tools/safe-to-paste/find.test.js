import { describe, expect, test } from 'vitest';
import { findAll } from './find.js';

const seen = (text, words = []) =>
  findAll(text, words).map(({ kind, from, to, isSure }) => [
    kind,
    text.slice(from, to),
    isSure,
  ]);
const ofKind = (text, kind, words) =>
  seen(text, words).filter(([one]) => one === kind);

describe('AC-7, AC-8: the forms of R8', () => {
  test('are found with the rest', () => {
    expect(seen('Ask name@example.com at 10.20.30.40')).toEqual([
      ['email', 'name@example.com', true],
      ['ip', '10.20.30.40', true],
    ]);
  });

  test('a wrong check digit says why it is a suggestion', () => {
    const [found, ...others] = findAll('Paid with 4111 1111 1111 1112', []);
    expect(others).toEqual([]);
    expect(found).toMatchObject({
      kind: 'card',
      isSure: false,
      why: 'Looks like a card number, but the check digit is wrong.',
    });
  });

  test('the start of a key says why it is a suggestion', () => {
    const [found, ...others] = findAll(`Use sk_${'live_'}a1B2c3 for it`, []);
    expect(others).toEqual([]);
    expect(found).toMatchObject({
      kind: 'key',
      isSure: false,
      why: 'Looks like the start of a key.',
    });
  });
});

describe('AC-9: a name is suggested', () => {
  test.each([
    ['after a title', 'We saw Dr. Okafor today', 'Okafor'],
    ['after Mrs.', 'We saw Mrs. Lindqvist today', 'Lindqvist'],
    [
      'of two words after a title',
      'We saw Dr. Ngozi Okafor today',
      'Ngozi Okafor',
    ],
    ['after Dear', 'Dear Annika,', 'Annika'],
    ['after Hi', 'Hi Tomasz,', 'Tomasz'],
    [
      'of four words',
      'Dear Anna Maria Lopez Garcia,',
      'Anna Maria Lopez Garcia',
    ],
    ['after Regards', 'Regards,\nHelena Brandt', 'Helena Brandt'],
    ['after From', 'From: Annika Berg', 'Annika Berg'],
    ['with a known first name', 'We told Maria Lopez about it', 'Maria Lopez'],
    [
      'with a word that is a first name too',
      'We told Grace Hopper about it',
      'Grace Hopper',
    ],
    ['after a greeting, also when it is a word', 'Dear Will,', 'Will'],
    ['in a path of Windows', 'See C:\\Users\\mlopez\\notes', 'mlopez'],
    ['in a path of a Mac', 'See /Users/mlopez/notes', 'mlopez'],
    ['in a path of Linux', 'See /home/mlopez/notes', 'mlopez'],
  ])('%s', (_, text, value) => {
    expect(seen(text)).toEqual([['name', value, false]]);
  });

  test('that is the name in an email address too', () => {
    const text =
      'zorblat.quennik@example.com, so we told Zorblat Quennik about it';
    expect(seen(text)).toEqual([
      ['email', 'zorblat.quennik@example.com', true],
      ['name', 'Zorblat Quennik', false],
    ]);
  });
});

describe('R9: what is not suggested as a name', () => {
  test.each([
    'Dear team,',
    'Dear Team,',
    'Hi all,',
    'Hi All,',
    'Hi everyone,',
    'Hi there,',
    'Dear customer,',
    'Dear Customer,',
    'Dear Sir,',
    'Dear Madam,',
    'Dear Support,',
    'Dear Sales,',
    'Dear Colleagues,',
    'Hi Monday,',
    'Hi March,',
    'Will it work?',
    'Mark the box.',
    'May is cold.',
    'Grace is a word.',
    'Ask @maria about it',
  ])('%j', (text) => {
    expect(seen(text)).toEqual([]);
  });
});

describe('AC-9: a company is suggested', () => {
  // Whether Ltd and the like are part of it is not in the spec.
  test.each([
    'Blue Harbor Ltd',
    'Northwind Traders Inc',
    'Tailspin LLC',
    'Contoso GmbH',
    'Fabrikam B.V.',
    'Adatum S.A.',
    'Litware Corp',
    'Wingtip plc',
  ])('%s', (company) => {
    const found = seen(`we work with ${company} today`);
    expect(found).toHaveLength(1);
    const [[kind, value, isSure]] = found;
    expect([kind, isSure]).toEqual(['company', false]);
    expect(company.startsWith(value)).toBe(true);
    expect(value).toContain(company.split(' ').slice(0, -1).join(' '));
  });
});

describe('AC-9: a street is suggested', () => {
  test.each([
    '12 Main Street',
    '221 Baker Street',
    '45 Oak Avenue',
    '7 Elm Road',
  ])('%s', (street) => {
    expect(seen(`they moved to ${street} last year`)).toEqual([
      ['street', street, false],
    ]);
  });

  test('not without a number', () => {
    expect(ofKind('they like street art', 'street')).toEqual([]);
  });
});

describe('AC-9: a date of birth is suggested', () => {
  test.each([
    ['born 14 March 1985', '14 March 1985'],
    ['born 29 February 1988', '29 February 1988'],
    ['DOB: 03/14/1985', '03/14/1985'],
    ['date of birth: 1985-03-14', '1985-03-14'],
    ['Birthday: March 14, 1985', 'March 14, 1985'],
  ])('%j', (text, value) => {
    expect(seen(text)).toEqual([['birth', value, false]]);
  });

  test.each(['We meet on 14 March 2027.', 'It is due 2027-03-14.'])(
    'another date is not: %j',
    (text) => {
      expect(seen(text)).toEqual([]);
    },
  );
});

describe('AC-9: a number of a customer or a case is suggested', () => {
  test.each([
    ['customer 48213', '48213'],
    ['client C5512', 'C5512'],
    ['patient 55012', '55012'],
    ['employee E20411', 'E20411'],
    ['policy P88213', 'P88213'],
    ['invoice 2031447', '2031447'],
    ['order 20394857', '20394857'],
    ['case 20931', '20931'],
    ['ticket A12345', 'A12345'],
    ['claim 77120', '77120'],
    // A letter and 3 digits, the least there can be
    ['case A123', 'A123'],
  ])('%j', (text, value) => {
    expect(seen(`it is ${text} again`)).toEqual([['number', value, false]]);
  });

  test.each([
    'customer 4821',
    'case 4821',
    'order 4821',
    'case A12',
    'order 7',
  ])('not when it is too short: %j', (text) => {
    expect(seen(`it is ${text} again`)).toEqual([]);
  });
});

describe('AC-10: a word of my own', () => {
  const project = (word) => [{ word, kind: 'project' }];

  test.each([
    ['in any letter case', 'Harbor', 'HARBOR and harbor', ['HARBOR', 'harbor']],
    [
      'not inside a longer word',
      'harbor',
      'harbors inharbor harbor',
      ['harbor'],
    ],
    ['not next to a letter with an accent', 'caf', 'café and caf', ['caf']],
    ['not next to a digit', 'Q3', 'Q34 and Q3', ['Q3']],
    ['with an accent', 'café', 'CAFÉ', ['CAFÉ']],
    [
      'next to a period and brackets',
      'harbor',
      '(harbor). harbor!',
      ['harbor', 'harbor'],
    ],
    ['of two words', 'blue harbor', 'the Blue Harbor plan', ['Blue Harbor']],
    [
      'with signs that mean something in a pattern',
      'a.b',
      'axb and a.b',
      ['a.b'],
    ],
    ['that starts with "="', '=plan', 'see =plan here', ['=plan']],
    ['with an open bracket', '(plan', 'see (plan here', ['(plan']],
    ['with an emoji', '\u{1F680}', 'the \u{1F680} plan', ['\u{1F680}']],
    [
      'of 80 characters',
      'x'.repeat(80),
      `the ${'x'.repeat(80)} plan`,
      ['x'.repeat(80)],
    ],
    [
      'that an object has by itself',
      'constructor',
      'the constructor',
      ['constructor'],
    ],
  ])('%s', (_, word, text, values) => {
    expect(seen(text, project(word))).toEqual(
      values.map((value) => ['own', value, true]),
    );
  });

  test.each(['person', 'company', 'project', 'place', 'other'])(
    'has its own kind: %s',
    (kind) => {
      expect(
        findAll('the harbor plan', [{ word: 'harbor', kind }]),
      ).toMatchObject([
        { kind: 'own', ownKind: kind, from: 4, to: 10, isSure: true },
      ]);
    },
  );

  test.each(['', '   '])('%j finds nothing', (word) => {
    expect(seen('the harbor plan', project(word))).toEqual([]);
  });

  test('that is in the list twice is found once', () => {
    const words = [...project('harbor'), ...project('Harbor')];
    expect(seen('the harbor plan', words)).toHaveLength(1);
  });

  test('wins from a suggestion that it is inside of', () => {
    const found = findAll('Dear Maria Lopez,', [
      { word: 'Lopez', kind: 'person' },
    ]);
    expect(found).toContainEqual(
      expect.objectContaining({ kind: 'own', from: 11, to: 16, isSure: true }),
    );
  });
});

// A few that can take long in a badly written pattern.
describe('AC-11: 50,000 characters within a second', () => {
  const LIMIT = 50000;
  const words = [
    { word: 'harbor', kind: 'project' },
    { word: 'a', kind: 'other' },
  ];
  test.each([
    ...[...'aA0149 @.,-_:/\\+=()[]<>"\'#&?%é\n\t'],
    '\u{1F680}',
    'aB3',
    'a.',
    'a@',
    'a@a.',
    '1-',
    '(1)',
    'Aa-',
    '::',
    'f:',
    '1.',
    '://',
    '?token=',
    '&key=',
    'password:',
    'pass="',
    'eyJ',
    'eyJa.',
    `sk_${'live_'}`,
    `${'-'.repeat(5)}BEGIN`,
    'NL91',
    'Dear',
    '/home/',
  ])('%j, over and over', (part) => {
    const text = part.repeat(LIMIT).slice(0, LIMIT);
    const start = performance.now();
    findAll(text, words);
    expect(performance.now() - start).toBeLessThan(1000);
  });
});

test('matches are in order and never overlap', () => {
  const text =
    'Dear Maria Lopez, mail maria.lopez@example.com or call +44 20 7946 0958. ' +
    'Blue Harbor Ltd, 12 Main Street, case 20931, password: hunter2';
  const found = findAll(text, [{ word: 'harbor', kind: 'project' }]);
  expect(found.length).toBeGreaterThan(5);
  found.forEach(({ from, to }, index) => {
    expect(from).toBeLessThan(to);
    expect(from).toBeGreaterThanOrEqual(index ? found[index - 1].to : 0);
  });
});

test.each([
  'Jean-Luc Moreau',
  '- **Bold:** #1 `code` | x',
  '.*+?^${}()|[]\\/-=!<>:,&#~@%"\'',
  '--',
  '[a-z]',
  '\\p{L}',
  '😀-😀',
])('AC-10: a word with signs in it, %s, is found as it is', (word) => {
  const text = `Ask ${word} about it.`;
  const [found, ...more] = findAll(text, [{ word, kind: 'other' }]).filter(
    ({ kind }) => kind === 'own',
  );
  expect(more).toEqual([]);
  expect(text.slice(found.from, found.to)).toBe(word);
});

test('a date in front of the words that say what it is', () => {
  const found = (text) =>
    findAll(text, [])
      .filter(({ kind }) => kind === 'birth')
      .map(({ from, to }) => text.slice(from, to));
  expect(found('We have 3 March 1968 as your date of birth.')).toEqual([
    '3 March 1968',
  ]);
  expect(found('1968-03-03 is her birthday, I think.')).toEqual(['1968-03-03']);
  expect(found('We have 3 March 1968 as the day it opened.')).toEqual([]);
});

test.each(['npm_config_registry', 'npm_execpath', 'npm_package_version'])(
  '%s is a setting and no key',
  (word) => {
    expect(findAll(`Set ${word} first.`, [])).toEqual([]);
  },
);
