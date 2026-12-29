import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { decodeText } from '../../lib/import.js';
import { fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import {
  addImported,
  createItem,
  newRow,
  undoImport,
} from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

const NOW = '2027-05-20T09:00:00.000Z';
const COLUMNS = [
  'timeline',
  'layout',
  'theme',
  'show today',
  'row',
  'event',
  'start',
  'end',
  'lane',
  'detail',
  'color',
  'keep it because',
  'one thing at a time',
  'missing',
  'timeline number',
];

// The lane of an event is the id of a lane: l1, l2 and so on.
const rowsOf = (table, letter, rows) =>
  rows.map((row, index) => newRow(sheet, table, `${letter}${index + 1}`, row));
const timelineOf = (
  title,
  events,
  { lanes = [], eras = [], ...fields } = {},
) => ({
  ...createItem(sheet, title, NOW),
  title,
  layout: 'horizontal',
  theme: 'sage',
  today: 'yes',
  ...fields,
  events: rowsOf('events', 'e', events),
  lanes: rowsOf('lanes', 'l', lanes),
  eras: rowsOf('eras', 'r', eras),
});
const csv = (...timelines) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { timelines, selectedId: null }));
const oneFrom = (text) => fromCsv(sheet, text).found[0];
// The work without the ids, which an import makes new. A lane is its place.
const partsOf = ({ title, layout, theme, today, events, lanes, eras }) => {
  const without = (row) => ({ ...row, id: '' });
  return {
    title,
    layout,
    theme,
    today,
    events: events.map((event) => ({
      ...without(event),
      lane: lanes.findIndex(({ id }) => id === event.lane),
    })),
    lanes: lanes.map(without),
    eras: eras.map(without),
  };
};

// The example of the spec.
const OFFICE = timelineOf(
  'Office move',
  [
    {
      name: 'Sign the lease',
      start: 'March 14, 2027',
      lane: 'l1',
      detail: 'Ten years, with a way out after five',
    },
    {
      name: 'Build the new floor',
      start: 'April 2027',
      end: 'August 2027',
      lane: 'l1',
    },
    {
      name: 'Move the servers',
      start: 'July 30, 2027',
      end: 'August 1, 2027',
      lane: 'l2',
      detail: 'Over a weekend',
      color: 'red',
    },
  ],
  {
    layout: 'swimlane',
    lanes: [
      { name: 'Office', color: 'green' },
      { name: 'IT', one: 'yes', color: 'blue' },
    ],
    eras: [
      { name: 'Getting ready', start: 'March 2027', end: 'July 2027' },
      { name: 'The move', start: 'August 2027', end: 'September 2027' },
    ],
  },
);
const OFFICE_TEXT = `## Office move

- **Layout:** Swimlane
- **Theme:** Sage
- **Show today:** Yes

### Events

| Event | Start | End | Lane | Detail | Color | Keep it because |
| --- | --- | --- | --- | --- | --- | --- |
| Sign the lease | March 14, 2027 |  | Office | Ten years, with a way out after five |  |  |
| Build the new floor | April 2027 | August 2027 | Office |  |  |  |
| Move the servers | July 30, 2027 | August 1, 2027 | IT | Over a weekend | Red |  |

### Lanes

| Lane | One thing at a time | Color |
| --- | --- | --- |
| Office | No | Green |
| IT | Yes | Blue |

### Eras

| Era | Start | End | Color |
| --- | --- | --- | --- |
| Getting ready | March 2027 | July 2027 |  |
| The move | August 2027 | September 2027 |  |
`;
const EMPTY = timelineOf('Empty', []);
const UNFINISHED = timelineOf(
  'Office move',
  [
    { name: '', start: 'soon', detail: 'Nobody knows' },
    { name: 'Launch', start: '3/4/2027', end: '2026', why: 'It is right' },
    {},
  ],
  {
    layout: 'vertical',
    theme: 'night',
    today: 'no',
    lanes: [{}],
    eras: [{ name: 'Later', start: 'Q3' }],
  },
);
const ODD = timelineOf(
  '=1+1, "all"',
  [
    {
      name: '=2+2, "why"',
      start: '2027-03-14',
      end: 'Mar 2027',
      lane: 'l1',
      detail: "'quoted",
      why: '@home',
    },
    {
      name: 'Le caf\u00e9 \u{1F680} | x',
      start: '3/14/2027',
      lane: 'l2',
      detail: '-5',
      why: '+3',
    },
    { name: '1. First', start: '2027', detail: 'a *star* and _more_ <b>' },
  ],
  {
    lanes: [{ name: '-IT' }, { name: '=Office' }],
    eras: [{ name: '+Now', start: '2027', end: '2027' }],
  },
);
const SAME_NAMES = timelineOf(
  'Office move',
  [
    { name: 'One', start: '2027', lane: 'l2' },
    { name: 'Two', start: '2027', lane: 'l1' },
    { name: 'Three', start: '2027', lane: 'l3' },
    { name: 'Four', start: '2027' },
  ],
  {
    // The two lanes differ, and so do the two eras. One of each is called the same.
    lanes: [
      { name: 'Office', color: 'red' },
      { name: 'Office', one: 'yes' },
      { name: 'IT' },
    ],
    eras: [
      { name: 'Office', start: '2026', end: '2027' },
      { name: 'Office', start: '2027', end: '2028', color: 'brown' },
    ],
  },
);
const NUMBER_NAMES = timelineOf(
  'Numbers',
  [
    { name: 'One', start: '2027', lane: 'l1' },
    { name: 'Two', start: '2027', lane: 'l2' },
  ],
  { lanes: [{ name: '2' }, { name: '1' }] },
);

