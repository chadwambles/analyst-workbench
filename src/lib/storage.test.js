import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { load, putBack, readText, save } from './storage.js';

const TOOL = 'user-story-writer';
const KEY = 'aw:user-story-writer:v1';

// A stand-in for the browser's storage.
let saved;
let storage;

beforeEach(() => {
  saved = new Map();
  storage = {
    getItem: (key) => (saved.has(key) ? saved.get(key) : null),
    setItem: (key, text) => saved.set(key, text),
    removeItem: (key) => saved.delete(key),
  };
  vi.stubGlobal('localStorage', storage);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function failWith(name) {
  return () => {
    throw new DOMException('Storage failed', name);
  };
}

function blockStorage() {
  vi.stubGlobal('localStorage', undefined);
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get: failWith('SecurityError'),
  });
}

describe('save and load', () => {
  test('loading returns what was saved', () => {
    const data = {
      stories: [{ title: 'Café "quotes", commas\nand a new line', checks: [] }],
      selectedId: null,
    };
    expect(save(TOOL, data)).toEqual({ status: 'ok' });
    expect(load(TOOL)).toEqual({ status: 'ok', data });
  });

  test('a later save replaces an earlier one', () => {
    save(TOOL, { n: 1 });
    save(TOOL, { n: 2 });
    expect(load(TOOL).data).toEqual({ n: 2 });
  });

  test('nothing saved yet is empty', () => {
    expect(load(TOOL)).toEqual({ status: 'empty' });
  });

  test('saving does not change the data on screen', () => {
    const data = Object.freeze({ list: Object.freeze([1, 2]) });
    expect(save(TOOL, data).status).toBe('ok');
    expect(data).toEqual({ list: [1, 2] });
  });
});

describe('key format', () => {
  test('uses aw:<tool-id>:v1', () => {
    save(TOOL, {});
    expect([...saved.keys()]).toEqual([KEY]);
  });

  test('tools never see each other', () => {
    save(TOOL, { mine: true });
    expect(load('kpi-cards')).toEqual({ status: 'empty' });
    save('kpi-cards', { mine: false });
    expect(load(TOOL).data).toEqual({ mine: true });
  });

  test.each([undefined, '', 'Story Writer', 'a:b', '-a'])(
    'refuses %j as a tool id',
    (id) => {
      expect(() => load(id)).toThrow('Not a tool id');
      expect(() => save(id, {})).toThrow('Not a tool id');
    },
  );
});

describe('storage blocked', () => {
  test('when the browser refuses all access', () => {
    blockStorage();
    expect(load(TOOL)).toEqual({ status: 'blocked' });
    expect(save(TOOL, { n: 1 })).toEqual({ status: 'blocked' });
  });

  test('when there is no storage at all', () => {
    vi.stubGlobal('localStorage', undefined);
    expect(load(TOOL)).toEqual({ status: 'blocked' });
    expect(save(TOOL, { n: 1 })).toEqual({ status: 'blocked' });
  });

  test('when only writing is refused', () => {
    storage.setItem = failWith('SecurityError');
    expect(save(TOOL, { n: 1 })).toEqual({ status: 'blocked' });
  });
});

describe('a failed save keeps the earlier version', () => {
  beforeEach(() => {
    save(TOOL, { n: 1 });
  });

  afterEach(() => {
    expect(load(TOOL)).toEqual({ status: 'ok', data: { n: 1 } });
  });

  test.each([
    ['QuotaExceededError', 'full'],
    ['NS_ERROR_DOM_QUOTA_REACHED', 'full'],
    ['UnknownError', 'failed'],
  ])('%s is reported as %s', (name, status) => {
    storage.setItem = failWith(name);
    expect(save(TOOL, { n: 2 })).toEqual({ status });
  });

  test('data that cannot be turned into text is reported as failed', () => {
    const loop = {};
    loop.self = loop;
    expect(save(TOOL, loop)).toEqual({ status: 'failed' });
    expect(save(TOOL, undefined)).toEqual({ status: 'failed' });
  });
});

describe('damaged work', () => {
  const text = '{"stories": [';

  beforeEach(() => {
    saved.set(KEY, text);
  });

  test('is reported with the original text', () => {
    expect(load(TOOL)).toEqual({ status: 'damaged', text });
  });

  test('is not replaced by a normal save', () => {
    expect(save(TOOL, { n: 1 })).toEqual({ status: 'damaged' });
    expect(saved.get(KEY)).toBe(text);
  });

  test('is replaced when asked to', () => {
    const result = save(TOOL, { n: 1 }, { replaceDamaged: true });
    expect(result).toEqual({ status: 'ok' });
    expect(load(TOOL).data).toEqual({ n: 1 });
  });
});

describe('putting back what was there', () => {
  test('the text comes back as it was, also none at all', () => {
    expect(readText(TOOL)).toBe(null);
    save(TOOL, { stories: [1] });
    const text = readText(TOOL);
    expect(text).toBe('{"stories":[1]}');
    save(TOOL, { stories: [] });
    expect(putBack(TOOL, text)).toBe(true);
    expect(load(TOOL)).toEqual({ status: 'ok', data: { stories: [1] } });
    expect(putBack(TOOL, null)).toBe(true);
    expect(load(TOOL)).toEqual({ status: 'empty' });
  });

  test('says so when the browser does not allow it', () => {
    blockStorage();
    expect(readText(TOOL)).toBe(null);
    expect(putBack(TOOL, 'x')).toBe(false);
    expect(putBack(TOOL, null)).toBe(false);
  });
});
