import { describe, expect, test } from 'vitest';
import { addSeveral } from '../../lib/sheet/in.js';
import {
  addItem,
  changeField,
  changeRow,
  copyItem,
  createItem,
  deleteRows,
  emptyOf,
  holdRow,
  isFull,
  isSavedWork,
  newRow,
  renameItem,
  restoreRow,
} from '../../lib/sheet/work.js';
import {
  counts,
  eitherAt,
  isInOrder,
  nextStep,
  openRows,
  sheet,
} from './logic.js';

const NOW = '2027-05-20T09:00:00.000Z';

// Ids are e1, l1 and r1, and so on. The lane of an event is such an id.
const rowsOf = (table, letter, rows) =>
  rows.map((row, index) => newRow(sheet, table, `${letter}${index + 1}`, row));
const timelineOf = (events, { lanes = [], eras = [], ...parts } = {}) => ({
  ...createItem(sheet, 'a', NOW),
  ...parts,
  events: rowsOf('events', 'e', events),
  lanes: rowsOf('lanes', 'l', lanes),
  eras: rowsOf('eras', 'r', eras),
});
const numbersOf = (timeline) => counts(timeline).map(({ count }) => count);

const LEASE = { name: 'Sign the lease', start: 'January 5, 2027' };
const FLOOR = { name: 'Build the floor', start: 'January 7, 2027' };
const LAUNCH = { name: 'Launch', start: 'March 2027' };
const TEAM = { name: 'Team A', one: 'yes' };

describe('the work itself', () => {
  test('is called as the spec says', () => {
    expect(sheet).toMatchObject({
      key: 'timelines',
      item: 'timeline',
      items: 'timelines',
      untitled: 'Untitled timeline',
      column: 'timeline',
    });
    expect(Object.keys(sheet.tables)).toEqual(['events', 'lanes', 'eras']);
  });

  test('has the shape of "Data"', () => {
    const timeline = {
      id: 't1',
      title: 'Office move',
      layout: 'swimlane',
      theme: 'night',
      today: 'no',
      events: [
        {
          id: 'e1',
          name: 'Move the servers',
          start: 'July 30, 2027',
          end: 'August 1, 2027',
          lane: 'l1',
          detail: 'Over a weekend',
          color: 'red',
          why: '',
        },
      ],
      lanes: [{ id: 'l1', name: 'IT', one: 'yes', color: 'blue' }],
      eras: [
        {
          id: 'r1',
          name: 'The move',
          start: 'July 2027',
          end: '2027',
          color: '',
        },
      ],
      updatedAt: NOW,
    };
    const savedWith = (parts) =>
      isSavedWork(sheet, {
        timelines: [{ ...timeline, ...parts }],
        selectedId: 't1',
      });
    expect(savedWith({})).toBe(true);
    expect(savedWith({ theme: 'pink' })).toBe(false);
    expect(savedWith({ events: [{ ...timeline.events[0], lane: 'x' }] })).toBe(
      false,
    );
  });

  test.each(['horizontal', 'vertical', 'swimlane'])(
    'R10: the layout can be %s',
    (layout) => {
      expect(Object.keys(sheet.fields.layout.choices)).toContain(layout);
    },
  );

  test('R14: there are six themes and eight colors', () => {
    const COLORS = [
      'green',
      'blue',
      'purple',
      'red',
      'orange',
      'yellow',
      'brown',
      'gray',
    ];
    expect(Object.keys(sheet.fields.theme.choices).sort()).toEqual(
      ['sage', 'ocean', 'plum', 'ember', 'slate', 'night'].sort(),
    );
    for (const table of ['events', 'lanes', 'eras']) {
      expect(
        Object.keys(sheet.tables[table].parts.color.choices).sort(),
      ).toEqual(COLORS.toSorted());
    }
  });

  test('R8, R11: a new timeline shows today, and a new lane takes more things at a time', () => {
    expect(createItem(sheet, 'a', NOW)).toMatchObject({
      title: 'Untitled timeline',
      today: 'yes',
      events: [],
      lanes: [],
      eras: [],
    });
    expect(newRow(sheet, 'lanes', 'l1')).toEqual({
      id: 'l1',
      name: '',
      one: 'no',
      color: '',
    });
    expect(newRow(sheet, 'events', 'e1')).toEqual({
      id: 'e1',
      name: '',
      start: '',
      end: '',
      lane: '',
      detail: '',
      color: '',
      why: '',
    });
  });

  test.each([
    ['events', 'name', 120],
    ['events', 'start', 40],
    ['events', 'end', 40],
    ['events', 'detail', 1000],
    ['events', 'why', 200],
    ['lanes', 'name', 60],
    ['eras', 'name', 60],
    ['eras', 'start', 40],
    ['eras', 'end', 40],
  ])('in %s, "%s" takes %i characters and no more', (table, part, limit) => {
    const timeline = timelineOf([{}], { lanes: [{}], eras: [{}] });
    const [{ id }] = timeline[table];
    const typed = (length) =>
      changeRow(sheet, timeline, table, id, part, 'x'.repeat(length))[table][0][
        part
      ];
    expect(typed(limit)).toHaveLength(limit);
    expect(typed(limit + 1)).toHaveLength(limit);
  });

  test.each([
    ['events', 300],
    ['lanes', 10],
    ['eras', 10],
  ])('AC-7: %s are full at %i', (table, limit) => {
    const withRows = (number) => ({
      ...timelineOf([]),
      [table]: Array.from({ length: number }, (_, index) =>
        newRow(sheet, table, `x${index}`),
      ),
    });
    expect(isFull(sheet, withRows(limit - 1), table)).toBe(false);
    expect(isFull(sheet, withRows(limit), table)).toBe(true);
  });
});

