import { describe, expect, test } from 'vitest';
import { addSeveral, fromCsv, fromText, readBackup } from './in.js';
import { toBackup } from './out.js';
import { notes, plans } from './testSheet.js';
import { createItem, emptyOf, newRow } from './work.js';

const only = ({ found, problem }) => {
  expect(problem).toBeUndefined();
  expect(found).toHaveLength(1);
  return found[0];
};
const rows = (list) => list.map((row) => ({ ...row, id: undefined }));
const HEAD = 'plan,row,name,seats,what moves,from,to,done\n';

describe('a CSV', () => {
  test('needs only the title, in any letter case', () => {
    const { found } = fromCsv(plans, 'PLAN\nOne\nTwo\nTwo\n');
    expect(
      found.map(({ title, status, ready, detail }) => [
        title,
        status,
        ready,
        detail,
      ]),
    ).toEqual([
      ['One', 'Add a room', false, '0 rooms, 0 moves.'],
      ['Two', 'Add a room', false, '0 rooms, 0 moves.'],
    ]);
    expect(found[0].value).toMatchObject({ owner: '', size: '', open: 'yes' });
  });

  test('a choice can differ in letter case between the rows, and other text cannot', () => {
    const { value } = only(fromCsv(plans, 'plan,open\nOne,YES\nOne,yes\n'));
    expect(value.open).toBe('yes');
    expect(only(fromCsv(plans, 'plan,owner\nOne,Kim\nOne,KIM\n')).problem).toBe(
      'Rows 2 and 3 have the same title, but "owner" is different.',
    );
  });

  test('without the title column, or without rows, nothing is added', () => {
    expect(fromCsv(plans, 'owner\nShop').problem).toBe(
      'The file has no "plan" column. Nothing was added.',
    );
    expect(fromCsv(plans, 'plan\n').problem).toBe(
      'There are no plans in the file. Nothing was added.',
    );
  });

  test('rows are put in the table that the row column names', () => {
    const { value, detail, ready } = only(
      fromCsv(
        plans,
        `${HEAD}A,room 1,Attic,2,,,,\nA,Move,,,Chairs,1. Attic,Hall,yes\nA,room,Hall,30,,,,\n`,
      ),
    );
    expect(detail).toBe('2 rooms, 1 move.');
    expect(ready).toBe(true);
    expect(rows(value.rooms)).toEqual([
      { name: 'Attic', seats: '2' },
      { name: 'Hall', seats: '30' },
    ]);
    const [move] = value.moves;
    expect(move).toMatchObject({ what: 'Chairs', done: 'yes' });
    expect([move.from, move.to]).toEqual(value.rooms.map(({ id }) => id));
  });

  test('without the row column, what is filled in says which table', () => {
    const { value } = only(
      fromCsv(plans, 'plan,name,what moves,to\nA,Attic,,\nA,,Chairs,1\n'),
    );
    expect(value.rooms).toHaveLength(1);
    expect(value.moves[0].to).toBe(value.rooms[0].id);
  });

  test.each([
    [
      'A,desk 1,,,,,,',
      '"desk 1" is not known for "Row". It can be "room 1" or "move 1".',
    ],
    ['A,,Attic,,Chairs,,,', 'Say in "Row" what it is, such as "room 1".'],
    ['A,move 1,,,Chairs,Cellar,,', '"Cellar" is not one of the rooms.'],
    ['A,move 1,,,Chairs,3,,', '"3" is not one of the rooms.'],
    [
      'A,move 1,,,Chairs,,,maybe',
      '"maybe" is not known for "Done". It can be "Yes" or "No".',
    ],
    [
      `A,room 1,${'x'.repeat(31)},,,,,`,
      '"Name" is 31 characters. The limit is 30.',
    ],
    [
      'A,room 1,Attic,2,,,,,extra',
      'Row 2 has text after its last column. Put quotes around a text with a comma in it.',
    ],
  ])('"%s" is left out with the reason', (row, words) => {
    const { problem, value } = only(fromCsv(plans, `${HEAD}${row}\n`));
    expect(problem).toBe(words.startsWith('Row') ? words : `Row 2: ${words}`);
    expect(value).toBeUndefined();
  });

  test('a name that two rooms have needs its number', () => {
    const file = (from) =>
      `${HEAD}A,room,Attic,,,,,\nA,room,attic,,,,,\nA,move,,,Chairs,${from},,\n`;
    expect(only(fromCsv(plans, file('Attic'))).problem).toBe(
      'Row 4: "Attic" is the name of more than one room. Use its number.',
    );
    const { value } = only(fromCsv(plans, file('2. Attic')));
    expect(value.moves[0].from).toBe(value.rooms[1].id);
  });

  test('a name counts for more than a number that has moved', () => {
    const file = (from) =>
      `${HEAD}A,room,Attic,,,,,\nA,room,Hall,,,,,\nA,move,,,Chairs,${from},,\n`;
    const { value } = only(fromCsv(plans, file('1. Hall')));
    expect(value.moves[0].from).toBe(value.rooms[1].id);
    expect(only(fromCsv(plans, file('1. Cellar'))).problem).toContain(
      '"1. Cellar" is not one of the rooms.',
    );
  });

  test.each([
    ['a small one', 'small'],
    ['BIG', 'big'],
    ['Little', 'small'],
    ['', ''],
  ])('the size "%s"', (typed, size) => {
    const { value } = only(fromCsv(plans, `plan,size\nA,${typed}\n`));
    expect(value.size).toBe(size);
  });

  test('a title or a field that is too long is not cut', () => {
    const long = 'x'.repeat(81);
    const { found } = fromCsv(plans, `plan,owner\n${long},\nB,${long}\nC,\n`);
    expect(found.map(({ problem }) => problem)).toEqual([
      'The title is 81 characters. The limit is 80.',
      '"Owner" is 81 characters. The limit is 20.',
      undefined,
    ]);
  });

  test('more rows than a table can hold are refused', () => {
    const file = (count) => `note,text\n${'A,x\n'.repeat(count)}`;
    expect(only(fromCsv(notes, file(5))).value.lines).toHaveLength(5);
    expect(only(fromCsv(notes, file(6))).problem).toBe(
      'There are 6 lines. The limit is 5.',
    );
  });

  test('columns that are not known are named, and the worked out ones are not', () => {
    const read = fromCsv(
      plans,
      'plan,color,missing,seats in all,found\nA,b,,,\n',
    );
    expect(read.unused).toEqual(['color']);
  });

  test('a line break is a space, and a title of spaces is untitled', () => {
    const { value, title } = only(fromCsv(notes, 'note,text\n ,"a \r\n b"\n'));
    expect(title).toBe('Untitled note');
    expect(value.lines[0].text).toBe('a b');
  });
});

