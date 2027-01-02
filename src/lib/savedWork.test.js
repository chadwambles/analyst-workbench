import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  createSavedWork,
  isAllSaved,
  SAVE_DELAY,
  saveAll,
} from './savedWork.js';

const KEY = 'aw:sample-tool:v1';
const EMPTY = { items: [], open: null };

let saved;
let work;
let stop;

const items = (...names) => ({ items: names, open: null });
const add = (name) => (data) => ({ ...data, items: [...data.items, name] });
const stored = () => JSON.parse(saved.get(KEY) ?? 'null');
const reason = () => work.getState().problem?.reason;

function open() {
  work = createSavedWork('sample-tool', {
    empty: EMPTY,
    isValid: (data) => Array.isArray(data?.items),
    isSame: (a, b) => JSON.stringify(a.items) === JSON.stringify(b.items),
  });
  stop = work.start();
}

function otherTabSaves(data, { tellThisTab = true } = {}) {
  saved.set(KEY, JSON.stringify(data));
  if (tellThisTab) {
    window.dispatchEvent(Object.assign(new Event('storage'), { key: KEY }));
  }
}

beforeEach(() => {
  vi.useFakeTimers();
  saved = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, text) => saved.set(key, text),
  });
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal(
    'document',
    Object.assign(new EventTarget(), { visibilityState: 'visible' }),
  );
});

