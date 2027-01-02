// What the rules find in the 60 prompts that nobody who wrote the code had read before step
// 81.8. At that first opening 45 of the 60 were right: 12 of 50 findings were missed, and 6
// warnings were untrue, of which 4 called something missing that was there.
import { expect, test } from 'vitest';
import { findingsIn } from '../findings.js';
import closed from './closed.json';
import { differences } from './compare.js';

// What is still missed. The rules stay quiet when they aren't sure. Nothing untrue may
// ever be added here.
const MISSED = {
  c30: ['missed 2: Then make a budget for the summer party', 'missed 4: '],
  c33: ['missed 3: user-friendly'],
  c34: ['missed 5: '],
};

test.each(closed.map((one) => [one.id, one]))(
  'AC-24: %s has no untrue finding',
  (id, { prompt, use, expect: wanted }) => {
    expect(differences(findingsIn({ prompt, use }), wanted)).toEqual(
      MISSED[id] ?? [],
    );
  },
);