describe('CSV', () => {
  test('AC-42: the columns are those of the spec, in order', () => {
    expect(csvColumns(sheet).map(({ label }) => label)).toEqual(COLUMNS);
  });

  test('AC-42, AC-43: the rows are the events, then the lanes, then the eras', () => {
    const start = 'Office move,Swimlane,Sage,Yes';
    // An apostrophe in front of a date keeps Excel from changing it.
    expect(csv(OFFICE, EMPTY).split('\r\n')).toEqual([
      `\uFEFF${COLUMNS.join(',')}`,
      `${start},event 1,Sign the lease,"'March 14, 2027",,Office,"Ten years, with a way out after five",,,,,1`,
      `${start},event 2,Build the new floor,'April 2027,'August 2027,Office,,,,,,1`,
      `${start},event 3,Move the servers,"'July 30, 2027","'August 1, 2027",IT,Over a weekend,Red,,,,1`,
      `${start},lane 1,Office,,,,,Green,,No,,1`,
      `${start},lane 2,IT,,,,,Blue,,Yes,,1`,
      `${start},era 1,Getting ready,'March 2027,'July 2027,,,,,,,1`,
      `${start},era 2,The move,'August 2027,'September 2027,,,,,,,1`,
      'Empty,Horizontal,Sage,Yes,,,,,,,,,,Add an event,2',
      '',
    ]);
  });

  test('AC-43: a comma, a quote and a "=" at the start stay in their cell', () => {
    const [, first] = csv(ODD).split('\r\n');
    expect(first.startsWith('"\'=1+1, ""all""",')).toBe(true);
    expect(first).toContain(
      ',event 1,"\'=2+2, ""why""",\'2027-03-14,\'Mar 2027,',
    );
    expect(first).toContain(",'@home,");
  });

  test('AC-46: what goes out comes back, also with the same titles and names', () => {
    const timelines = [
      OFFICE,
      UNFINISHED,
      ODD,
      EMPTY,
      SAME_NAMES,
      NUMBER_NAMES,
    ];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...timelines));
    expect(found.map(({ title, status }) => [title, status])).toEqual([
      ['Office move', 'Ready'],
      ['Office move', 'Name every event'],
      ['=1+1, "all"', 'Ready'],
      ['Empty', 'Add an event'],
      ['Office move', 'Ready'],
      ['Numbers', 'Ready'],
    ]);
    expect(found.map(({ value }) => partsOf(value))).toEqual(
      timelines.map(partsOf),
    );
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test('AC-50: a file without the column "timeline" is refused', () => {
    expect(fromCsv(sheet, 'event,start\nLaunch,2027\n')).toEqual({
      problem: 'The file has no "timeline" column. Nothing was added.',
    });
  });

  test('R19: columns in any order and letter case, and what is not there is as in a new one', () => {
    const { found, unused } = fromCsv(
      sheet,
      'MISSING,Start,Event,ROW,Timeline\nReady,soon,Launch,Event 1,Office move\n',
    );
    const { layout, theme, today } = createItem(sheet, 'a', NOW);
    expect(unused).toEqual([]);
    // "missing" is worked out again.
    expect(found[0].status).toBe('Say when');
    expect(partsOf(found[0].value)).toEqual(
      partsOf(
        timelineOf('Office move', [{ name: 'Launch', start: 'soon' }], {
          layout,
          theme,
          today,
        }),
      ),
    );
  });

  test('R19: neighbors with the same title are one timeline, and a number goes before that', () => {
    const titles = (text) =>
      fromCsv(sheet, text).found.map(({ title, value }) => [
        title,
        value.events.map(({ name }) => name).join(' '),
      ]);
    expect(
      titles(
        'timeline,row,event\nA,event 1,One\nA,event 2,Two\nB,event 1,Three\nA,event 1,Four\n',
      ),
    ).toEqual([
      ['A', 'One Two'],
      ['B', 'Three'],
      ['A', 'Four'],
    ]);
    expect(
      titles(
        'timeline,row,event,timeline number\nA,event 1,One,1\nA,event 1,Two,2\nA,event 2,Three,1\n',
      ),
    ).toEqual([
      ['A', 'One Three'],
      ['A', 'Two'],
    ]);
  });

  test('R19: a lane is found by its name', () => {
    const { value } = oneFrom(
      'timeline,row,event,start,lane\nA,event 1,Launch,2027,it\nA,lane 1,Office,,\nA,lane 2,IT,,\n',
    );
    expect(value.events[0].lane).toBe(value.lanes[1].id);
  });

  test.each([
    ['3/14/2027', 'Ready'],
    ['3/4/2027', 'Fix a date'],
    ["'March 2027", 'Ready'],
  ])('R19: the date %s gives "%s", and is not guessed', (start, status) => {
    const { value, status: found } = oneFrom(
      `timeline,row,event,start\nA,event 1,Launch,${start}\n`,
    );
    expect(found).toBe(status);
    expect(value.events[0].start).toBe(start.replace("'", ''));
  });

  test.each([
    ['color', 'RED', 'color', 'red'],
    ['color', '', 'color', ''],
    ['keep it because', 'We know', 'why', 'We know'],
    ['detail', "''tis", 'detail', "''tis"],
  ])('R19: under "%s", %j is read as it is', (column, typed, part, value) => {
    const { value: read } = oneFrom(
      `timeline,row,event,${column}\nA,event 1,Launch,${typed}\n`,
    );
    expect(read.events[0][part]).toBe(value);
  });

  test.each([
    ['layout', 'Circle'],
    ['theme', 'Pink'],
    ['show today', 'Maybe'],
    ['color', 'Pink'],
  ])('R19: under "%s", %s is a problem', (column, typed) => {
    const { value, problem } = oneFrom(
      `timeline,row,event,${column}\nA,event 1,Launch,${typed}\n`,
    );
    expect(value).toBeUndefined();
    expect(problem).toContain(`"${typed}"`);
  });

  test('AC-51: a title of 81 characters is refused, and the good one is not', () => {
    const { found } = fromCsv(
      sheet,
      `timeline,row,event,start\nGood,event 1,Launch,2027\n${'x'.repeat(81)},event 1,Launch,2027\n${'y'.repeat(80)},event 1,Launch,2027\n`,
    );
    expect(found.map(({ value }) => Boolean(value))).toEqual([
      true,
      false,
      true,
    ]);
    expect(found[1].problem).toBe(
      'The title is 81 characters. The limit is 80.',
    );
  });

  test.each([
    ['event 1', 'event', 120],
    ['event 1', 'start', 40],
    ['event 1', 'end', 40],
    ['event 1', 'detail', 1000],
    ['event 1', 'keep it because', 200],
    ['lane 1', 'event', 60],
    ['era 1', 'event', 60],
    ['era 1', 'start', 40],
    ['era 1', 'end', 40],
  ])(
    'R19: for %s, "%s" has a limit of %i, and is never cut',
    (row, column, limit) => {
      const read = (length) =>
        oneFrom(`timeline,row,${column}\nA,${row},${'x'.repeat(length)}\n`);
      expect(read(limit).problem).toBeUndefined();
      expect(read(limit + 1).value).toBeUndefined();
      expect(read(limit + 1).problem).toContain(
        `is ${limit + 1} characters. The limit is ${limit}.`,
      );
    },
  );

  test.each([
    ['event', 'events', 300],
    ['lane', 'lanes', 10],
    ['era', 'eras', 10],
  ])('R19: with one %s too many it is not imported', (item, items, limit) => {
    const read = (number) =>
      oneFrom(
        `timeline,row,event\n${Array.from({ length: number }, (_, index) => `A,${item} ${index + 1},Name\n`).join('')}`,
      );
    expect(read(limit).value[items]).toHaveLength(limit);
    expect(read(limit + 1)).toEqual({
      title: 'A',
      problem: `There are ${limit + 1} ${items}. The limit is ${limit}.`,
    });
  });

  test('AC-52: a file saved by Excel comes in', () => {
    const text =
      'Start;Event;Detail;Row;Timeline\r\n2027;Le caf\u00e9;"One\nTwo";event 1;D\u00e9m\u00e9nagement\r\n';
    // Every character is one byte in the Windows format.
    const bytes = Uint8Array.from(text, (one) => one.charCodeAt(0));
    const { value } = oneFrom(decodeText(bytes.buffer));
    expect(value.title).toBe('D\u00e9m\u00e9nagement');
    expect(value.events[0]).toMatchObject({
      name: 'Le caf\u00e9',
      start: '2027',
      detail: 'One Two',
    });
  });

  test('AC-53: text outside the columns is named, and in no field', () => {
    expect(
      oneFrom('timeline,row,event,start\nA,event 1,Launch,March 14, 2027\n'),
    ).toEqual({
      title: 'A',
      problem:
        'Row 2 has text after its last column. Put quotes around a text with a comma in it.',
    });
    const { found, unnamed, unused } = fromCsv(
      sheet,
      'timeline,row,event,,owner,start\nA,event 1,Launch,stray,Sam,2027\n',
    );
    expect(unnamed).toBe(true);
    expect(unused).toEqual(['owner']);
    expect(JSON.stringify(found)).not.toMatch(/stray|Sam/);
  });
});

