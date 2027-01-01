// What the rules find in the 60 texts to build with. AC-28.
import { expect, test } from 'vitest';
import { compare, readAll } from './compare.js';
import open from './open.json';

test.each(readAll(open).map((one) => [one.id, one]))(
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
