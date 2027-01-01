// What the rules find in the 60 texts to build with. AC-28.
import { expect, test } from 'vitest';
import { compare, readAll } from './compare.js';
import open from './open.json';

// ai-checker wrote these questions before the code, and expected that a visitor has to add
// these. In its check of the finished tool it asked that the tool finds them.
const SINCE = {
  o25: ['key EXAMPLE/EXAMPLE/EXAMPLE/EXAMPLE/EXAMPLE0'],
};
test.each(readAll(open).map((one) => [one.id, one]))(
  'AC-28: %s is right',
  (id, one) => {
    expect(compare(one)).toMatchObject({
      missed: [],
      unsure: [],
      otherMissed: [],
      untrue: [],
      extra: SINCE[id] ?? [],
    });
  },
);