describe('R2: the title', () => {
  const titled = (text) => renameItem(sheet, timelineOf([]), text).title;

  test('AC-4: 80 characters fit, and one more does not', () => {
    expect(titled('x'.repeat(80))).toBe('x'.repeat(80));
    expect(titled('x'.repeat(81))).toBe('x'.repeat(80));
  });

  test.each(['', '   ', '\n'])(
    'AC-4: %j gives "Untitled timeline" again',
    (text) => {
      expect(titled(text)).toBe('Untitled timeline');
    },
  );

  test('AC-1: a new one goes to the top and is open', () => {
    const first = addItem(sheet, emptyOf(sheet), createItem(sheet, 'a', NOW));
    const both = addItem(sheet, first, createItem(sheet, 'b', NOW));
    expect(both.timelines.map(({ id }) => id)).toEqual(['b', 'a']);
    expect(both.selectedId).toBe('b');
  });

  test('AC-3: a copy has everything in it, and the first stays as it was', () => {
    const timeline = timelineOf([{ ...LAUNCH, lane: 'l1', color: 'red' }], {
      title: 'Office move',
      layout: 'swimlane',
      theme: 'plum',
      today: 'no',
      lanes: [TEAM],
      eras: [{ name: 'Before', start: '2026', end: '2027' }],
    });
    const before = structuredClone(timeline);
    let number = 0;
    const copy = copyItem(sheet, timeline, () => `new${(number += 1)}`, NOW);
    expect(copy).toMatchObject({
      title: 'Copy of Office move',
      layout: 'swimlane',
      theme: 'plum',
      today: 'no',
      events: [{ ...LAUNCH, color: 'red' }],
      lanes: [TEAM],
      eras: [{ name: 'Before', start: '2026', end: '2027' }],
    });
    // The copy points to its own lane.
    expect(copy.events[0].lane).toBe(copy.lanes[0].id);
    expect(copy.lanes[0].id).not.toBe('l1');
    changeRow(sheet, copy, 'events', copy.events[0].id, 'name', 'Other');
    expect(timeline).toEqual(before);
  });

  test('a copy of a long title is cut at 80 characters', () => {
    const { title } = copyItem(
      sheet,
      timelineOf([], { title: 'x'.repeat(80) }),
      () => 'b',
      NOW,
    );
    // "Copy of " is 8 characters.
    expect(title).toBe(`Copy of ${'x'.repeat(72)}`);
  });
});

