// What the bar at the bottom says with a text on the page: R4 in specs/safe-to-paste.md.
import { describe, expect, test } from 'vitest';
import namesFound from './names.found.js';
import { HIDE_KINDS, kindOf } from './kinds.js';
import { withWordsOf, sheet } from './logic.js';
import {
  choose,
  chooseOpen,
  copyText,
  join,
  newSession,
  valuesOf,
  withText,
} from './session.js';
import { calledOf, counts, nextStep, openIn } from './steps.js';

const start = (text, words = []) => withText(newSession(), text, words);
const copyAll = (session) => copyText(chooseOpen(session, 'replace')).session;
const ready = { words: [{ id: 'a', word: 'Harbor', kind: 'project' }] };
const unfinished = { words: [{ id: 'a', word: '', kind: 'other' }] };

describe('the next step', () => {
  const text = 'Dear Annika, tell Tomasz. Regards,\nHelena';
  const session = start(text);

  test('first the first value without a choice', () => {
    const [annika] = valuesOf(session);
    expect(nextStep(unfinished, session, '')).toEqual({
      message: 'Choose what to do with "Annika".',
      action: 'Go to "Annika"',
      goTo: { place: annika.key, marks: [{ from: 5, to: 11 }] },
    });
    const next = choose(session, annika.key, 'leave');
    expect(openIn(next).map((one) => one.text)).toEqual(['Helena']);
    expect(nextStep(unfinished, next, '').action).toBe('Go to "Helena"');
  });

  const toCopy = {
    action: 'Go to the text to copy',
    goTo: { place: 'copy' },
  };
  test('then copying the text', () => {
    expect(
      nextStep(unfinished, chooseOpen(session, 'replace'), 'An answer'),
    ).toEqual({ message: 'Copy the text. Read it once first.', ...toCopy });
  });

  test('names that may be one person come before the copy', () => {
    const two = start('Dear Maria Lopez, ask Lopez. Regards,\nHelena');
    const all = chooseOpen(two, 'replace');
    const [maria, lopez] = valuesOf(all);
    expect([maria.text, lopez.text]).toEqual(['Maria Lopez', 'Lopez']);
    expect(nextStep(ready, all, '')).toEqual({
      message:
        'Some names may be one person. Look at them first, or copy the text.',
      action: 'Go to "Lopez"',
      goTo: { place: lopez.key, marks: [lopez.places[0]] },
    });
    // Put together, left in the text, or copied as they are.
    const after = (own) => nextStep(ready, own, '').message;
    const copyIt = 'Copy the text. Read it once first.';
    expect(after(join(all, lopez.key, maria.key))).toBe(copyIt);
    expect(after(choose(all, lopez.key, 'leave'))).toBe(copyIt);
    expect(after(choose(all, maria.key, 'leave'))).toBe(copyIt);
    expect(after(copyText(all).session)).toBe(
      'When the AI has answered, put the real values back here.',
    );
  });

  test('copying it again after a change', () => {
    const copied = copyAll(session);
    const changed = choose(copied, valuesOf(copied)[0].key, 'leave');
    expect(nextStep(unfinished, changed, 'An answer')).toEqual({
      message: 'You changed something after copying. Copy the text again.',
      ...toCopy,
    });
  });

  test.each(['', ' \n '])('then the answer, while it is %j', (answer) => {
    expect(nextStep(unfinished, copyAll(session), answer)).toEqual({
      message: 'When the AI has answered, put the real values back here.',
      action: 'Go to "Put them back"',
      goTo: { place: 'back' },
    });
  });

  test('then what was not put back', () => {
    expect(nextStep(unfinished, copyAll(session), 'Dear [person 1]')).toEqual({
      message: '1 word is not put back yet.',
      action: 'Go to what was not put back',
      goTo: { place: 'not-back' },
    });
  });

  test('and then what the list is missing, or nothing', () => {
    const copied = copyAll(session);
    expect(nextStep(unfinished, copied, 'Dear [Person 1]').message).toBe(
      'Word 1 is empty. Which word is private at your work?',
    );
    expect(nextStep(ready, copied, 'Dear [Person 1]')).toBeNull();
  });

  test.each(['', '  \n'])(
    'without a text, %j, it is about the list',
    (none) => {
      expect(nextStep(ready, start(none), '')).toBeNull();
      expect(nextStep(unfinished, start(none), '').message).toContain(
        'Word 1 is empty.',
      );
      // No word was given, so none of these can go back.
      expect(nextStep(ready, start(none), '[Person 1] [person 2]')).toBeNull();
    },
  );

  test('an answer still counts after the text is taken out', () => {
    const emptied = withText(copyAll(session), '');
    expect(nextStep(ready, emptied, 'Dear [person 1]').message).toBe(
      '1 word is not put back yet.',
    );
    expect(nextStep(ready, emptied, '')).toBeNull();
  });
});

