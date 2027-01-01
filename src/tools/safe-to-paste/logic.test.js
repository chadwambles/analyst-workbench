import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { rowsOf } from '../../lib/readCsv.js';
import { fromCsv, fromText, readBackup } from '../../lib/sheet/in.js';
import {
  csvColumns,
  csvRows,
  toBackup,
  toMarkdown,
} from '../../lib/sheet/out.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { counts, nextStep, savedOf, sheet } from './logic.js';

const NOW = '2027-01-01T00:00:00.000Z';
// words: 'Blue Harbor', or ['Blue Harbor', 'project'].
const listOf = (title, words = [], keep = 'yes') => ({
  ...createItem(sheet, title, NOW),
  title,
  keep,
  words: words.map((given, index) => {
    const [word, kind] = [given, 'other'].flat();
    return newRow(sheet, 'words', `w${index + 1}`, { word, kind });
  }),
});
const said = ({ title, words }) => ({
  title,
  words: words.map(({ word, kind }) => [word, kind]),
});
const csvOf = (...lists) =>
  toCsv(
    csvColumns(sheet),
    csvRows(sheet, { lists: lists.map(savedOf), selectedId: null }),
  );
const cellsOf = (csv) =>
  [...rowsOf(csv.replace(/^\uFEFF/, '').replaceAll('\r\n', '\n'), ',')].map(
    ({ cells }) => cells,
  );
const only = ({ found, problem }) => {
  expect(problem).toBeUndefined();
  expect(found).toHaveLength(1);
  return found[0];
};
const HARBOR = [
  ['Blue Harbor', 'project'],
  ['Northwind Traders', 'company'],
];

describe('AC-29: the status and the callout', () => {
  const empty = (number) => ({
    message: `Word ${number} is empty. Which word is private at your work?`,
    action: `Go to word ${number}`,
  });
  const same = (first, second) => ({
    message: `Words ${first} and ${second} are the same. Which one stays?`,
    action: `Go to word ${second}`,
  });

  test.each([
    ['the second is empty', ['Alfa', ''], 'Write every word', empty(2)],
    ['the first is only spaces', ['   '], 'Write every word', empty(1)],
    ['two are empty', ['Alfa', '', ''], 'Write every word', empty(2)],
    [
      'one is empty and two are the same',
      ['Alfa', 'Alfa', ''],
      'Write every word',
      empty(3),
    ],
    [
      'two are the same',
      ['Alfa', 'Brisk', 'Alfa'],
      'Remove the duplicate',
      same(1, 3),
    ],
    [
      'two differ in capital letters',
      ['Blue Harbor', 'BLUE harbor'],
      'Remove the duplicate',
      same(1, 2),
    ],
    [
      'two differ in spaces',
      ['Blue Harbor', ' Blue  Harbor '],
      'Remove the duplicate',
      same(1, 2),
    ],
    [
      'two are the same with another kind',
      [
        ['Alfa', 'person'],
        ['Alfa', 'project'],
      ],
      'Remove the duplicate',
      same(1, 2),
    ],
  ])('when %s', (_, words, status, step) => {
    for (const keep of ['', 'yes']) {
      const list = listOf('A', words, keep);
      expect(sheet.status(list)).toBe(status);
      expect(nextStep(list)).toMatchObject(step);
    }
  });

  test.each([
    ['without words', []],
    ['with one word', ['Alfa']],
    ['with one word inside another', ['Harbor', 'Blue Harbor']],
    ['with words that differ in an accent', ['cafe', 'café']],
  ])('AC-30: nothing is missing in a list %s', (_, words) => {
    for (const keep of ['', 'yes']) {
      const list = listOf('A', words, keep);
      expect(sheet.status(list)).toBe('Ready to look');
      expect(nextStep(list)).toBeNull();
    }
  });
});

describe('R4: the count before a text is pasted', () => {
  test.each([
    [[], '0 words'],
    [['Alfa'], '1 word'],
    [['Alfa', 'Brisk'], '2 words'],
  ])('%j', (words, line) => {
    const lines = counts(listOf('A', words)).map(
      ({ count, words: rest }) => `${count.toLocaleString('en-US')} ${rest}`,
    );
    expect(lines).toEqual([line]);
  });
});

test('R2: a new list has its title, and does not keep its words', () => {
  expect(createItem(sheet, 'i1', NOW)).toMatchObject({
    title: 'Untitled word list',
    keep: '',
    words: [],
  });
});