test('AC-5, R5: a deleted lane keeps its events, and Undo puts them back in it', () => {
  const timeline = timelineOf(
    [
      { ...LEASE, lane: 'l2' },
      { ...FLOOR, lane: 'l1' },
    ],
    { lanes: [{ name: 'Office' }, { name: 'IT' }, { name: 'Shop' }] },
  );
  const held = holdRow(sheet, timeline, 'lanes', 'l2');
  const without = deleteRows(sheet, timeline, 'lanes', ['l2']);
  expect(without.lanes.map(({ name }) => name)).toEqual(['Office', 'Shop']);
  expect(without.events.map(({ lane }) => lane)).toEqual(['', 'l1']);
  expect(restoreRow(sheet, without, held)).toEqual(timeline);
});

describe('AC-19, R3: the status, and the words of the callout', () => {
  test('nothing yet', () => {
    expect(sheet.status(timelineOf([]))).toBe('Add an event');
    expect(nextStep(timelineOf([]))).toEqual({
      message: 'What happened first?',
      action: 'Add an event',
      goTo: 'events',
    });
  });

  test.each([
    [
      'Name every event',
      timelineOf([LEASE, FLOOR, { ...LAUNCH, name: '' }]),
      'Event 3 has no title. What happened?',
      'Go to event 3',
      'e3',
    ],
    [
      'Name every lane and era',
      timelineOf([LEASE], { lanes: [TEAM, { name: '' }] }),
      'Lane 2 has no name.',
      'Go to lane 2',
      'l2',
    ],
    [
      'Fix a date',
      timelineOf([LEASE, FLOOR, { ...LAUNCH, start: 'February 30, 2027' }]),
      '"Launch" starts on February 30, 2027. That day doesn\'t exist.',
      'Go to event 3',
      'e3',
    ],
    [
      'Fix a date',
      timelineOf([LEASE, FLOOR, { ...LAUNCH, start: '3/4/2027' }]),
      '"Launch" starts on 3/4/2027. Is that March 4 or April 3?',
      'Go to event 3',
      'e3',
    ],
    [
      'Say when',
      timelineOf([LEASE, FLOOR, { ...LAUNCH, start: '' }]),
      'When was "Launch"? Only events with a date are on the timeline.',
      'Go to event 3',
      'e3',
    ],
    [
      'Say when',
      timelineOf([LEASE, FLOOR, { ...LAUNCH, start: 'soon' }]),
      '"Launch" starts "soon". A timeline needs a year at least. Or say why it can stay.',
      'Go to event 3',
      'e3',
    ],
    [
      'Check an end',
      timelineOf([LEASE, FLOOR, { ...LAUNCH, end: 'May 2026' }]),
      '"Launch" ends in May 2026, before it starts in March 2027.',
      'Go to event 3',
      'e3',
    ],
    [
      'Two things at once',
      timelineOf(
        [
          LEASE,
          FLOOR,
          {
            name: 'Move the servers',
            start: 'July 30, 2027',
            end: 'August 1, 2027',
            lane: 'l1',
          },
          { name: 'Open the doors', start: 'August 3, 2027' },
          { name: 'Test the backup', start: 'July 31, 2027', lane: 'l1' },
        ],
        { lanes: [TEAM] },
      ),
      '"Move the servers" and "Test the backup" are at the same time, and "Team A" does one thing at a time.',
      'Go to event 5',
      'e5',
    ],
    [
      'Look at the eras',
      timelineOf([LEASE, FLOOR, LAUNCH], {
        eras: [{ name: 'Start', start: 'January 2027', end: 'January 2027' }],
      }),
      '"Launch" is not in any of your eras. Is its date right?',
      'Go to event 3',
      'e3',
    ],
    [
      'The same event twice',
      timelineOf([
        LEASE,
        FLOOR,
        LAUNCH,
        { name: 'Party', start: 'April 2, 2027' },
        { name: 'Clean up', start: 'April 3, 2027' },
        LAUNCH,
      ]),
      '"Launch" is there twice, both in March 2027.',
      'Go to event 6',
      'e6',
    ],
    [
      // The gap before June 2024 is at most 134 days, and the long one over 900.
      'Explain the gap',
      timelineOf([
        { name: 'A', start: 'January 5, 2024' },
        { name: 'B', start: 'January 15, 2024' },
        { name: 'C', start: 'January 25, 2024' },
        { name: 'D', start: 'February 5, 2024' },
        { name: 'E', start: 'February 15, 2024' },
        { name: 'F', start: 'June 2024' },
        LAUNCH,
      ]),
      'Nothing happens between June 2024 and March 2027. Is something missing?',
      'Go to event 7',
      'e7',
    ],
  ])('%s: %#', (status, timeline, message, action, row) => {
    expect(sheet.status(timeline)).toBe(status);
    expect(nextStep(timeline)).toMatchObject({
      message,
      action,
      goTo: { row },
    });
  });

  test('a ready one has no callout', () => {
    const ready = timelineOf([LEASE, FLOOR, LAUNCH]);
    expect(sheet.status(ready)).toBe('Ready');
    expect(nextStep(ready)).toBeNull();
  });

  test('within a status, the first in the table counts', () => {
    const timeline = timelineOf([
      { ...LAUNCH, start: '' },
      { ...LEASE, start: 'soon' },
    ]);
    expect(nextStep(timeline).goTo).toMatchObject({ row: 'e1' });
  });
});

