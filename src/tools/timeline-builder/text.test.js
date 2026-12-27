import { describe, expect, test } from 'vitest';
import { inLanes, isOver, put, stack } from './draw/text.js';

// 7 pixels for a letter, and 8 for a bold one.
const measure = (text, isBold) => text.length * (isBold ? 8 : 7);
const linesOf = (kind, text, width, isNarrow) =>
  put(kind, text, { x: 0, y: 0, width, measure, isNarrow }).lines;

describe('R10: text is wrapped, and never cut', () => {
  test.each([
    // "aaa bbb" is 49 wide.
    ['two words that just fit', 'aaa bbb ccc', 49, ['aaa bbb', 'ccc']],
    ['two that just do not', 'aaa bbb ccc', 48, ['aaa', 'bbb', 'ccc']],
    ['more than one space', ' aaa   bbb\n', 49, ['aaa bbb']],
    ['a word that is too long', 'xxxxxyyyyyzz', 35, ['xxxxx', 'yyyyy', 'zz']],
    [
      'one after another word',
      'aa xxxxxyyyyy bb',
      35,
      ['aa', 'xxxxx', 'yyyyy', 'bb'],
    ],
    ['the end of one, with the next', 'xxxxxyy bb', 35, ['xxxxx', 'yy bb']],
    ['a place smaller than a letter', 'abc', 3, ['a', 'b', 'c']],
    // An emoji is two long, so 14 pixels.
    [
      'emoji, which stay whole',
      '\u{1F680}\u{1F680}\u{1F680}',
      30,
      ['\u{1F680}\u{1F680}', '\u{1F680}'],
    ],
    ['nothing', '', 100, ['']],
  ])('%s', (_, text, width, lines) => {
    expect(linesOf('text', text, width)).toEqual(lines);
  });

  test('a title is bold, dates are smaller, and on a phone text is larger', () => {
    // At 14 pixels: 8 and 7. At 13: 6.5. At 16: 9.14 and 8.
    expect(linesOf('title', 'x'.repeat(10), 79)).toHaveLength(2);
    expect(linesOf('text', 'x'.repeat(10), 79)).toHaveLength(1);
    expect(linesOf('quiet', 'x'.repeat(10), 65)).toHaveLength(1);
    expect(linesOf('text', 'x'.repeat(10), 79, true)).toHaveLength(2);
    expect(linesOf('text', 'x'.repeat(10), 80, true)).toHaveLength(1);
    expect(linesOf('quiet', 'x'.repeat(10), 65, true)).toHaveLength(1);
  });

  test('its box is as wide as its words, and has room for each line', () => {
    const box = put('text', 'aaaa bbb', { x: 5, y: 9, width: 40, measure });
    // Lines of 20 pixels. A little over 28, and no more than it may be.
    expect(box).toMatchObject({ kind: 'text', x: 5, y: 9, height: 40 });
    expect(box.width).toBeGreaterThanOrEqual(28);
    expect(box.width).toBeLessThanOrEqual(40);
    expect(put('text', 'aaaa', { x: 0, y: 0, width: 28, measure }).width).toBe(
      28,
    );
  });
});

test('texts are under each other, and an empty one takes no room', () => {
  const { texts, bottom } = stack(
    [
      { kind: 'title', text: 'One' },
      { kind: 'quiet', text: '' },
      { kind: 'text', text: 'Two', gap: 4 },
      { kind: 'quiet', text: '', gap: 50 },
    ],
    { x: 7, y: 100, width: 200, measure },
  );
  expect(texts.map(({ kind, x, y }) => [kind, x, y])).toEqual([
    ['title', 7, 100],
    ['text', 7, 124],
  ]);
  expect(bottom).toBe(144);
});

test('boxes that only touch are not over each other', () => {
  const box = { x: 10, y: 10, width: 10, height: 10 };
  for (const [x, y, expected] of [
    [10, 10, true],
    [19, 19, true],
    [1, 1, true],
    [20, 10, false],
    [0, 10, false],
    [10, 20, false],
    [10, 0, false],
    [15, 40, false],
    [40, 15, false],
  ]) {
    expect(isOver(box, { ...box, x, y })).toBe(expected);
  }
});

test('R8: "No lane" comes last, and only when it has events', () => {
  const lanes = [{ id: 'l1', name: 'IT', color: 'red' }];
  const [a, b] = [{ lane: 'l1' }, { lane: '' }];
  expect(inLanes({ lanes, events: [b, a] })).toEqual([
    { ...lanes[0], events: [a] },
    { id: '', name: 'No lane', color: '', events: [b] },
  ]);
  expect(inLanes({ lanes, events: [a] })).toEqual([
    { ...lanes[0], events: [a] },
  ]);
});
