import { describe, expect, test } from 'vitest';
import { badDates, findingsAt, inOrder, placed } from './findings.js';

// Ids are e1, l1 and r1, and so on. The lane of an event is such an id.
const timelineOf = (events, { lanes = [], eras = [] } = {}) => ({
  id: 'a',
  title: 'Office move',
  layout: 'horizontal',
  theme: 'sage',
  today: 'yes',
  events: events.map((one, index) => ({
    id: `e${index + 1}`,
    name: `Event ${'ABCDEFGHIJ'[index] ?? index}`,
    start: '',
    end: '',
    lane: '',
    detail: '',
    color: '',
    why: '',
    ...one,
  })),
  lanes: lanes.map((one, index) => ({
    id: `l${index + 1}`,
    name: `Lane ${index + 1}`,
    one: 'no',
    color: '',
    ...one,
  })),
  eras: eras.map(([start, end], index) => ({
    id: `r${index + 1}`,
    name: `Era ${index + 1}`,
    start,
    end,
    color: '',
  })),
  updatedAt: '',
});
const idsAt = (timeline, index) =>
  findingsAt(timeline, index)
    .map(({ id }) => id)
    .sort();
// What is found at each event.
const found = (timeline) =>
  timeline.events.map((_, index) => idsAt(timeline, index).join(' '));
const starts = (...dates) => timelineOf(dates.map((start) => ({ start })));

describe('events without a date', () => {
  test.each(['', '  ', 'soon', 'Mar 27'])('AC-12: %j is found', (start) => {
    expect(found(starts(start))).toEqual(['noDate']);
  });

  test('AC-18: a finding stays with a reason, and has words', () => {
    const timeline = timelineOf([{ start: 'soon', why: 'Nobody knows' }]);
    const [{ id, line }] = findingsAt(timeline, 0);
    expect(id).toBe('noDate');
    expect(line).toMatch(/\S/);
  });

  test.each(['2027', 'March 2027', 'March 14, 2027'])('%s is fine', (start) => {
    expect(found(starts(start))).toEqual(['']);
  });

  test.each(['February 30, 2027', '3/4/2027', '500 B.C.'])(
    'AC-10, AC-11: %s is not a finding, but a date to fix',
    (start) => {
      expect(found(starts(start))).toEqual(['']);
      expect(badDates(starts(start))).toHaveLength(1);
    },
  );
});

describe('AC-10, AC-11: dates to fix', () => {
  test('are listed in order, the events before the eras', () => {
    const timeline = timelineOf(
      [
        { start: 'March 2027', end: '3/4/2027' },
        { start: 'February 30, 2027', end: '500 B.C.' },
        { start: 'soon', end: '' },
        { start: '', end: '' },
        // An end before its start is a finding here, and not a bad date.
        { start: 'March 2027', end: 'May 2026' },
      ],
      {
        eras: [
          ['', 'March 2027'],
          ['February 29, 2027', 'soon'],
          ['3/4/2027', '0'],
          ['March 2027', 'May 2026'],
          ['March 2027', '2027'],
        ],
      },
    );
    expect(badDates(timeline)).toEqual([
      { table: 'events', index: 0, part: 'end', kind: 'either' },
      { table: 'events', index: 1, part: 'start', kind: 'impossible' },
      { table: 'events', index: 1, part: 'end', kind: 'early' },
      { table: 'eras', index: 0, part: 'start', kind: 'empty' },
      { table: 'eras', index: 1, part: 'start', kind: 'impossible' },
      { table: 'eras', index: 1, part: 'end', kind: 'unknown' },
      { table: 'eras', index: 2, part: 'start', kind: 'either' },
      { table: 'eras', index: 2, part: 'end', kind: 'early' },
      { table: 'eras', index: 3, part: 'end', kind: 'order' },
    ]);
  });

  test('February 29 is fine in 2028', () => {
    expect(badDates(starts('February 29, 2028'))).toEqual([]);
  });
});

test.each([
  ['March 14, 2027', 'March 13, 2027', 'end'],
  ['March 14, 2027', 'March 14, 2027', ''],
  ['March 2027', 'May 2026', 'end'],
  ['March 2027', 'February 2027', 'end'],
  ['March 2027', '2027', ''],
  ['March 14, 2027', 'March 2027', ''],
  ['2027', '2026', 'end'],
  ['2027', 'January 2027', ''],
  // The last day before April, and the first day in it.
  ['April 2027', 'March 31, 2027', 'end'],
  ['April 2027', 'April 1, 2027', ''],
  ['March 2027', '', ''],
])('AC-13: %s to %j gives "%s"', (start, end, finding) => {
  expect(found(timelineOf([{ start, end }]))).toEqual([finding]);
});

