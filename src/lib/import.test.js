import { describe, expect, test } from 'vitest';
import { toCsv, toMarkdownText } from './export.js';
import {
  decodeText,
  groupRows,
  lengthProblem,
  readMarkdown,
  readTable,
  toPlainText,
} from './import.js';

// A made-up tool, because these functions have to work for any of them.
const COLUMNS = ['plant', 'pot', 'note'];
const OPTIONS = { columns: COLUMNS, required: ['plant'] };
const read = (text) => readTable(text, OPTIONS);
const values = (text) => read(text).rows.map((row) => row.values);

describe('readTable', () => {
  test('names the columns that were not looked for', () => {
    expect(read('Plant,Pots, Colour ,,note\na,b,c,d,e\n').unused).toEqual([
      'Pots',
      'Colour',
    ]);
    expect(read('note;plant\na;b\n').unused).toEqual([]);
    expect(read('plant,Plant\na,b\n').unused).toEqual(['Plant']);
  });

  test('says when there is text under a column with no name', () => {
    expect(read('plant,,pot\na,lost,b\n').unnamed).toBe(true);
    expect(read('plant,,pot\na, ,b\n').unnamed).toBe(false);
    expect(read('plant,pot\na,b\n').unnamed).toBe(false);
  });

  test('brings back whatever toCsv wrote', () => {
    const notes = [
      'plain',
      'a, "b"\nc',
      '=1+1',
      "'=1+1",
      "''-x",
      '-5',
      "'-5",
      "it's",
      "'quoted'",
      '@me',
      '\ttab',
      ' spaces ',
      'José; Zoë',
      '',
    ];
    const rows = notes.map((note, i) => ({ plant: `p${i}`, pot: '1', note }));
    const csv = toCsv(
      COLUMNS.map((key) => ({ key, label: key })),
      rows,
    );
    expect(values(csv)).toEqual(rows);
  });

  test('references that a spreadsheet would change come back as typed', () => {
    const typed = [
      '1.10',
      "'1.10",
      '-1.10',
      '+2',
      '007',
      'R1',
      "'R1",
      '1.1, 1.10',
      ' 1.10',
      '\n1.10',
      'DEC-1',
      "'DEC-1",
      'MAR2',
      'may 5, R1',
      '(1)',
      '$5',
      '.5',
      'true',
      "'True",
    ];
    const csv = toCsv(
      [{ key: 'story', label: 'story', isReference: true }],
      typed.map((story) => ({ story })),
    );
    expect(csv).toContain("'1.10\r\n");
    expect(csv).toContain("''1.10\r\n");
    expect(csv).toContain("'-1.10\r\n");
    const { rows } = readTable(csv, {
      columns: ['story'],
      required: [],
      references: ['story'],
    });
    expect(rows.map(({ values }) => values.story)).toEqual(typed);
  });

  test('columns can be in any order and letter case, with others between', () => {
    expect(values('Note,extra, PLANT \nn,x,fern')).toEqual([
      { plant: 'fern', note: 'n' },
    ]);
  });

  test.each([';', '\t', ','])('reads columns separated by %j', (separator) => {
    const text = ['plant,pot,note', 'fern,2,ok']
      .join('\r\n')
      .replaceAll(',', separator);
    expect(values(text)).toEqual([{ plant: 'fern', pot: '2', note: 'ok' }]);
  });

  test('counts rows as a spreadsheet does and skips empty ones', () => {
    const { rows } = read('plant,note\nfern,"two\nlines"\n,\n\nivy,x\n');
    expect(rows.map(({ number }) => number)).toEqual([2, 5]);
  });

  test('marks a row with text past the last column', () => {
    const { rows } = readTable('story,given,\na,b\na,b,,\na,b, c\n', {
      columns: ['story', 'given'],
      required: [],
    });
    expect(rows.map(({ isTooLong }) => isTooLong)).toEqual([
      undefined,
      undefined,
      true,
    ]);
  });

  test('names the columns that are missing', () => {
    expect(read('pot,note\n1,2')).toEqual({
      status: 'missing',
      missing: ['plant'],
    });
    expect(read('').status).toBe('missing');
  });
});

