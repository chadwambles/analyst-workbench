import process from 'node:process';
import { describe, expect, test } from 'vitest';
import { namesIn } from './names.js';
import { maskText } from './testPlan.js';

// What came out when every small change of the search was compared with the real one:
// names that a hidden cell has, and that weren't looked for.

const inCsv = (text) => `"${text.replaceAll('"', '""')}"`;
function textsOf(heading, hidden, cell) {
  const { matches, problem } = maskText(
    `${inCsv(heading)},Other\n${inCsv(hidden)},\n,${inCsv(cell)}\n`,
    [{ name: heading, use: 'mask', found: 'name', word: 'Zz' }, 'Other'],
  );
  expect(problem).toBeUndefined();
  return matches.map(({ text }) => text);
}

describe('a username under a heading for people', () => {
  test.each([
    'jane_whitcombe84',
    'jane_whitcombe',
    'JANE_WHITCOMBE1',
    'jane.whitcombe2',
    'jane_whitcombe84; raj_patel2',
    'raj_patel2, jane_whitcombe84',
    'Tessa Drummond (jane_whitcombe84)',
  ])('%s', (hidden) => {
    expect(textsOf('Owner', hidden, 'jwhitcombe')).toEqual(['jwhitcombe']);
    expect(textsOf('Owner', hidden, 'Whitcombe rang')).toEqual(['Whitcombe']);
    expect(textsOf('Owner', hidden, 'Jane Whitcombe rang').join(' ')).toContain(
      'Jane',
    );
  });

  test('a last name of two words is no username', () => {
    expect(textsOf('last_name', 'Garcia-Lopez', 'glopez')).toEqual([]);
    expect(textsOf('last_name', 'garcia-lopez', 'glopez')).toEqual([]);
  });

  test('an extension is none', () => {
    expect(textsOf('Owner', 'Mary Okonkwo x204', 'x204')).toEqual([]);
  });
});

describe('a name with something in brackets in the middle', () => {
  test.each([
    'Mary (Mimi) Okonkwo',
    'Mary [Mimi] Okonkwo',
    'Mary (she/her) Okonkwo',
    'Mary <mary@example.com> Okonkwo',
    'Mary  (Mimi)  Okonkwo',
    'Mary (Mimi) (she/her) [VIP] Okonkwo',
  ])('%s', (hidden) => {
    for (const login of ['mokonkwo', 'okonkwom', 'maryo']) {
      expect(textsOf('Owner', hidden, login)).toEqual([login]);
    }
    expect(textsOf('Owner', hidden, 'Okonkwo rang')).toEqual(['Okonkwo']);
  });
});

test.skipIf(process.env.TOOL)('a cell with many spaces takes no time', () => {
  const start = performance.now();
  namesIn(`Mary${' '.repeat(100_000)}Okonkwo`);
  expect(performance.now() - start).toBeLessThan(500);
});

describe('a name of many words', () => {
  test.each([
    ['Juan Carlos de la Cruz y Martinez', 'Martinez', 'jmartinez'],
    ['Zorba Ilkka Tove Wim Quimby Pell Arden', 'Arden', 'zarden'],
  ])('%s', (hidden, last, login) => {
    expect(textsOf('Owner', hidden, `${last} rang`)).toEqual([last]);
    expect(textsOf('Owner', hidden, login)).toEqual([login]);
  });
});
