import { describe, expect, test } from 'vitest';
import {
  isCut,
  missingCodes,
  readCodes,
  stayBehind,
  toTable,
  whatMoves,
} from './fields.js';
import { CUSTOMERS, mappingOf } from './testMapping.js';

// One old field, and the new one it goes to.
const pairOf = (old, next) => {
  const { olds, news } = mappingOf(
    [['Status', old]],
    [['Status', { from: 1, ...next }]],
  );
  return [olds[0], news[0]];
};

describe('R7: reading codes', () => {
  test.each([
    ['a list', 'A, B, X', ['A', 'B', 'X']],
    ['one code', 'A', ['A']],
    ['no spaces', 'A,B,X', ['A', 'B', 'X']],
    ['spaces around them', '  A ,   B  ', ['A', 'B']],
    ['a meaning', 'A = Active, X = Closed', ['A', 'X']],
    ['a meaning without spaces', 'A=Active,X=Closed', ['A', 'X']],
    ['a meaning for only one', 'A = Active, X', ['A', 'X']],
    ['a "=" in the meaning', 'A = B = C, X', ['A', 'X']],
    ['a "=" without a meaning', 'A =, X=', ['A', 'X']],
    ['only a meaning', '= Active, X', ['X']],
    ['empty ones', 'A,, B, ,', ['A', 'B']],
    ['only commas', ' , ,', []],
    ['only spaces', '   ', []],
    ['nothing', '', []],
    ['codes of more words', 'On hold = Waiting, In use', ['On hold', 'In use']],
    ['numbers', '0, 01, 1', ['0', '01', '1']],
    ['another letter case', 'a, A', ['a', 'A']],
    ['signs', 'A+, C.1, -, @, $', ['A+', 'C.1', '-', '@', '$']],
    ['accents and emoji', '\u00c9 = Open, \u{1F680}', ['\u00c9', '\u{1F680}']],
    ['the longest text', 'x'.repeat(200), ['x'.repeat(200)]],
  ])('%s', (_, text, codes) => {
    expect(readCodes(text)).toEqual(codes);
  });
});

describe('R10: codes without a match', () => {
  test.each([
    ['AC-19: one that is not there', 'A, X', 'A, B', ['X']],
    ['AC-20: another letter case', 'a', 'A', ['a']],
    ['all of them there', 'A, X', 'X, A', []],
    ['more in the new field', 'A', 'A, B, C', []],
    [
      'more than one, in the order of the old field',
      'Y, A, X',
      'A',
      ['Y', 'X'],
    ],
    ['the same codes with other meanings', 'A = On, X', 'A = Yes, X = No', []],
    ['the meaning is no code', 'A = Active', 'Active', ['A']],
    ['a code that is part of another', 'A', 'AB', ['A']],
    ['no codes in the old field', '', 'A', []],
    ['no codes in the new field', 'A', '', []],
    ['only commas in the new field', 'A', ' , ', []],
    ['only commas in the old field', ' , ', 'A', []],
    ['a sign is only a sign', 'A+, C.1', 'AA, CX1', ['A+', 'C.1']],
  ])('%s', (_, codes, others, missing) => {
    expect(missingCodes(...pairOf({ codes }, { codes: others }))).toEqual(
      missing,
    );
  });

  test.each([
    ['AC-19: in front', 'X', 'X becomes B', true],
    ['at the end', 'X', 'Closed for X', true],
    ['on its own', 'X', 'X', true],
    ['before a period', 'X', 'Leave out X.', true],
    ['in quotes', 'X', '"X" becomes B', true],
    ['in brackets', 'X', 'Closed (X)', true],
    ['before a "="', 'X', 'X=B', true],
    ['before a comma', 'X', 'X, Y and Z become B', true],
    ['in another letter case', 'X', 'x becomes B', false],
    ['at the start of a word', 'X', 'Xavier decides', false],
    ['at the end of a word', 'X', 'Ask MAX', false],
    ['inside a word', 'X', 'See TAXI', false],
    ['not at all', 'X', 'Ask the owner', false],
    ['only its meaning', 'X = Closed', 'Closed becomes B', false],
    ['a number', '1', '1 becomes B', true],
    ['a number in a longer one', '1', '10 becomes B', false],
    ['more words', 'On hold', 'On hold becomes B', true],
    ['more words in another letter case', 'On hold', 'on hold is B', false],
    ['a plus', 'A+', 'A+ becomes B', true],
    ['a plus at the end', 'A+', 'B replaces A+', true],
    ['letters that a plus could stand for', 'A+', 'AA becomes B', false],
    ['a period', 'C.1', 'C.1 becomes B', true],
    ['a letter that a period could stand for', 'C.1', 'CX1 becomes B', false],
    ['an open bracket', '(', '( becomes B', true],
    ['a dollar', '$', '$ becomes B', true],
    ['an accent', '\u00c9', '\u00c9 becomes B', true],
    ['before a letter with an accent', 'caf', 'caf\u00e9 becomes B', false],
    ['after a letter with an accent', 't', '\u00c9t is B', false],
    ['an emoji', '\u{1F680}', '\u{1F680} becomes B', true],
  ])('named in the rule, %s', (_, codes, rule, isNamed) => {
    const [code] = codes.split(' = ');
    expect(missingCodes(...pairOf({ codes }, { codes: 'B', rule }))).toEqual(
      isNamed ? [] : [code],
    );
  });

  test('a rule that names one code leaves the other', () => {
    const pair = pairOf(
      { codes: 'A, X, Y' },
      { codes: 'A, B', rule: 'X becomes B' },
    );
    expect(missingCodes(...pair)).toEqual(['Y']);
  });
});

