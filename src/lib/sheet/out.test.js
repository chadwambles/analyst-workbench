import { describe, expect, test } from 'vitest';
import { toCsv } from '../export.js';
import * as out from './out.js';
import { notes, plans } from './testSheet.js';

const plan = {
  id: 'a',
  title: 'Move | the *shop*',
  owner: '=1+1',
  size: 'big',
  open: 'yes',
  rooms: [
    { id: 'r1', name: 'Attic', seats: '2' },
    { id: 'r2', name: '', seats: '007' },
  ],
  moves: [{ id: 'm1', what: 'Chairs', from: 'r2', to: 'r1', done: 'no' }],
  updatedAt: '',
};
const empty = {
  ...plan,
  title: 'Empty',
  owner: ' ',
  size: '',
  rooms: [],
  moves: [],
};
const note = (lines) => ({ id: 'n', title: 'Shopping', lines, updatedAt: '' });
const csv = (sheet, ...items) =>
  toCsv(out.csvColumns(sheet), out.csvRows(sheet, { [sheet.key]: items }))
    .replace('\uFEFF', '')
    .trim()
    .split(/\r\n/);

describe('CSV', () => {
  test('has a row for each row of each table, and one for an empty item', () => {
    expect(csv(plans, plan, empty)).toEqual([
      'plan,owner,size,open,row,name,seats,what moves,from,to,done,seats in all,found,missing,plan number',
      "Move | the *shop*,'=1+1,A big one,Yes,room 1,Attic,2,,,,,4,,,1",
      "Move | the *shop*,'=1+1,A big one,Yes,room 2,,'007,,,,,4,No name,,1",
      "Move | the *shop*,'=1+1,A big one,Yes,move 1,,,Chairs,'2.,'1. Attic,No,4,,,1",
      'Empty, ,,Yes,,,,,,,,0,,Add a room,2',
    ]);
  });

  test('a tool with one table only numbers its rows', () => {
    const lines = [
      { id: '1', text: 'Milk, fresh', why: '' },
      { id: '2', text: 'Say "hi"', why: '3' },
    ];
    expect(csv(notes, note(lines))).toEqual([
      'note,row,text,why,missing,note number',
      'Shopping,1,"Milk, fresh",,,1',
      'Shopping,2,"Say ""hi""",\'3,,1',
    ]);
  });
});

describe('a column of numbers', () => {
  const { isReference } = out
    .csvColumns(plans)
    .find(({ label }) => label === 'seats');

  test.each(['0', '7', '-250.5', '0.25', '-0.01', '123456789.25'])(
    'leaves %s a number',
    (text) => expect(isReference(text)).toBe(false),
  );

  test.each([
    '007',
    '1.50',
    '1.234',
    '-0',
    '1234567890',
    '1e5',
    '+3',
    '',
    '5%',
  ])('keeps "%s" as it is typed', (text) =>
    expect(isReference(text)).toBe(true),
  );
});

describe('Markdown', () => {
  test('has the fields that are filled in, and a table for each kind of row', () => {
    expect(out.toMarkdown(plans, plan)).toBe(
      `## Move \\| the \\*shop\\*

- **Owner:** =1+1
- **Size:** A big one
- **Open:** Yes
- **Seats in all:** 4

### Rooms

| Name | Seats | Found |
| --- | --- | --- |
| Attic | 2 |  |
|  | 007 | No name |

### Moves

| What moves | From | To | Done |
| --- | --- | --- | --- |
| Chairs | 2. | 1. Attic | No |
`,
    );
  });

  test('one table needs no heading, and without rows it says so', () => {
    expect(
      out.toMarkdown(notes, note([{ id: '1', text: 'a  b', why: 'c' }])),
    ).toBe('## Shopping\n\n| Text | Why |\n| --- | --- |\n| a  b | c |\n');
    expect(out.toMarkdown(notes, note([]))).toBe(
      '## Shopping\n\nNo lines yet.\n',
    );
  });

  test('a line break is a space, and a hard space stays one', () => {
    expect(out.keepSpaces(' a \n b\u00a0c | d ')).toBe('a b\u00a0c \\| d');
  });
});

describe('a backup', () => {
  test('is named after the day, and holds the work', () => {
    const date = new Date(2027, 4, 3, 23, 59);
    expect(out.backupName(plans, date)).toBe('plans-backup-2027-05-03.json');
    expect(out.backupName({ items: 'value lists' }, date)).toBe(
      'value-lists-backup-2027-05-03.json',
    );
    const data = { plans: [plan], selectedId: null };
    expect(JSON.parse(out.toBackup(data))).toEqual(data);
  });

  test.each([
    [1, 1, 'Replace your plan with the one in this backup?'],
    [2, 1, 'Replace your 2 plans with the one in this backup?'],
    [1, 3, 'Replace your plan with the 3 in this backup?'],
    [2, 0, 'Replace your 2 plans with the 0 in this backup?'],
  ])('%i here and %i in it', (here, inBackup, words) => {
    expect(out.restoreQuestion(plans, here, inBackup)).toBe(words);
  });
});

test('a table of the tool itself is Markdown, with every sign as typed', () => {
  const rows = [
    ['*x*', ' 1  2 '],
    ['', 'y'],
  ];
  expect(out.toMarkdownTable(['Name', 'A|B'], rows)).toBe(
    [
      '| Name | A\\|B |',
      '| --- | --- |',
      '| \\*x\\* | 1  2 |',
      '|  | y |',
    ].join('\n'),
  );
});

describe('fields in Markdown', () => {
  const worked = (words) => ({
    ...plans,
    worked: { fields: { left: () => words } },
  });

  test('a number that the tool worked out has no mark, and a typed one has', () => {
    const text = out.toMarkdown(worked('-400'), { ...plan, owner: '-400' });
    expect(text).toContain('- **Left:** -400\n');
    expect(text).toContain('- **Owner:** \\-400\n');
  });

  test('other words of the tool keep their signs', () => {
    expect(out.toMarkdown(worked('- 4'), plan)).toContain('- **Left:** \\- 4');
    expect(out.toMarkdown(worked('a \\-4'), plan)).toContain('\\\\-4');
  });

  test('an item without rows says so only when nothing was filled in', () => {
    const nothing = { ...plan, owner: '', size: '', open: 'yes' };
    const bare = { ...nothing, rooms: [], moves: [] };
    const none = out.toMarkdown(worked(''), bare);
    expect(out.toMarkdown(worked(''), { ...bare, owner: ' ' })).toBe(none);
    const said = out.toMarkdown(worked(''), { ...bare, owner: 'Ann' });
    expect(none.trim().split('\n').at(-1)).toMatch(/^No /);
    expect(said.trim().split('\n').at(-1)).toMatch(/Ann|Yes/);
  });
});
