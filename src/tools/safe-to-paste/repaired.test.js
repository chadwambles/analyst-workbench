// What the checkers of the finished tool found. See R9 to R13 and R16 in
// specs/safe-to-paste.md.
import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { findAll } from './find.js';
import { createItem, emptyOf } from '../../lib/sheet/work.js';
import { NOT_KEPT, savedOf, sheet } from './logic.js';
import saved from './saved.js';
import {
  chooseOpen,
  copyText,
  found,
  hide,
  join,
  keepWords,
  namesFor,
  newSession,
  part,
  putBack,
  valuesOf,
  withText,
  wordsOf,
} from './session.js';
import { calledOf, nextStep } from './steps.js';

const start = (text, words = []) => withText(newSession(), text, words);
const copyAll = (session) => copyText(chooseOpen(session, 'replace'));
const keyOf = (session, text) =>
  valuesOf(session).find((one) => one.text === text).key;
const own = (...words) => words.map((word) => ({ word, kind: 'other' }));
const seen = (text, words = []) =>
  findAll(text, words).map(({ kind, from, to }) => [
    kind,
    text.slice(from, to),
  ]);
const namesIn = (text) =>
  seen(text)
    .filter(([kind]) => kind === 'name')
    .map(([, words]) => words);
const companiesIn = (text) =>
  seen(text)
    .filter(([kind]) => kind === 'company')
    .map(([, words]) => words);

describe('a word of my own', () => {
  test('is never half left by a name that lies over a part of it', () => {
    const text = 'Dear Ana Maria Lopez Northwind Traders,';
    const all = seen(text, own('Lopez Northwind Traders'));
    expect(all).toContainEqual(['own', 'Lopez Northwind Traders']);
    expect(all).toContainEqual(['name', 'Ana Maria']);
  });

  test('is never half left by a number that lies over a part of it', () => {
    const text = 'Lab 212-555-0147 is ours';
    const hidden = copyAll(start(text, own('Lab 212'))).text;
    expect(hidden).not.toMatch(/Lab|212|0147/);
  });

  test.each([
    ["O'Neil", 'Ask O\u2019Neil today'],
    ['O\u2019Neil', "Ask O'Neil today"],
    ['Blue-Bay', 'Ask Blue\u2011Bay today'],
    ['Blue Bay', 'Ask Blue\u00a0Bay today'],
    ['Kestrel', 'Ask Kes\u00adtrel today'],
  ])('%j is found in %j', (word, text) => {
    expect(copyAll(start(text, own(word))).text).toBe('Ask [Other 1] today');
  });

  test.each([
    ['/kestrel', 'see docs/kestrel now', 'see docs[Other 1] now'],
    ['-Lopez', 'see x-Lopez', 'see x[Other 1]'],
    ['C++', 'C++ and C', '[Other 1] and C'],
  ])('%s with a sign at its side is found', (word, text, result) => {
    expect(copyAll(start(text, own(word))).text).toBe(result);
  });

  test('marked with the comma behind it, it is the word alone', () => {
    const text = 'Kestrel, and kestrel.';
    const session = hide(start(text), { from: 0, to: 8 }, 'project');
    expect(copyText(session).text).toBe('[Project 1], and [Project 1].');
  });

  test('a mark of only signs is taken as it is', () => {
    const session = hide(start('a ?! b'), { from: 2, to: 4 }, 'other');
    expect(copyText(session).text).toBe('a [Other 1] b');
  });
});

describe('names and companies', () => {
  test.each([
    ['Dear Dana, Dear Ben, hello', ['Dana', 'Ben']],
    ['Dear Ms. van der Linden,', ['van der Linden']],
    ['Dear Ines P\u00adark,', ['Ines P\u00adark']],
    ['Thanks,\nBest,\nInes', ['Ines']],
  ])('%j has %j', (text, names) => {
    expect(namesIn(text)).toEqual(names);
  });

  test.each([
    'Dear Parent,',
    'Dear Resident,',
    'Dear Tenant,',
    'Hi Product,',
    'Hi Claude,',
    'Thanks,\nBest,',
    'Kind regards,\nThe Management',
  ])('nobody in %j', (text) => {
    expect(namesIn(text)).toEqual([]);
  });

  test.each([
    ['Apple Inc and Microsoft Corp grew', ['Apple', 'Microsoft']],
    ['It is a Limited Edition. Harbor Ltd knows', ['Harbor']],
    ['J. Brook Ltd and St. Anne Ltd', ['J. Brook', 'St. Anne']],
    ['Brook and Son Ltd', ['Brook and Son']],
  ])('%j has %j', (text, companies) => {
    expect(companiesIn(text)).toEqual(companies);
  });
});