describe('R1: the status', () => {
  test('the first that fits wins, wherever it is in the table', () => {
    const DAY = { name: 'Plan', start: 'January 7, 2027', lane: 'l1' };
    const kept = [
      { name: 'Kickoff', start: 'January 4, 2027' },
      DAY,
      { name: 'Build', start: 'January 10, 2027' },
      // After gaps of 2, 2 and 2 days, one of 20.
      { name: 'Party', start: 'January 31, 2027' },
      // Before the era.
      { name: 'Early', start: 'January 1, 2027' },
    ];
    const extra = [
      { name: 'Kickoff', start: 'January 4, 2027' },
      { ...DAY, name: 'Test' },
      { name: 'Sell', start: 'January 10, 2027', end: 'January 9, 2027' },
      { name: 'Someday' },
      { name: 'Never', start: 'February 30, 2027' },
      { name: ' ', start: 'January 10, 2027' },
    ];
    const statusOf = (events, lane = 'IT') =>
      sheet.status(
        timelineOf(events, {
          lanes: [TEAM, { name: lane }],
          eras: [
            { name: 'All', start: 'January 2, 2027', end: 'December 2027' },
          ],
        }),
      );
    const withExtra = (number) => [...kept, ...extra.slice(0, number)];
    const because = (events, ...names) =>
      events.map((one) =>
        names.includes(one.name) ? { ...one, why: 'It is right' } : one,
      );
    expect([
      statusOf([], ''),
      statusOf(withExtra(6), ' '),
      statusOf(withExtra(5), ' '),
      statusOf(withExtra(5)),
      statusOf(withExtra(4)),
      statusOf(withExtra(3)),
      statusOf(withExtra(2)),
      statusOf(withExtra(1)),
      statusOf(because(withExtra(1), 'Early')),
      statusOf(because(kept, 'Early')),
      statusOf(because(kept, 'Early', 'Party')),
    ]).toEqual([
      'Add an event',
      'Name every event',
      'Name every lane and era',
      'Fix a date',
      'Say when',
      'Check an end',
      'Two things at once',
      'Look at the eras',
      'The same event twice',
      'Explain the gap',
      'Ready',
    ]);
  });

  test('an era without a name asks for one', () => {
    const era = { name: '  ', start: '2027', end: '2027' };
    expect(sheet.status(timelineOf([LEASE], { eras: [era] }))).toBe(
      'Name every lane and era',
    );
  });

  test.each([
    ['', '2027'],
    ['2027', ''],
    ['soon', '2027'],
    ['2027', 'February 30, 2027'],
    ['3/4/2027', '2027'],
    ['March 2027', 'May 2026'],
  ])('an era from %j to %j has a date to fix', (start, end) => {
    const eras = [{ name: 'Era', start, end }];
    expect(sheet.status(timelineOf([LEASE], { eras }))).toBe('Fix a date');
  });

  test.each([
    ['start', 'February 30, 2027'],
    ['end', 'February 30, 2027'],
    ['start', 'February 29, 2027'],
    ['start', '3/4/2027'],
    ['end', '3/4/2027'],
    ['start', '500 B.C.'],
  ])('AC-10, AC-11: a reason does not close a %s of %s', (part, typed) => {
    const event = { ...LAUNCH, [part]: typed, why: 'It is right' };
    expect(sheet.status(timelineOf([event]))).toBe('Fix a date');
  });

  test('AC-10: February 29 is fine in 2028', () => {
    const event = { ...LAUNCH, start: 'February 29, 2028' };
    expect(sheet.status(timelineOf([event]))).toBe('Ready');
  });
});

