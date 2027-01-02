import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { needs } from '../../tools/needs.js';
import { tools } from '../../tools/registry.js';
import {
  find,
  isAlmost,
  isSearch,
  makeIndex,
  MOST_FOUND,
  plain,
  stemOf,
} from './find.js';

const index = makeIndex(tools, needs);
const found = (typed) => find(index, typed).map(({ id }) => id);

test('plain text has no accents, capitals or apostrophes', () => {
  expect(plain("Résumé DON'T")).toBe('resume dont');
  expect(plain('don\u2019t')).toBe('dont');
  expect(plain('A/B r&d e-mail re-open as-is')).toBe(
    'ab rd email reopen as-is',
  );
});

test.each([
  ['compare', 'comparing', 'compared', 'compares'],
  ['plan', 'plans', 'planning', 'planned'],
  ['split', 'splitting', 'splits'],
  ['story', 'stories'],
  ['company', 'companies'],
  ['process', 'processes'],
  ['box', 'boxes'],
  ['test', 'tests', 'tested', 'testing', 'tester', 'testers'],
  ['estimate', 'estimation', 'estimating', 'estimated'],
  ['prioritize', 'prioritization'],
])('%s and its other endings are one word', (...words) => {
  expect(new Set(words.map(stemOf)).size).toBe(1);
});

test('short words and words with a number stay as they are', () => {
  for (const word of ['kpi', 'gas', 'ing', '2027s', 'loss', 'ring']) {
    expect(stemOf(word)).toBe(word);
  }
});

test.each([
  ['chart', 'chart', true],
  ['chart', 'chrat', true],
  ['chart', 'charts', true],
  ['charts', 'chart', true],
  ['chart', 'cart', true],
  ['chart', 'chort', true],
  ['chart', 'hcart', true],
  ['chart', 'chartt', true],
  ['chart', 'cahrs', false],
  ['chart', 'chxry', false],
  ['chart', 'crhat', false],
  ['chart', 'choir', false],
  ['chart', 'charted', false],
  ['chart', 'cat', false],
])('%s and %s: %s', (a, b, expected) => {
  expect(isAlmost(a, b)).toBe(expected);
});

describe('every tool', () => {
  test('has words of its own', () => {
    const without = tools.filter(({ id }) => !needs[id]?.includes(','));
    expect(without.map(({ id }) => id)).toEqual([]);
  });

  test.each(tools.map(({ id, name }) => [name, id]))(
    'typing %s puts it on top',
    (name, id) => {
      expect(found(name)[0]).toBe(id);
      expect(found(` ${name.toUpperCase()} `)[0]).toBe(id);
    },
  );

  test.each(tools.map(({ id }) => [id]))(
    'the first words of %s find it',
    (id) => {
      expect(found(needs[id].split(',')[0].trim()).slice(0, 3)).toContain(id);
    },
  );
});

test.each([
  ['compare two versions of a file', 'file-comparer'],
  ['Comparing two version of a file!', 'file-comparer'],
  ['compair two files', 'file-comparer'],
  ['as is vs to be', 'gap-analysis'],
  ['risk lgo', 'risk-log'],
  ['risk l', 'risk-log'],
  ['A/B test', 'experiment-planner'],
  ['who does what', 'raci-checker'],
])('"%s" gives %s on top', (typed, id) => {
  expect(found(typed)[0]).toBe(id);
});

test('words that fit nothing find nothing', () => {
  for (const typed of ['', '   ', 'zebra', '.*', 'the', 'I need to', '?!']) {
    expect(found(typed)).toEqual([]);
  }
  expect(found('repaint my kitchen')).toEqual([]);
});

test('at most five, and only those that come close to the best', () => {
  for (const typed of ['map', 'story', 'data', 'a', 'sql', 'test']) {
    expect(found(typed).length).toBeLessThanOrEqual(MOST_FOUND);
    expect(found(typed).length).toBeGreaterThan(0);
  }
  expect(found('comparing files')).toEqual(['file-comparer']);
});

// A small site, to see each rule by itself.
const small = (words) =>
  makeIndex(
    [
      { id: 'a', name: 'Garden map', description: 'Draw beds' },
      { id: 'b', name: 'Garden', description: 'Water plants' },
      { id: 'c', name: 'Kitchen', description: 'Cook and draw' },
    ],
    words,
  );
const from = (typed, words = {}) =>
  find(small(words), typed).map(({ id }) => id);

test('the exact name comes first, then the ones with it in their name', () => {
  expect(from('garden')).toEqual(['b', 'a']);
  expect(from('garden', { c: 'garden, garden plan' })).toEqual(['b', 'a', 'c']);
  // Not in the middle of a word.
  expect(from('den')).toEqual([]);
});

test('a tool that is ready comes before one that is not, but not before its exact name', () => {
  const some = [
    { id: 'a', name: 'Garden', description: 'Draw beds', available: false },
    { id: 'b', name: 'Map', description: 'Draw a garden', available: true },
    { id: 'c', name: 'Plan', description: 'Garden beds', available: true },
  ];
  const index = makeIndex(some, {
    a: 'hedges, garden beds',
    b: 'hedges, garden',
    c: 'garden',
  });
  const ids = (typed) => find(index, typed).map(({ id }) => id);
  expect(ids('garden')).toEqual(['a', 'b', 'c']);
  expect(ids('garden beds')).toEqual(['c', 'a']);
  expect(ids('hedges')).toEqual(['b', 'a']);
});

