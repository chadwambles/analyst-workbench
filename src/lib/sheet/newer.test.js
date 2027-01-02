// What came with the tools about working with AI: a row by its number, lines with a result,
// a part that stays on the page, and what goes with a change. Those tools use it too, but
// the engine has to hold by itself.
import { describe, expect, test } from 'vitest';
import { toCsv } from '../export.js';
import { fromCsv, fromText } from './in.js';
import { csvColumns, csvRows, toMarkdown } from './out.js';
import { notes, plans, sums } from './testSheet.js';
import {
  createItem,
  newRow,
  savedData,
  updateItem,
  withUnsaved,
} from './work.js';

const NOW = '2027-01-02T00:00:00.000Z';
const first = ({ found }) => found[0];

describe('a row of another table, by its number', () => {
  const { moves } = plans.tables;
  const numbered = {
    ...plans,
    tables: {
      ...plans.tables,
      moves: {
        ...moves,
        parts: { ...moves.parts, to: { ...moves.parts.to, byNumber: true } },
      },
    },
  };
  const item = {
    ...createItem(numbered, 'a', NOW),
    title: 'Move',
    // The names are numbers too, and not their own.
    rooms: ['2', '3', '1'].map((name, index) =>
      newRow(numbered, 'rooms', `r${index + 1}`, { name }),
    ),
    moves: [
      newRow(numbered, 'moves', 'm1', { what: 'Desk', from: 'r1', to: 'r1' }),
      newRow(numbered, 'moves', 'm2', { what: 'Lamp', from: 'r1', to: 'r3' }),
      newRow(numbered, 'moves', 'm3', { what: 'Rug', from: 'r1', to: '' }),
      newRow(numbered, 'moves', 'm4', { what: 'Bin', from: 'r1', to: 'gone' }),
    ],
  };
  const rows = csvRows(numbered, { plans: [item] });
  const placesOf = ({ rooms, moves: all }) =>
    all.map(({ to }) => rooms.findIndex(({ id }) => id === to) + 1);

  test('files have only the number, and nothing for a row that is not there', () =>
    expect(rows.filter((row) => row['what moves']).map(({ to }) => to)).toEqual(
      ['1', '3', '', ''],
    ));
  test('it comes back as the same row, also when another has that name', () => {
    const csv = first(
      fromCsv(numbered, toCsv(csvColumns(numbered), rows)),
    ).value;
    expect(placesOf(csv)).toEqual([1, 3, 0, 0]);
    const text = first(fromText(numbered, toMarkdown(numbered, item))).value;
    expect(placesOf(text)).toEqual([1, 3, 0, 0]);
  });
  test('a number without a row, and a name, are looked up as for any row', () => {
    const read = (to) =>
      first(
        fromCsv(
          numbered,
          `plan,row,name,what moves,to\nA,room 1,Hall,,\nA,room 2,Attic,,\nA,move 1,,Desk,${to}\n`,
        ),
      );
    expect(read('7').problem).toContain('"7" is not one of the rooms.');
    expect(placesOf(read('Attic').value)).toEqual([2]);
    expect(placesOf(read('2. Attic').value)).toEqual([2]);
  });
});

describe('a choice with a full stop behind it', () => {
  const read = (size) => first(fromCsv(plans, `plan,size\nA,"${size}"\n`));
  test.each([
    ['A big one.', 'big'],
    ['big.', 'big'],
    ['Little.', 'small'],
  ])('"%s" is read', (words, value) =>
    expect(read(words).value.size).toBe(value),
  );
  test.each(['A big one..', 'A big one...', 'A. big one', 'Huge.', '.'])(
    '"%s" is not',
    (words) => {
      expect(read(words).value).toBeUndefined();
      expect(read(words).problem).toContain('is not known for "Size"');
    },
  );
});