// Each has one thing to look at, at its last event.
const FLAGGED = [
  ['Say when', [LEASE, { name: 'Launch' }]],
  ['Say when', [LEASE, { name: 'Launch', start: 'soon' }]],
  ['Check an end', [LEASE, { ...LAUNCH, end: 'May 2026' }]],
  [
    'Two things at once',
    [
      { ...LEASE, lane: 'l1' },
      { ...FLOOR, start: LEASE.start, lane: 'l1' },
    ],
  ],
  ['Look at the eras', [LEASE, { ...LAUNCH, start: '2028' }]],
  ['The same event twice', [LEASE, LEASE]],
  [
    // Gaps of 1, 1, 1 and 8 days.
    'Explain the gap',
    [
      LEASE,
      FLOOR,
      { name: 'Paint', start: 'January 9, 2027' },
      { name: 'Clean', start: 'January 11, 2027' },
      { name: 'Party', start: 'January 20, 2027' },
    ],
  ],
];
const OTHERS = {
  lanes: [TEAM],
  eras: [{ name: 'All', start: '2027', end: '2027' }],
};

test.each(FLAGGED)(
  'AC-12, AC-18: a reason closes "%s", and spaces are no reason',
  (status, events) => {
    const withReason = (why) =>
      timelineOf([...events.slice(0, -1), { ...events.at(-1), why }], OTHERS);
    expect(sheet.status(withReason(''))).toBe(status);
    expect(sheet.status(withReason('  \n'))).toBe(status);
    expect(sheet.status(withReason('It is right'))).toBe('Ready');
    expect(nextStep(withReason('It is right'))).toBeNull();
  },
);

