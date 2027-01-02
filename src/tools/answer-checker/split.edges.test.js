// The edges of rule R8: where a sentence ends, and what counts in it.
import { describe, expect, test } from 'vitest';
import {
  allClaims,
  claimsIn,
  hasQuote,
  isQuotedIn,
  sayWhy,
  sentencesIn,
  strongWordIn,
} from './split.js';

const claimsOf = (answer) => allClaims(answer).map(({ text }) => text);
const whyFor = (answer) => allClaims(answer).map(({ why }) => why);
const list = (...lines) => lines.join('\n');

describe('tables', () => {
  test.each([
    [
      'without bars at the sides',
      list('Name | Rooms', '--- | ---', 'Hall | 12'),
      ['Name: Hall. Rooms: 12.'],
    ],
    [
      'without spaces',
      list('|Name|Rooms|', '|-|-|', '|Hall|12|'),
      ['Name: Hall. Rooms: 12.'],
    ],
    [
      'with spaces around it',
      list('  | Name | Rooms |  ', '  |---|---|  ', '  | Hall | 12 |  '),
      ['Name: Hall. Rooms: 12.'],
    ],
    [
      'with an empty cell',
      list('| Name | Note | Rooms |', '|-|-|-|', '| Hall | | 12 |'),
      ['Name: Hall. Rooms: 12.'],
    ],
    [
      'with a cell that has no heading',
      list('| Name | |', '|-|-|', '| Hall | 12 rooms | 3 doors |'),
      ['Name: Hall. 12 rooms. 3 doors.'],
    ],
    [
      'with periods in a cell',
      list('| Name | Size |', '|-|-|', '| Hall | 3.5 meters. |'),
      ['Name: Hall. Size: 3.5 meters.'],
    ],
    [
      'with a sentence right under it',
      list('| Name | Rooms |', '|-|-|', '| Hall | 12 |', 'It has 3 doors.'),
      ['Name: Hall. Rooms: 12.', 'It has 3 doors.'],
    ],
    [
      'with the line breaks of Windows',
      '| Name | Rooms |\r\n|-|-|\r\n| Hall | 12 |\r\n',
      ['Name: Hall. Rooms: 12.'],
    ],
  ])('R8 a table %s', (name, answer, claims) => {
    expect(claimsOf(answer)).toEqual(claims);
  });
});

describe('where a sentence ends', () => {
  test.each([
    [
      'not in a quote',
      'The guide said "It is open. It has 3 doors. Come in" to 9 people.',
      1,
    ],
    [
      'not in a second quote',
      'The guide said "It has 3 doors. Come in" twice. Then 9 people said "We have 4 keys. Thanks" to all.',
      2,
    ],
    [
      'after a quote with its own period',
      'The guide said "It has 3 doors." The hall has 9 rooms.',
      2,
    ],
    [
      'after a question about one letter',
      'Is the hall with 9 rooms plan A? It has 3 doors.',
      2,
    ],
    [
      'after "no" when a number comes later',
      'For 9 of them it is a no. The hall has 12 doors.',
      2,
    ],
    ['not at "5p.m."', 'At 5p.m. John Smith left the building.', 1],
    [
      'not in front of a small letter',
      'It has 3 doors, keys etc. and 4 rooms.',
      1,
    ],
    ['not at the end of a line', 'The hall\nhas 12 doors\nand 3 keys.', 1],
    ['at a line of spaces', 'It has 3 doors\n  \nIt has 4 keys', 2],
    ['after "U.S." at the end', 'In 2014 they moved to the U.S.', 1],
  ])('R8 %s', (name, answer, count) => {
    const claims = claimsOf(answer);
    expect(claims).toHaveLength(count);
    expect(claims.join(' ')).toBe(answer.replace(/\s+/g, ' '));
  });

  test.each([
    ['The hall\nhas 12 doors.', 'The hall has 12 doors.'],
    ['The hall\r\nhas 12 doors.', 'The hall has 12 doors.'],
    ['The hall  \nhas 12 doors.', 'The hall has 12 doors.'],
    ['> The hall\n> has 12 doors.', 'The hall has 12 doors.'],
  ])('R8 %j is one line', (answer, claim) => {
    expect(claimsOf(answer)).toEqual([claim]);
  });
});