describe('pasted Markdown', () => {
  const TEXT = `## Move

- **Owner:** Shop
Size: big

### Rooms

| Seats | Name |
|---|---|
| 2 | Attic |
| | Hall \\| door |

### Moves

| What moves | To |
| --- | --- |
| Chairs | 2 |
`;

  test('columns can be in any order, and marks around it are left out', () => {
    for (const text of [TEXT, `Here you go:\n\n\`\`\`\n${TEXT}\`\`\`\n`]) {
      const { value } = only(fromText(plans, text));
      expect(value).toMatchObject({
        title: 'Move',
        owner: 'Shop',
        size: 'big',
      });
      expect(rows(value.rooms)).toEqual([
        { name: 'Attic', seats: '2' },
        { name: 'Hall | door', seats: '' },
      ]);
      expect(value.moves[0].to).toBe(value.rooms[1].id);
    }
  });

  test('says when there was text outside', () => {
    expect(fromText(plans, TEXT).leftOut).toBe(false);
    expect(fromText(plans, `Hello\n\n${TEXT}`).leftOut).toBe(true);
  });

  test.each([
    ['## Notes\n\nCall me.', 'Notes'],
    ['## Second\n\n- One\n- Two', 'Second'],
    ['## Alone', 'Alone'],
    ['##  ', 'Untitled plan'],
    [`## ${'x'.repeat(81)}\n\nOne`, 'x'.repeat(81)],
  ])('names a heading without a plan under it: %j', (more, title) => {
    for (const text of [`${TEXT}\n${more}`, `${more}\n\n${TEXT}`]) {
      const { found, leftOut } = fromText(plans, text);
      expect(leftOut).toBe(false);
      expect(found).toHaveLength(2);
      expect(found.find(({ problem }) => problem)).toEqual({
        title,
        problem:
          'There is no plan under this heading, only the heading or other text.',
      });
    }
  });

  test('an empty one comes back, and so does one of two tables', () => {
    expect(only(fromText(plans, '## A\n\nNo rooms yet.')).value.rooms).toEqual(
      [],
    );
    expect(
      only(fromText(plans, '## A\n\n| What moves |\n|---|\n| Desk |')).value
        .moves,
    ).toHaveLength(1);
  });

  test.each([
    ['', 'nothing'],
    ['Just words', 'no heading'],
    ['## Notes\n\nCall me.', 'a heading with other text'],
  ])('"%s" has no plans', (text) => {
    expect(fromText(plans, text).problem).toBe(
      'No plans were found. Each one starts with a heading, such as "## Move the office". Nothing was added.',
    );
  });

  test.each([
    [
      '- **Owner:** Shop\n\nBut ask first.',
      'This is not part of a plan: "But ask first."',
    ],
    ['- **Owner:** A\n- **Owner:** B', '"Owner" appears more than once.'],
    [
      '| Name | Color |\n|---|---|\n| A | b |',
      '"Color" is not a column of the rooms.',
    ],
    [
      '| Name | Name |\n|---|---|\n| A | b |',
      'A column appears more than once.',
    ],
    [
      '| Name |\n|---|\n| A | b |',
      'Room 1: It has more cells than the table has columns.',
    ],
    [
      '| Name |\n|---|\n| A |\n\n| What moves | To |\n|---|---|\n| B | C |',
      'Move 1: "C" is not one of the rooms.',
    ],
    [
      '### Moves\n\n| What moves | Name |\n|---|---|\n| B | C |',
      '"Name" is not a column of the moves.',
    ],
  ])('%j is refused', (body, words) => {
    const { problem, value } = only(fromText(plans, `## A\n\n${body}`));
    expect(problem).toBe(words);
    expect(value).toBeUndefined();
  });

  test('a long line is shortened in the message', () => {
    const { problem } = only(
      fromText(notes, `## A\n\n| Text |\n|---|\n| a |\n\n${'x'.repeat(61)}`),
    );
    expect(problem).toBe(`This is not part of a note: "${'x'.repeat(60)}..."`);
  });
});

