import { describe, expect, test } from 'vitest';
import { findingsOf, foundWords, lineOf, markedPieces } from './findings.js';

// What is found in a text, as [kind, words].
const found = (text) =>
  findingsOf(text).map(({ kind, words }) => [kind, words]);
const NOTHING = [];

test.each([
  '',
  '   ',
  '\n\t',
  'The shop must send a receipt',
  'the shop MUST send a receipt',
])('AC-11: %j has no finding', (text) => {
  expect(findingsOf(text)).toEqual(NOTHING);
  expect(foundWords(text)).toBe('');
});

describe('R8: no actor', () => {
  test.each([
    'must',
    'shall',
    'should',
    'will',
    'has to',
    'have to',
    'needs to',
    'need to',
  ])('"%s" is a duty word, and needs someone before it', (duty) => {
    expect(found(`The shop ${duty} send a receipt`)).toEqual(NOTHING);
    expect(findingsOf(`${duty} send a receipt`)).toEqual([
      { kind: 'noActor', words: '', places: [] },
    ]);
  });

  test.each([
    'Password reset by email',
    'The shop can send a receipt',
    'The shop sends mustard',
    'Receipts',
    'x'.repeat(500),
  ])('AC-12: without a duty word nothing is marked: %s', (text) => {
    expect(findingsOf(text)).toEqual([
      { kind: 'noActor', words: '', places: [] },
    ]);
  });

  test('AC-13: the pronoun in front is marked', () => {
    expect(findingsOf('It must close after 1 hour')).toEqual([
      { kind: 'noActor', words: 'It', places: [[0, 2]] },
    ]);
    expect(findingsOf('If the card is refused, it must stop')).toEqual([
      { kind: 'noActor', words: 'it', places: [[24, 26]] },
    ]);
  });

  test.each([
    'it',
    'they',
    'this',
    'that',
    'these',
    'those',
    'there',
    'he',
    'she',
    'you',
    'we',
    'one',
    'THEY',
  ])('"%s" is not an actor', (pronoun) => {
    expect(found(`${pronoun} must close at 6`)).toEqual([['noActor', pronoun]]);
  });

  test('a word that only ends like a pronoun is an actor', () => {
    expect(found('Everyone must close at 6')).toEqual(NOTHING);
  });

  test.each(['also', 'always', 'only', 'never', 'then'])(
    '"%s" before the duty word is skipped',
    (word) => {
      expect(findingsOf(`It ${word} must close at 6`)).toEqual([
        { kind: 'noActor', words: 'It', places: [[0, 2]] },
      ]);
      expect(found(`The shop ${word} must close at 6`)).toEqual(NOTHING);
      expect(found(`${word} must close at 6`)).toEqual([['noActor', '']]);
    },
  );

  test('AC-14: what has to be done, without who does it, is marked', () => {
    expect(findingsOf('The total must be shown')).toEqual([
      { kind: 'noActor', words: 'must be shown', places: [[10, 23]] },
    ]);
  });

  test.each(['be', 'not be', 'always be', 'also be', 'only be', 'never be'])(
    '"%s" after the duty word counts',
    (words) => {
      expect(found(`The total must ${words} shown`)).toEqual([
        ['noActor', `must ${words} shown`],
      ]);
      expect(found(`The total has to ${words} checked`)).toEqual([
        ['noActor', `has to ${words} checked`],
      ]);
    },
  );

  test.each(
    'sent made shown done kept paid written built given found read sold held told put set seen chosen taken hidden left cut drawn bought brought met run'.split(
      ' ',
    ),
  )('"%s" counts, although it does not end in "ed"', (word) => {
    expect(found(`The total must be ${word}`)).toEqual([
      ['noActor', `must be ${word}`],
    ]);
  });

  test.each([
    'The total must be shown by the till',
    'The total must be shown on the last page by the till',
    'A guest must be allowed to cancel',
    'A guest must be required to pay',
    'A guest must be based in the country',
    'The shop must be open at 6',
  ])('AC-15: %s', (text) => {
    expect(found(text)).toEqual(NOTHING);
  });

  test.each([
    'By noon the total must be shown',
    'The total must be shown on standby',
  ])('only the word "by", later in the text, names who: %s', (text) => {
    expect(found(text)).toEqual([['noActor', 'must be shown']]);
  });

  test('the first case that fits wins, and only one is shown', () => {
    expect(found('It must be shown')).toEqual([['noActor', 'It']]);
    expect(found('Must be shown')).toEqual([['noActor', '']]);
  });
});