describe('what a value is called', () => {
  const called = (kind, text) => calledOf({ kind, text });
  test('a long one is cut after 40 characters, on one line', () => {
    expect(called('street', '12  Elm\n Street')).toBe('"12 Elm Street"');
    expect(called('own', 'a'.repeat(40))).toBe(`"${'a'.repeat(40)}"`);
    expect(called('own', 'a'.repeat(41))).toBe(`"${'a'.repeat(40)}..."`);
  });
  test('a key, a password and a link are never named', () => {
    expect(called('key', 'abc')).toBe('the key');
    expect(called('privatekey', 'abc')).toBe('the private key');
    expect(called('password', 'abc')).toBe('the password');
    expect(called('link', 'abc')).toBe('the link with a key');
  });
});

describe('the counts', () => {
  const session = start('Dear Annika, tell Maria Lopez: a@example.com');
  test('without a text, the words of the list', () => {
    expect(counts(ready, start(' \n'))).toEqual([
      { id: 'words', count: 1, words: 'word' },
    ]);
  });
  test('with one: replaced, left and to choose', () => {
    expect(counts(ready, session)).toEqual([
      { id: 'replaced', count: 1, words: 'replaced' },
      { id: 'left', count: 0, words: 'left' },
      { id: 'open', count: 2, words: 'to choose' },
    ]);
    const left = choose(session, valuesOf(session)[0].key, 'leave');
    expect(counts(ready, left).map(({ count }) => count)).toEqual([1, 1, 1]);
    expect(
      counts(ready, chooseOpen(session, 'replace')).map(({ count }) => count),
    ).toEqual([3, 0, 0]);
  });
});

describe('the names of the kinds', () => {
  test('of what was found', () => {
    expect(kindOf({ kind: 'own' })).toBe('Your word');
    expect(kindOf({ kind: 'email' })).toBe('Email address');
    expect(kindOf({ kind: 'iban' })).toBe('IBAN');
    expect(kindOf({ kind: 'birth' })).toBe('Date of birth');
  });
  test('of "Hide this too"', () => {
    expect(HIDE_KINDS).toEqual([
      ['person', 'A person'],
      ['company', 'A company'],
      ['project', 'A project'],
      ['place', 'A place'],
      ['other', 'Something else'],
    ]);
  });
  test('R9: the line next to the suggestions', () => {
    expect(namesFound).toMatch(
      /^Names can't be found completely\. In our test with made-up English texts it found \d+ of \d+ names, on [A-Z][a-z]+ \d{1,2}, \d{4}\. In your text it can be fewer, above all with names that aren't common in English\.$/,
    );
  });
});

describe('the words of a list that are not kept', () => {
  const words = ready.words;
  const was = { title: 'Old', keep: '', words };
  test('stay on the page', () => {
    const saved = { title: 'New', keep: '', words: [] };
    expect(withWordsOf(saved, was)).toEqual({ title: 'New', keep: '', words });
    expect(withWordsOf(saved, undefined)).toBe(saved);
  });
  test('and nothing comes back into a list that is kept or has words', () => {
    const kept = { title: 'New', keep: 'yes', words: [] };
    const own = [{ id: 'b', word: 'Quay', kind: 'place' }];
    const filled = { title: 'New', keep: '', words: own };
    expect(withWordsOf(kept, was)).toBe(kept);
    expect(withWordsOf(filled, was)).toBe(filled);
  });
  test('an imported list is kept when it has words', () => {
    expect(sheet.settle({ words }).keep).toBe('yes');
    expect(sheet.settle({ words: [] }).keep).toBe('');
    expect(sheet.nothing.when({ words: [] })).toBe(true);
    expect(sheet.nothing.when({ words })).toBe(false);
  });
});