describe('lines that are no plain sentence', () => {
  test.each([
    [
      'pairs with the line breaks of Windows',
      'Founded: 1998\r\nStaff: 120\r\nRooms: 7',
      ['Founded: 1998', 'Staff: 120', 'Rooms: 7'],
    ],
    [
      'a sentence that goes on with a colon in it',
      'The museum has in its\nWest wing: 12 rooms.',
      ['The museum has in its West wing: 12 rooms.'],
    ],
    [
      'an item on two lines',
      '- The hall has\n  12 doors\n- It is open',
      ['The hall has 12 doors'],
    ],
    [
      'an item in an item',
      '- The hall has 12 doors\n  - The door has 3 keys',
      ['The hall has 12 doors', 'The door has 3 keys'],
    ],
    [
      'a sentence right under an item',
      '- The hall has 12 doors\nIt is quiet.',
      ['The hall has 12 doors'],
    ],
    [
      'code right under a sentence',
      'The hall\nhas 12 doors:\n```\nlimit = 2014\n```\nIt has 3 keys.',
      ['The hall has 12 doors:', 'It has 3 keys.'],
    ],
    [
      'a bold line as a heading',
      '**The museum since 1987**\nIt is open.',
      ['**The museum since 1987**'],
    ],
    [
      'a heading without its marks',
      '##  The museum since 1987  ',
      ['The museum since 1987'],
    ],
    [
      'a source with spaces around it',
      '  [1] Park, B. (2019). Short forms win.  ',
      ['[1] Park, B. (2019). Short forms win.'],
    ],
  ])('R8 %s', (name, answer, claims) => {
    expect(claimsOf(answer)).toEqual(claims);
  });

  test('R8 code marks that are never closed hide nothing', () => {
    const claims = claimsOf('```\nThe hall has 12 doors.');
    expect(claims).toHaveLength(1);
    expect(claims[0]).toContain('The hall has 12 doors.');
  });

  test.each([
    ['He asked: "Is it the best door?"', 'question'],
    ['(Is it the best door?)', 'question'],
  ])('R8 %s is a %s', (answer, kind) => {
    expect(sentencesIn(answer).map((piece) => piece.kind)).toEqual([kind]);
  });
});

describe('quotes', () => {
  test.each([
    ['"a very quiet place"', true],
    ['" a quiet place "', false],
    ['"a  quiet   place"', false],
    ['"no" and "a very quiet place"', true],
    ['"no" and "a quiet place"', false],
  ])('R8 %s has four words or more: %s', (words, is) => {
    expect(hasQuote(`The guide calls it ${words}.`)).toBe(is);
    expect(isQuotedIn(`The guide says ${words}.`)).toBe(is);
  });

  test.each([
    ['The sign has "please close the green door" on it.', false],
    ['Maria Lopez: "please close the green door".', true],
    ['On the phone Maria Lopez added "please close the green door".', true],
    ['The sign "she said that we never close" is red.', false],
  ])('R11 %s: somebody says it: %s', (text, is) => {
    expect(isQuotedIn(text)).toBe(is);
  });
});

describe('words, footnotes and links that do not count', () => {
  test.each([
    ['First of all, open the door.', ''],
    ['(Last, close the door.)', ''],
    ['Open the door first, then go in.', 'first'],
    ['See https://example.com/always for the map.', ''],
    ['The door is ALWAYS open.', 'always'],
  ])('R8 the word in "%s" is "%s"', (text, word) => {
    expect(strongWordIn(text)).toBe(word);
  });

  test.each([
    ['The garden is quiet [1].', ['source']],
    ['The garden is quiet [12].', ['source']],
    ['The garden is quiet [^3].', ['source']],
    ['The garden is quiet, see doi:10.1000/182.', ['source']],
    ['The garden is quiet, see doi: 10.1000/182.', ['source']],
    ['The garden is quiet, see doi 10.1000/182.', ['source']],
    ['See https://example.com/2014/map for the map.', ['link']],
    ['See HTTPS://EXAMPLE.COM/map for the map.', ['link']],
  ])('R8 a number in a source or link is no number: %s', (text, why) => {
    expect(whyFor(text)).toEqual([why]);
  });

  test.each([
    [['word'], 'always', 'It has the word "always".'],
    [['word'], undefined, 'It has a word such as always or best.'],
    [['number', 'word'], 'only', 'It has a number and the word "only".'],
    [['source', 'name', 'number'], '', 'It has a number, a name and a source.'],
    [['quote', 'link'], '', 'It has a quote and a link.'],
    [[], '', ''],
  ])('R8 why it came up: %o with "%s"', (why, word, line) => {
    expect(sayWhy(why, word)).toBe(line);
  });
});

describe('long sentences and many of them', () => {
  test('R8 a long sentence is cut at its last comma that fits', () => {
    const text = `${'In 1987 it was wide open, '.repeat(60)}and quiet.`;
    const parts = claimsOf(text);
    // 38 times 26 characters is 988.
    expect(parts[0]).toBe('In 1987 it was wide open, '.repeat(38).trim());
    expect(parts.join(' ')).toBe(text);
  });

  test('R8 without a comma it is cut at the last space that fits', () => {
    const text = `It has ${'12 doors '.repeat(150)}there.`;
    const parts = claimsOf(text);
    // 7 and 110 times 9 characters is 997, and "12" still fits.
    expect(parts[0]).toBe(`It has ${'12 doors '.repeat(110)}12`);
    expect(parts.join(' ')).toBe(text);
  });

  test('R8 without a space each part is as long as it can be', () => {
    const parts = claimsOf(`${'x1'.repeat(1200)}.`);
    expect(parts.map(({ length }) => length)).toEqual([1000, 1000, 401]);
  });

  test('R8 each part knows its place in the answer', () => {
    const text = `It rains. ${'In 1987 it was wide open, '.repeat(90)}and quiet.`;
    const claims = allClaims(text);
    expect(claims).toHaveLength(3);
    for (const { text: part, from } of claims)
      expect(text.slice(from, from + part.length)).toBe(part);
  });

  test('R8 what was left out is named by its first six words', () => {
    const answer = Array.from(
      { length: 201 },
      (_, nr) => `Room ${nr + 1} has a very large window.`,
    ).join(' ');
    expect(claimsIn(answer)).toMatchObject({
      more: 1,
      moreFrom: 'Room 201 has a very large',
    });
  });
});