describe('adding several', () => {
  const own = {
    ...createItem(plans, 'a', ''),
    rooms: [newRow(plans, 'rooms', 'r1', { name: 'Attic' })],
  };
  const add = (table, text, item = own) => {
    let number = 0;
    return addSeveral(plans, item, table, text, () => `n${(number += 1)}`);
  };

  test('the boxes of a task list are taken off', () => {
    const { item } = add('rooms', '- [ ] Hall\n- [x] Attic\n* [X] Cellar');
    expect(item.rooms.slice(-3).map(({ name }) => name)).toEqual([
      'Hall',
      'Attic',
      'Cellar',
    ]);
  });

  test('a list or copied cells go to the end', () => {
    const { item, ids, message } = add('rooms', '- Hall\n\n2.\tx\nCellar\t4');
    expect(message).toBe('Added 3 rooms.');
    expect(ids).toEqual(item.rooms.slice(1).map(({ id }) => id));
    expect(rows(item.rooms).slice(1)).toEqual([
      { name: 'Hall', seats: '' },
      expect.any(Object),
      { name: 'Cellar', seats: '4' },
    ]);
    expect(add('rooms', 'Hall').message).toBe('Added 1 room.');
  });

  test('rows can point to others by name or number', () => {
    const { item } = add('moves', 'Chairs\tattic\t1\tyes');
    expect(item.moves[0]).toMatchObject({ from: 'r1', to: 'r1', done: 'yes' });
  });

  test('a number with a dot is that row, also when another has it as a name', () => {
    const { item } = add('moves', 'Chairs\t1.\t2\nTables\t2. 1.\t3', {
      ...own,
      rooms: [
        newRow(plans, 'rooms', 'r1'),
        newRow(plans, 'rooms', 'r2', { name: '1.' }),
        newRow(plans, 'rooms', 'r3', { name: '2' }),
      ],
    });
    expect(item.moves).toMatchObject([
      { from: 'r1', to: 'r3' },
      { from: 'r2', to: 'r3' },
    ]);
  });

  test.each([
    ['rooms', ' \n ', 'There is nothing to add yet.'],
    [
      'rooms',
      'a\tb\tc',
      'Line 1: There are more than 2 cells. Nothing was added.',
    ],
    [
      'moves',
      'a\n\nb\tCellar',
      'Line 3: "Cellar" is not one of the rooms. Nothing was added.',
    ],
    [
      'rooms',
      `a\n${'x'.repeat(31)}`,
      'Line 2: "Name" is 31 characters. The limit is 30. Nothing was added.',
    ],
    [
      'rooms',
      'a\nb\nc\nd\ne\nf',
      'That would make 7 rooms. The limit is 6. Nothing was added.',
    ],
  ])('to the %s, %j is refused', (table, text, problem) => {
    expect(add(table, text)).toEqual({ problem });
  });

  test('up to the limit is fine', () => {
    expect(add('rooms', 'a\nb\nc\nd\ne').item.rooms).toHaveLength(6);
  });
});

