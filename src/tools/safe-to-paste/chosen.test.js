// Marking, joining and putting back, in small steps: R10 to R13 in specs/safe-to-paste.md.
// Everything here is invented.
import { describe, expect, test } from 'vitest';
import {
  choose,
  chooseOpen,
  copyText,
  found,
  hide,
  join,
  joinable,
  keepWords,
  namesFor,
  newSession,
  part,
  putBack,
  summary,
  useFor,
  valuesOf,
  wholeWords,
  withText,
  withWords,
  wordsOf,
} from './session.js';
import { almostIn, labelOf } from './words.js';

const start = (text, words = []) => withText(newSession(), text, words);
const people = (...words) => words.map((word) => ({ word, kind: 'person' }));
const keyOf = (session, text) =>
  valuesOf(session).find((value) => value.text === text).key;
const copyAll = (session) => copyText(chooseOpen(session, 'replace'));
const joined = (session, text, other) =>
  join(session, keyOf(session, text), keyOf(session, other));
// The made-up word of each value, by its text.
const wordFor = (session) => {
  const words = wordsOf(session);
  return Object.fromEntries(
    valuesOf(session).map(({ key, text }) => [text, words.get(key)]),
  );
};

describe('a part that was marked', () => {
  // [ and ] stand around what was marked.
  const marked = (text) => {
    const from = text.indexOf('[');
    const to = text.indexOf(']') - 1;
    const plain = text.replace(/[[\]]/g, '');
    const place = wholeWords(plain, { from, to });
    return plain.slice(place.from, place.to);
  };
  test.each([
    ['the [Harbor] gate', 'Harbor'],
    ['the H[arb]or gate', 'Harbor'],
    ['[Har]bor', 'Harbor'],
    ['Har[bor]', 'Harbor'],
    ['the[ Harbor ]gate', 'Harbor'],
    ['the Har[bor ga]te', 'Harbor gate'],
    ['the [Harbor, ]gate', 'Harbor'],
    ['the (Harbor[)] gate', ')'],
    ['the [(]Harbor) gate', '('],
    ['caf\u00e9s7 [caf]\u00e9s7', 'caf\u00e9s7'],
    // Only signs: the spaces go, and the signs stay.
    ['so [ ... ]long', '...'],
  ])('%s gives %s', (text, words) => {
    expect(marked(text)).toBe(words);
  });

  test('is hidden everywhere, and a second time changes only its kind', () => {
    const text = 'Harbor opens. The harbor is big, and Quay too.';
    const first = hide(start(text), { from: 0, to: 3 }, 'project');
    expect(first.hidden).toEqual([{ word: 'Harbor', kind: 'project' }]);
    expect(wordFor(first)).toEqual({ Harbor: '[Project 1]' });
    const both = hide(first, { from: 37, to: 41 }, 'place');
    const again = hide(both, { from: 18, to: 24 }, 'company');
    expect(again.hidden).toEqual([
      { word: 'Quay', kind: 'place' },
      { word: 'harbor', kind: 'company' },
    ]);
    expect(copyText(again).text).toBe(
      '[Company 1] opens. The [Company 1] is big, and [Place 1] too.',
    );
  });
  test('only spaces hide nothing', () => {
    const session = start('a   b');
    expect(hide(session, { from: 1, to: 4 }, 'other')).toBe(session);
  });
  test('one that was left is replaced when it is marked', () => {
    const session = start('Dear Zorin,');
    const left = choose(session, keyOf(session, 'Zorin'), 'leave');
    const hidden = hide(left, { from: 5, to: 10 }, 'person');
    expect(copyText(hidden).text).toBe('Dear [Person 1],');
  });
});

describe('the same text with other words', () => {
  test('is looked at again when a word or its kind changes', () => {
    const text = 'Harbor and Quay';
    const own = (...pairs) => pairs.map(([word, kind]) => ({ word, kind }));
    const at = (words) => wordFor(withWords(start(text), words));
    expect(at(own(['Harbor', 'project']))).toEqual({ Harbor: '[Project 1]' });
    expect(at(own(['Harbor', 'place']))).toEqual({ Harbor: '[Place 1]' });
    expect(at(own(['Quay', 'place']))).toEqual({ Quay: '[Place 1]' });
    expect(at(own(['Quay', 'place'], ['Harbor', 'place']))).toEqual({
      Harbor: '[Place 1]',
      Quay: '[Place 2]',
    });
  });
  test('the values are made once for each session', () => {
    const session = start('Dear Zorin,');
    expect(valuesOf(session)).toBe(valuesOf(session));
  });
});

