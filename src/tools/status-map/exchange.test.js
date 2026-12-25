import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { withRowNumbers } from '../../lib/sheet/random.js';
import { sheet } from './logic.js';
import { mapOf, ORDER } from './testMap.js';

const csv = (...maps) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { maps, selectedId: null }));
// What is in a map, without the ids and the time, which an import makes new. A
// move has the places of its statuses instead of their ids.
const partsOf = (map) => {
  const { title, statuses, moves } = withRowNumbers(sheet, map);
  const withoutId = (row) => ({ ...row, id: '' });
  return {
    title,
    statuses: statuses.map(withoutId),
    moves: moves.map(withoutId),
  };
};

const odd = mapOf(
  [
    ['=SUM(A1), "all"', 'start'],
    ['Caf\u00e9 \u{1F680} | x'],
    ['-5'],
    ['Same'],
    ['Same', 'end'],
    ['2'],
    ['x'.repeat(40)],
  ],
  [
    [1, 2, '@home', '+3; or "more"'],
    [4, 5, "'quoted", '1.10'],
    [5, 6],
    [7, 3, 'y'.repeat(60), 'z'.repeat(120)],
  ],
);
const unfinished = mapOf(
  [['Draft'], [''], ['Paid', 'end']],
  [
    [1, 0, ''],
    [0, 3],
    [2, 3],
    [0, 0, 'Bank'],
  ],
);