describe('R9: text that is cut', () => {
  test.each([
    ['AC-18: shorter', '60', '40', true],
    ['one shorter', '60', '59', true],
    ['AC-18: the same', '60', '60', false],
    ['one longer', '60', '61', false],
    ['as numbers, not as text', '100', '60', true],
    ['as numbers, not as text, the other way', '9', '10', false],
    ['the largest', '1000000', '999999', true],
    ['the smallest', '2', '1', true],
    ['only the old one', '60', '', false],
    ['only the new one', '', '40', false],
    ['only spaces', '60', '   ', false],
    ['neither', '', '', false],
    ['an old length that is no length', 'abc', '40', false],
    ['a new length that is no length', '60', 'abc', false],
  ])('%s', (_, limit, other, expected) => {
    expect(isCut(...pairOf({ limit }, { limit: other }))).toBe(expected);
  });
});

describe('R11: what moves', () => {
  // The row of one new field, that may come from "Old".
  const rowOf = (old, next, name = 'New') =>
    whatMoves(mappingOf([['Old', old]], [[name, next]]))[0];

  test.each([
    [
      'a source and nothing to decide',
      {},
      { from: 1 },
      ['New', 'Old', 'Copied as it is', ''],
    ],
    [
      'a source and a rule',
      {},
      { from: 1, rule: 'In lower case' },
      ['New', 'Old', 'In lower case', ''],
    ],
    [
      'a rule of only spaces',
      {},
      { from: 1, rule: '  ' },
      ['New', 'Old', 'Copied as it is', ''],
    ],
    [
      'required, with a source',
      {},
      { from: 1, required: 'yes' },
      ['New, required', 'Old', 'Copied as it is', ''],
    ],
    [
      'required, with a rule and no source',
      {},
      { required: 'yes', rule: 'Always NL' },
      ['New, required', 'Nothing', 'Always NL', ''],
    ],
    [
      'required, with nothing',
      {},
      { required: 'yes' },
      ['New, required', 'Nothing', '', 'No source'],
    ],
    [
      'not required, with nothing',
      {},
      {},
      ['New', 'Nothing', '', 'Nothing fills it'],
    ],
    [
      'text that is cut',
      { limit: '60' },
      { from: 1, limit: '40' },
      ['New', 'Old', '', 'Cut from 60 to 40'],
    ],
    [
      'text that is cut, with a rule',
      { limit: '60' },
      { from: 1, limit: '40', rule: 'Cut after 40 characters' },
      ['New', 'Old', 'Cut after 40 characters', ''],
    ],
    [
      'one code without a match',
      { codes: 'A, X' },
      { from: 1, codes: 'A' },
      ['New', 'Old', '', 'No match for X'],
    ],
    [
      'two codes without a match',
      { codes: 'X, A, Y' },
      { from: 1, codes: 'A' },
      ['New', 'Old', '', 'No match for X, Y'],
    ],
    [
      'a rule that names only one of them',
      { codes: 'X, A, Y' },
      { from: 1, codes: 'A', rule: 'X becomes A' },
      ['New', 'Old', 'X becomes A', 'No match for Y'],
    ],
    [
      'a code without a match, where the length does not count',
      { limit: '60', codes: 'X' },
      { from: 1, limit: '40', codes: 'A' },
      ['New', 'Old', '', 'No match for X'],
    ],
    [
      'a source that is not there',
      {},
      { from: 'gone', required: 'yes' },
      ['New, required', 'Nothing', '', 'No source'],
    ],
  ])('%s', (_, old, next, [name, from, what, todo]) => {
    expect(rowOf(old, next)).toEqual({ id: 'n1', name, from, what, todo });
  });

  test('the fields are in their own order, without those that have no name', () => {
    const rows = whatMoves(
      mappingOf(
        [['Name'], ['Phone']],
        [['Tel', { from: 2 }], [''], ['   '], ['Name', { from: 1 }]],
      ),
    );
    expect(rows.map(({ id, name, from }) => [id, name, from])).toEqual([
      ['n1', 'Tel', 'Phone'],
      ['n4', 'Name', 'Name'],
    ]);
  });

  test('one old field can fill two new ones', () => {
    const mapping = mappingOf(
      [['Name']],
      [
        ['First name', { from: 1 }],
        ['Last name', { from: 1 }],
      ],
    );
    expect(whatMoves(mapping).map(({ from }) => from)).toEqual([
      'Name',
      'Name',
    ]);
  });

  test('without new fields there is nothing', () => {
    expect(whatMoves(mappingOf())).toEqual([]);
    expect(whatMoves(mappingOf([['Name']]))).toEqual([]);
  });
});