describe('lines with a result', () => {
  const costs = {
    ...notes,
    worked: {
      results: {
        Together: ({ lines }) =>
          lines.length > 0 ? `USD ${lines.length}.00` : '',
        'Per year': ({ lines }) => (lines.length > 1 ? 'USD  24.00' : ''),
        Never: () => '',
      },
    },
  };
  const noteOf = (...texts) => ({
    ...createItem(costs, 'a', NOW),
    title: 'Mine',
    lines: texts.map((text, index) =>
      newRow(costs, 'lines', `l${index}`, { text }),
    ),
  });
  const TEXT = toMarkdown(costs, noteOf('Milk', 'Eggs'));
  const read = (line) =>
    first(fromText(costs, TEXT.replace('Together: USD 2.00', line)));

  test('stand under the tables, each on its own, and one without text is not there', () => {
    expect(TEXT).toMatch(
      /\|\n\nTogether: USD 2\.00\nPer year: USD {2}24\.00\n$/,
    );
    expect(TEXT).not.toContain('Never');
    expect(toMarkdown(costs, noteOf('Milk'))).toMatch(
      /\|\n\nTogether: USD 1\.00\n$/,
    );
    expect(toMarkdown(costs, noteOf())).not.toContain('Together');
  });
  test.each([
    'Together: USD 2.00',
    'together: 1,200',
    '**Together:** USD 2.00',
    '**Together**: USD 2.00 a month.',
    'Together: USD 2.00 to USD 3.00 a year',
    'Together:    USD 2.00   ',
  ])('import leaves out "%s"', (line) => {
    const { value, problem } = read(line);
    expect(problem).toBeFalsy();
    expect(value.lines.map(({ text }) => text)).toEqual(['Milk', 'Eggs']);
  });
  test.each([
    'Together: ask Ann',
    'Together: USD 2.00, says Ann',
    'Together: USD 2.00: too much',
    'Together',
    'Alone: USD 2.00',
  ])('"%s" is a note of somebody, and is named', (line) =>
    expect(read(line).problem).toBe(`This is not part of a note: "${line}"`),
  );
  test('a tool without results has no such lines', () => {
    const plain = toMarkdown(notes, noteOf('Milk'));
    expect(
      first(fromText(notes, `${plain}\nTogether: USD 2.00\n`)).problem,
    ).toBe('This is not part of a note: "Together: USD 2.00"');
  });
});

describe('a part that stays on the page', () => {
  const quiet = {
    ...notes,
    savedOf: (item) => ({ ...item, secret: '' }),
    withUnsaved: (item, was) => ({ ...item, secret: was?.secret ?? 'new' }),
  };
  const data = {
    notes: [
      { id: 'a', title: 'A', secret: 'one' },
      { id: 'b', title: 'B', secret: 'two' },
    ],
    selectedId: 'b',
  };
  test('is in nothing that is saved, and the rest is', () =>
    expect(savedData(quiet, data)).toEqual({
      notes: [
        { id: 'a', title: 'A', secret: '' },
        { id: 'b', title: 'B', secret: '' },
      ],
      selectedId: 'b',
    }));
  test('a tool without one saves everything as it is', () =>
    expect(savedData(notes, data)).toBe(data));
  test('comes back from the same item, and not from another', () => {
    const saved = {
      notes: [
        { id: 'b', title: 'B 2', secret: '' },
        { id: 'c', title: 'C', secret: '' },
        { id: 'a', title: 'A', secret: '' },
      ],
      selectedId: 'c',
    };
    expect(withUnsaved(quiet, saved, data)).toEqual({
      notes: [
        { id: 'b', title: 'B 2', secret: 'two' },
        { id: 'c', title: 'C', secret: 'new' },
        { id: 'a', title: 'A', secret: 'one' },
      ],
      selectedId: 'c',
    });
  });
  test('the text says so in place of the rows, and import knows those words', () => {
    const words = 'The list stays on the page.';
    const sheet = {
      ...notes,
      nothing: { words: 'No lines yet.', when: () => true, also: [words] },
    };
    const item = { ...createItem(sheet, 'a', NOW), title: 'Mine' };
    expect(toMarkdown(sheet, item, words)).toBe(`## Mine\n\n${words}\n`);
    expect(toMarkdown(sheet, item)).toBe('## Mine\n\nNo lines yet.\n');
    for (const said of [words, 'No lines yet.']) {
      const { value, problem } = first(fromText(sheet, `## Mine\n\n${said}\n`));
      expect(problem).toBeFalsy();
      expect(value.title).toBe('Mine');
    }
    expect(
      first(fromText(sheet, `## Mine\n\n${words}\n\nAsk Ann.\n`)).problem,
    ).toBe('This is not part of a note: "Ask Ann."');
  });
});