describe('groupRows', () => {
  const group = (rows) =>
    groupRows(
      rows.map(([plant, number], i) => ({
        number: i + 2,
        values: { plant, number },
      })),
      { numberColumn: 'number', sharedColumns: ['plant'] },
    ).map((rowsOfOne) => rowsOfOne.map((row) => row.number));

  test('spaces around a name do not make another one', () => {
    const rows = [['fern'], ['fern '], [' fern'], ['f ern']];
    expect(group(rows)).toEqual([[2, 3, 4], [5]]);
  });

  test('the same number belongs together, wherever the rows are', () => {
    const rows = [
      ['fern', '1'],
      ['fern', '2'],
      ['fern', ' 1 '],
    ];
    expect(group(rows)).toEqual([[2, 4], [3]]);
  });

  test('without numbers, only matching neighbors belong together', () => {
    expect(group([['fern'], ['fern'], ['ivy'], ['fern']])).toEqual([
      [2, 3],
      [4],
      [5],
    ]);
  });

  test('a row without a number never joins one that has it', () => {
    expect(group([['fern', '1'], ['fern'], ['fern']])).toEqual([[2], [3, 4]]);
  });
});

test('decodeText reads the formats Excel saves', () => {
  const utf8 = new TextEncoder().encode('\uFEFFJosé');
  const windows = Uint8Array.from([0x4a, 0x6f, 0x73, 0xe9]);
  const utf16 = Uint8Array.from([0xff, 0xfe, 0x4a, 0, 0xe9, 0]);
  expect(decodeText(utf8.buffer)).toBe('José');
  expect(decodeText(windows.buffer)).toBe('José');
  expect(decodeText(utf16.buffer)).toBe('Jé');
});

test('lengthProblem names the first part that is too long', () => {
  const part = (name, length) => ({ name, text: 'x'.repeat(length), limit: 5 });
  expect(lengthProblem([part('Name', 5), part('Note', 0)])).toBeNull();
  expect(lengthProblem([part('Name', 5), part('Note', 6)])).toBe(
    'Note is 6 characters. The limit is 5.',
  );
});

describe('readMarkdown', () => {
  test('a section starts at each heading, and wrapped lines are joined', () => {
    const text = '## One\n\nfirst\nsecond\n\n- a\n  b\n- c\n# Two\n';
    expect(readMarkdown(text)).toEqual({
      sections: [
        { heading: 'One', paragraphs: ['first second'], points: ['a b', 'c'] },
        { heading: 'Two', paragraphs: [], points: [] },
      ],
      leftOut: false,
    });
  });

  test('numbered lines can be the points, each on its own', () => {
    const text = '## One\nwhy\n1. a\nnote\n2) b\n- c\n';
    expect(
      readMarkdown(text, { pointForm: /^(\d+[.)] .*)$/, joinLines: false }),
    ).toEqual({
      sections: [
        {
          heading: 'One',
          paragraphs: ['why', 'note', '- c'],
          points: ['1. a', '2) b'],
        },
      ],
      leftOut: false,
    });
  });

  test('only the code block counts when the headings are in one', () => {
    const text = 'Here you go:\n```md\n## One\n```\n## Status\nReady';
    expect(readMarkdown(text)).toMatchObject({
      sections: [{ heading: 'One' }],
      leftOut: true,
    });
    expect(readMarkdown('```\n## One\n```').leftOut).toBe(false);
  });

  test('says when there is text before the first heading', () => {
    expect(readMarkdown('hello\n## One').leftOut).toBe(true);
    expect(readMarkdown('hello')).toEqual({ sections: [], leftOut: true });
  });

  test.each(['*a* _b_ [c] <d> `e`', '# x', '- x', '1. x', 'C:\\new\\*'])(
    'toPlainText undoes toMarkdownText: %s',
    (text) => {
      expect(toPlainText(toMarkdownText(text))).toBe(text);
    },
  );
});

test('a heading with a curly apostrophe is the same heading', () => {
  expect(
    readTable('what it can\u2019t tell\nMay', {
      columns: ["what it can't tell"],
      required: ["what it can't tell"],
    }),
  ).toMatchObject({ status: 'ok', unused: [] });
});