describe('R11: what stays behind', () => {
  test('AC-24: the old fields that nothing uses and that have a reason', () => {
    const mapping = mappingOf(
      [
        ['Fax', { why: 'Nobody uses it' }],
        ['Name', { why: 'Also kept for the archive' }],
        ['Notes'],
        ['Color', { why: '   ' }],
        ['Remarks', { why: 'Not used since 2019' }],
      ],
      [['Full name', { from: 2 }]],
    );
    expect(stayBehind(mapping)).toEqual(['Fax', 'Remarks']);
  });

  test('nothing, when every field moves or there is none', () => {
    expect(stayBehind(mappingOf([['Name']], [['Name', { from: 1 }]]))).toEqual(
      [],
    );
    expect(stayBehind(mappingOf())).toEqual([]);
  });

  test('a source that is not there uses nothing', () => {
    const mapping = mappingOf(
      [['Fax', { why: 'Nobody uses it' }]],
      [['Tel', { from: 'gone' }]],
    );
    expect(stayBehind(mapping)).toEqual(['Fax']);
  });
});

describe('R11: the table to copy', () => {
  const linesOf = (mapping) => toTable(mapping).trimEnd().split('\n');

  test('AC-25: is Markdown', () => {
    expect(linesOf(CUSTOMERS)).toEqual([
      '| New field | Comes from | What happens | To decide |',
      '| --- | --- | --- | --- |',
      '| Full name, required | Name | Copied as it is |  |',
      '| Status, required | State | A becomes Active, X becomes Closed |  |',
      '| Country, required | Nothing | Always NL |  |',
    ]);
  });

  test('a "|" does not end a cell, and what is to decide is in it', () => {
    const mapping = mappingOf(
      [['Name | first', { limit: '60' }]],
      [['Name', { from: 1, limit: '40' }], ['Fax | old']],
    );
    expect(linesOf(mapping).slice(2)).toEqual([
      '| Name | Name \\| first |  | Cut from 60 to 40 |',
      '| Fax \\| old | Nothing |  | Nothing fills it |',
    ]);
  });
});