describe('AC-14: two things at once', () => {
  const inLane = (a, b, one = 'yes', other = 'l1') =>
    found(
      timelineOf(
        [
          { start: a[0], end: a[1] ?? '', lane: 'l1' },
          { start: b[0], end: b[1] ?? '', lane: other },
        ],
        { lanes: [{ one }, { one }] },
      ),
    );
  const WEEK = ['March 1, 2027', 'March 5, 2027'];

  test.each([
    ['both only that day', ['March 5, 2027'], ['March 5, 2027']],
    ['one day in the middle', WEEK, ['March 3, 2027']],
    ['two days', WEEK, ['March 4, 2027', 'March 8, 2027']],
    ['the same days', WEEK, WEEK],
    // March is between the two, whichever days they are.
    ['a month inside months', ['February 2027', 'April 2027'], ['March 2027']],
    // Both are going on on March 31 and April 1.
    [
      'the same two months',
      ['March 2027', 'April 2027'],
      ['March 2027', 'April 2027'],
    ],
  ])('%s: the later one is flagged', (_, a, b) => {
    expect(inLane(a, b)).toEqual(['', 'two']);
  });

  test.each([
    ['a day after it', WEEK, ['March 6, 2027']],
    [
      'the last day of one is the first of the other',
      WEEK,
      ['March 5, 2027', 'March 9, 2027'],
    ],
    ['one day, on the last day of the other', WEEK, ['March 5, 2027']],
    [
      'one day, on the first day of the other',
      ['March 5, 2027'],
      ['March 5, 2027', 'March 9, 2027'],
    ],
    ['both only say the month', ['March 2027'], ['March 2027']],
    ['a day in a month', ['March 2027'], ['March 5, 2027']],
    ['both only say the year', ['2027'], ['2027']],
  ])('%s: nothing is flagged', (_, a, b) => {
    expect(inLane(a, b)).toEqual(['', '']);
  });

  test('not in a lane for more things, in another lane, or without one', () => {
    expect(inLane(WEEK, WEEK, 'no')).toEqual(['', '']);
    expect(inLane(WEEK, WEEK, 'yes', 'l2')).toEqual(['', '']);
    expect(inLane(WEEK, WEEK, 'yes', '')).toEqual(['', '']);
  });

  test('events without a lane are never two at once', () => {
    const day = { start: 'March 5, 2027' };
    expect(found(timelineOf([day, day], { lanes: [{ one: 'yes' }] }))).toEqual([
      '',
      '',
    ]);
  });

  test('an end before the start does not count', () => {
    // The first is only on March 5.
    expect(
      inLane(['March 5, 2027', 'March 1, 2027'], ['March 6, 2027']),
    ).toEqual(['end', '']);
  });
});

describe('AC-15: outside every era', () => {
  const ERAS = [
    ['March 2027', 'April 2027'],
    ['June 10, 2027', 'June 20, 2027'],
  ];
  test.each([
    ['February 28, 2027', '', 'era'],
    ['March 1, 2027', '', ''],
    ['April 30, 2027', '', ''],
    ['May 1, 2027', '', 'era'],
    ['June 9, 2027', '', 'era'],
    ['June 20, 2027', '', ''],
    ['June 21, 2027', '', 'era'],
    // It can be on a day of an era.
    ['June 2027', '', ''],
    ['2027', '', ''],
    ['May 2027', '', 'era'],
    ['2028', '', 'era'],
    // Partly in one.
    ['May 1, 2027', 'June 10, 2027', ''],
    ['May 1, 2027', 'June 9, 2027', 'era'],
    ['January 2027', 'December 2027', ''],
  ])('%s to %j gives "%s"', (start, end, finding) => {
    expect(found(timelineOf([{ start, end }], { eras: ERAS }))).toEqual([
      finding,
    ]);
  });

  test('without eras nothing is', () => {
    expect(found(starts('May 1, 2027'))).toEqual(['']);
  });
});