describe('why something is a suggestion', () => {
  const why = (text) => findAll(text, []).map((one) => one.why);
  test.each([
    ['4111  1111  1111  1111', "It isn't written in the usual way."],
    ['123 - 45 - 6789', "It isn't written in the usual way."],
    ['token: a1b2c3', 'It is short for a key.'],
    [
      `ghp_${'a1B2c3D4e5F6g7H8'}\na1B2c3D4e5F6g7H8i9`,
      'It can be a key, or a part of one.',
    ],
  ])('%j', (text, words) => {
    expect(why(text)).toContain(words);
  });
});

describe('the made-up words', () => {
  test('each row has its word before the text is copied', () => {
    const session = start('Mail ines@vexlo.io or 212-555-0147');
    expect([...wordsOf(session).values()]).toEqual(['[Email 1]', '[Phone 1]']);
    expect(valuesOf(session)[0].word).toBe('');
  });

  test('joined names have one word, and what is left has none', () => {
    let session = start('Dear Ines Park, Dear Ines, Dear Omar');
    session = join(
      session,
      keyOf(session, 'Ines'),
      keyOf(session, 'Ines Park'),
    );
    const words = wordsOf(session);
    expect(words.get(keyOf(session, 'Ines'))).toBe('[Person 1]');
    expect(words.get(keyOf(session, 'Ines Park'))).toBe('[Person 1]');
    expect(words.has(keyOf(session, 'Omar'))).toBe(false);
  });

  test('a list of what was found keeps the words that are in it', () => {
    const before = start('Mail ines@vexlo.io');
    expect(found(before)).toContain('[Email 1]');
    const after = withText(
      keepWords(before),
      'Mail omar@vexlo.io, then ines@vexlo.io',
    );
    expect(copyText(after).text).toBe('Mail [Email 2], then [Email 1]');
  });

  test('"Not the same" after copying still says whose name came back', () => {
    let session = start('Dear Ines Park, Dear Ines');
    session = join(
      session,
      keyOf(session, 'Ines'),
      keyOf(session, 'Ines Park'),
    );
    const { text, session: copied } = copyAll(session);
    expect(text).toBe('Dear [Person 1], Dear [Person 1]');
    const apart = part(copied, keyOf(copied, 'Ines'));
    expect(namesFor(apart, '[Person 1]').map((one) => one.text)).toEqual([
      'Ines Park',
      'Ines',
    ]);
    expect(putBack(apart, text).notes).toContain(
      '"Ines Park" is used for [Person 1].',
    );
    // In the next copy each has a word of its own.
    const next = copyAll(apart).session;
    expect(namesFor(next, '[Person 1]')).toEqual([]);
  });
});

describe('put them back', () => {
  const { session } = copyAll(
    start('Dear Ines, see https://x.io/?token=abcdef. password: Kite-77'),
  );

  test('says it when a link with a key came back, and a password did not', () => {
    const back = putBack(session, '[Person 1] [Link 1] [Password 1]');
    expect(back.notes).toEqual([
      "Keys and passwords aren't put back.",
      'A link with a key or password in it was put back too.',
    ]);
    expect(back.isAll).toBe(false);
    expect(putBack(session, '[Person 1]').isAll).toBe(true);
  });

  test.each([
    '[Person  1]',
    '[Person\u00a01]',
    '[Person\n1]',
    '[Person #1]',
    '[Person: 1]',
    '[Name 1]',
    '[person1]',
  ])('%j is listed, with the word that it fits', (answer) => {
    expect(putBack(session, answer).unsure).toMatchObject([
      { words: answer, word: '[Person 1]' },
    ]);
  });

  test('"[Account number 1]" is listed too', () => {
    const { session: other } = copyAll(start('Pay NL91 ABNA 0417 1643 00'));
    expect(putBack(other, '[Account number 1]').unsure).toMatchObject([
      { word: '[Account 1]' },
    ]);
  });

  test('the bar says how many wait, and a link is never named in it', () => {
    const item = { words: [], keep: '' };
    expect(nextStep(item, session, '[Name 1]').message).toBe(
      '1 word is not put back yet.',
    );
    expect(nextStep(item, session, '[Name 1] [Name 2]').message).toBe(
      '2 words are not put back yet.',
    );
    expect(nextStep(item, session, '[Person 1]')?.message ?? '').not.toMatch(
      /put back/,
    );
    expect(valuesOf(session).map(calledOf).join(' ')).not.toMatch(
      /abcdef|Kite/,
    );
  });
});

