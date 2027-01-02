import { expect, test } from 'vitest';
import { allClaims } from './split.js';
import { wrongSum, wrongTotals } from './sums.js';

// What the mutation tests of milestone 83 brought to light.
const claims = (answer) => allClaims(answer).map(({ text }) => text);

test('a percentage with a subject of its own is never compared', () => {
  const rose = 'Sales rose from $200 to $250, 40%';
  expect(wrongSum(`${rose} more visitors came.`)).toBeNull();
  expect(wrongSum(`${rose} more.`)?.words).toContain('25% more');
});

test('a wrong total in a table is found, also with a row under it', () => {
  const table = (...rows) =>
    ['| What | Cost |', '| --- | --- |', ...rows].join('\n');
  const rows = ['| Food | 200 |', '| Rent | 250 |', '| Total | 500 |'];
  for (const answer of [
    table(...rows),
    table(...rows, '| Paid | 100 |'),
    table(...rows.slice(0, 2), '| **Total** | 500 |', '| Paid | 100 |'),
  ]) {
    const found = wrongTotals(answer);
    expect(found).toHaveLength(1);
    expect(found[0].words).toContain('200 and 250 make 450');
  }
  // "Total" above the first column is no row with a total.
  expect(
    wrongTotals('| Total | Cost |\n| --- | --- |\n| A | 1 |\n| B | 2 |'),
  ).toEqual([]);
});

test('a sentence that goes on after a sign stays one claim', () => {
  for (const text of [
    'The guide asked "Is it open?" and left 3 keys.',
    'Yahoo! has 3 offices.',
    'He waited... and left 3 keys.',
    'He waited\u2026 and left 3 keys.',
  ])
    expect(claims(text)).toEqual([text]);
  expect(claims('It has 3 floors! It has 40 rooms.')).toHaveLength(2);
});

test('the numbers in a finding are those of the text', () => {
  expect(wrongSum('0.125 and 0.250 make 0.500 in total.')?.words).toContain(
    '0.125 and 0.25 make 0.375, and it says 0.5.',
  );
  expect(wrongSum('0.1 and 0.2 make 0.5 in total.')?.words).toContain(
    '0.1 and 0.2 make 0.3,',
  );
});