describe('AC-16: the same event twice', () => {
  const twice = (a, b) =>
    found(
      timelineOf([
        { name: a[0], start: a[1] },
        { name: 'Something else', start: a[1] },
        { name: b[0], start: b[1] },
      ]),
    );
  test.each([
    ['March 14, 2027', 'Launch', 'March 14, 2027'],
    ['March 2027', 'LAUNCH', 'March 2027'],
    ['3/14/2027', 'launch', 'March 14, 2027'],
  ])('%s and "%s" on %s: the second is flagged', (start, name, other) => {
    expect(twice(['Launch', start], [name, other])).toEqual(['', '', 'twin']);
  });

  test.each([
    ['March 14, 2027', 'Launch', 'March 15, 2027'],
    ['March 14, 2027', 'Launch', 'March 2027'],
    ['March 14, 2027', 'Launch 2', 'March 14, 2027'],
  ])('%s and "%s" on %s: nothing is', (start, name, other) => {
    expect(twice(['Launch', start], [name, other])).toEqual(['', '', '']);
  });
});

describe('AC-17: a long gap', () => {
  // Gaps of 10, 12 and 9 days. After April 4 come 26 more days in April.
  const DAYS = [
    'March 1, 2027',
    'March 12, 2027',
    'March 25, 2027',
    'April 4, 2027',
  ];
  test.each([
    // 26 + 14 = 40 days in between, and 3 x 12 = 36.
    [40, 'May 15, 2027', 'gap'],
    [36, 'May 11, 2027', 'gap'],
    [35, 'May 10, 2027', ''],
  ])('10, 12, 9 and %i days', (_, last, finding) => {
    expect(found(starts(...DAYS, last))).toEqual(['', '', '', '', finding]);
  });

  test('nothing is found after an event whose end nobody can read', () => {
    const days = [...DAYS, 'May 15, 2027'].map((start) => ({ start }));
    expect(found(timelineOf(days))).toContain('gap');
    days[3].end = 'ongoing';
    expect(found(timelineOf(days))).not.toContain('gap');
  });

  test('it goes by time, and is at the event after the gap', () => {
    expect(found(starts('May 15, 2027', ...DAYS))).toEqual([
      'gap',
      '',
      '',
      '',
      '',
    ]);
    // The long gap is the first one, before gaps of 1, 1 and 1.
    expect(
      found(
        starts(
          'March 1, 2027',
          'April 1, 2027',
          'April 3, 2027',
          'April 5, 2027',
          'April 7, 2027',
        ),
      ),
    ).toEqual(['', 'gap', '', '', '']);
  });

  test.each([
    // 10, 12 and 40 days.
    ['only three gaps', [...DAYS.slice(0, 3), 'May 5, 2027']],
    [
      // The first three follow each other, so there are three gaps.
      'days that follow each other are no gap',
      [
        'March 1, 2027',
        'March 2, 2027',
        'March 3, 2027',
        'March 5, 2027',
        'March 7, 2027',
        'May 1, 2027',
      ],
    ],
    [
      'no gaps at all',
      [
        'March 1, 2027',
        'March 2, 2027',
        'March 3, 2027',
        'March 4, 2027',
        'March 5, 2027',
      ],
    ],
    ['one event', ['March 1, 2027']],
    ['no events', []],
    // It could be in the middle, and then no gap is 36 days.
    ['a year that covers it', [...DAYS, 'May 15, 2027', '2027']],
  ])('%s: nothing is flagged', (_, dates) => {
    expect(found(starts(...dates))).toEqual(dates.map(() => ''));
  });

  test.each([
    [6, 'March 14, 2027', ''],
    [7, 'March 15, 2027', 'gap'],
  ])('after gaps of one day, %i days', (_, last, finding) => {
    const days = [
      'March 1, 2027',
      'March 3, 2027',
      'March 5, 2027',
      'March 7, 2027',
    ];
    expect(found(starts(...days, last)).at(-1)).toBe(finding);
  });

  test('something that goes on during it closes it', () => {
    const events = [...DAYS, 'May 15, 2027'].map((start) => ({ start }));
    events[1].end = 'May 13, 2027';
    expect(found(timelineOf(events))).toEqual(['', '', '', '', '']);
  });

  test('events without a date make no difference', () => {
    expect(found(starts(...DAYS, 'soon', 'May 15, 2027'))).toEqual([
      '',
      '',
      '',
      '',
      'noDate',
      'gap',
    ]);
  });

  test.each([
    // From February 4 to 28 are 25 days, and 3 x 10 = 30. It could be more.
    ['March 2027', ''],
    // 25 + 31 = 56 days at least.
    ['April 2027', 'gap'],
  ])('R9: the longest, up to %s, is as short as it can be', (last, finding) => {
    const days = [
      'January 1, 2027',
      'January 12, 2027',
      'January 23, 2027',
      'February 3, 2027',
    ];
    expect(found(starts(...days, last)).at(-1)).toBe(finding);
  });

  test.each([
    // From January 1 to February are 30 days at least, and 30 + 27 = 57 at most.
    // 3 x 57 = 171. From March 14 to July 13 are 17 + 30 + 31 + 30 + 12 = 120.
    ['July 13, 2027', ''],
    // 17 + 30 + 31 + 30 + 31 + 31 + 11 = 181.
    ['September 12, 2027', 'gap'],
  ])('R9: up to %s, the others are as long as they can be', (last, finding) => {
    const days = [
      'January 1, 2027',
      'February 2027',
      'March 5, 2027',
      'March 8, 2027',
      'March 11, 2027',
      'March 14, 2027',
    ];
    expect(found(starts(...days, last)).at(-1)).toBe(finding);
  });
});