describe('AC-20, R4: the counts', () => {
  test('have the words of the bottom bar', () => {
    expect(counts(timelineOf([LEASE, FLOOR, { name: 'Launch' }]))).toEqual([
      { id: 'events', count: 3, words: 'events' },
      { id: 'noDate', count: 1, words: 'without a date' },
      { id: 'open', count: 1, words: 'to look at' },
    ]);
  });

  test('zero is still shown, and one event is one event', () => {
    expect(counts(timelineOf([]))).toEqual([
      { id: 'events', count: 0, words: 'events' },
      { id: 'noDate', count: 0, words: 'without a date' },
      { id: 'open', count: 0, words: 'to look at' },
    ]);
    expect(counts(timelineOf([LEASE]))[0].words).toBe('event');
  });

  test.each(FLAGGED)(
    '"%s" is one to look at, until it is kept',
    (_, events) => {
      const last = { ...events.at(-1), why: 'It is right' };
      expect(numbersOf(timelineOf(events, OTHERS))[2]).toBe(1);
      expect(
        numbersOf(timelineOf([...events.slice(0, -1), last], OTHERS))[2],
      ).toBe(0);
    },
  );

  test('a kept event without a date is still without a date', () => {
    const event = { name: 'Launch', start: 'soon', why: 'Nobody knows' };
    expect(numbersOf(timelineOf([LEASE, event]))).toEqual([2, 1, 0]);
  });

  test('an event with two findings counts once', () => {
    const event = { ...LEASE, end: 'January 1, 2027' };
    // The same event twice, and its end is before its start.
    expect(numbersOf(timelineOf([LEASE, event]))).toEqual([2, 0, 1]);
  });

  test('a date to fix is one to look at, also with a reason', () => {
    const event = { ...LAUNCH, start: '3/4/2027', why: 'It is right' };
    expect(numbersOf(timelineOf([LEASE, event]))[2]).toBe(1);
  });

  test('an event without a title is not one of the statuses 4 to 10', () => {
    expect(numbersOf(timelineOf([{ ...LEASE, name: '' }]))).toEqual([1, 0, 0]);
  });
});

test('AC-11: the two readings of a date are there to choose', () => {
  const event = { start: '3/4/2027', end: '5/6/2027' };
  expect(eitherAt(event, 'start')).toEqual(['March 4, 2027', 'April 3, 2027']);
  expect(eitherAt(event, 'end')).toEqual(['May 6, 2027', 'June 5, 2027']);
  for (const start of ['', 'soon', '4/4/2027', 'March 2027', '2/30/2027']) {
    expect(eitherAt({ ...event, start }, 'start')).toEqual([]);
  }
  // Pressing one writes it out in full, and then it is known.
  const chosen = { ...LAUNCH, start: 'April 3, 2027' };
  expect(sheet.status(timelineOf([chosen]))).toBe('Ready');
});

describe('AC-6: "Add several at once"', () => {
  const add = (timeline, text) => {
    let number = 0;
    return addSeveral(
      sheet,
      timeline,
      'events',
      text,
      () => `new${(number += 1)}`,
    );
  };

  test('rows are title, start, end, lane and detail, and a new lane is added', () => {
    const { item } = add(
      timelineOf([LEASE], { lanes: [{ name: 'Office' }] }),
      'Build the floor\tApril 2027\tAugust 2027\toffice\tBy our own team\nMove the servers\tJuly 30, 2027\t\tIT\t\nTest them\tJuly 31, 2027\t\tIT\n',
    );
    expect(item.lanes).toMatchObject([
      { id: 'l1', name: 'Office' },
      { name: 'IT', one: 'no' },
    ]);
    const [, it] = item.lanes;
    expect(item.events).toMatchObject([
      LEASE,
      {
        name: 'Build the floor',
        start: 'April 2027',
        end: 'August 2027',
        lane: 'l1',
        detail: 'By our own team',
        why: '',
      },
      {
        name: 'Move the servers',
        start: 'July 30, 2027',
        end: '',
        lane: it.id,
      },
      { name: 'Test them', start: 'July 31, 2027', lane: it.id },
    ]);
  });

  test('a column of titles is enough', () => {
    const { item } = add(timelineOf([]), 'One\r\nTwo\r\n\r\n');
    expect(item.events.map(({ name }) => name)).toEqual(['One', 'Two']);
    expect(item.lanes).toEqual([]);
  });

  test('AC-7: 300 events fit, and one more adds nothing', () => {
    expect(
      add(timelineOf([LEASE]), 'One\n'.repeat(299)).item.events,
    ).toHaveLength(300);
    expect(add(timelineOf([LEASE]), 'One\n'.repeat(300))).toEqual({
      problem:
        'That would make 301 events. The limit is 300. Nothing was added.',
    });
  });

  test('AC-7: an eleventh lane adds nothing', () => {
    const lanes = Array.from({ length: 9 }, (_, index) => ({
      name: `Team ${index}`,
    }));
    expect(
      add(timelineOf([], { lanes }), 'One\t2027\t\tIT').item.lanes,
    ).toHaveLength(10);
    const both = add(
      timelineOf([], { lanes }),
      'One\t2027\t\tIT\nTwo\t2027\t\tShop',
    );
    expect(both.item).toBeUndefined();
    expect(both.problem).toMatch(/\S/);
  });
});

