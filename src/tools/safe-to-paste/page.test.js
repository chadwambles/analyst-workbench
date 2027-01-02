// What the page remembers, and when it forgets: "Never saved" and R7 in
// specs/safe-to-paste.md.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { newSession, valuesOf, withText } from './session.js';

// The window of a browser, as far as the page uses it.
const listeners = new Map();
const reload = vi.fn();
vi.stubGlobal('window', {
  addEventListener: (name, run) =>
    listeners.set(name, (listeners.get(name) ?? new Set()).add(run)),
  removeEventListener: (name, run) => listeners.get(name)?.delete(run),
  location: { reload },
});
const { pageOf, sessionFor, settled, withAnswer } = await import('./page.js');
const send = (name, event = {}) =>
  listeners.get(name).forEach((run) => run(event));
const asksFirst = () => (listeners.get('beforeunload')?.size ?? 0) > 0;

const EMPTY = {
  session: newSession(),
  draft: null,
  answer: '',
  isLost: false,
  isTouched: false,
  sample: null,
  notice: '',
  round: 0,
};
const withOwn = (change) => (state) => ({ ...state, ...change });
const text = (words) => ({ session: withText(newSession(), words) });

describe('a page', () => {
  const page = pageOf('lists');
  beforeEach(() => page.set(() => ({ ...EMPTY })));
  afterEach(() => page.set(() => ({ ...EMPTY })));

  test('starts empty, and is the same one for the same name', () => {
    const other = pageOf('samples');
    expect(other.get()).toEqual(EMPTY);
    expect(pageOf('samples')).toBe(other);
    expect(other).not.toBe(page);
    page.set(withOwn({ answer: 'Hello' }));
    expect(page.get()).toEqual({ ...EMPTY, answer: 'Hello' });
    expect(other.get().answer).toBe('');
  });

  test('tells who listens, until they stop', () => {
    const listener = vi.fn();
    const stop = page.subscribe(listener);
    page.set(withOwn({ notice: 'One' }));
    expect(listener).toHaveBeenCalledTimes(1);
    stop();
    page.set(withOwn({ notice: 'Two' }));
    expect(listener).toHaveBeenCalledTimes(1);
  });

  test('"Clear everything" keeps only which sample it was, and starts a round', () => {
    page.set(
      withOwn({
        ...text('Dear Maria'),
        draft: 'Dear',
        answer: 'Hi',
        isLost: true,
        isTouched: true,
        notice: 'One',
        sample: 'harbor',
        round: 2,
      }),
    );
    page.clear();
    expect(page.get()).toEqual({ ...EMPTY, sample: 'harbor', round: 3 });
  });

  test.each([
    ['a text', text('Dear Maria')],
    ['what is being typed', { draft: 'Dear' }],
    ['an answer', { answer: 'Dear [Person 1]' }],
  ])('asks before it is closed with %s, once something was done', (_, own) => {
    page.set(withOwn(own));
    expect(asksFirst()).toBe(false);
    page.set(withOwn({ isTouched: true }));
    expect(asksFirst()).toBe(true);
    const event = { preventDefault: vi.fn() };
    send('beforeunload', event);
    expect(event.preventDefault).toHaveBeenCalledTimes(1);
    page.clear();
    expect(asksFirst()).toBe(false);
  });

  test('does not ask when there is nothing to lose', () => {
    page.set(withOwn({ isTouched: true }));
    expect(asksFirst()).toBe(false);
  });

  test('is emptied when somebody leaves the site, with every other one', () => {
    const other = pageOf('samples');
    page.set(withOwn({ ...text('Dear Maria'), isTouched: true }));
    other.set(withOwn({ answer: 'Hi' }));
    send('pagehide');
    expect(page.get().session.text).toBe('');
    expect(other.get().answer).toBe('');
    expect(asksFirst()).toBe(false);
  });

  test('loads again when the browser brings back the old one', () => {
    send('pageshow', { persisted: false });
    expect(reload).not.toHaveBeenCalled();
    send('pageshow', { persisted: true });
    expect(reload).toHaveBeenCalledTimes(1);
  });
});

describe('the words of the open list', () => {
  const state = text('Harbor and Quay');
  const words = [
    { id: 'a', word: 'Harbor', kind: 'project' },
    { id: 'b', word: '  ', kind: 'other' },
    { id: 'c', word: 'Quay', kind: 'place' },
  ];
  test('are looked for, without the empty ones', () => {
    const own = sessionFor(state, { words });
    expect(own.words).toEqual([
      { word: 'Harbor', kind: 'project' },
      { word: 'Quay', kind: 'place' },
    ]);
    expect(own.text).toBe('Harbor and Quay');
    expect(valuesOf(own).map((one) => one.text)).toEqual(['Harbor', 'Quay']);
  });
  test('the same list gives the same session, and another one does not', () => {
    const own = sessionFor(state, { words });
    expect(sessionFor(state, { words })).toBe(own);
    const other = sessionFor(state, { words: words.slice(2) });
    expect(other.words).toEqual([{ word: 'Quay', kind: 'place' }]);
  });
});

describe('what was typed', () => {
  test('goes in first', () => {
    const state = { ...EMPTY, ...text('Old'), draft: 'New' };
    const now = settled(state);
    expect(now.session.text).toBe('New');
    expect(now.draft).toBeNull();
    expect(settled({ ...state, draft: '' }).session.text).toBe('');
    expect(settled(now)).toBe(now);
  });
});

describe('the answer when the real values are gone', () => {
  const given = (answer, isLost) => ({
    ...EMPTY,
    session: { ...newSession(), meanings: { '[Person 1]': {} } },
    answer,
    isLost,
  });
  test('says so without a word that was given, and not for spaces', () => {
    expect(withAnswer(EMPTY, 'Dear [Person 1]')).toEqual({
      ...EMPTY,
      answer: 'Dear [Person 1]',
      isLost: true,
      isTouched: true,
    });
    expect(withAnswer(EMPTY, ' \n').isLost).toBe(false);
    expect(withAnswer(given('', false), 'Dear [Person 1]').isLost).toBe(false);
  });

  // Another answer is one with less than half of it the same, at the start and the end.
  test.each([
    ['abcdefgh', 'abcdefgh', true],
    ['abcdefgh', 'abcdefghij', true],
    ['abcdefgh', 'xyabcdefgh', true],
    ['abcdefgh', 'abxxxxgh', true],
    ['abcdefgh', 'abxxxxxh', false],
    ['abcdefgh', 'abcdxxxx', true],
    ['abcdefgh', 'abcxxxxx', false],
    ['abcdefgh', 'xxxxefgh', true],
    ['abcdefgh', 'xxxxxfgh', false],
    // A letter that is the same at the start counts once.
    ['aaaaaaaa', 'aa', true],
    ['abcdefgh', 'zyxwvuts', false],
  ])('%s and then %s: still lost is %s', (old, typed, isLost) => {
    expect(withAnswer(given(old, true), typed).isLost).toBe(isLost);
  });
});