test('one event can have more than one finding', () => {
  const day = { name: 'Launch', start: 'May 5, 2027', lane: 'l1' };
  expect(
    idsAt(
      timelineOf([day, { ...day, end: 'May 4, 2027' }], {
        lanes: [{ one: 'yes' }],
        eras: [['March 2027', 'April 2027']],
      }),
      1,
    ),
  ).toEqual(['end', 'era', 'twin', 'two']);
});

describe('AC-21: what is on the timeline', () => {
  const ok = (year, month = 0, day = 0) => ({ status: 'ok', year, month, day });

  test('only what has a date, in order of time', () => {
    const timeline = timelineOf([
      { start: 'May 2027', end: 'June 2027' },
      { start: 'soon' },
      { start: '3/4/2027' },
      { start: 'February 30, 2027' },
      { start: '500 B.C.' },
      { start: '3/14/2027' },
      { start: '' },
    ]);
    expect(placed(timeline)).toEqual([
      {
        index: 5,
        event: timeline.events[5],
        start: ok(2027, 3, 14),
        end: null,
      },
      {
        index: 0,
        event: timeline.events[0],
        start: ok(2027, 5),
        end: ok(2027, 6),
      },
    ]);
  });

  test('with the same first day, the order of the table counts', () => {
    const orderOf = (...dates) =>
      placed(starts(...dates)).map(({ index }) => index);
    expect(orderOf('January 1, 2027', '2027', 'January 2027')).toEqual([
      0, 1, 2,
    ]);
    expect(orderOf('2027', 'January 1, 2027', '2026')).toEqual([2, 0, 1]);
  });

  test.each(['', 'soon', '3/4/2027', 'March 13, 2027'])(
    'R9: with %j as its end, an event of March 14 is at its start only',
    (end) => {
      const [one] = placed(timelineOf([{ start: 'March 14, 2027', end }]));
      expect(one.end).toBeNull();
    },
  );

  test('nothing gives nothing', () => {
    expect(placed(timelineOf([]))).toEqual([]);
  });
});

test('AC-8: in order by date, with those without a date last', () => {
  const timeline = starts(
    'soon',
    'May 2027',
    '',
    'March 14, 2027',
    '2026',
    'March 2027',
  );
  const before = structuredClone(timeline);
  const next = inOrder(timeline);
  expect(next.events.map(({ id }) => id)).toEqual([
    'e5',
    'e6',
    'e4',
    'e2',
    'e1',
    'e3',
  ]);
  // Nothing else is different, and the one that was given stays as it was.
  expect({ ...next, events: [] }).toEqual({ ...before, events: [] });
  expect(timeline).toEqual(before);
});

test('AC-12: an end that is no date is found, in the words that were typed', () => {
  const timeline = timelineOf([
    { start: 'March 2027', end: ' later ' },
    { start: ' soon ', end: 'later' },
  ]);
  expect(findingsAt(timeline, 0)).toEqual([
    { id: 'noDate', line: '"later" isn\'t a date.' },
  ]);
  // One line is enough for an event without a start.
  expect(findingsAt(timeline, 1)).toEqual([
    { id: 'noDate', line: '"soon" isn\'t a date.' },
  ]);
});