describe('R9: two needs', () => {
  test('AC-16: "and" with a second verb is marked', () => {
    expect(findingsOf('The shop must pack and send the order')).toEqual([
      { kind: 'twoNeeds', words: 'and send', places: [[19, 27]] },
    ]);
    expect(found('The shop must pack OR SEND the order')).toEqual([
      ['twoNeeds', 'OR SEND'],
    ]);
  });

  test.each(
    'add allow approve archive block calculate cancel change check close compare confirm copy create delete display download edit email export hide import keep let list lock log make notify open pay print read receive record refuse reject remove save search see select send show sort stop store submit tell track update upload view warn write'.split(
      ' ',
    ),
  )('"%s" is a second need', (verb) => {
    expect(found(`The shop must pack and ${verb} the order`)).toEqual([
      ['twoNeeds', `and ${verb}`],
    ]);
  });

  test.each(['and then', 'and also', 'or'])(
    '"%s" with a verb is one finding',
    (words) => {
      const all = findingsOf(`The shop must pack ${words} send the order`);
      expect(all.map(({ kind }) => kind)).toEqual(['twoNeeds']);
    },
  );

  test('AC-17: the second duty word is marked, not the first', () => {
    expect(
      findingsOf('The shop must send a receipt. It must save the order'),
    ).toEqual([{ kind: 'twoNeeds', words: 'must', places: [[33, 37]] }]);
    expect(
      found('The shop must send a receipt and has to save the order'),
    ).toEqual([['twoNeeds', 'has to']]);
  });

  test('each place is a finding, in the order of the text', () => {
    expect(
      found('The shop must pack and send the order. The till must close'),
    ).toEqual([
      ['twoNeeds', 'and send'],
      ['twoNeeds', 'must'],
    ]);
    const twice = findingsOf(
      'The shop must send a receipt, must save the order and must close',
    );
    expect(
      twice.map(({ kind, words, places }) => [kind, words, places.length]),
    ).toEqual([
      ['twoNeeds', 'must', 1],
      ['twoNeeds', 'must', 1],
    ]);
  });

  test.each([
    'The shop must show the name and the price',
    'The pack and send team must close at 6',
    'The shop must show what it packs and sends',
    'The shop must pack and wrap the order',
  ])('AC-18: %s', (text) => {
    expect(found(text)).toEqual(NOTHING);
  });

  test.each([
    'The shop must take cash and/or cards',
    'The shop and/or the till must close at 6',
  ])('AC-18: "and/or" is two needs: %s', (text) => {
    expect(found(text)).toEqual([['twoNeeds', 'and/or']]);
  });
});

describe('R10: no number', () => {
  test.each([
    'within',
    'at least',
    'at most',
    'no more than',
    'no less than',
    'more than',
    'less than',
    'fewer than',
    'up to',
    'faster than',
    'slower than',
    'longer than',
    'shorter than',
    'higher than',
    'lower than',
    'maximum',
    'minimum',
    'WITHIN',
  ])('"%s" needs a number, and is one finding', (limit) => {
    expect(found(`The shop must have ${limit} the agreed amount`)).toEqual([
      ['noNumber', limit],
    ]);
    expect(found(`The shop must have ${limit} 5 items`)).toEqual(NOTHING);
  });

  test('AC-19: "within" without a number is marked', () => {
    expect(findingsOf('The shop must answer within the time agreed')).toEqual([
      // "The shop must answer " is 21 characters.
      { kind: 'noNumber', words: 'within', places: [[21, 27]] },
    ]);
  });

  test.each([
    '2 seconds',
    'two seconds',
    'a day',
    '0 seconds',
    '-5 degrees',
    '1,000 days',
    '2.5 days',
    'the next 3 days',
    'TWO seconds',
  ])('AC-19: "within %s" has a number', (words) => {
    expect(found(`The shop must answer within ${words}`)).toEqual(NOTHING);
  });

  test.each([
    ...'zero one two three four five six seven eight nine ten eleven twelve fifteen twenty thirty forty fifty sixty ninety hundred thousand million half twice once'.split(
      ' ',
    ),
    'a second',
    'a minute',
    'an hour',
    'a day',
    'a week',
    'a month',
    'a year',
  ])('"%s" is a number', (number) => {
    expect(found(`The shop must answer within ${number}`)).toEqual(NOTHING);
  });

  test.each(['the hour', 'the tender', 'the time someone set'])(
    '"%s" is not a number',
    (words) => {
      expect(found(`The shop must answer within ${words}`)).toEqual([
        ['noNumber', 'within'],
      ]);
    },
  );

  test.each(['.', '!', '?'])(
    'AC-20: a number after "%s" is in the next sentence',
    (end) => {
      const text = `The shop must keep at least the last orders${end} There are 5 of them`;
      expect(found(text)).toEqual([['noNumber', 'at least']]);
    },
  );

  test('AC-20: "up to date" is not a limit, and "up to" is', () => {
    expect(found('The shop must keep the list up to date')).toEqual(NOTHING);
    expect(found('The shop must keep the list up to the end')).toEqual([
      ['noNumber', 'up to'],
    ]);
  });

  test('a number in front is enough only for "maximum" and "minimum"', () => {
    expect(found('The shop must show 5 rows maximum')).toEqual(NOTHING);
    expect(found('The shop must show 5 rows minimum')).toEqual(NOTHING);
    expect(found('The shop must show 5 rows at most')).toEqual([
      ['noNumber', 'at most'],
    ]);
  });

  test.each([
    'There are 5 rows. The shop must show the maximum',
    'The shop must show the maximum. There are 5 rows',
  ])('for "maximum", another sentence does not count: %s', (text) => {
    expect(found(text)).toEqual([['noNumber', 'maximum']]);
  });
});