test('AC-34: a layout and a theme are kept as chosen', () => {
  const timeline = changeField(sheet, timelineOf([]), 'layout', 'vertical');
  expect(changeField(sheet, timeline, 'theme', 'night')).toMatchObject({
    layout: 'vertical',
    theme: 'night',
  });
});

describe('a date with a year that is not read', () => {
  test.each([
    '14.3.2027',
    'Sept 2027',
    'early Feb 2027',
    '10000',
    'March 14, 45',
  ])('"%s" gets an example, not "needs a year"', (start) => {
    const timeline = timelineOf([{ name: 'Launch', start }]);
    expect(nextStep(timeline).message).toBe(
      `"Launch" starts "${start}". That can't be read. Write it like "March 14, 2027". Or say why it can stay.`,
    );
  });
});

describe('R3, R7: the words for a date that needs fixing', () => {
  test.each([
    [
      { start: ' 3/4/2027 ' },
      'start',
      'starts on 3/4/2027. Is that March 4 or April 3?',
    ],
    [
      { end: '3/4/2028' },
      'end',
      'ends on 3/4/2028. Is that March 4 or April 3?',
    ],
    [
      { start: '2027-13' },
      'start',
      "starts in 2027-13. That month doesn't exist.",
    ],
    [
      { start: '13/2027' },
      'start',
      "starts in 13/2027. That month doesn't exist.",
    ],
    [
      { start: '2027-02-30' },
      'start',
      "starts on 2027-02-30. That day doesn't exist.",
    ],
    [{ end: '2/30/2028' }, 'end', "ends on 2/30/2028. That day doesn't exist."],
    [
      { start: '500 B.C.' },
      'start',
      'starts "500 B.C.". A timeline here can\'t go back before the year 1.',
    ],
    [
      { end: ' soon ' },
      'end',
      'ends "soon". A timeline needs a year at least. Or say why it can stay.',
    ],
  ])('an event with %j', (dates, part, words) => {
    const timeline = timelineOf([LEASE, { ...LAUNCH, ...dates }]);
    expect(nextStep(timeline)).toEqual({
      message: `"Launch" ${words}`,
      action: 'Go to event 2',
      goTo: { row: 'e2', part },
    });
  });

  test.each([
    [
      { start: '' },
      'start',
      'When does "The move" start? An era needs a start and an end.',
    ],
    [
      { end: ' ' },
      'end',
      'When does "The move" end? An era needs a start and an end.',
    ],
    [
      { end: 'May 2026' },
      'end',
      '"The move" ends in May 2026, before it starts in August 2027.',
    ],
    [
      { start: 'soon' },
      'start',
      '"The move" starts "soon". An era needs a year at least.',
    ],
    [
      { end: 'March 14, 45' },
      'end',
      '"The move" ends "March 14, 45". That can\'t be read. Write it like "March 14, 2027".',
    ],
    [
      { end: '-5' },
      'end',
      '"The move" ends "-5". A timeline here can\'t go back before the year 1.',
    ],
  ])('an era with %j', (dates, part, message) => {
    const move = { name: 'The move', start: 'August 2027', end: '2028' };
    const timeline = timelineOf([LEASE, FLOOR], {
      eras: [
        { name: 'Getting ready', start: '2027', end: 'July 2027' },
        { ...move, ...dates },
      ],
    });
    expect(nextStep(timeline)).toEqual({
      message,
      action: 'Go to era 2',
      goTo: { row: 'r2', part },
    });
  });
});