describe('what the first readers of this code found', () => {
  const field = (parts) => ({
    name: 'Mark',
    limit: '',
    codes: '',
    why: '',
    rule: '',
    ...parts,
  });

  test.each([
    ['A, A+', 'A+ becomes 10', ['A']],
    ['A, A+', 'A becomes 9, A+ becomes 10', []],
    ['C, C.1, C.1.2', 'C.1.2 becomes x', ['C', 'C.1']],
    ['On, On hold', 'On hold becomes 2', ['On']],
  ])('codes "%s" with the rule "%s"', (codes, rule, missing) => {
    expect(
      missingCodes(field({ codes }), field({ codes: '9, 10', rule })),
    ).toEqual(missing);
  });

  test('an accent can be written in two ways', () => {
    const [one, two] = ['\u00c9', 'E\u0301'];
    expect(
      missingCodes(field({ codes: one }), field({ codes: `${two}, B` })),
    ).toEqual([]);
    expect(
      missingCodes(
        field({ codes: one }),
        field({ codes: 'B', rule: `${two} becomes B` }),
      ),
    ).toEqual([]);
  });

  test('a second source that a rule names does not stay behind', () => {
    const mapping = mappingOf(
      [
        ['Last name'],
        ['First name', { why: 'Goes into Full name' }],
        ['Fax', { why: 'Not used' }],
      ],
      [['Full name', { from: 1, rule: 'first name, a space, last name' }]],
    );
    expect(stayBehind(mapping)).toEqual(['Fax']);
  });

  test('nothing is said about a field with a length that is wrong', () => {
    const mapping = mappingOf(
      [['Name', { limit: '1,000' }]],
      [['Name', { from: 1, limit: '40' }]],
    );
    expect(whatMoves(mapping)[0]).toMatchObject({ what: '', todo: '' });
  });
});

describe('codes that would go wrong without a word', () => {
  const todoOf = (old, next) =>
    whatMoves(
      mappingOf([['Status', old]], [['State', { from: 1, ...next }]]),
    )[0].todo;

  test.each([
    [
      '1 = Active, 2 = Closed',
      '1 = Closed, 2 = Active',
      '',
      '1 means something else',
    ],
    [
      '1 = Active, 2 = Closed',
      '1 = active, 2 = Gone',
      '',
      '2 means something else',
    ],
    ['1 = Active', '1 = Closed', '1 becomes 2', ''],
    [
      '1 = Active, 1.5 = Half',
      '1 = Closed, 1.5 = Half',
      '1.5 stays',
      '1 means something else',
    ],
    ['1 = Active', '1 =  ACTIVE ', '', ''],
    ['1 = Active', '1', '', ''],
    ['1', '1 = Closed', '', ''],
    ['1 = a = b', '1 = a = c', '', '1 means something else'],
  ])('%s and %s, with the rule "%s": "%s"', (codes, known, rule, todo) => {
    expect(todoOf({ codes }, { codes: known, rule })).toBe(todo);
  });

  test.each([
    // Every code fits, however long the old field is.
    [{ limit: '10', codes: 'A, X' }, { limit: '1', codes: 'A, X' }, ''],
    [{ codes: 'Active, X' }, { limit: '2' }, 'Cut from 6 to 2'],
    [
      { codes: 'Active, X' },
      { limit: '2', codes: 'Active, X' },
      'Cut from 6 to 2',
    ],
    [{ codes: 'Active, X' }, { limit: '2', codes: 'X' }, 'No match for Active'],
    [{ limit: '10', codes: 'A' }, { codes: 'A' }, ''],
  ])('the length of %j in %j', (old, next, todo) => {
    expect(todoOf(old, next)).toBe(todo);
  });
});

test('each code is compared with the same code, and one rule is enough', () => {
  const mapping = mappingOf(
    [
      ['Status', { codes: '2 = Closed' }],
      ['Fax', { why: 'In the remarks' }],
    ],
    [
      ['State', { from: 1, codes: '1 = Active, 2 = Closed' }],
      ['Remarks', { rule: 'The fax number' }],
    ],
  );
  expect(whatMoves(mapping)[0]).toMatchObject({
    what: 'Copied as it is',
    todo: '',
  });
  expect(stayBehind(mapping)).toEqual([]);
});
