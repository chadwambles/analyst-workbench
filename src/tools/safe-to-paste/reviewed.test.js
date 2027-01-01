// What the reader of the repairs found. R9 to R13 in specs/safe-to-paste.md.
import { describe, expect, test, vi } from 'vitest';
import { findAll, placesOf } from './find.js';
import {
  chooseOpen,
  copyText,
  hide,
  join,
  keepWords,
  namesFor,
  newSession,
  part,
  putBack,
  valuesOf,
  withText,
} from './session.js';

vi.stubGlobal('window', { addEventListener: () => {} });
const { withAnswer } = await import('./page.js');

const start = (text, words = []) => withText(newSession(), text, words);
const copyAll = (session) => copyText(chooseOpen(session, 'replace'));
const keyOf = (session, text) =>
  valuesOf(session).find((one) => one.text === text).key;
const namesIn = (text) =>
  findAll(text, [])
    .filter(({ kind }) => kind === 'name')
    .map(({ from, to }) => text.slice(from, to));

describe('a word that is written with signs nobody sees', () => {
  test.each([
    'Kes\u00adtrel',
    '\uff2b\uff29\uff34\uff25',
    'Ka\u200dte',
    'Hall \u0664\u0662',
  ])('%s is hidden when it is marked', (word) => {
    const text = `About ${word} today`;
    const marked = hide(
      start(text),
      { from: 6, to: 6 + word.length },
      'project',
    );
    expect(copyText(marked).text).toBe('About [Project 1] today');
  });
  test('is found from a list, and by who types it', () => {
    const list = [{ word: 'Kes\u00adtrel', kind: 'project' }];
    expect(copyText(start('About Kestrel', list)).text).toBe(
      'About [Project 1]',
    );
    expect(placesOf('About Kes\u00adtrel', 'kestrel')).toEqual([
      { from: 6, to: 14 },
    ]);
    expect(placesOf('About', ' \u200b')).toEqual([]);
  });
  test('the same number gets the same word', () => {
    const text = 'Card 4111 1111 1111 1111 and 4111\u200b 1111 1111 1111';
    expect(copyText(start(text)).text).toBe('Card [Card 1] and [Card 1]');
  });
});

describe('the answer', () => {
  const page = (session, more) => ({
    session,
    draft: null,
    answer: '',
    isLost: false,
    ...more,
  });
  test('has a warning when nothing was copied yet, also with a text', () => {
    const now = withAnswer(page(start('Dear Maria Lopez,')), 'Dear [Person 1]');
    expect(now.isLost).toBe(true);
  });
  const { session } = copyAll(start('Dear Maria Lopez,'));
  const old = 'Dear [Person 1], thank you for your letter.';
  test('loses the warning when another one is pasted over it', () => {
    const lost = page(session, { answer: old, isLost: true });
    expect(withAnswer(lost, 'Hi! Your order is on its way.').isLost).toBe(
      false,
    );
    expect(withAnswer(lost, `${old} Bye.`).isLost).toBe(true);
    expect(withAnswer(lost, '').isLost).toBe(false);
  });
});

test('copying what was found leaves it clear whose name comes back', () => {
  let session = chooseOpen(start('Dear Ines Park, and Ines again.'), 'replace');
  session = join(session, keyOf(session, 'Ines'), keyOf(session, 'Ines Park'));
  ({ session } = copyText(session));
  const names = namesFor(session, '[Person 1]');
  expect(names).toHaveLength(2);
  const apart = keepWords(part(session, keyOf(session, 'Ines')));
  expect(namesFor(apart, '[Person 1]')).toEqual(names);
  expect(putBack(apart, 'Dear [Person 1]').notes.join()).toContain(
    'is used for',
  );
});

describe('a name with a word that is nobody by itself', () => {
  test.each([
    ['Dear Claude Dubois,', 'Claude Dubois'],
    ['From: Claude Dubois', 'Claude Dubois'],
    ['Dear George Best,', 'George Best'],
    ['Dear Ines May,', 'Ines May'],
  ])('%s', (text, name) => {
    expect(namesIn(text)).toContain(name);
  });
  test.each([
    'Dear Claude,',
    'From: Claude Code',
    'Dear Parent,',
    'Dear Team,',
  ])('%s is nobody', (text) => {
    expect(namesIn(text)).toEqual([]);
  });
  test('"Best regards" after a name is no part of it', () => {
    expect(namesIn('Thank you, George Best regards')).not.toContain(
      'George Best',
    );
  });
});