describe('R11: vague', () => {
  test.each([
    ...'fast quick quickly rapid rapidly slow soon timely promptly immediately instantly asap real-time'.split(
      ' ',
    ),
    'as soon as possible',
    'real time',
    ...'often sometimes regularly periodically occasionally frequently usually normally typically'.split(
      ' ',
    ),
    ...'easy easily simple simply user-friendly intuitive friendly convenient seamless seamlessly modern nice attractive clear clearly'.split(
      ' ',
    ),
    'user friendly',
    ...'good better best robust reliable reliably flexible scalable efficient efficiently effective effectively secure securely stable properly correctly'.split(
      ' ',
    ),
    'high quality',
    'state of the art',
    ...'some several many few various enough sufficient sufficiently adequate adequately reasonable reasonably large small significant significantly approximately roughly minimal'.split(
      ' ',
    ),
    ...'etc appropriate appropriately suitable relevant normal usual typical optimize optimise maximize maximise minimize minimise'.split(
      ' ',
    ),
    'and so on',
    'if possible',
    'where possible',
    'if needed',
    'as needed',
    'where needed',
    'if necessary',
    'when necessary',
    'where necessary',
    'as necessary',
    'as required',
    'if appropriate',
    'as appropriate',
  ])('"%s" is one finding', (word) => {
    expect(found(`The shop must say ${word} here`)).toEqual([['vague', word]]);
  });

  test('AC-21: "fast" is found, where it stands', () => {
    expect(findingsOf('The shop must be fast')).toEqual([
      { kind: 'vague', words: 'fast', places: [[17, 21]] },
    ]);
  });

  test.each([
    'The shop must deliver breakfast',
    'The shop must do something',
    'The shop must print the Bestätigung',
  ])('AC-22: only whole words count: %s', (text) => {
    expect(found(text)).toEqual(NOTHING);
  });

  test('AC-22: any letter case counts, and is shown as it was typed', () => {
    expect(found('The shop must be FAST')).toEqual([['vague', 'FAST']]);
  });

  test('AC-23: the longest words win, and a separate "soon" still counts', () => {
    expect(found('The shop must answer as soon as possible')).toEqual([
      ['vague', 'as soon as possible'],
    ]);
    expect(found('The shop must answer soon, as soon as possible')).toEqual([
      ['vague', 'soon'],
      ['vague', 'as soon as possible'],
    ]);
  });

  test('the same word twice is one finding with both places', () => {
    expect(findingsOf('The shop must be fast on a fast day')).toEqual([
      {
        kind: 'vague',
        words: 'fast',
        places: [
          [17, 21],
          [27, 31],
        ],
      },
    ]);
    expect(found('The shop must be quick, so work quickly')).toEqual([
      ['vague', 'quick'],
      ['vague', 'quickly'],
    ]);
  });
});

describe('places in unusual text', () => {
  test.each([
    // An emoji takes two places, and the space after it one.
    ['an emoji', '\u{1F680} The shop must be fast', 'fast', [20, 24]],
    ['an accent', 'Le café must be fast', 'fast', [16, 20]],
    ['an = in front', '=The shop must be fast', 'fast', [18, 22]],
    // 19 + 476 + 1 + 4 = 500 characters.
    [
      'the longest text',
      `The shop must show ${'x'.repeat(476)} fast`,
      'fast',
      [496, 500],
    ],
    [
      'spaces and a line break',
      'The shop must act as  soon\nas possible',
      'as soon as possible',
      [18, 38],
    ],
  ])('%s', (_, text, words, place) => {
    expect(findingsOf(text)).toEqual([
      { kind: 'vague', words, places: [place] },
    ]);
  });

  test('a line break inside "must be shown"', () => {
    // 4 + 2 spaces + 2 + 1 line break + 5 = 14 characters.
    expect(findingsOf('The total must  be\nshown')).toEqual([
      { kind: 'noActor', words: 'must be shown', places: [[10, 24]] },
    ]);
  });
});

