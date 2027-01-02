// What the rules find in the 60 texts that nobody who wrote the code had read before step
// 82.8. At that first opening 57 of the 60 were right. One piece of a key and one date of
// birth were missed, and "AI" was taken for a name. Names are counted apart: 42 of 76.
import { expect, test } from 'vitest';
import closed from './closed.json';
import { compare, readAll } from './compare.js';

test.each(readAll(closed).map((one) => [one.id, one]))(
  'AC-28: %s is right',
  (_, one) => {
    expect(compare(one)).toMatchObject({
      missed: [],
      unsure: [],
      otherMissed: [],
      untrue: [],
      extra: [],
    });
  },
);

test('AC-28: no fewer names are found than at the first opening', () => {
  const all = readAll(closed).map(compare);
  const missed = all.flatMap(({ namesMissed }) => namesMissed).length;
  expect(missed).toBeLessThanOrEqual(34);
});