describe('names that are one person', () => {
  const text = 'Zorin, Zorin Quell, Quell and Vexa';
  const own = people('Zorin Quell', 'Zorin', 'Quell', 'Vexa');
  const session = start(text, own);

  test('are offered when one is a part of the other', () => {
    const pairs = (one) =>
      joinable(one).map((keys) =>
        keys.map(
          (key) => valuesOf(one).find((value) => value.key === key).text,
        ),
      );
    expect(pairs(session)).toEqual([
      ['Zorin', 'Zorin Quell'],
      ['Quell', 'Zorin Quell'],
    ]);
    expect(pairs(joined(session, 'Zorin', 'Zorin Quell'))).toEqual([
      ['Quell', 'Zorin Quell'],
    ]);
  });
  test('are only offered for people', () => {
    const places = own.map(({ word }) => ({ word, kind: 'place' }));
    expect(joinable(start(text, places))).toEqual([]);
    const other = start(
      'Zorin Quell, Zorin Vexa',
      people('Zorin Quell', 'Zorin Vexa'),
    );
    expect(joinable(other)).toEqual([]);
  });
  test('not when only one of the words is the same', () => {
    const text = 'Zorin Quell and Zorin Vexa Ombra';
    const two = people('Zorin Quell', 'Zorin Vexa Ombra');
    expect(joinable(start(text, two))).toEqual([]);
  });
  test('also as "Quell, Zorin", in any letter case', () => {
    const turned = start(
      'QUELL called "Quell,  Zorin"',
      people('Quell,  Zorin', 'Quell'),
    );
    expect(joinable(turned)).toHaveLength(1);
  });

  const all = joined(
    joined(session, 'Zorin', 'Zorin Quell'),
    'Quell',
    'Zorin Quell',
  );
  test('have one word, and a name with itself changes nothing', () => {
    expect(wordFor(all)).toEqual({
      Zorin: '[Person 1]',
      'Zorin Quell': '[Person 1]',
      Quell: '[Person 1]',
      Vexa: '[Person 2]',
    });
    expect(joined(all, 'Zorin', 'Quell')).toBe(all);
  });
  test.each([
    ['Zorin', { Zorin: 1, 'Zorin Quell': 2, Quell: 2, Vexa: 3 }],
    ['Quell', { Zorin: 1, 'Zorin Quell': 1, Quell: 2, Vexa: 3 }],
    ['Zorin Quell', { Zorin: 1, 'Zorin Quell': 2, Quell: 1, Vexa: 3 }],
  ])('without %s, the others stay one', (name, numbers) => {
    const apart = part(all, keyOf(all, name));
    expect(wordFor(apart)).toEqual(
      Object.fromEntries(
        Object.entries(numbers).map(([own, number]) => [
          own,
          `[Person ${number}]`,
        ]),
      ),
    );
  });
  test('two groups: parting one leaves the other as it is', () => {
    const two = start(
      'Zorin, Quell, Vexa, Ombra',
      people('Zorin', 'Quell', 'Vexa', 'Ombra'),
    );
    const groups = joined(joined(two, 'Zorin', 'Quell'), 'Vexa', 'Ombra');
    expect(wordFor(part(groups, keyOf(groups, 'Zorin')))).toEqual({
      Zorin: '[Person 1]',
      Quell: '[Person 2]',
      Vexa: '[Person 3]',
      Ombra: '[Person 3]',
    });
  });

  test('the longest comes back, or the one that was chosen', () => {
    const { session: copied } = copyText(all);
    expect(namesFor(copied, '[Person 1]')).toEqual([
      { key: keyOf(all, 'Zorin'), text: 'Zorin' },
      { key: keyOf(all, 'Zorin Quell'), text: 'Zorin Quell' },
      { key: keyOf(all, 'Quell'), text: 'Quell' },
    ]);
    expect(namesFor(copied, '[Person 2]')).toEqual([]);
    expect(namesFor(copied, '[Person 9]')).toEqual([]);
    const answer = '[Person 1] met [Person 2].';
    expect(putBack(copied, answer)).toMatchObject({
      text: 'Zorin Quell met Vexa.',
      notes: ['"Zorin Quell" is used for [Person 1].'],
    });
    const used = useFor(copied, '[Person 1]', keyOf(all, 'Quell'));
    expect(putBack(used, answer)).toMatchObject({
      text: 'Quell met Vexa.',
      notes: ['"Quell" is used for [Person 1].'],
    });
    expect(copied.uses).toEqual({});
  });
});