test('R3: the button goes to the part that needs a look', () => {
  const partOf = (events, parts) =>
    nextStep(timelineOf(events, parts)).goTo.part;
  const day = { ...LAUNCH, start: 'January 7, 2027', lane: 'l2' };
  const lanes = [{ name: 'Office', one: 'yes' }, TEAM];
  const eras = [{ name: 'Later', start: '2028', end: '2028' }];
  expect(partOf([LEASE, { name: 'Launch' }])).toBe('start');
  expect(partOf([LEASE, { ...LAUNCH, end: '2026' }])).toBe('end');
  expect(partOf([day, { ...day, name: 'Test' }], { lanes })).toBe('start');
  expect(partOf([LEASE], { eras })).toBe('start');
  expect(partOf([LEASE, LEASE])).toBe('name');
  // Gaps of 1, 1, 1 and 8 days.
  const days = [5, 7, 9, 11, 20].map((number) => ({
    name: `Day ${number}`,
    start: `January ${number}, 2027`,
  }));
  expect(partOf(days)).toBe('why');
});

test('R3: two things at once names the lane that they are in', () => {
  const day = { ...LAUNCH, start: 'January 7, 2027', lane: 'l2' };
  const timeline = timelineOf([day, { ...day, name: 'Test' }], {
    lanes: [{ name: 'Office', one: 'yes' }, TEAM],
  });
  expect(nextStep(timeline).message).toBe(
    '"Launch" and "Test" are at the same time, and "Team A" does one thing at a time.',
  );
});

test('R4: only the rows with something open have the sign', () => {
  const timeline = timelineOf(
    [
      LEASE,
      { ...FLOOR, start: 'February 30, 2027' },
      { name: 'Party' },
      { name: 'Clean up', start: 'soon', why: 'Nobody knows' },
    ],
    {
      eras: [
        { name: 'All', start: '2027', end: '2027' },
        { name: 'After', start: '2028', end: '' },
      ],
    },
  );
  expect(openRows(timeline)).toEqual(['e2', 'e3', 'r2']);
  expect(openRows(timelineOf([LEASE, FLOOR]))).toEqual([]);
  // A date to fix in the first era says nothing about the first event.
  const eras = [{ name: 'All', start: '2027', end: 'soon' }];
  const other = timelineOf([LEASE, FLOOR], { eras });
  expect(openRows(other)).toEqual(['r1']);
  expect(numbersOf(other)).toEqual([2, 0, 0]);
});

test('AC-8: whether the events are in order by date already', () => {
  const undated = { name: 'Party' };
  expect(isInOrder(timelineOf([]))).toBe(true);
  expect(isInOrder(timelineOf([LEASE, FLOOR, LAUNCH, undated]))).toBe(true);
  // The first is in its place, and the others are not.
  expect(isInOrder(timelineOf([LEASE, LAUNCH, FLOOR]))).toBe(false);
  expect(isInOrder(timelineOf([undated, LEASE]))).toBe(false);
});

test('lanes and eras can be added several at once too', () => {
  const add = (table, text) => {
    let number = 0;
    const makeId = () => `new${(number += 1)}`;
    return addSeveral(sheet, timelineOf([]), table, text, makeId).item[table];
  };
  expect(add('lanes', 'Office\nIT\tYes')).toMatchObject([
    { name: 'Office', one: 'no' },
    { name: 'IT', one: 'yes' },
  ]);
  expect(add('eras', 'Getting ready\tMarch 2027\tJuly 2027')).toMatchObject([
    { name: 'Getting ready', start: 'March 2027', end: 'July 2027' },
  ]);
});

test.each([
  ['events', 5],
  ['lanes', 2],
  ['eras', 3],
])(
  'AC-6: %s take %i cells on a line, and one more adds nothing',
  (table, most) => {
    const cells = Array(most).fill('').with(0, 'Launch');
    const add = (row) =>
      addSeveral(sheet, timelineOf([]), table, row.join('\t'), () => 'new1');
    expect(add(cells).item[table]).toHaveLength(1);
    expect(add([...cells, 'Red'])).toEqual({
      problem: `Line 1: There are more than ${most} cells. Nothing was added.`,
    });
  },
);
