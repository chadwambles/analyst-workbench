import { describe, expect, test } from 'vitest';
import { createRanking, newOption } from './logic.js';
import { addSeveral, cellsOf } from './paste.js';

const add = (method, text, options = []) => {
  let id = 0;
  return addSeveral(
    { ...createRanking('r1', 'now', method), options },
    text,
    () => `new-${(id += 1)}`,
  );
};
const read = (method, text) =>
  add(method, text).ranking.options.map((option) =>
    cellsOf(method).map((part) => option[part]),
  );

describe('R9. Adding several at once', () => {
  test('takes the cells of the method, in the order on screen', () => {
    expect(
      read('rice', 'Dark mode\t1200\t2 High\t80%\t3\tAsked for\r\nSearch\t5'),
    ).toEqual([
      ['Dark mode', '1200', '2', '80', '3', 'Asked for'],
      ['Search', '5', '', '', '', ''],
    ]);
    expect(read('wsjf', 'Dark mode\t8\t5\t1\t3\tWhy')).toEqual([
      ['Dark mode', '8', '5', '1', '3', 'Why'],
    ]);
    expect(read('moscow', "Dark mode\twon't\t\tLater")).toEqual([
      ['Dark mode', 'wont', '', 'Later'],
    ]);
  });

  test('takes a plain list, with marks and empty lines', () => {
    expect(
      read('moscow', '- One\n\n\u2022 Two, with a comma\nThree').map(
        ([name]) => name,
      ),
    ).toEqual(['One', 'Two, with a comma', 'Three']);
  });

  test('a cell with line breaks stays one cell', () => {
    expect(read('moscow', 'One\tmust\t1\t"First\nsecond"')).toEqual([
      ['One', 'must', '1', 'First second'],
    ]);
  });

  test('a number that can not be used stays as typed', () => {
    expect(read('rice', 'One\t1,000\t\t\tlots')).toEqual([
      ['One', '1,000', '', '', 'lots', ''],
    ]);
  });

  test('new ones go at the end', () => {
    const { ranking, ids, message } = add('rice', 'One', [newOption('mine')]);
    expect(ranking.options.map(({ id }) => id)).toEqual(['mine', 'new-1']);
    expect(ids).toEqual(['new-1']);
    expect(message).toBe('Added 1 option.');
  });

  test.each([
    [
      'rice',
      'One\nTwo\t1\tHuge',
      'Line 2: "Huge" is not an impact. It can be 3, 2, 1, 0.5 or 0.25. Nothing was added.',
    ],
    [
      'wsjf',
      'One\t4',
      'Line 1: "4" is not a value. It can be 1, 2, 3, 5, 8, 13 or 20. Nothing was added.',
    ],
    [
      'moscow',
      'One\tmust\t1\twhy\textra',
      'Line 1: There are more than 4 cells. Nothing was added.',
    ],
    [
      'rice',
      'x'.repeat(121),
      'Line 1: The name is 121 characters. The limit is 120. Nothing was added.',
    ],
    [
      'rice',
      `One\t${'1'.repeat(21)}`,
      'Line 1: The reach is 21 characters. The limit is 20. Nothing was added.',
    ],
    ['rice', ' \n\t', 'There is nothing to add yet.'],
  ])('%s refuses %j', (method, text, problem) => {
    expect(add(method, text)).toEqual({ problem });
  });

  test('there are 200 at most', () => {
    const options = Array.from({ length: 199 }, (_, i) => newOption(`o${i}`));
    expect(add('rice', 'One', options).ids).toHaveLength(1);
    expect(add('rice', 'One\nTwo', options).problem).toBe(
      'That would make 201 options. The limit is 200. Nothing was added.',
    );
  });
});

describe('R9. At the limits of a paste', () => {
  test('a name and a reason can be as long as their limits', () => {
    const name = 'x'.repeat(120);
    const why = 'y'.repeat(240);
    expect(read('moscow', ` ${name} \tmust\t1\t ${why} `)).toEqual([
      [name, 'must', '1', why],
    ]);
    expect(add('moscow', `One\tmust\t1\t${why}y`).problem).toBe(
      'Line 1: The reason is 241 characters. The limit is 240. Nothing was added.',
    );
  });

  test('says how many were added', () => {
    expect(add('rice', 'One\nTwo').message).toBe('Added 2 options.');
  });
});