afterEach(() => {
  // What waits to be saved is shared by the whole page.
  stop?.();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('a save by another tab while this one opens is noticed', () => {
  saved.set(KEY, JSON.stringify(items('a')));
  work = createSavedWork('sample-tool', {
    empty: EMPTY,
    isValid: (data) => Array.isArray(data?.items),
    isSame: (a, b) => JSON.stringify(a.items) === JSON.stringify(b.items),
  });
  otherTabSaves(items('a', 'b'));
  expect(reason()).toBeUndefined();
  stop = work.start();
  expect(reason()).toBe('changed');
  expect(work.getState().data).toEqual(items('a'));
});

test('a change made while this tab opens is not taken for one by another tab', () => {
  saved.set(KEY, JSON.stringify(items('a')));
  work = createSavedWork('sample-tool', {
    empty: EMPTY,
    isValid: (data) => Array.isArray(data?.items),
    isSame: (a, b) => JSON.stringify(a.items) === JSON.stringify(b.items),
  });
  work.update(add('b'));
  stop = work.start();
  expect(reason()).toBeUndefined();
  vi.advanceTimersByTime(SAVE_DELAY);
  expect(reason()).toBeUndefined();
  expect(stored()).toEqual(items('a', 'b'));
});

test('a change made while this tab opens never goes over a save by another tab', () => {
  saved.set(KEY, JSON.stringify(items('a')));
  work = createSavedWork('sample-tool', {
    empty: EMPTY,
    isValid: (data) => Array.isArray(data?.items),
    isSame: (a, b) => JSON.stringify(a.items) === JSON.stringify(b.items),
  });
  work.update(add('b'));
  otherTabSaves(items('a', 'c'));
  stop = work.start();
  expect(reason()).toBe('changed');
  vi.advanceTimersByTime(SAVE_DELAY);
  expect(stored()).toEqual(items('a', 'c'));
  expect(work.getState().data).toEqual(items('a', 'b'));
});

describe('saving', () => {
  test('a first visit starts empty and saves nothing by itself', () => {
    open();
    expect(work.getState()).toEqual({ data: EMPTY, problem: null });
    vi.runAllTimers();
    stop();
    expect(saved.size).toBe(0);
  });

  test('a change is saved within half a second, also while typing', () => {
    open();
    expect(SAVE_DELAY).toBeLessThan(500);
    work.update(add('a'));
    vi.advanceTimersByTime(SAVE_DELAY - 100);
    work.update(add('b'));
    vi.advanceTimersByTime(100);
    expect(stored()).toEqual(items('a', 'b'));
  });

  test('a change that changes nothing is not saved', () => {
    open();
    work.update((data) => data);
    vi.runAllTimers();
    expect(saved.size).toBe(0);
  });

  test.each([
    ['leaving the page', () => window.dispatchEvent(new Event('pagehide'))],
    [
      'hiding the page',
      () => {
        document.visibilityState = 'hidden';
        document.dispatchEvent(new Event('visibilitychange'));
      },
    ],
    ['closing the tool', () => stop()],
  ])('%s saves at once', (_, leave) => {
    open();
    work.update(add('a'));
    leave();
    expect(stored()).toEqual(items('a'));
  });

  test('a failed save keeps the work, and the next change tries again', () => {
    open();
    const { setItem } = localStorage;
    localStorage.setItem = () => {
      throw new DOMException('Full', 'QuotaExceededError');
    };
    work.update(add('a'));
    vi.runAllTimers();
    expect(reason()).toBe('full');
    expect(work.getState().data).toEqual(items('a'));
    localStorage.setItem = setItem;
    work.update(add('b'));
    vi.runAllTimers();
    expect(reason()).toBeUndefined();
    expect(stored()).toEqual(items('a', 'b'));
  });
});

describe('damaged work', () => {
  test.each([
    ['broken text', '{"items'],
    ['the wrong shape', '{"items":1}'],
  ])('%s is kept until it is replaced', (_, text) => {
    saved.set(KEY, text);
    open();
    expect(work.getState()).toEqual({
      data: EMPTY,
      problem: { reason: 'damaged', text },
    });
    work.update(add('new'));
    vi.runAllTimers();
    stop();
    expect(saved.get(KEY)).toBe(text);
    work.replaceSaved();
    expect(stored()).toEqual(items('new'));
    expect(reason()).toBeUndefined();
  });
});

describe('another tab', () => {
  beforeEach(() => {
    saved.set(KEY, JSON.stringify(items('a')));
    open();
  });

  test('a change there stops saving here', () => {
    otherTabSaves(items('a', 'theirs'));
    expect(reason()).toBe('changed');
    work.update(add('mine'));
    vi.runAllTimers();
    stop();
    expect(stored()).toEqual(items('a', 'theirs'));
  });

  test('a change this tab was never told about is not saved over', () => {
    otherTabSaves(items('a', 'theirs'), { tellThisTab: false });
    work.update(add('mine'));
    vi.runAllTimers();
    expect(reason()).toBe('changed');
    expect(stored()).toEqual(items('a', 'theirs'));
  });

  test('the newer work can be loaded', () => {
    work.update(add('mine'));
    otherTabSaves(items('a', 'theirs'));
    work.loadSaved();
    expect(work.getState()).toEqual({
      data: items('a', 'theirs'),
      problem: null,
    });
    work.update(add('more'));
    vi.runAllTimers();
    expect(stored()).toEqual(items('a', 'theirs', 'more'));
  });

  test('after the newer work is loaded, changes are saved again', () => {
    saved.set(KEY, JSON.stringify(items('a')));
    open();
    otherTabSaves(items('a', 'b'), { tellThisTab: false });
    work.update(add('c'));
    vi.advanceTimersByTime(SAVE_DELAY);
    expect(reason()).toBe('changed');
    work.loadSaved();
    work.update(add('d'));
    vi.advanceTimersByTime(SAVE_DELAY);
    expect(stored()).toEqual(items('a', 'b', 'd'));
  });

  test('the same goes when the message came while a change was waiting to be saved', () => {
    saved.set(KEY, JSON.stringify(items('a')));
    open();
    work.update(add('c'));
    otherTabSaves(items('a', 'b'));
    vi.advanceTimersByTime(SAVE_DELAY);
    work.loadSaved();
    work.update(add('d'));
    vi.advanceTimersByTime(SAVE_DELAY);
    expect(stored()).toEqual(items('a', 'b', 'd'));
  });

  test('newer work that is loaded at once gets its own time before a save', () => {
    saved.set(KEY, JSON.stringify(items('a')));
    open();
    work.update(add('c'));
    otherTabSaves(items('a', 'b'));
    vi.advanceTimersByTime(SAVE_DELAY - 1);
    work.loadSaved();
    work.update(add('d'));
    vi.advanceTimersByTime(1);
    expect(stored()).toEqual(items('a', 'b'));
    vi.advanceTimersByTime(SAVE_DELAY);
    expect(stored()).toEqual(items('a', 'b', 'd'));
  });

  test('a change there that is taken back ends the message, and saving goes on', () => {
    saved.set(KEY, JSON.stringify(items('a')));
    open();
    otherTabSaves(items('a', 'b'));
    expect(reason()).toBe('changed');
    otherTabSaves(items('a'));
    expect(reason()).toBeUndefined();
    work.update(add('c'));
    vi.advanceTimersByTime(SAVE_DELAY);
    expect(stored()).toEqual(items('a', 'c'));
  });

  test('what is here can be kept', () => {
    work.update(add('mine'));
    otherTabSaves(items('a', 'theirs'));
    work.replaceSaved();
    expect(stored()).toEqual(items('a', 'mine'));
    expect(reason()).toBeUndefined();
  });

  test('the same work there is not a change', () => {
    otherTabSaves({ ...items('a'), open: 'a' });
    expect(reason()).toBeUndefined();
    work.update(add('mine'));
    vi.runAllTimers();
    expect(stored()).toEqual(items('a', 'mine'));
  });
});

test('older saved work is completed when it is read, and damaged work is kept as it was', () => {
  const start = (data) => {
    saved.set(KEY, JSON.stringify(data));
    work = createSavedWork('sample-tool', {
      empty: EMPTY,
      isValid: (all) => Array.isArray(all?.items) && all.isNow === true,
      isSame: (a, b) => JSON.stringify(a) === JSON.stringify(b),
      complete: (all) => ({ ...all, isNow: true }),
    });
    stop = work.start();
    stop();
  };
  start(items('a'));
  expect(work.getState()).toEqual({
    data: { ...items('a'), isNow: true },
    problem: null,
  });
  start({ items: 'x' });
  expect(work.getState().problem).toEqual({
    reason: 'damaged',
    text: '{"items":"x"}',
  });
});

describe('saveAll, before leaving for the backup', () => {
  test('saves what still waits', () => {
    open();
    expect(saveAll()).toBe(true);
    work.update(add('a'));
    expect(stored()).toBe(null);
    expect(saveAll()).toBe(true);
    expect(stored()).toEqual(items('a'));
  });

  test('says no while a change can not be saved, and yes once it is', () => {
    open();
    const { setItem } = localStorage;
    localStorage.setItem = () => {
      throw new DOMException('Full', 'QuotaExceededError');
    };
    work.update(add('a'));
    expect(saveAll()).toBe(false);
    localStorage.setItem = setItem;
    expect(saveAll()).toBe(true);
    expect(stored()).toEqual(items('a'));
  });

  test('says no while another tab has other work, until one is chosen', () => {
    open();
    work.update(add('mine'));
    otherTabSaves(items('theirs'));
    expect(saveAll()).toBe(false);
    expect(stored()).toEqual(items('theirs'));
    work.loadSaved();
    expect(saveAll()).toBe(true);
  });

  test('a tool that was left does not count', () => {
    open();
    localStorage.setItem = () => {
      throw new DOMException('Full', 'QuotaExceededError');
    };
    work.update(add('a'));
    stop();
    expect(saveAll()).toBe(true);
  });

  test('it is known whether the last work that left was saved', () => {
    open();
    work.update(add('a'));
    stop();
    expect(isAllSaved()).toBe(true);
    open();
    localStorage.setItem = () => {
      throw new DOMException('Full', 'QuotaExceededError');
    };
    work.update(add('b'));
    expect(isAllSaved()).toBe(false);
    stop();
    expect(isAllSaved()).toBe(false);
  });
});

describe('a part that stays on the page', () => {
  // Names with a star are never saved.
  const isOpen = (name) => !name.startsWith('*');
  const openKept = () => {
    work = createSavedWork('kept-tool', {
      empty: EMPTY,
      isValid: (data) => Array.isArray(data?.items),
      isSame: (a, b) => JSON.stringify(a.items) === JSON.stringify(b.items),
      toSave: (data) => ({ ...data, items: data.items.filter(isOpen) }),
      withUnsaved: (data, was) => ({
        ...data,
        items: [...data.items, ...was.items.filter((one) => !isOpen(one))],
      }),
    });
    stop = work.start();
  };
  const inFile = () => JSON.parse(saved.get('aw:kept-tool:v1') ?? 'null');

  test('is not saved, and is still there on another page of the site', () => {
    openKept();
    work.update(add('a'));
    work.update(add('*b'));
    vi.advanceTimersByTime(SAVE_DELAY);
    expect(inFile().items).toEqual(['a']);
    expect(work.getState().data.items).toEqual(['a', '*b']);
    expect(saveAll()).toBe(true);
    stop();
    openKept();
    expect(work.getState().data.items).toEqual(['a', '*b']);
    expect(work.getState().problem).toBeNull();
  });

  test('stays when the work of another tab is taken', () => {
    openKept();
    work.update(() => items('a', '*b'));
    vi.advanceTimersByTime(SAVE_DELAY);
    saved.set('aw:kept-tool:v1', JSON.stringify(items('a', 'c')));
    window.dispatchEvent(
      Object.assign(new Event('storage'), { key: 'aw:kept-tool:v1' }),
    );
    expect(reason()).toBe('changed');
    work.loadSaved();
    expect(work.getState().data.items).toEqual(['a', 'c', '*b']);
    expect(reason()).toBeUndefined();
  });
});