describe('what goes with a change', () => {
  const sheet = {
    ...notes,
    follow: (after, before) =>
      after.title === before.title
        ? undefined
        : { ...after, was: before.title },
  };
  const data = {
    notes: [
      { id: 'a', title: 'A' },
      { id: 'b', title: 'B' },
    ],
    selectedId: 'a',
  };
  const change = (parts) =>
    updateItem(sheet, data, 'a', (item) => ({ ...item, ...parts }), NOW).notes;
  test('is changed too, from what was there before', () => {
    const [a, b] = change({ title: 'New' });
    expect(a).toMatchObject({ id: 'a', title: 'New', was: 'A' });
    expect(b).toBe(data.notes[1]);
  });
  test('without anything to follow, only the change is made', () => {
    const [a] = change({ extra: 1 });
    expect(a).toMatchObject({ title: 'A', extra: 1 });
    expect(a).not.toHaveProperty('was');
  });
  test('no change is no new work', () =>
    expect(updateItem(sheet, data, 'a', (item) => item, NOW)).toBe(data));
});

test('a code block has as many marks as the tool asks for, or more', () => {
  const four = {
    ...sums,
    fields: { ...sums.fields, work: { ...sums.fields.work, marks: 4 } },
  };
  const textOf = (sheet, work) =>
    toMarkdown(sheet, { ...createItem(sheet, 'a', NOW), title: 'S', work });
  expect(textOf(sums, 'a+b')).toContain('\n\n```\na+b\n```\n');
  expect(textOf(four, 'a+b')).toContain('\n\n````\na+b\n````\n');
  expect(textOf(four, '`````')).toContain('\n\n``````\n`````\n``````\n');
  expect(first(fromText(four, textOf(four, 'x\n```\ny'))).value.work).toBe(
    'x\n```\ny',
  );
});

describe('a list that the tool worked out', () => {
  const sheet = {
    ...notes,
    tables: {},
    fields: { by: { name: 'by', limit: 20 } },
    hasNoRow: true,
    status: () => 'Ready',
    nothing: { words: 'Nothing yet.', when: () => false },
    worked: { lists: { Found: ({ by }) => [`From ${by}`] } },
  };
  const read = (lines) =>
    first(fromText(sheet, `## Mine\n\n- **By:** Sam\n\nFound:\n${lines}\n`));
  test.each([
    [
      'one',
      '- From Sam\n- A',
      'Left out, because the lists are worked out here: "A".',
    ],
    [
      'two',
      '- A\n- B',
      'Left out, because the lists are worked out here: "A" "B".',
    ],
    [
      'three',
      '- A\n- B\n- C',
      'Left out, because the lists are worked out here: "A" "B" and 1 more.',
    ],
    [
      'with more spaces',
      '  -   A  ',
      'Left out, because the lists are worked out here: "A".',
    ],
    [
      'with a dash inside',
      '- A - b',
      'Left out, because the lists are worked out here: "A - b".',
    ],
  ])('names the lines of somebody else, %s', (_, lines, detail) => {
    expect(read(lines).problem).toBeFalsy();
    expect(read(lines).detail).toBe(detail);
  });
  test('a line before any list is not in one', () =>
    expect(
      first(fromText(sheet, '## Mine\n\n- Ask Ann\n\n- **By:** Sam\n')).problem,
    ).toBe('This is not part of a note: "- Ask Ann"'));
});