const EVERY = 'It must be fast within the agreed time and send a receipt';

test('R7: the kinds are in order, wherever they stand in the text', () => {
  expect(found(EVERY)).toEqual([
    ['noActor', 'It'],
    ['twoNeeds', 'and send'],
    ['noNumber', 'within'],
    ['vague', 'fast'],
  ]);
});

test('R13: the line of each kind', () => {
  expect(findingsOf(EVERY).map(lineOf)).toEqual([
    'No actor. Who does it, or which system?',
    'Two needs: "and send". Give each a requirement of its own.',
    'No number: "within". How much, or how long?',
    'Vague: "fast". How would you measure it?',
  ]);
});

test('AC-41: the words for the "found" column', () => {
  expect(foundWords(EVERY)).toBe(
    'No actor; Two needs: "and send"; No number: "within"; Vague: "fast"',
  );
  expect(foundWords('The shop must pack and send it fast')).toBe(
    'Two needs: "and send"; Vague: "fast"',
  );
  expect(foundWords('The total must be shown')).toBe('No actor');
});

test('a color is not something that was done', () => {
  expect(findingsOf('The light must be red')).toEqual([]);
  expect(findingsOf('The light must be reduced')).toHaveLength(1);
});

describe('R10: a period that ends no sentence', () => {
  test.each([
    'within approx. 2 seconds',
    'within ca. 2 seconds',
    'within the time agreed, e.g. 2 seconds',
    'within a time (i.e. 2 seconds)',
    'at least No. 5',
    'at least no.5 of them',
    'within max. 3 minutes',
  ])('%s has a number', (words) => {
    expect(found(`The shop must answer ${words}`)).toEqual(NOTHING);
  });
  test.each([
    'within the time. 2 people check it',
    'within a casino. 2 people check it',
    'at least no. It has 2',
    'within approx! 2 people check it',
  ])('%s has none', (words) => {
    expect(found(`The shop must answer ${words}`)).toEqual([
      ['noNumber', words.startsWith('at least') ? 'at least' : 'within'],
    ]);
  });
});

describe('the pieces of a text, with what was found marked', () => {
  const pieces = (text) =>
    markedPieces(text).map(({ text: part, isFound }) =>
      isFound ? `[${part}]` : part,
    );

  test('nothing found is one piece, and nothing typed is none', () => {
    expect(pieces('The shop must send the receipt')).toEqual([
      'The shop must send the receipt',
    ]);
    expect(pieces('')).toEqual([]);
  });

  test('words at the start, in the middle and at the end, in their order', () => {
    expect(pieces('Fast and easy')).toEqual(['[Fast]', ' and ', '[easy]']);
    expect(pieces('The shop must be fast now')).toEqual([
      'The shop must be ',
      '[fast]',
      ' now',
    ]);
  });

  test('the pieces are always the whole text, and never marked twice', () => {
    for (const text of [
      'It must be sent within the time, quickly and quickly',
      'The page must be fast and must be easy at least',
      'They must send it and email it as soon as possible',
    ]) {
      expect(
        markedPieces(text)
          .map((one) => one.text)
          .join(''),
      ).toBe(text);
      expect(markedPieces(text).every((one) => one.text !== '')).toBe(true);
    }
  });
});

test.each([
  ['1. Must close at 6', []],
  ['- Must close at 6', []],
  ['"Must close at 6"', []],
  ['(It) must close at 6', [[1, 3]]],
  ['"It" must close at 6', [[1, 3]]],
])('AC-15: %s has no actor', (text, places) => {
  expect(findingsOf(text)).toMatchObject([{ kind: 'noActor', places }]);
});

test.each(['12 people must agree', 'Level 1. The shop must close at 6'])(
  '%s has an actor',
  (text) => expect(found(text)).toEqual(NOTHING),
);

test('only the number in the same sentence counts, before and after', () => {
  expect(found('Room 2. The page must load in the maximum time.')).toEqual([
    ['noNumber', 'maximum'],
  ]);
  expect(found('The page must load in the maximum time. Room 2.')).toEqual([
    ['noNumber', 'maximum'],
  ]);
  expect(found('Room 2 has a maximum that the shop must show')).toEqual(
    NOTHING,
  );
  expect(found('The shop must keep the Maximum')).toEqual([
    ['noNumber', 'Maximum'],
  ]);
});
