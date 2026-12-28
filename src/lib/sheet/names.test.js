import { describe, expect, test } from 'vitest';
import { toCsv } from '../export.js';
import { addSeveral, fromCsv, fromText } from './in.js';
import { columnOf, csvColumns, csvRows, toMarkdown } from './out.js';
import { createItem, newRow } from './work.js';

// Rows that belong to another table by its name, as the events of a timeline do: files
// have only the name, and a name that isn't there yet adds a row.
const sheet = {
  key: 'boards',
  item: 'board',
  items: 'boards',
  untitled: 'Untitled board',
  column: 'board',
  main: 'cards',
  usual: 'cards',
  fields: {},
  tables: {
    cards: {
      item: 'card',
      items: 'cards',
      limit: 10,
      parts: {
        text: { name: 'title', limit: 20 },
        lane: { name: 'lane', rowOf: 'lanes', isName: true, adds: true },
      },
    },
    lanes: {
      item: 'lane',
      items: 'lanes',
      limit: 3,
      parts: { name: { name: 'name', column: 'title', limit: 8 } },
    },
  },
  status: () => 'Ready',
  ready: 'Ready',
};
const board = (lanes, cards) => ({
  ...createItem(sheet, 'b1', '2027-12-27T09:00:00.000Z'),
  title: 'Mine',
  lanes: lanes.map((name, index) =>
    newRow(sheet, 'lanes', `l${index + 1}`, { name }),
  ),
  cards: cards.map(([text, lane = ''], index) =>
    newRow(sheet, 'cards', `c${index + 1}`, { text, lane }),
  ),
});
const csvOf = (item) =>
  toCsv(
    csvColumns(sheet),
    csvRows(sheet, { boards: [item], selectedId: null }),
  );
const namesIn = ({ lanes, cards }) => ({
  lanes: lanes.map(({ name }) => name),
  cards: cards.map(({ text, lane }) => [
    text,
    lanes.find(({ id }) => id === lane)?.name ?? '',
  ]),
});

describe('the name of the other row, in a file', () => {
  const laneOf = (lanes, lane) =>
    csvRows(sheet, {
      boards: [board(lanes, [['One', lane]])],
      selectedId: null,
    })[0].lane;

  test.each([
    [['Team', 'IT'], 'l2', 'IT'],
    // Spaces around it are left out.
    [[' Team '], 'l1', 'Team'],
    // Two with one name, in any letter case.
    [['Team', 'team'], 'l2', '2. team'],
    // It could be read as a number.
    [['2027'], 'l1', '1. 2027'],
    [['12. Team'], 'l1', '1. 12. Team'],
    [['1'], 'l1', '1. 1'],
    // It has a number, and isn't one.
    [['Team 12.'], 'l1', 'Team 12.'],
    [['3D'], 'l1', '3D'],
    // No name.
    [['', 'IT'], 'l1', '1.'],
    [['Team'], '', ''],
  ])('%j, %j', (lanes, lane, words) => {
    expect(laneOf(lanes, lane)).toBe(words);
  });
});

describe('a column that two tables share', () => {
  test('columnOf is the name, unless it has a column of its own', () => {
    expect(columnOf({ name: 'lane' })).toBe('lane');
    expect(columnOf({ name: 'name', column: 'title' })).toBe('title');
  });

  test('the CSV has it once, and Markdown has both names', () => {
    const item = board(['Team'], [['One', 'l1']]);
    expect(csvOf(item).split(/\r?\n/)[0]).toBe(
      '\ufeffboard,row,title,lane,missing,board number',
    );
    expect(toMarkdown(sheet, item)).toContain('| Name |');
    expect(toMarkdown(sheet, item)).toContain('| Title | Lane |');
  });

  test('both come back in their own table', () => {
    const item = board(
      ['Team', '2027', ''],
      [['One', 'l2'], ['Two', 'l1'], ['Three']],
    );
    const { found, unused } = fromCsv(sheet, csvOf(item));
    expect(unused).toEqual([]);
    expect(namesIn(found[0].value)).toEqual(namesIn(item));
    const text = fromText(sheet, toMarkdown(sheet, item));
    expect(namesIn(text.found[0].value).cards).toEqual(namesIn(item).cards);
  });

  test('a row that could be of both is one of the usual table', () => {
    const { found } = fromCsv(sheet, 'board,title\nMine,One\n');
    expect(namesIn(found[0].value)).toEqual({
      lanes: [],
      cards: [['One', '']],
    });
  });

  test('without a usual one, it asks', () => {
    const { found } = fromCsv(
      { ...sheet, usual: undefined },
      'board,title\nMine,One\n',
    );
    expect(found[0].problem).toBe(
      'Row 2: Say in "Row" what it is, such as "card 1".',
    );
  });
});