describe('CSV', () => {
  test('AC-33: a row for each status, then for each move, and one for an empty map', () => {
    const open = mapOf([['Draft', 'start'], ['Sent']], [], 'Open');
    // An apostrophe keeps a spreadsheet from changing a text. If "1. Draft" needs
    // one is up to the shared code, so this looks past it.
    const lines = csv(ORDER, mapOf([], [], 'Empty'), open)
      .replace(/(^|,)'/gm, '$1')
      .split('\r\n');
    expect(lines).toEqual([
      '\uFEFFmap,row,status,kind,from,to,who,when,missing,map number',
      'Order,status 1,Draft,Start,,,,,,1',
      'Order,status 2,Sent,In between,,,,,,1',
      'Order,status 3,Paid,End,,,,,,1',
      'Order,status 4,Canceled,End,,,,,,1',
      'Order,move 1,,,1. Draft,2. Sent,Customer,The basket has something in it,,1',
      'Order,move 2,,,1. Draft,4. Canceled,Customer,,,1',
      'Order,move 3,,,2. Sent,3. Paid,Payment service,The full amount came in,,1',
      'Order,move 4,,,2. Sent,4. Canceled,Shop owner,,,1',
      'Empty,,,,,,,,Add a status,2',
      'Open,status 1,Draft,Start,,,,,Choose where it ends,3',
      'Open,status 2,Sent,In between,,,,,Choose where it ends,3',
      '',
    ]);
  });

  test('AC-37: what goes out comes back, also with the same title', () => {
    const maps = [ORDER, odd, unfinished];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...maps));
    expect(found.map(({ value }) => partsOf(value))).toEqual(maps.map(partsOf));
    expect(found[0].status).toBe('Ready');
    expect(found[2].status).toBe('Name every status');
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  const withFrom = (from) =>
    fromCsv(
      sheet,
      `map,row,status,kind,from,to\nOrder,status 1,Draft,start,,\nOrder,status 2,Paid,END,,\nOrder,move 1,,,${from},Paid\n`,
    ).found[0];

  test.each(['Draft', '1', '1. Draft', ' draft '])(
    'R14: "%s" is a status of the map',
    (from) => {
      const { value } = withFrom(from);
      expect(value.moves[0].from).toBe(value.statuses[0].id);
      expect(value.moves[0].to).toBe(value.statuses[1].id);
      expect(value.statuses.map(({ kind }) => kind)).toEqual(['start', 'end']);
    },
  );

  test.each(['Gone', '3'])(
    'R14: "%s" is not in the map, and is named',
    (from) => {
      const { problem, value } = withFrom(from);
      expect(problem).toContain(`"${from}"`);
      expect(value).toBeUndefined();
    },
  );

  test('R14: an empty kind is "In between", and what has to be fixed comes in', () => {
    const { found } = fromCsv(sheet, 'map,status,kind\nOrder,Draft,\n');
    expect(found[0].value.statuses).toMatchObject([
      { name: 'Draft', kind: 'middle' },
    ]);
    expect(found[0].status).toBe('Choose where it starts');
  });

  test('R14: "missing" is skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'MISSING,Status,Map\nReady,Draft,Order\n',
    );
    expect(unused).toEqual([]);
    expect(found[0].status).toBe('Choose where it starts');
  });

  test.each([
    ['status', '"Status"', 40],
    ['who', '"Who"', 60],
    ['when', '"When"', 120],
  ])('"%s" has a limit, and is never cut', (column, name, limit) => {
    const read = (length) =>
      fromCsv(sheet, `map,${column}\nOrder,${'x'.repeat(length)}\n`).found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1)).toEqual({
      title: 'Order',
      problem: `Row 2: ${name} is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test.each([
    ['statuses', 'status', 30],
    ['moves', 'who', 100],
  ])('no more %s than fit', (table, column, limit) => {
    const read = (number) =>
      fromCsv(sheet, `map,${column}\n${'Order,Some\n'.repeat(number)}`)
        .found[0];
    expect(read(limit).value[table]).toHaveLength(limit);
    expect(read(limit + 1)).toEqual({
      title: 'Order',
      problem: `There are ${limit + 1} ${table}. The limit is ${limit}.`,
    });
  });
});

describe('Markdown', () => {
  test('AC-32, AC-38: is the layout of the spec, and comes back', () => {
    const text = `## Order

### Statuses

| Status | Kind |
| --- | --- |
| Draft | Start |
| Sent | In between |
| Paid | End |
| Canceled | End |

### Moves

| From | To | Who | When |
| --- | --- | --- | --- |
| 1. Draft | 2. Sent | Customer | The basket has something in it |
| 1. Draft | 4. Canceled | Customer |  |
| 2. Sent | 3. Paid | Payment service | The full amount came in |
| 2. Sent | 4. Canceled | Shop owner |  |
`;
    expect(toMarkdown(sheet, ORDER)).toBe(text);
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(ORDER));
  });

  test('an empty map says so, and comes back', () => {
    const text = toMarkdown(sheet, mapOf([]));
    expect(text).toBe('## Order\n\nNo statuses yet.\n');
    expect(fromText(sheet, text).found[0]).toMatchObject({
      title: 'Order',
      status: 'Add a status',
    });
  });

  test.each([
    ['odd text', odd],
    ['an unfinished map', unfinished],
  ])('%s comes back as it was', (_, map) => {
    const { found } = fromText(sheet, toMarkdown(sheet, map));
    expect(partsOf(found[0].value)).toEqual(partsOf(map));
  });
});

describe('R12: adding several at once', () => {
  const add = (table, text) => {
    let count = 0;
    const makeId = () => `new${(count += 1)}`;
    return addSeveral(sheet, ORDER, table, text, makeId);
  };

  test('statuses come in with their kind, without the marks in front', () => {
    const { item } = add('statuses', '- On hold\n* Lost\tEnd\n');
    expect(item.statuses.slice(4)).toEqual([
      { id: 'new1', name: 'On hold', kind: 'middle' },
      { id: 'new2', name: 'Lost', kind: 'end' },
    ]);
  });

  test('a number in front of a status is a mark too', () => {
    const { item } = add('statuses', '1. On hold\n2. Lost\n');
    expect(item.statuses.slice(4).map(({ name }) => name)).toEqual([
      'On hold',
      'Lost',
    ]);
  });

  test('moves find their statuses by name or number', () => {
    const { item } = add(
      'moves',
      'Sent\tDraft\tShop owner\n2\t1. Draft\tBank\tIt came back\n',
    );
    expect(item.moves.slice(4)).toEqual([
      { id: 'new1', from: 's2', to: 's1', who: 'Shop owner', when: '' },
      { id: 'new2', from: 's2', to: 's1', who: 'Bank', when: 'It came back' },
    ]);
  });

  test('a line with a status that is not there is named, and nothing is added', () => {
    const { problem, item } = add(
      'moves',
      'Sent\tDraft\tBank\nSent\tGone\tBank',
    );
    expect(problem).toMatch(/^Line 2: .*"Gone".* Nothing was added\.$/);
    expect(item).toBeUndefined();
  });
});
