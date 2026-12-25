import { describe, expect, test } from 'vitest';
import { toCells, toCsv, toMarkdownText } from './export.js';

const columns = [
  { key: 'story', label: 'story' },
  { key: 'given', label: 'given' },
];

// The one data cell of a one-column file, as written in the file.
function cell(value) {
  const csv = toCsv([{ key: 'a', label: 'a' }], [{ a: value }]);
  return csv.slice('\uFEFFa\r\n'.length, -'\r\n'.length);
}

describe('toCsv', () => {
  test('writes the header, then one line per row, in column order', () => {
    const rows = [
      { given: 'g1', story: 's1' },
      { given: 'g2', story: 's2' },
    ];
    expect(toCsv(columns, rows)).toBe(
      '\uFEFFstory,given\r\ns1,g1\r\ns2,g2\r\n',
    );
  });

  test('with no rows, writes only the header', () => {
    expect(toCsv(columns, [])).toBe('\uFEFFstory,given\r\n');
  });

  test.each([
    ['a comma', 'a, b', '"a, b"'],
    ['a double quote', 'say "yes"', '"say ""yes"""'],
    ['a line break', 'one\ntwo', '"one\ntwo"'],
    ['a Windows line break', 'one\r\ntwo', '"one\ntwo"'],
    ['all three', 'a, "b"\nc', '"a, ""b""\nc"'],
    ['accents', 'Café Zoë', 'Café Zoë'],
    ['empty text', '', ''],
    ['nothing', undefined, ''],
    ['null', null, ''],
    ['zero', 0, '0'],
  ])('keeps %s intact', (_, value, expected) => {
    expect(cell(value)).toBe(expected);
  });

  test.each([
    ['=1+1', "'=1+1"],
    ['+cmd', "'+cmd"],
    ['- add a note', "'- add a note"],
    ['@SUM(A1)', "'@SUM(A1)"],
    ['\t=1+1', "'\t=1+1"],
    ['-1+1', "'-1+1"],
    ['=HYPERLINK("x","y")', '"\'=HYPERLINK(""x"",""y"")"'],
  ])('stops %j from running as a formula', (value, expected) => {
    expect(cell(value)).toBe(expected);
  });

  test.each(['-5', '+3', '-2.75', 'a=b', 'x - y'])(
    'leaves %j alone',
    (value) => {
      expect(cell(value)).toBe(value);
    },
  );
});

// The first list is what Excel changed when I tried it, and the second what it
// left alone.
describe('A reference', () => {
  const reference = (value) => {
    const column = { key: 'a', label: 'a', isReference: true };
    return toCsv([column], [{ a: value }]).slice(4, -2);
  };

  test.each([
    'DEC-1',
    'dec-01',
    'SEPT-1',
    'MAY-5',
    'MAR-2024',
    'JUNE-3',
    'DECEMBER-1',
    'MAR2',
    'MAR/2',
    'MAR 2',
    'May 2026',
    'true',
    'False',
    '(1)',
    '$5',
    '.5',
  ])('%j gets an apostrophe', (value) => {
    expect(reference(value)).toBe(`'${value}`);
    expect(toCells([[value]])).toBe(`'${value}`);
    expect(cell(value)).toBe(value);
  });

  test.each([
    'R1',
    'REQ-014',
    'MARK-1',
    'DECK-2',
    'MAR-A',
    'MAR_2',
    'JUN',
    'Mayor 1',
    'S-MAR-1',
  ])('%j stays as it is', (value) => {
    expect(reference(value)).toBe(value);
  });
});

describe('toMarkdownText', () => {
  test.each([
    ['plain text, with a comma.', 'plain text, with a comma.'],
    ['*not bold* and _not italic_', '\\*not bold\\* and \\_not italic\\_'],
    ['[link](x) `code` <b>', '\\[link\\](x) \\`code\\` \\<b\\>'],
    ['back\\slash', 'back\\\\slash'],
    ['# not a heading', '\\# not a heading'],
    ['- not a list', '\\- not a list'],
    ['1. not a list', '1\\. not a list'],
    ['3.5 stars', '3.5 stars'],
    ['  two\n\nlines  ', 'two lines'],
    ['', ''],
  ])('%j becomes %j', (text, expected) => {
    expect(toMarkdownText(text)).toBe(expected);
  });
});

test('toCells leaves a number for the spreadsheet to read', () => {
  expect(toCells([[{ asIs: '1.10' }, '1.10', { asIs: '' }]])).toBe(
    "1.10\t'1.10\t",
  );
});

test('toCsv can protect some of the text in a column', () => {
  const isReference = (text) => text.includes('/');
  const some = [{ key: 'a', label: 'a', isReference }];
  expect(toCsv(some, [{ a: '1/2' }, { a: '12' }])).toBe(
    "\uFEFFa\r\n'1/2\r\n12\r\n",
  );
});

test('toCells keeps each text in one cell of a spreadsheet', () => {
  expect(
    toCells([
      ['R1 one\n two\tthree', 'S1, S2'],
      ['1.10', '=1+1'],
      ['"a" b', ''],
    ]),
  ).toBe(`R1 one two three\tS1, S2\n'1.10\t'=1+1\n"""a"" b"\t`);
});

test('text that Markdown would strike out or turn into a sign is copied as typed', () => {
  expect(toMarkdownText('~~old~~ &amp; &#38; R&D ~5')).toBe(
    '\\~~old\\~~ \\&amp; \\&#38; R&D ~5',
  );
});
