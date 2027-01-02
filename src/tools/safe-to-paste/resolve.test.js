// Which match wins, what is left of the others, and why something is a suggestion: R8 to
// R10 in specs/safe-to-paste.md. Everything here is invented.
import { describe, expect, test } from 'vitest';
import { candidatesIn, findAll, resolve } from './find.js';
import { valuesIn } from './values.js';

const seen = (text, words = []) =>
  findAll(text, words).map(({ kind, from, to }) => [
    kind,
    text.slice(from, to),
  ]);
const own = (...words) => words.map((word) => ({ word, kind: 'project' }));
const one = (kind, from, to, isSure = true) => ({ kind, from, to, isSure });

describe('resolve', () => {
  test('matches that touch both stay, in the order of the text', () => {
    const all = [one('email', 5, 9), one('phone', 0, 5), one('ip', 9, 12)];
    expect(resolve(all)).toEqual([all[1], all[0], all[2]]);
  });
  test('the longest one wins, then a sure one, then the first kind', () => {
    expect(resolve([one('key', 0, 4), one('name', 2, 8, false)])).toEqual([
      one('name', 2, 8, false),
    ]);
    expect(resolve([one('key', 0, 4, false), one('name', 0, 4)])).toEqual([
      one('name', 0, 4),
    ]);
    expect(resolve([one('name', 0, 4), one('key', 0, 4)])).toEqual([
      one('key', 0, 4),
    ]);
  });
  test('what is inside one that is left counts too, and a place only once', () => {
    const all = [
      one('link', 0, 20),
      one('email', 4, 10),
      one('link', 0, 20, false),
    ];
    expect(resolve(all, ({ kind }) => kind === 'link')).toEqual([
      all[0],
      all[1],
    ]);
    expect(resolve(all)).toEqual([all[0]]);
  });
  test('an own word keeps every part that nothing else hides', () => {
    const word = one('own', 10, 20);
    const all = [word, one('link', 0, 12), one('name', 18, 30, false)];
    expect(resolve(all)).toEqual([
      all[1],
      { ...word, from: 12, to: 18 },
      all[2],
    ]);
    // Anything else that is half hidden goes.
    expect(resolve([one('email', 10, 20), one('link', 0, 12)])).toEqual([
      one('link', 0, 12),
    ]);
  });
  test('an own word has two parts left with something in its middle', () => {
    const word = one('own', 0, 4);
    const all = [word, one('link', 2, 9), one('key', 9, 15)];
    expect(resolve(all)[0]).toEqual({ ...word, from: 0, to: 2 });
  });
});

describe('a name with an own word in it', () => {
  test.each([
    ['Dear Zorin Harbor Quell,', ['Zorin', 'Harbor', 'Quell']],
    ['Dear Harbor Quell,', ['Harbor', 'Quell']],
    ['Dear Zorin Harbor,', ['Zorin', 'Harbor']],
    ['Dear Harbor Quay Quell,', ['Harbor', 'Quay', 'Quell']],
    // A single letter, or only "de", is no name.
    ['Dear J. Harbor,', ['Harbor']],
    ['Dear Harbor de Quay,', ['Harbor', 'Quay']],
  ])('%s', (text, words) => {
    expect(seen(text, own('Quay', 'Harbor')).map(([, word]) => word)).toEqual(
      words,
    );
  });
  test('of a company or a street nothing else is suggested', () => {
    expect(seen('We asked Harbor Lights Ltd', own('Harbor'))).toEqual([
      ['own', 'Harbor'],
    ]);
  });
  test('next to an own word it stays whole', () => {
    expect(seen('Harbor:Maria Lopez', own('Harbor:'))).toEqual([
      ['own', 'Harbor:'],
      ['name', 'Maria Lopez'],
    ]);
  });
  test('the same word with other spaces and letters is one word', () => {
    const all = candidatesIn(
      'At Blue Harbor',
      own('Blue  Harbor', 'blue harbor'),
    );
    expect(all).toEqual([
      {
        kind: 'own',
        ownKind: 'project',
        from: 3,
        to: 14,
        isSure: true,
        why: '',
      },
    ]);
  });
});

describe('a company', () => {
  test('is suggested again where it stands without "Ltd"', () => {
    expect(
      seen('Brightfen Ltd grew. Brightfen is big, and brightfen is a word.'),
    ).toEqual([
      ['company', 'Brightfen'],
      ['company', 'Brightfen'],
    ]);
  });
  test('but not when its name is as short as three letters', () => {
    expect(seen('Kob Ltd grew. Kob is big.')).toEqual([['company', 'Kob']]);
    expect(seen('Kobb Ltd grew. Kobb is big.')).toHaveLength(2);
  });
});

describe('why something is a suggestion', () => {
  const why = (text) => findAll(text, []).map((found) => found.why);
  test.each([
    [`pk_${'live_'}a1B2c3D4e5F6g7H8`, 'This kind of key is made to be public.'],
    ['token: harborharborhar', 'It is short for a key.'],
    ['token: harborharborharb', 'It can be a key, or a part of one.'],
    [
      'NL91 ABNA 0417 1643 01',
      'Looks like an IBAN, but its length or check number is wrong.',
    ],
    [
      '000-12-3456',
      "Looks like a Social Security number, but this range isn't given out.",
    ],
    ['account ending 4321', 'These are only the last digits.'],
    ['Ring 0612345678', 'It can be another number.'],
    ['node 12.10.2.1', 'It can also be a version or another number.'],
    ['https://a.example/?code=x7y8', 'It can also be an ordinary link.'],
    ['The password is Plum-Kite', 'It can also be an ordinary word.'],
    // Nothing to say about a sure one, a name, or an address in words
    ['maria@example.com', ''],
    ['Dear Zorin,', ''],
    ['zorin at example.com', ''],
  ])('%j', (text, words) => {
    expect(why(text)).toEqual([words]);
  });
});

test('a value that is sure at one place is sure, with that kind', () => {
  const text = '061234 061234';
  const maybe = {
    ...one('phone', 0, 6, false),
    why: 'It can be another number.',
  };
  const sure = { ...one('account', 7, 13), why: '' };
  const places = [
    { from: 0, to: 6 },
    { from: 7, to: 13 },
  ];
  expect(valuesIn(text, [maybe, sure])).toMatchObject([
    { kind: 'account', isSure: true, why: '', places },
  ]);
  const back = [
    { ...sure, from: 0, to: 6 },
    { ...maybe, from: 7, to: 13 },
  ];
  expect(valuesIn(text, back)).toMatchObject([
    { kind: 'account', isSure: true, why: '', places },
  ]);
});