describe('AC-25: what is saved', () => {
  test('a list that does not keep its words has none of them', () => {
    const list = listOf('Harbor project', HARBOR, '');
    const saved = savedOf(list);
    expect(saved).toMatchObject({ id: list.id, title: 'Harbor project' });
    expect(saved.words ?? []).toEqual([]);
    const text = JSON.stringify(saved);
    expect(text).not.toContain('Blue Harbor');
    expect(text).not.toContain('Northwind');
  });

  test('a list that keeps them has all of them', () => {
    const list = listOf('Harbor project', HARBOR);
    expect(savedOf(list)).toEqual(list);
  });

  test('on and off again takes them out', () => {
    const on = savedOf({ ...listOf('A', HARBOR, ''), keep: 'yes' });
    expect(on.words).toHaveLength(2);
    expect(savedOf({ ...on, keep: '' }).words ?? []).toEqual([]);
  });

  test('the list itself is not changed', () => {
    const list = listOf('A', HARBOR, '');
    savedOf(list);
    expect(list.words).toHaveLength(2);
  });

  test('no export has a word that is not kept', () => {
    const list = listOf('Harbor project', HARBOR, '');
    const files = [
      csvOf(list),
      toMarkdown(sheet, savedOf(list)),
      toBackup({ lists: [savedOf(list)], selectedId: null }),
    ];
    for (const file of files) {
      expect(file).toContain('Harbor project');
      expect(file).not.toContain('Blue Harbor');
      expect(file).not.toContain('Northwind');
    }
  });

  test('AC-38: a backup can be read back', () => {
    const data = {
      lists: [listOf('A', HARBOR), listOf('B', HARBOR, '')].map(savedOf),
      selectedId: 'A',
    };
    expect(readBackup(sheet, toBackup(data))).toEqual(data);
  });

  test.each([
    '',
    'Hello',
    '{}',
    '[]',
    '{"lists":[{"id":1}],"selectedId":null}',
  ])('AC-39: %j is no backup', (text) => {
    expect(readBackup(sheet, text)).toBeNull();
  });
});

const LAYOUT = `## Harbor project

- **Keep these words:** Yes

| Word | Kind |
| --- | --- |
| Blue Harbor | Project |
| Northwind Traders | Company |
`;

describe('the files', () => {
  test('AC-35: copied as Markdown', () => {
    expect(toMarkdown(sheet, listOf('Harbor project', HARBOR))).toBe(LAYOUT);
  });

  test('AC-36: the CSV has its columns in order, and a row for each word', () => {
    const [names, ...rows] = cellsOf(
      csvOf(
        listOf('Harbor project', HARBOR),
        listOf('Empty'),
        listOf('Not kept', ['Secret name'], ''),
      ),
    );
    expect(names).toEqual(['list', 'word', 'kind', 'missing', 'list number']);
    expect(
      rows.map(([list, word, kind, missing, number]) => [
        list,
        word,
        kind.toLowerCase(),
        missing,
        number,
      ]),
    ).toEqual([
      ['Harbor project', 'Blue Harbor', 'project', '', '1'],
      ['Harbor project', 'Northwind Traders', 'company', '', '1'],
      ['Empty', '', '', '', '2'],
      ['Not kept', '', '', '', '3'],
    ]);
  });

  test('AC-36: the CSV says what is missing', () => {
    const rows = cellsOf(csvOf(listOf('A', ['Alfa', 'alfa'])));
    expect(rows.slice(1).map((cells) => cells[3])).toEqual([
      'Remove the duplicate',
      'Remove the duplicate',
    ]);
  });

  test.each([
    ['=1+1, "two"', '\'=1+1, "two"'],
    ['+31', "'+31"],
    ['-5', "'-5"],
    ['@maria', "'@maria"],
  ])('AC-37: %j runs no formula in the CSV', (word, cell) => {
    expect(cellsOf(csvOf(listOf('A', [word])))[1][1]).toBe(cell);
  });

  const ODD = [
    ['=1+1', 'person'],
    ['+31', 'company'],
    ['-5', 'project'],
    ['@maria', 'place'],
    ["'quoted", 'other'],
    ['a, b; "c"', 'other'],
    ['a | b', 'other'],
    ['*star* _line_ `code`', 'other'],
    ['café \u{1F680}', 'other'],
    ['1. Alfa', 'other'],
    ['007', 'other'],
    ['x'.repeat(80), 'other'],
  ];

  test('AC-40: what goes out as CSV comes back', () => {
    const lists = [
      listOf('Same title', ODD),
      listOf('Same title', HARBOR),
      listOf('=Title, with "signs"', ['Alfa']),
      listOf('Empty'),
    ];
    const { found, unused, unnamed } = fromCsv(sheet, csvOf(...lists));
    expect(found.map(({ problem }) => problem)).toEqual(
      Array(4).fill(undefined),
    );
    expect(found.map(({ value }) => said(value))).toEqual(lists.map(said));
    expect([unused, unnamed]).toEqual([[], false]);
  });

  test.each([
    ['odd words', listOf('A *title* | with signs', ODD)],
    ['two words', listOf('Harbor project', HARBOR)],
    ['no words', listOf('Empty')],
  ])('AC-41: a list with %s comes back from Markdown', (_, list) => {
    const read = fromText(sheet, toMarkdown(sheet, list));
    expect(said(only(read).value)).toEqual(said(list));
    expect(read.leftOut).toBe(false);
  });
});