describe('Markdown', () => {
  test('AC-41, AC-47: is the layout of the spec, and comes back', () => {
    expect(toMarkdown(sheet, OFFICE)).toBe(OFFICE_TEXT);
    const { found, leftOut } = fromText(sheet, OFFICE_TEXT);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(OFFICE));
    expect(leftOut).toBe(false);
  });

  test('AC-41: a new one says "No events yet."', () => {
    const text = toMarkdown(sheet, createItem(sheet, 'a', NOW));
    expect(text.startsWith('## Untitled timeline\n\n')).toBe(true);
    expect(text.endsWith('\n\nNo events yet.\n')).toBe(true);
    expect(text).not.toContain('|');
    expect(fromText(sheet, text).found[0]).toMatchObject({
      title: 'Untitled timeline',
      status: 'Add an event',
    });
  });

  test.each([
    ['an unfinished one', UNFINISHED],
    ['odd text', ODD],
    ['lanes and eras with the same name', SAME_NAMES],
    ['lanes that are called 2 and 1', NUMBER_NAMES],
    ['one without events', timelineOf('Empty', [], { theme: 'plum' })],
    [
      'only lanes and eras',
      timelineOf('Empty', [], {
        lanes: [{ name: 'IT' }],
        eras: [{ name: 'Now', start: '2027', end: '2027' }],
      }),
    ],
  ])('AC-47: %s comes back as it was', (_, timeline) => {
    const { found } = fromText(sheet, toMarkdown(sheet, timeline));
    expect(found).toHaveLength(1);
    expect(partsOf(found[0].value)).toEqual(partsOf(timeline));
  });

  test('R19: each heading starts a timeline, and the marks of a code block are ignored', () => {
    const { found, leftOut } = fromText(
      sheet,
      `Here it is:\n\n\`\`\`markdown\n${OFFICE_TEXT}\n${OFFICE_TEXT}\`\`\`\n`,
    );
    expect(found.map(({ title }) => title)).toEqual([
      'Office move',
      'Office move',
    ]);
    expect(leftOut).toBe(true);
  });

  test('AC-53: text after the tables, and a cell too many, are named', () => {
    const after = fromText(sheet, `${OFFICE_TEXT}\nCall Sam first.\n`).found[0];
    expect(after).toEqual({
      title: 'Office move',
      problem: 'This is not part of a timeline: "Call Sam first."',
    });
    const wide = fromText(
      sheet,
      '## A\n\n### Events\n\n| Event | Start |\n| --- | --- |\n| Launch | 2027 | stray |\n',
    ).found[0];
    expect(wide).toEqual({
      title: 'A',
      problem: 'Event 1: It has more cells than the table has columns.',
    });
  });
});

test('AC-48: import only adds, with new ids, and Undo takes only that out', () => {
  const mine = [timelineOf('Mine', []), timelineOf('Mine too', [])];
  const data = { timelines: mine, selectedId: mine[1].id };
  const imported = fromCsv(sheet, csv(OFFICE, OFFICE, EMPTY)).found.map(
    ({ value }) => value,
  );
  let number = 0;
  const next = addImported(
    sheet,
    data,
    imported,
    () => `new${(number += 1)}`,
    NOW,
  );
  expect(next.timelines).toHaveLength(5);
  expect(next.timelines.slice(0, 2)).toEqual(mine);
  const added = next.timelines.slice(2);
  expect(next.selectedId).toBe(added[0].id);
  expect(new Set(added.map(({ id }) => id)).size).toBe(3);
  // The events are still in their own lanes.
  expect(added.map(partsOf)).toEqual([OFFICE, OFFICE, EMPTY].map(partsOf));
  expect(
    undoImport(
      sheet,
      next,
      data,
      added.map(({ id }) => id),
    ),
  ).toEqual(data);
});
