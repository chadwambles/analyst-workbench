// What the rules find in the 60 sets that nobody who wrote the code had read before step 84.7.
// At that first opening 57 of the 60 were right. Nothing was missed, and 4 warnings in three
// sets were untrue.
import { expect, test } from 'vitest';
import { canBeName } from '../limits.js';
import closed from './closed.json';
import { compare, readAll } from './compare.js';

test.each(readAll(closed).map((one) => [one.id, one]))(
  'AC-11: %s is right',
  (_, one) => {
    expect(compare(one)).toEqual({ missed: [], untrue: [] });
    expect(canBeName(one.set.name)).toBe(one.nameOk);
  },
);