test('a backup is read only when it is one of this tool', () => {
  const data = emptyOf(plans);
  expect(readBackup(plans, toBackup(data))).toEqual(data);
  for (const text of ['', 'x', '{}', 'null', toBackup(emptyOf(notes))]) {
    expect(readBackup(plans, text)).toBeNull();
  }
});

test.each([
  ['1. Attic\n2. Hall'],
  ['1.\tAttic\n2.\tHall'],
  ['1) Attic\n2) Hall'],
  [' 4. Attic\n 5.\tHall'],
  ['- Attic\n- Hall'],
])('the marks of a pasted list are taken off: %j', (text) => {
  const [plan] = [createItem(plans, 'p', '')];
  const { item } = addSeveral(plans, plan, 'rooms', text, () => 'n');
  expect(item.rooms.map(({ name }) => name)).toEqual(['Attic', 'Hall']);
});

test.each(['2.5 rooms', '2027. A year', '12', '1.'])(
  'a number that is not the mark of a list stays: %j',
  (text) => {
    const plan = createItem(plans, 'p', '');
    const { item } = addSeveral(plans, plan, 'rooms', text, () => 'n');
    expect(item.rooms[0].name).toBe(text);
  },
);

test('a tool can put right what was read or pasted', () => {
  const shouting = {
    ...plans,
    settle: (item) => ({
      ...item,
      rooms: item.rooms.map((row) => ({
        ...row,
        name: row.name.toUpperCase(),
      })),
    }),
  };
  const { value } = only(fromCsv(shouting, 'plan,name\nMove,Attic'));
  expect(value.rooms[0].name).toBe('ATTIC');
  // What was there before a paste is the visitor's own, so it stays.
  value.rooms[0].name = 'Attic';
  const { item } = addSeveral(shouting, value, 'rooms', 'Hall', () => 'n1');
  expect(item.rooms.map(({ name }) => name)).toEqual(['Attic', 'HALL']);
});

test('a tool says which columns a paste has, by how many there are', () => {
  const asked = [];
  const sheet = {
    ...plans,
    partsToPaste: (item, table, width) => {
      asked.push([item.title, table, width]);
      return width === 1 ? ['seats'] : ['seats', 'name'];
    },
  };
  const plan = createItem(sheet, 'p', '');
  const paste = (text) => addSeveral(sheet, plan, 'rooms', text, () => 'n1');
  expect(paste('4\n').item.rooms[0]).toMatchObject({ name: '', seats: '4' });
  expect(paste('4\tHall').item.rooms[0]).toMatchObject({
    name: 'Hall',
    seats: '4',
  });
  expect(paste('4\tHall\tx').problem).toContain('more than 2 cells');
  expect(paste(' ').problem).toBe('There is nothing to add yet.');
  expect(asked.map(([, , width]) => width)).toEqual([1, 2, 3, 1]);
  // The longest line counts.
  paste('4\n4\tHall\n4');
  expect(asked.at(-1)[2]).toBe(2);
  expect(asked[0].slice(0, 2)).toEqual([plan.title, 'rooms']);
});

describe('a pasted line with the headings', () => {
  const plan = createItem(plans, 'p', '');
  const paste = (text, table = 'rooms') =>
    addSeveral(plans, plan, table, text, () => 'n1');
  const names = (text) => paste(text).item?.rooms.map(({ name }) => name);

  test.each([
    'Name\tSeats\nHall\t4',
    ' NAME \tseats\n Hall\t4',
    'Name\tSeats\t\t\nHall\t4',
    '\nName\tSeats\nHall\t4',
  ])('is left out: %j', (text) => {
    expect(names(text)).toEqual(['Hall']);
    expect(paste(text).message).toBe(
      'Added 1 room. The line with the headings was left out.',
    );
  });

  test('may have an empty cell between', () => {
    const { item } = paste(
      'What moves\t\tTo\nDesk\t\t\nWhat moves\t\t',
      'moves',
    );
    expect(item.moves.map(({ what }) => what)).toEqual(['Desk', 'What moves']);
  });

  test.each([
    ['Name\nHall', ['Name', 'Hall']],
    ['Name\t4\nHall\t4', ['Name', 'Hall']],
    ['Hall\tSeats\nAttic\t4', ['Hall', 'Attic']],
    ['Seats\tName\nAttic\t4', ['Seats', 'Attic']],
    ['Hall\t4\nName\tSeats', ['Hall', 'Name']],
  ])('is a row when it is something else: %j', (text, expected) => {
    expect(names(text)).toEqual(expected);
    expect(paste(text).message).toBe('Added 2 rooms.');
  });

  test('with one word too many has too many cells', () => {
    expect(paste('Name\tSeats\tFloor\nHall\t4').problem).toBe(
      'Line 1: There are more than 2 cells. Nothing was added.',
    );
  });

  test('alone is nothing to add', () => {
    expect(paste('Name\tSeats').problem).toBe('There is nothing to add yet.');
  });
});