describe('a name that is not there yet adds a row', () => {
  const imported = (rows) =>
    fromCsv(
      sheet,
      `board,title,lane\n${rows.map((row) => `Mine,${row}\n`).join('')}`,
    ).found[0];

  test('once for each name, in the order they come', () => {
    expect(
      namesIn(imported(['One,Team', 'Two,IT', 'Three,team', 'Four,']).value),
    ).toEqual({
      lanes: ['Team', 'IT'],
      cards: [
        ['One', 'Team'],
        ['Two', 'IT'],
        ['Three', 'Team'],
        ['Four', ''],
      ],
    });
  });

  test('each has an id of its own', () => {
    const { lanes } = imported(['One,Team', 'Two,IT']).value;
    expect(new Set(lanes.map(({ id }) => id)).size).toBe(2);
    expect(lanes.every(({ id }) => id)).toBe(true);
  });

  test('without any, a number is a name', () => {
    expect(namesIn(imported(['One,2027']).value).lanes).toEqual(['2027']);
  });

  test('one that is too long, or one too many, says so', () => {
    expect(imported(['One,Much too long']).problem).toMatch(
      /"Name".*limit is 8/,
    );
    expect(imported(['1,A', '2,B', '3,C']).problem).toBeFalsy();
    expect(imported(['1,A', '2,B', '3,C', '4,D']).problem).toMatch(/lanes/);
  });

  test('a number of a row that is not there is a mistake, with its place', () => {
    const { found } = fromCsv(
      sheet,
      'board,row,title,lane\nMine,lane 1,Team,\nMine,card 1,One,Team\nMine,card 2,Two,5. IT\n',
    );
    expect(found[0].problem).toMatch(/^Row 4: .*5\. IT/);
  });
});

describe('Add several at once', () => {
  let count = 0;
  const makeId = () => `new${(count += 1)}`;
  const adding = (lanes, text) =>
    addSeveral(sheet, board(lanes, [['Old', 'l1']]), 'cards', text, makeId);

  test('adds the names too, and says how many cards', () => {
    const { item, ids, message } = adding(
      ['Team'],
      'One\tteam\nTwo\tIT\nThree',
    );
    expect(namesIn(item)).toEqual({
      lanes: ['Team', 'IT'],
      cards: [
        ['Old', 'Team'],
        ['One', 'Team'],
        ['Two', 'IT'],
        ['Three', ''],
      ],
    });
    expect(ids).toHaveLength(3);
    expect(message).toBe('Added 3 cards.');
  });

  test('a row by its number', () => {
    expect(namesIn(adding(['Team', 'IT'], 'One\t2').item).cards[1]).toEqual([
      'One',
      'IT',
    ]);
  });

  test.each(['12', '5. IT', ' 7'])('a number that is not there: %j', (lane) => {
    const { problem, item } = adding(['Team'], `One\tTeam\nTwo\t${lane}`);
    expect(item).toBe(undefined);
    expect(problem).toMatch(/^Line 2: .* Nothing was added\.$/);
  });

  test('a name with a number in it is a name', () => {
    expect(
      namesIn(adding(['Team'], 'One\tLane 4.\nTwo\t3D').item).lanes,
    ).toEqual(['Team', 'Lane 4.', '3D']);
  });

  test('too many names say so, without a line', () => {
    expect(adding(['A'], '1\tB\n2\tC\n3\tD').problem).toMatch(
      /^(?!Line).*lanes.* Nothing was added\.$/,
    );
  });
});