test('R9: what is found is said in words', () => {
  const day = { name: 'Launch', start: 'May 5, 2027', lane: 'l1' };
  const timeline = timelineOf(
    [
      { name: 'Party', start: 'May 1, 2027' },
      day,
      { ...day, end: 'April 2027' },
      { start: '  ' },
    ],
    { lanes: [{ one: 'yes' }], eras: [['May 1, 2027', 'May 2, 2027']] },
  );
  expect(findingsAt(timeline, 0)).toEqual([]);
  expect(findingsAt(timeline, 2)).toEqual([
    {
      id: 'end',
      line: 'It ends in April 2027, before it starts on May 5, 2027.',
    },
    { id: 'two', line: 'At the same time as "Launch".' },
    { id: 'era', line: 'Not in any era.' },
    { id: 'twin', line: 'The same as event 2.' },
  ]);
  expect(findingsAt(timeline, 3)).toEqual([{ id: 'noDate', line: 'No date.' }]);
});

describe('R9: a long gap next to an event with an end', () => {
  test('its line names that end', () => {
    // Gaps of 1, 1, 1 and 10 days, and no more after March 9 than that.
    const events = [
      { start: 'March 1, 2027' },
      { start: 'March 3, 2027' },
      { start: 'March 5, 2027' },
      { start: 'March 7, 2027', end: 'March 9, 2027' },
      { start: 'March 20, 2027' },
    ];
    expect(findingsAt(timelineOf(events), 4)).toEqual([
      {
        id: 'gap',
        line: 'Nothing happens between March 9, 2027 and March 20, 2027.',
      },
    ]);
  });

  test('nothing is flagged while it goes on, however many come during it', () => {
    // Five gaps of 9 days, one of 8, and one of 91.
    const events = [
      'January 1, 2027',
      'January 11, 2027',
      'January 21, 2027',
      'January 31, 2027',
      'February 10, 2027',
      'February 20, 2027',
      'March 1, 2027',
      'June 1, 2027',
    ].map((start) => ({ start }));
    expect(found(timelineOf(events)).at(-1)).toBe('gap');
    events[5].end = 'June 30, 2027';
    expect(found(timelineOf(events))).toEqual(events.map(() => ''));
  });

  test('the gap after it starts at its end, not at what came during it', () => {
    // From March 31 on: four gaps of 2 days, and one of 20.
    const events = [
      { start: 'January 1, 2027', end: 'March 31, 2027' },
      { start: 'January 10, 2027' },
      { start: 'April 3, 2027' },
      { start: 'April 6, 2027' },
      { start: 'April 9, 2027' },
      { start: 'April 12, 2027' },
      { start: 'May 3, 2027' },
    ];
    expect(found(timelineOf(events)).at(-1)).toBe('gap');
  });
});

describe('AC-14: only what is certain is at the same time', () => {
  const inLane = (...events) =>
    found(
      timelineOf(
        events.map(([start, end = '']) => ({ start, end, lane: 'l1' })),
        { lanes: [{ one: 'yes' }] },
      ),
    );

  test('one day with the same end is still one day', () => {
    expect(
      inLane(['March 5, 2027', 'March 5, 2027'], ['March 5, 2027']),
    ).toEqual(['', 'two']);
  });

  test.each([
    // The first can start on March 31.
    ['March 10, 2027', ''],
    // And then they share that day only, the last of one and the first of the other.
    ['March 31, 2027', ''],
    ['April 1, 2027', 'two'],
  ])('March to June, and March 5 to %s: "%s"', (end, finding) => {
    expect(inLane(['March 2027', 'June 2027'], ['March 5, 2027', end])).toEqual(
      ['', finding],
    );
  });
});

test('AC-16: without a title or a date, nothing is the same event twice', () => {
  const day = { name: ' ', start: 'March 14, 2027' };
  expect(found(timelineOf([day, day]))).toEqual(['', '']);
  const undated = { name: 'Launch', start: 'soon' };
  expect(found(timelineOf([undated, undated]))).toEqual(['noDate', 'noDate']);
});

test('AC-15: nothing is outside the eras until each era has its dates', () => {
  const events = [{ start: '3/4/2027' }, { start: 'May 1, 2027' }];
  const good = ['March 2027', 'April 2027'];
  // A date to fix of an event makes no difference.
  expect(found(timelineOf(events, { eras: [good] }))).toEqual(['', 'era']);
  // Nobody knows yet whether May is in the second one.
  expect(
    found(timelineOf(events, { eras: [good, ['May 2027', 'soon']] })),
  ).toEqual(['', '']);
});