describe('R16: import', () => {
  test('an imported list keeps its words', () => {
    expect(only(fromCsv(sheet, 'list,word\nA,Alfa\n')).value.keep).toBe('yes');
    expect(only(fromText(sheet, LAYOUT)).value.keep).toBe('yes');
  });

  test('AC-41: also with code block marks around it', () => {
    const { value } = only(fromText(sheet, `\`\`\`\n${LAYOUT}\`\`\`\n`));
    expect(said(value)).toEqual({ title: 'Harbor project', words: HARBOR });
  });

  test.each([
    ['Person', 'person'],
    ['company', 'company'],
    ['PROJECT', 'project'],
    ['place', 'place'],
    ['other', 'other'],
    ['', 'other'],
  ])('the kind %j', (typed, kind) => {
    const { value } = only(fromCsv(sheet, `list,word,kind\nA,Alfa,${typed}\n`));
    expect(said(value).words).toEqual([['Alfa', kind]]);
  });

  test('a kind that is not known is refused', () => {
    const { problem, value } = only(
      fromCsv(sheet, 'list,word,kind\nA,Alfa,planet\n'),
    );
    expect(problem).toContain('"planet"');
    expect(value).toBeUndefined();
  });

  test('the preview has the status of each list', () => {
    const { found } = fromCsv(sheet, 'list,word\nA,Alfa\nB,Alfa\nB,ALFA\n');
    expect(found.map(({ title, status }) => [title, status])).toEqual([
      ['A', 'Ready to look'],
      ['B', 'Remove the duplicate'],
    ]);
  });

  test('without a number, neighbors with the same title are one list', () => {
    const { found } = fromCsv(
      sheet,
      'list,word\nA,One\nA,Two\nB,One\nA,Three\n',
    );
    expect(found.map(({ value }) => said(value))).toEqual([
      {
        title: 'A',
        words: [
          ['One', 'other'],
          ['Two', 'other'],
        ],
      },
      { title: 'B', words: [['One', 'other']] },
      { title: 'A', words: [['Three', 'other']] },
    ]);
  });

  test('AC-44: a CSV without "list" adds nothing', () => {
    const { found, problem } = fromCsv(sheet, 'word,kind\nAlfa,Person\n');
    expect(found).toBeUndefined();
    expect(problem).toBe('The file has no "list" column. Nothing was added.');
  });

  test('AC-45: a title of 80 characters is fine, and one of 81 is not', () => {
    const { found } = fromCsv(
      sheet,
      `list,word\n${'a'.repeat(80)},Alfa\n${'b'.repeat(81)},Brisk\n`,
    );
    expect(found.map(({ problem }) => problem)).toEqual([
      undefined,
      'The title is 81 characters. The limit is 80.',
    ]);
  });

  test('a word of 80 characters is fine, and one of 81 is not', () => {
    const { found } = fromCsv(
      sheet,
      `list,word\nA,${'a'.repeat(80)}\nB,${'b'.repeat(81)}\n`,
    );
    expect(found[0].problem).toBeUndefined();
    expect(found[0].value.words[0].word).toBe('a'.repeat(80));
    expect(found[1].problem).toBe(
      'Row 3: "Word" is 81 characters. The limit is 80.',
    );
  });

  test('200 words fit, and 201 do not', () => {
    const file = (count) =>
      `list,word\n${Array.from({ length: count }, (_, index) => `A,w${index}\n`).join('')}`;
    expect(only(fromCsv(sheet, file(200))).value.words).toHaveLength(200);
    expect(only(fromCsv(sheet, file(201))).problem).toBe(
      'There are 201 words. The limit is 200.',
    );
  });

  test('AC-46: semicolons and columns in another order', () => {
    const { value } = only(
      fromCsv(sheet, 'Kind;WORD;List\r\nPlace;Café, Zürich;A\r\n'),
    );
    expect(said(value)).toEqual({
      title: 'A',
      words: [['Café, Zürich', 'place']],
    });
  });

  test('AC-47: text after the last column leaves the list out', () => {
    expect(only(fromCsv(sheet, 'list,word\nA,Alfa,more\n')).problem).toBe(
      'Row 2 has text after its last column. Put quotes around a text with a comma in it.',
    );
  });

  test('AC-47: text under a column with no heading is told', () => {
    expect(fromCsv(sheet, 'list,word,\nA,Alfa,more\n').unnamed).toBe(true);
  });

  test('AC-48: a note after the list is named', () => {
    const { problem, value } = only(fromText(sheet, `${LAYOUT}\nCall me.\n`));
    expect(problem).toMatch(
      /^This is not part of a (word )?list: "Call me\."$/,
    );
    expect(value).toBeUndefined();
  });
});

test('a list without words from a file is a whole list, that keeps nothing', () => {
  expect(sheet.settle({ title: 'One', words: [] })).toEqual({
    title: 'One',
    words: [],
    keep: '',
  });
  expect(sheet.settle({ words: [], keep: 'yes' }).keep).toBe('yes');
});
