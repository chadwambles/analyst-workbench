// What the rules find in the 60 prompts to build with.
import { expect, test } from 'vitest';
import { findingsIn } from '../findings.js';
import open from './open.json';
import { differences } from './compare.js';

test.each(open.map((one) => [one.id, one]))(
  'AC-24: %s is right',
  (_, { prompt, use, expect: wanted }) => {
    expect(differences(findingsIn({ prompt, use }), wanted)).toEqual([]);
  },
);