test('its own words count for more than the description', () => {
  expect(from('draw')[0]).toBe('a');
  expect(from('draw', { c: 'draw' })[0]).toBe('c');
});

test('a need typed just as it is listed comes on top', () => {
  const words = { a: 'soup, soup of the day', b: 'soup spoon, soup' };
  expect(from('soup of the day', words)[0]).toBe('a');
});

test('words that belong together count for more', () => {
  const words = { a: 'soup, bowl, spoon', c: 'soup bowl' };
  expect(from('soup bowl', words)).toEqual(['c', 'a']);
});

test('a part of a long sentence has to fit', () => {
  expect(from('water')).toEqual(['b']);
  expect(from('water xylo')).toEqual(['b']);
  expect(from('water xylo yacht zebra quilt violin jigsaw')).toEqual([]);
});

test('a word that is still being typed counts, only at the end', () => {
  expect(from('pla')).toEqual(['b']);
  expect(from('pla xylo')).toEqual([]);
});

const share = (list) => {
  const real = list.filter(({ tool }) => tools.some(({ id }) => id === tool));
  const right = real.filter(({ tool, need }) =>
    found(need).slice(0, 3).includes(tool),
  );
  return right.length / real.length;
};
const read = (name) =>
  JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'));

test('small words and the first letter are no search yet', () => {
  for (const typed of ['', ' ', 'I need', 'how do I ', 'x', 'I want to c']) {
    expect(isSearch(typed), typed).toBe(false);
  }
  for (const typed of ['co', 'ux', 'qa ', 'I need a map', '\u{1F600}', '?!']) {
    expect(isSearch(typed), typed).toBe(true);
  }
});

test('one and more of the same thing are the same word', () => {
  for (const [one, many] of [
    ['table', 'tables'],
    ['variable', 'variables'],
    ['status', 'statuses'],
    ['story', 'stories'],
    ['process', 'processes'],
    ['match', 'matches'],
    ['index', 'indexes'],
    ['rule', 'rules'],
    ['file', 'files'],
  ]) {
    expect(stemOf(many), many).toBe(stemOf(one));
  }
  expect(found('tables')).toEqual(found('table'));
});

test('a roadmap is not the tool for a gantt chart', () => {
  expect(found('gantt chart')[0]).not.toBe('outcome-roadmap');
});

test('a letter wrong is looked for in the words as they are written', () => {
  const words = { c: 'invoicing' };
  expect(from('invoicnig', words)).toEqual(['c']);
  expect(from('invoiceng', words)).toEqual(['c']);
  expect(from('invxxcing', words)).toEqual([]);
});

// Written by somebody who never saw the rules. 280 of them were there to make the
// words with. The other 392, in four sets, were each counted once before anyone read
// them, against all 56 tools of the plan: right in the first three for 43 of 56, 98 of
// 112, 99 of 112 and 82 of 112. After that they made the words better too. So this only
// keeps what was learned. It is not a measure of how well it finds for someone new.
test('the needs that were learned from still find their tool', () => {
  expect(share(read('./needs-seen.json'))).toBeGreaterThanOrEqual(0.95);
});

// AC-35. A fifth set, by somebody who never saw the rules or the other sets. Never read
// it to improve the words, or it stops measuring anything. The browser test uses it too.
test('most needs that nobody learned from find their tool', () => {
  expect(share(read('./needs-closed.json'))).toBeGreaterThanOrEqual(0.7);
});

describe('in a small site', () => {
  const small = (needs) =>
    makeIndex(
      Object.keys(needs).map((id) => ({
        id,
        name: `Tool ${id}`,
        description: '',
      })),
      needs,
    );
  const firstOf = (needs, typed) =>
    find(small(needs), typed).map(({ id }) => id);

  test('words that belong together say more than each by itself', () => {
    const needs = {
      a: 'late, orders, truck',
      b: 'late orders, truck',
      c: 'soap',
      d: 'milk',
    };
    expect(firstOf(needs, 'orders that are late')).toEqual(['b', 'a']);
  });

  test('a need typed just as it is written goes first', () => {
    const needs = { a: 'milk soap', b: 'soap milk', c: 'tea', d: 'salt' };
    expect(firstOf(needs, 'soap milk')).toEqual(['b', 'a']);
    expect(firstOf(needs, 'milk soap')).toEqual(['a', 'b']);
  });

  test('only small words find the need that has them, and nothing else', () => {
    const needs = { a: 'as is, milk', b: 'soap', c: 'it' };
    expect(firstOf(needs, 'what is it as is')).toEqual(['a']);
    expect(firstOf(needs, 'it')).toEqual([]);
  });

  test('a short word is only the start of a longer one while it is typed', () => {
    const needs = { a: 'milk', b: 'soap', c: 'orders' };
    expect(firstOf(needs, 'mi')).toEqual(['a']);
    expect(firstOf(needs, 'm')).toEqual([]);
    expect(firstOf(needs, 'mi soap')).toEqual(['b']);
    // Four letters are too few to guess that one is wrong.
    expect(firstOf(needs, 'mlik tea')).toEqual([]);
    expect(firstOf(needs, 'odrers tea')).toEqual(['c']);
  });
});

test.each([
  ['x', false],
  ['x ', true],
  ['x cake', true],
  ['cake x', true],
  ['xy', true],
])('"%s" is something to look for: %s', (typed, expected) => {
  expect(isSearch(typed)).toBe(expected);
});
