// What the rules find in the 60 sets to build with. AC-19.
import { expect, test } from 'vitest';
import { canBeName } from '../limits.js';
import open from './open.json';
import { compare, readAll } from './compare.js';

test.each(readAll(open).map((one) => [one.id, one]))(
  'AC-19: %s is right',
  (_, one) => {
    expect(compare(one)).toEqual({ missed: [], untrue: [] });
    expect(canBeName(one.set.name)).toBe(one.nameOk);
  },
);