describe('what the result says', () => {
  const session = start(
    'Dear Zorin: a@example.com, b@example.com, 203.0.113.24 and a@example.com',
  );
  test('replaced, left and to choose', () => {
    expect(summary(session)).toBe(
      'Replaced: 2 email addresses and 1 IP address. To choose: 1 name.',
    );
    const left = choose(session, keyOf(session, 'Zorin'), 'leave');
    expect(summary(left)).toBe(
      'Replaced: 2 email addresses and 1 IP address. Left: 1 name.',
    );
    expect(summary(chooseOpen(session, 'replace'))).toBe(
      'Replaced: 1 name, 2 email addresses and 1 IP address.',
    );
    expect(summary(start('Hello'))).toBe('Replaced: nothing.');
  });
  test('the list of what was found has only what is replaced', () => {
    expect(found(session)).toBe(
      [
        'Replaced: 2 email addresses and 1 IP address. To choose: 1 name.',
        '[Email 1]: an email address, 2 times.',
        '[Email 2]: an email address, once.',
        '[IP address 1]: an IP address, once.',
      ].join('\n'),
    );
  });
});

describe('put them back', () => {
  const { session } = copyAll(
    start('As [Person 4] and [Place 2] say: Dear Zorin and Quell,'),
  );
  test('the copy knows its words, and what was in the text by itself', () => {
    expect(session.copied).toEqual({
      text: 'As [Person 4] and [Place 2] say: Dear Zorin and Quell,',
      result:
        'As [Person 4] and [Place 2] say: Dear [Person 5] and [Person 6],',
      words: ['[Person 5]', '[Person 6]'],
    });
    expect(session.foreign).toEqual(['[Person 4]', '[Place 2]']);
    expect(keepWords(session).foreign).toEqual(session.foreign);
  });
  test('what was in the text stays, and is named', () => {
    const back = putBack(session, '[Person 5], [Person 4], [Place 2]');
    expect(back).toEqual({
      text: 'Zorin, [Person 4], [Place 2]',
      places: [{ from: 0, to: 5, word: '[Person 5]' }],
      unsure: [],
      absent: ['[Person 6]'],
      notes: [
        'Not put back, because it was in your text: [Person 4], [Place 2].',
      ],
      isAll: true,
    });
  });
  test('what is not exact comes in the order of the answer', () => {
    const back = putBack(session, '[Person 9], Person 5 and [person six]');
    expect(back.unsure).toEqual([
      { from: 0, to: 10, words: '[Person 9]', word: '' },
      { from: 12, to: 20, words: 'Person 5', word: '[Person 5]' },
      { from: 25, to: 37, words: '[person six]', word: '[Person 6]' },
    ]);
    // A word that is almost there isn't absent.
    expect(back.absent).toEqual([]);
    expect(back.notes).toEqual([]);
  });
  test('without a copy nothing is absent', () => {
    expect(putBack(newSession(), 'Hello')).toEqual({
      text: 'Hello',
      places: [],
      unsure: [],
      absent: [],
      notes: [],
      isAll: true,
    });
  });
  test('a value in two ways of writing is told, and in one way is not', () => {
    const { session: two } = copyAll(
      start('a@example.com, A@example.com, a@example.com, b@example.com'),
    );
    expect(two.meanings['[Email 1]'].ways).toEqual([
      'a@example.com',
      'A@example.com',
    ]);
    expect(putBack(two, '[Email 1] [Email 2]').notes).toEqual([
      '[Email 1] was written in 2 ways. The first one is used.',
    ]);
  });
});

describe('what looks like a made-up word', () => {
  const given = new Set(['[Person 1]', '[Person 12]']);
  const almost = (text) =>
    almostIn(text, [], given).map(({ words, word }) => [words, word]);
  test.each([
    ['(Person 1)', '(Person 1)', '[Person 1]'],
    ['[Person 1', '[Person 1', '[Person 1]'],
    ['Person 1]', 'Person 1]', '[Person 1]'],
    ['person_1', 'person_1', '[Person 1]'],
    ['[person one]', '[person one]', '[Person 1]'],
    ['[PERSON TWELVE]', '[PERSON TWELVE]', '[Person 12]'],
    ['[persona 1]', '[persona 1]', '[Person 1]'],
    ['[Persons 1 and 12]', '[Persons 1 and 12]', ''],
    ['[Person 7]', '[Person 7]', ''],
    ['So Person 1 left', 'Person 1', '[Person 1]'],
  ])('%j', (text, words, word) => {
    expect(almost(text)).toEqual([[words, word]]);
  });
  test.each([
    'person 1 in a row',
    'Person one left',
    'Person 7 left',
    'Persons 1 and 12 left',
    '[Table 1]',
  ])('%j is ordinary', (text) => {
    expect(almost(text)).toEqual([]);
  });
  test('a kind of an own word that is not known is "Other"', () => {
    expect(labelOf({ kind: 'own', ownKind: 'x' })).toBe('Other');
    expect(labelOf({ kind: 'own', ownKind: 'place' })).toBe('Place');
  });
});