describe('numbers in front, in a column whose text can start with one', () => {
  const { rooms } = plans.tables;
  const { name } = rooms.parts;
  const dated = {
    ...plans,
    tables: {
      ...plans.tables,
      rooms: {
        ...rooms,
        parts: { ...rooms.parts, name: { ...name, canStartWithNumber: true } },
      },
    },
  };
  const names = (sheet, text) =>
    addSeveral(
      sheet,
      createItem(sheet, 'p', ''),
      'rooms',
      text,
      () => 'n1',
    ).item.rooms.map(({ name: own }) => own);

  test.each([
    ['1. Hall\n1. Attic', ['Hall', 'Attic']],
    ['1. Hall\t4\n2. Attic\t2', ['Hall', 'Attic']],
    ['7.\tHall\n 12) \tAttic', ['Hall', 'Attic']],
    ['7.\tHall\n5. Attic\t2', ['7.', '5. Attic']],
    ['No 7.\tHall', ['No 7.']],
    ['5. Hall\t4', ['5. Hall']],
    ['1. Hall\t4', ['1. Hall']],
    ['1. Hall\t4\n3. Attic\t2', ['1. Hall', '3. Attic']],
    ['2. Hall\t4\n3. Attic\t2', ['2. Hall', '3. Attic']],
    ['1. Hall\t4\nAttic\t2', ['1. Hall', 'Attic']],
    ['1.5 Hall\t4\n2.5 Attic\t2', ['1.5 Hall', '2.5 Attic']],
  ])('%j', (text, expected) => {
    expect(names(dated, text)).toEqual(expected);
  });

  test('always go in another column', () => {
    expect(names(plans, '5. Hall\t4')).toEqual(['Hall']);
  });
});

describe('the numbers of rows that others point to', () => {
  const planOf = (lines) => only(fromCsv(plans, `${HEAD}${lines}`)).value;
  const namesOf = ({ rooms }) => rooms.map(({ name }) => name);
  const target = ({ rooms, moves }) =>
    rooms.find(({ id }) => id === moves[0].to)?.name;

  test('rows that a spreadsheet sorted go back in their own order', () => {
    const plan = planOf(
      'A,room 2,Hall,,,,,\nA,room 10,Yard,,,,,\nA,room 1,Attic,,,,,\nA,move 1,,,Chairs,,1,\n',
    );
    expect(namesOf(plan)).toEqual(['Attic', 'Hall', 'Yard']);
    expect(target(plan)).toBe('Attic');
  });

  test('without a number, or with one twice, they stay as they are', () => {
    expect(namesOf(planOf('A,room 2,Hall,,,,,\nA,room,Attic,,,,,\n'))).toEqual([
      'Hall',
      'Attic',
    ]);
    expect(
      namesOf(
        planOf('A,room 2,Hall,,,,,\nA,room 1,Attic,,,,,\nA,room 1,Yard,,,,,\n'),
      ),
    ).toEqual(['Hall', 'Attic', 'Yard']);
  });

  test('rows that nothing points to keep the order of the file', () => {
    const { moves } = planOf(
      'A,move 2,,,Chairs,,,\nA,move 1,,,Lamps,,,\nA,room 1,Hall,,,,,\n',
    );
    expect(moves.map(({ what }) => what)).toEqual(['Chairs', 'Lamps']);
  });

  test('"room 2" is the second room, unless one is called that', () => {
    const lines = 'A,room 1,Hall,,,,,\nA,room 2,Attic,,,,,\n';
    expect(target(planOf(`${lines}A,move 1,,,Chairs,,Room 2,\n`))).toBe(
      'Attic',
    );
    expect(
      target(
        planOf(`${lines}A,room 3,Room 2,,,,,\nA,move 1,,,Chairs,,Room 2,\n`),
      ),
    ).toBe('Room 2');
  });
});
