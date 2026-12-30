import { describe, expect, test } from 'vitest';
import { namesIn } from './names.js';
import { maskText } from './testPlan.js';

// R12a: which rows a match is in, what counts as the same match, and in which order they
// stand. Each of these once showed a small change in the code that no other test noticed.

const own = (found) => ({ name: 'own', use: 'mask', found, word: 'Zz' });
// rows: [hidden value, other cell]. heading: of the other column.
function matchesOf(found, rows, heading = 'other') {
  const text = rows.map((row) => `"${row.join('","')}"\n`).join('');
  const { matches, problem } = maskText(`own,${heading}\n${text}`, [
    own(found),
    heading,
  ]);
  expect(problem).toBeUndefined();
  return matches.map(({ kind, text, rows, sameRows }) => [
    kind,
    text,
    rows,
    sameRows,
  ]);
}

describe('the same row', () => {
  test('only the part that the row itself hides counts', () => {
    expect(
      matchesOf('name', [
        ['Tove Okonkwo', 'Okonkwo rang Quimby'],
        ['Zorba Quimby', 'Quimby rang Okonkwo'],
        ['', 'Quimby'],
      ]),
    ).toEqual([
      ['part', 'Okonkwo', [2, 3], [2]],
      ['part', 'Quimby', [2, 3, 4], [3]],
    ]);
  });

  test('those in the same row come first, and then by their first row', () => {
    expect(
      matchesOf(
        'name',
        [
          ['Tove Okonkwo', ''],
          ['', 'Quimby'],
          ['', 'Okonkwo'],
          ['Zorba Quimby', ''],
          ['Ilkka Garrick', 'Garrick'],
        ],
        'okonkwo_score',
      ),
    ).toEqual([
      ['part', 'Garrick', [6], [6]],
      ['part', 'Quimby', [3], []],
      ['part', 'okonkwo', [4], []],
    ]);
  });
});

describe('the same match', () => {
  test('a birth date that is written in the same way, whatever is around it', () => {
    expect(
      matchesOf('birth', [
        ['3/25/1984', ''],
        ['', 'on 1984-03-25'],
        ['', 'since 1984-03-25, I think'],
        ['', '19840325'],
      ]),
    ).toEqual([
      ['birth', '1984-03-25', [3, 4], []],
      ['birth', '19840325', [5], []],
    ]);
  });
});

describe('what is found, and what is left alone', () => {
  test.each([
    // A part that is written in codes, with small letters. Nothing may be lost there.
    ['', 'Horv%c3%a1th', 'Horv%c3%a1th', [['whole', 'Horv%c3%a1th']]],
    // "+45 20 27 05 03" without its country code can be a date, so it is asked about.
    ['phone', '+45 20 27 05 03', 'on 2027-05-03', [['tail', '2027-05-03']]],
    // Somebody else's mailbox.
    ['email', 'sam@example.com', 'ravi+work@example.com', []],
    // Only a name of 2 or 3 letters with a number behind it.
    ['', '4823917 Mary', 'x3917', []],
  ])('%s: %s, and then: %s', (found, hidden, cell, expected) => {
    expect(
      matchesOf(found, [
        [hidden, ''],
        ['', cell],
      ]).map(([kind, text]) => [kind, text]),
    ).toEqual(expected);
  });

  test('what stands between "<" and ">" is no part of a name', () => {
    const names = namesIn('Ann <VIP> Quux');
    expect(names).toContainEqual([['ann'], ['quux']]);
    expect(names.flat(2)).not.toContain('vip');
  });
});