describe('a word list', () => {
  const list = {
    id: 'a',
    title: 'Harbor',
    updatedAt: '',
    keep: '',
    words: [
      { id: 'b', word: 'Quay', kind: 'place' },
      { id: 'c', word: '', kind: 'other' },
    ],
  };
  const kept = { ...list, keep: 'yes' };

  test('with an empty word comes back from a file and from text', () => {
    const csv = toCsv(
      csvColumns(sheet),
      csvRows(sheet, { lists: [kept], selectedId: null }),
    );
    for (const { found: all, problem } of [
      fromCsv(sheet, csv),
      fromText(sheet, toMarkdown(sheet, kept)),
    ]) {
      expect(problem).toBeUndefined();
      expect(all.map((one) => one.problem)).toEqual([undefined]);
      expect(all[0].value.words.map(({ word }) => word)).toEqual(['Quay', '']);
    }
  });

  test('that is not kept says so in the Markdown, and import knows the line', () => {
    const text = toMarkdown(sheet, savedOf(list), sheet.leftOut(list));
    expect(text).toContain(NOT_KEPT);
    expect(text).not.toContain('Quay');
    expect(text).not.toContain('No words yet.');
    const { found: all, leftOut } = fromText(sheet, text);
    expect(all).toHaveLength(1);
    expect(leftOut).toBe(false);
    expect(sheet.leftOut(kept)).toBe('');
  });
});

test('a backup of everything brings no words in that are not kept', () => {
  const list = (id, keep) => ({
    ...createItem(sheet, id, '2027-01-02T10:00:00.000Z'),
    keep,
    words: [{ id: `${id}-1`, word: 'Quokkafen', kind: 'project' }],
  });
  const all = {
    ...emptyOf(sheet),
    [sheet.key]: [list('a', ''), list('b', 'yes')],
  };
  const read = saved.complete(all)[sheet.key];
  expect(read.map(({ words }) => words.length)).toEqual([0, 1]);
  // A broken one doesn't take the good ones with it.
  const broken = { ...all, [sheet.key]: [null, 'x', list('b', 'yes')] };
  const left = saved.complete(broken)[sheet.key];
  expect(left.slice(0, 2)).toEqual([null, 'x']);
  expect(left[2].words).toHaveLength(1);
});

describe('a long dash', () => {
  test.each([
    ['phone', '202-555-0100', '202-555-0199'],
    ['ssn', '123-45-6789', '123-45-6780'],
    ['ip', '192.0.2.1', '192.0.2.9'],
  ])('between two numbers, %s, leaves two', (kind, one, other) => {
    expect(seen(`Call ${one}\u2014${other} now`)).toEqual([
      [kind, one],
      [kind, other],
    ]);
  });
  test('inside one number hides nothing', () => {
    const card = '4111\u20141111\u20141111\u20141111';
    expect(seen(`Card ${card} on file`)).toEqual([['card', card]]);
  });
  test('inside a word of my own makes no difference', () => {
    expect(seen('Ask X\u20147 today', own('X-7'))).toEqual([
      ['own', 'X\u20147'],
    ]);
  });
});

test('a company with an accent as a sign of its own keeps its first word', () => {
  const text = 'We met Cafe\u0301 Nord GmbH today';
  expect(companiesIn(text)).toEqual(['Cafe\u0301 Nord']);
});

test.each([
  ['4111 1111 1111 1111 and 4111\u20141111\u20141111\u20141111', []],
  ['X-7 and X\u20147', own('X-7')],
])('any dash in a value is the same value: %s', (text, words) => {
  expect(valuesOf(start(text, words))).toHaveLength(1);
});

test('one long dash in a long text costs no second', () => {
  const text = `${'1-'.repeat(12500)}\u2014${'call 202-555-0100 now '.repeat(1100)}`;
  // The fastest of three, so a busy computer doesn't count as slow code.
  const times = [1, 2, 3].map(() => {
    const from = performance.now();
    findAll(text, []);
    return performance.now() - from;
  });
  expect(Math.min(...times)).toBeLessThan(1000);
});
