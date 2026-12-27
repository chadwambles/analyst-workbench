import { describe, expect, test } from 'vitest';
import { addImported, emptyOf, isSavedWork } from '../../lib/sheet/work.js';
import { fromChronos, isChronos } from './chronos.js';
import { readDate } from './dates.js';
import { sheet } from './logic.js';

// In Chronos a year is written as the year plus 99999: 2027 is 102026.
const eventOf = (parts = {}) => ({
  id: 'c1',
  title: 'Launch',
  startDate: '102026-03-14',
  endDate: parts.startDate ?? '102026-03-14',
  startEra: 'AD',
  endEra: 'AD',
  description: null,
  sources: null,
  photo: null,
  chapter: null,
  location: null,
  mapIcon: null,
  swimlane: null,
  progress: null,
  dependsOn: null,
  parentEventId: null,
  spouseEventIds: null,
  tags: null,
  videoUrl: null,
  category: null,
  color: null,
  ...parts,
});
const fileOf = (events, parts = {}) =>
  JSON.stringify({
    chronosExport: true,
    version: '1.0',
    exportedAt: '2027-05-20T09:00:00.000Z',
    timeline: {
      title: 'Office move',
      description: null,
      orientation: 'horizontal',
      category: null,
      events: events.map((one, index) =>
        eventOf({ id: `c${index + 1}`, ...one }),
      ),
      colors: null,
      bgImage: null,
      manualOrder: false,
      chapters: [],
      ...parts,
    },
  });
const read = (events, parts) => fromChronos(fileOf(events, parts)).found[0];
const day = (year, month = 0, date = 0) => ({
  status: 'ok',
  year,
  month,
  day: date,
});

const CSV_HEADER =
  'title,startYear,startMonth,startDay,startEra,endYear,endMonth,endDay,endEra,description,category,color,tags,videoUrl';
const MAP_HEADER =
  'title,startDate,endDate,description,lat,lng,location,mapIcon,mapMarkerSize,tags,photo';
const ACCOUNT = JSON.stringify({
  exportVersion: '1.0',
  profile: { name: 'Sam Secret', email: 'sam@example.com' },
  timelines: [{ title: 'Private plans', events: [] }],
  comments: [{ text: 'Private words' }],
});

describe('what is a file from Chronos', () => {
  test.each([
    ['its JSON', fileOf([{}])],
    ['its CSV', `${CSV_HEADER}\n"Launch",2027,3,14,AD,,,,,"","","","",""\n`],
    ['the template for its map', `${MAP_HEADER}\nLaunch,2027-03-14,,,,,,,,,\n`],
    [
      'its CSV in capitals, with the mark of Excel',
      `\uFEFF${CSV_HEADER.toUpperCase()}\r\nLaunch,2027,3,14,AD,,,,,,,,,\r\n`,
    ],
    ['a whole account', ACCOUNT],
  ])('%s is', (_, text) => {
    expect(isChronos(text)).toBe(true);
  });

  test.each([
    ['nothing', ''],
    ['words', 'Chronos'],
    ['the CSV of this tool', 'timeline,event,start\nOffice move,Launch,2027\n'],
    ['a CSV from elsewhere', 'title,owner\nLaunch,Sam\n'],
    ['other JSON', '{"title":"Office move","events":[]}'],
    ['the backup of this tool', '{"timelines":[],"selectedId":null}'],
    ['chronosExport that is not true', '{"chronosExport":false,"timeline":{}}'],
    ['broken JSON', '{"title":'],
    ['null', 'null'],
  ])('%s is not', (_, text) => {
    expect(isChronos(text)).toBe(false);
  });
});

describe('AC-55: a JSON file', () => {
  test('gives a timeline with its title and events, that can be saved', () => {
    const { found } = fromChronos(
      fileOf([
        { title: 'Sign the lease' },
        {
          title: 'Move the servers',
          startDate: '102026-07-30',
          endDate: '102026-08-01',
        },
      ]),
    );
    expect(found).toHaveLength(1);
    const [one] = found;
    expect(one).toMatchObject({
      title: 'Office move',
      status: 'Ready',
      ready: true,
      notes: [],
    });
    const { events } = one.value;
    expect(events.map(({ name }) => name)).toEqual([
      'Sign the lease',
      'Move the servers',
    ]);
    expect(events.map(({ start }) => readDate(start))).toEqual([
      day(2027, 3, 14),
      day(2027, 7, 30),
    ]);
    // An end that is the same as the start is no end.
    expect(events[0].end).toBe('');
    expect(readDate(events[1].end)).toEqual(day(2027, 8, 1));

    let number = 0;
    const data = addImported(
      sheet,
      emptyOf(sheet),
      [one.value],
      () => `new${(number += 1)}`,
      '2027-05-20T09:00:00.000Z',
    );
    expect(isSavedWork(sheet, data)).toBe(true);
  });

  test.each([
    ['102026-00-00', '2027'],
    ['102026-03-00', 'March 2027'],
  ])('%s is "%s", and not a day that nobody gave', (startDate, start) => {
    expect(read([{ startDate }]).value.events[0]).toMatchObject({
      start,
      end: '',
    });
  });

  test.each([
    ['2027-03-14', day(2027, 3, 14)],
    ['102027-02-29', day(2028, 2, 29)],
    // 850 + 99999 = 100849.
    ['100849-03-14', day(850, 3, 14)],
    ['100000-00-00', day(1)],
    ['109998-12-31', day(9999, 12, 31)],
  ])('%s is read', (startDate, date) => {
    const { start } = read([{ startDate }]).value.events[0];
    expect(readDate(start)).toEqual(date);
  });

  test('a swimlane is a lane, in the order they come', () => {
    const { value } = read([
      { swimlane: 'IT' },
      { swimlane: 'Office', title: 'Paint' },
      { swimlane: null, title: 'Party' },
      { swimlane: 'IT', title: 'Test' },
    ]);
    expect(value.lanes).toMatchObject([
      { name: 'IT', one: 'no' },
      { name: 'Office', one: 'no' },
    ]);
    const [it, office] = value.lanes.map(({ id }) => id);
    expect(it).not.toBe(office);
    expect(value.events.map(({ lane }) => lane)).toEqual([it, office, '', it]);
  });

  test.each([
    [['Lane 2', 'Lane 1']],
    [['Team A', 'Team B', '2']],
    [['2027', '1. Discovery', 'Lane 1']],
  ])('lanes called %j stay apart', (names) => {
    const { value } = read(names.map((swimlane) => ({ swimlane })));
    expect(value.lanes.map(({ name }) => name)).toEqual(names);
    expect(value.events.map(({ lane }) => lane)).toEqual(
      value.lanes.map(({ id }) => id),
    );
  });

  test('a lane has its color', () => {
    const { value } = read([{ swimlane: 'IT' }, { swimlane: 'Office' }], {
      swimlaneColors: { IT: '#1e88e5' },
    });
    expect(value.lanes.map(({ color }) => color)).toEqual(['blue', '']);
  });

  test.each([
    [{ description: '<a href="https://example.com">x</a>' }, 'Links to web'],
    [{ description: '<iframe src="x"></iframe>' }, 'Videos'],
    [{ endDate: 'soon' }, "An end that can't be read"],
    [{ mapIcon: 'ship' }, 'Pins on the map'],
  ])('%j is named as left out', (parts, words) => {
    const { notes } = read([{ title: 'Paint', ...parts }]);
    expect(notes).toHaveLength(1);
    expect(notes[0]).toContain(words);
    expect(notes[0]).toContain('Paint');
  });

  test.each(['<a ', '<!--', '<script', '&#', '<a href'])(
    'a long description full of %j is read at once',
    (part) => {
      const from = performance.now();
      read([{ description: part.repeat(200_000) }]);
      expect(performance.now() - from).toBeLessThan(1000);
    },
  );

  test('words that mean something in the code are only words', () => {
    const { value } = read(
      [{ description: 'Tom &constructor; Jo', swimlane: 'constructor' }],
      { orientation: 'constructor' },
    );
    expect(value.layout).toBe('horizontal');
    expect(value.events[0].detail).toBe('Tom &constructor; Jo');
    expect(value.lanes).toMatchObject([{ name: 'constructor', color: '' }]);
  });

  test('a script or a style in a description is left out whole', () => {
    const { value } = read([
      { description: 'One<script>two()</script><STYLE>b{}</STYLE> three' },
    ]);
    expect(value.events[0].detail).toBe('One three');
  });

  test('an era from before the year 1 is named', () => {
    const { notes } = read([{}], {
      colors: { eras: [{ ...ERA, startDate: '099950-01-01' }] },
    });
    expect(notes.join(' ')).toContain('1 era: "Getting ready"');
  });

  test.each([
    ['startDate', '3/14/2027', day(2027, 3, 14)],
    ['startDate', '3/4/2027', null],
    ['startYear,startMonth', '2027,March', day(2027, 3)],
    ['startYear,startMonth', '2027,Marsh', null],
    ['startYear,startMonth,startDay', '2027,,5', null],
  ])('a CSV with %s of %s', (names, cells, date) => {
    const { found } = fromChronos(`title,${names}\nPaint,${cells}`);
    const { start } = found[0].value.events[0];
    if (date) expect(readDate(start)).toEqual(date);
    else expect(['impossible', 'either']).toContain(readDate(start).status);
  });

  test('a column that is not used is named', () => {
    expect(fromChronos('title,startYear,Budget\nPaint,2027,5')).toMatchObject({
      unused: ['Budget'],
    });
  });

  test('10 lanes fit, and with 11 the timeline is not imported', () => {
    const withLanes = (number) =>
      read(
        Array.from({ length: number }, (_, index) => ({
          title: `Event ${index}`,
          swimlane: `Team ${index}`,
        })),
      );
    expect(withLanes(10).value.lanes).toHaveLength(10);
    const { title, problem, value } = withLanes(11);
    expect(title).toBe('Office move');
    expect(value).toBeUndefined();
    expect(problem).toContain('lanes');
    expect(problem).toContain('10');
  });

  const ERA = {
    label: 'Getting ready',
    startDate: '2027-03-01',
    endDate: '102026-07-31',
    color: '#1e88e5',
  };

  test('its eras come in, and then the chapters do not', () => {
    const { value } = read([{ chapter: 'One' }], {
      colors: { eras: [ERA] },
      chapters: ['One'],
    });
    expect(value.eras).toHaveLength(1);
    const [era] = value.eras;
    expect(era).toMatchObject({ name: 'Getting ready', color: 'blue' });
    expect(readDate(era.start)).toEqual(day(2027, 3, 1));
    expect(readDate(era.end)).toEqual(day(2027, 7, 31));
  });

  test.each([[null], [{}], [{ eras: [] }]])(
    'with %j as colors, chapters with dates are eras',
    (colors) => {
      const { value } = read(
        [
          { title: 'B', chapter: 'One', startDate: '102026-05-02' },
          { title: 'A', chapter: 'One', startDate: '102026-03-14' },
          { title: 'C', chapter: 'Two', startDate: '102026-06-01' },
          { title: 'D', chapter: 'Two', startDate: '102026-07-04' },
        ],
        { colors, chapters: ['One', 'Two', 'Without events'] },
      );
      expect(
        value.eras.map(({ name, start, end }) => [
          name,
          readDate(start),
          readDate(end),
        ]),
      ).toEqual([
        ['One', day(2027, 3, 14), day(2027, 5, 2)],
        ['Two', day(2027, 6, 1), day(2027, 7, 4)],
      ]);
    },
  );

  test('10 eras fit, and with 11 the timeline is not imported', () => {
    const withEras = (number) =>
      read([{}], { colors: { eras: Array(number).fill(ERA) } });
    expect(withEras(10).value.eras).toHaveLength(10);
    expect(withEras(11).value).toBeUndefined();
    expect(withEras(11).problem).toContain('eras');
  });

  test.each([
    ['#43a047', 'green'],
    ['#1e88e5', 'blue'],
    ['#8e24aa', 'purple'],
    ['#e53935', 'red'],
    ['#fb8c00', 'orange'],
    ['#fdd835', 'yellow'],
    ['#795548', 'brown'],
    ['#808080', 'gray'],
    [null, ''],
  ])('the color %s is the nearest of the eight: "%s"', (color, nearest) => {
    expect(read([{ color }]).value.events[0].color).toBe(nearest);
  });

  test.each([
    ['horizontal', 'horizontal'],
    ['vertical', 'vertical'],
    ['swimlane', 'swimlane'],
    ['map', 'horizontal'],
    ['newspaper', 'horizontal'],
    ['filmstrip', 'horizontal'],
    ['tree', 'horizontal'],
    // Until step 64.1. From then on they stay what they are.
    ['zigzag', 'vertical'],
    ['storyline', 'vertical'],
    ['spine', 'vertical'],
  ])('the layout %s becomes %s', (orientation, layout) => {
    expect(read([{}], { orientation }).value.layout).toBe(layout);
  });
});

describe('AC-55: a description is plain text', () => {
  const detailOf = (description) =>
    read([{ description }]).value.events[0].detail;

  test('without its layout, and with a space between two lines', () => {
    const detail = detailOf(
      '<p><strong>Big</strong> day</p><ul><li>One</li><li>Two</li></ul>',
    );
    expect(detail).toContain('Big day');
    expect(detail).toMatch(/day\s.*One\s.*Two$/s);
    expect(detail).not.toMatch(/[<>]/);
  });

  test('with the signs that were typed', () => {
    expect(
      detailOf('<p>Fish &amp; chips, 1 &lt; 2, &quot;caf\u00e9&quot;</p>'),
    ).toBe('Fish & chips, 1 < 2, "caf\u00e9"');
    expect(detailOf('Only words')).toBe('Only words');
  });

  test('AC-57: 1,000 characters stay whole, however long the HTML is', () => {
    const { value, notes } = read([
      { description: `<p><strong>${'x'.repeat(1000)}</strong></p>` },
    ]);
    expect(value.events[0].detail).toBe('x'.repeat(1000));
    expect(notes).toEqual([]);
  });

  test('AC-57: one more is cut there, and the event is named', () => {
    const { value, notes } = read([
      { title: 'Short', description: 'Fine' },
      { title: 'Move the servers', description: 'x'.repeat(1001) },
    ]);
    expect(value.events[1].detail).toBe('x'.repeat(1000));
    expect(notes).toHaveLength(1);
    expect(notes[0]).toContain('Move the servers');
    expect(notes[0]).not.toContain('Short');
  });

  test('AC-57: an emoji is never cut in half', () => {
    const detail = detailOf(`${'x'.repeat(999)}\u{1F680}`);
    expect(detail.isWellFormed()).toBe(true);
    expect(detail.length).toBeLessThanOrEqual(1000);
    expect(detail.startsWith('x'.repeat(999))).toBe(true);
  });
});

describe('AC-57: what is left out is named', () => {
  const PICTURE = 'data:image/png;base64,SECRETPICTURE';

  test.each([
    ['photo', { photo: PICTURE }, /photo/i],
    [
      'photo in the text',
      { description: `Hi <img src="${PICTURE}">` },
      /photo/i,
    ],
    ['video', { videoUrl: 'https://example.com/v' }, /video/i],
    ['place', { location: { lat: 1, lng: 2, name: 'Utrecht' } }, /place/i],
    ['tag', { tags: ['work', 'team'] }, /tag/i],
    ['category', { category: 'Work' }, /categor/i],
    ['link to another event', { dependsOn: ['c3'] }, /link/i],
    ['parent', { parentEventId: 'c3' }, /people|link/i],
    ['partner', { spouseEventIds: ['c3'] }, /people|link/i],
  ])('a %s, with the number and the titles', (_, parts, kind) => {
    const { value, notes } = read([
      { ...parts, title: 'Sign the lease' },
      { ...parts, title: 'Move the servers' },
      { title: 'Open the doors' },
    ]);
    expect(value.events).toHaveLength(3);
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatch(kind);
    expect(notes[0]).toContain('2');
    expect(notes[0]).toContain('Sign the lease');
    expect(notes[0]).toContain('Move the servers');
    expect(notes[0]).not.toContain('Open the doors');
    expect(JSON.stringify([value, notes])).not.toContain('SECRETPICTURE');
  });

  test('empty lists are nothing to leave out', () => {
    const { notes } = read([
      {
        tags: [],
        spouseEventIds: [],
        dependsOn: [],
        videoUrl: '',
        category: '',
      },
    ]);
    expect(notes).toEqual([]);
  });

  test('the picture behind the timeline', () => {
    const { value, notes } = read([{}], { bgImage: PICTURE });
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatch(/picture/i);
    expect(JSON.stringify([value, notes])).not.toContain('SECRETPICTURE');
  });

  test.each([
    // 099999 is the year 1 B.C., and 100000 the year 1.
    [
      'before the year 1',
      { startDate: '099999-03-15', startEra: 'BC', endEra: 'BC' },
    ],
    ['without a date', { startDate: null, endDate: null }],
    ['with an empty date', { startDate: '', endDate: '' }],
  ])('an event %s', (_, parts) => {
    const { value, notes } = read([
      { title: 'Sign the lease' },
      { title: 'Long ago', ...parts },
    ]);
    expect(value.events.map(({ name }) => name)).toEqual(['Sign the lease']);
    expect(notes).toHaveLength(1);
    expect(notes[0]).toContain('1');
    expect(notes[0]).toContain('Long ago');
  });

  test('each kind has a line of its own', () => {
    const { notes } = read([
      { photo: PICTURE, videoUrl: 'https://example.com/v', tags: ['work'] },
    ]);
    expect(notes).toHaveLength(3);
  });
});

describe('R19, R20: what does not fit', () => {
  test('300 events come in, and with 301 the timeline does not', () => {
    const withEvents = (number) =>
      read(Array.from({ length: number }, () => ({})));
    expect(withEvents(300).value.events).toHaveLength(300);
    const { title, problem, value } = withEvents(301);
    expect(title).toBe('Office move');
    expect(value).toBeUndefined();
    expect(problem).toContain('301');
    expect(problem).toContain('300');
  });

  test('a title of an event over 120 characters is not cut', () => {
    expect(read([{ title: 'x'.repeat(120) }]).problem).toBeUndefined();
    const { problem, value } = read([{ title: 'x'.repeat(121) }]);
    expect(value).toBeUndefined();
    expect(problem).toContain('121 characters. The limit is 120.');
  });

  test('nor is a title of the timeline over 80 characters', () => {
    expect(read([{}], { title: 'x'.repeat(80) }).problem).toBeUndefined();
    const { problem, value } = read([{}], { title: 'x'.repeat(81) });
    expect(value).toBeUndefined();
    expect(problem).toContain('81 characters. The limit is 80.');
  });

  test('AC-58: a whole account is refused, and nothing of it is shown', () => {
    expect(fromChronos(ACCOUNT)).toEqual({
      problem:
        'This is your whole Chronos account. Export one timeline instead.',
    });
  });

  test.each([
    ['no timeline', '{"chronosExport":true}'],
    ['a timeline that is null', '{"chronosExport":true,"timeline":null}'],
    [
      'events that are no list',
      '{"chronosExport":true,"timeline":{"title":"A","events":"none"}}',
    ],
    ['a CSV without events', `${CSV_HEADER}\n`],
  ])('a file with %s gives a reason', (_, text) => {
    const { problem, found } = fromChronos(text);
    expect(problem ?? found[0].problem).toMatch(/\S/);
  });
});

describe('AC-56: a CSV file', () => {
  const csv = (...rows) => fromChronos([CSV_HEADER, ...rows, ''].join('\n'));

  test('its events come in with their dates', () => {
    const { found } = csv(
      '"Launch",2027,3,14,AD,2027,3,14,AD,"Big day, for all","","#e53935","",""',
      '"Move the servers",2027,7,30,AD,2027,8,1,AD,"","","","",""',
      '"Look back",2028,,,AD,2028,,,AD,"","","","",""',
      '"Party",2028,3,,AD,,,,,"","","","",""',
    );
    expect(found).toHaveLength(1);
    const [{ title, value, status, notes }] = found;
    expect(title).toBe('Timeline from Chronos');
    expect(value.title).toBe('Timeline from Chronos');
    expect(status).toBe('Ready');
    expect(notes).toEqual([]);
    expect(value.lanes).toEqual([]);
    expect(value.events).toMatchObject([
      { name: 'Launch', end: '', detail: 'Big day, for all', color: 'red' },
      { name: 'Move the servers' },
      { name: 'Look back', start: '2028', end: '' },
      { name: 'Party', start: 'March 2028', end: '' },
    ]);
    expect(readDate(value.events[0].start)).toEqual(day(2027, 3, 14));
    expect(readDate(value.events[1].start)).toEqual(day(2027, 7, 30));
    expect(readDate(value.events[1].end)).toEqual(day(2027, 8, 1));
  });

  test('AC-57: names what is left out', () => {
    const [{ value, notes }] = csv(
      '"Launch",2027,3,14,AD,2027,3,14,AD,"","Work","","work team","https://example.com/v"',
      '"Long ago",44,3,15,BC,44,3,15,BC,"","","","",""',
    ).found;
    expect(value.events.map(({ name }) => name)).toEqual(['Launch']);
    // The category, the tags, the video and the event before the year 1.
    expect(notes).toHaveLength(4);
    expect(notes.filter((note) => note.includes('Long ago'))).toHaveLength(1);
    expect(notes.filter((note) => note.includes('Launch'))).toHaveLength(3);
  });

  test('the template for its map comes in, without the places', () => {
    const [{ title, value, notes }] = fromChronos(
      `${MAP_HEADER}\nLaunch,2027-03-14,2027-03-20,Big day,52.1,5.1,Utrecht,,,,\nParty,2027-04-01,,,,,,,,,\n`,
    ).found;
    expect(title).toBe('Timeline from Chronos');
    expect(value.events).toMatchObject([
      { name: 'Launch', detail: 'Big day' },
      { name: 'Party', end: '' },
    ]);
    expect(readDate(value.events[0].start)).toEqual(day(2027, 3, 14));
    expect(readDate(value.events[0].end)).toEqual(day(2027, 3, 20));
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatch(/place/i);
    expect(notes[0]).toContain('Launch');
    expect(notes[0]).not.toContain('Party');
  });
});

describe('the columns of a date in its CSV', () => {
  const readRow = (cells) =>
    fromChronos(`${CSV_HEADER}\nLong ago,${cells}\n`).found[0];

  test.each(['BC', 'BCE', 'b.c.', 'B.C.E.'])(
    '"%s" is before the year 1',
    (era) => {
      const { value, notes } = readRow(`44,3,15,${era}`);
      expect(value.events).toEqual([]);
      expect(notes).toHaveLength(1);
    },
  );

  test('an end that is no date is kept beside a start in the same year', () => {
    const { value } = readRow('2020,March,abc,AD,2020,May,xyz,AD');
    expect(value.events[0]).toMatchObject({
      start: 'March abc 2020',
      end: 'May xyz 2020',
    });
  });

  test('a day with letters is read, and other words are kept to ask about', () => {
    expect(readRow('2020,3,14th,AD').value.events[0].start).toBe(
      'March 14, 2020',
    );
    expect(readRow('2020,March,abc,AD').value.events[0].start).toBe(
      'March abc 2020',
    );
  });
});

test('a letter that gets longer in lower case moves nothing', () => {
  const { value } = read([
    {
      title: 'A',
      startDate: '2027',
      description: '\u0130\u0130 <!-- x -->city',
    },
  ]);
  expect(value.events[0].detail).toBe('\u0130\u0130 city');
});

describe('R20: what a file from Chronos looks like', () => {
  test('its JSON can start with the mark that some programs add', () => {
    const text = `\uFEFF${fileOf([{}])}`;
    expect(isChronos(text)).toBe(true);
    expect(fromChronos(text).found[0].title).toBe('Office move');
  });

  test.each([
    ['its columns in quotes', '"title","startYear"\nLaunch,2027'],
    ['spaces after the commas', 'title, startYear\nLaunch,2027'],
    ['the mark of Excel and the year first', '\uFEFFstartYear,title\n2027,A'],
  ])('its CSV with %s', (_, text) => {
    expect(isChronos(text)).toBe(true);
    expect(fromChronos(text).found[0].value.events[0].start).toBe('2027');
  });

  test('a CSV without titles is not one', () => {
    expect(isChronos('name,startYear\nLaunch,2027')).toBe(false);
    expect(fromChronos('name,startYear\nLaunch,2027')).toEqual({
      problem:
        'There are no events in this file from Chronos. Nothing was added.',
    });
  });

  test('a comma without quotes is said, and nothing comes in', () => {
    expect(fromChronos('title,startYear\nPaint, red,2027')).toEqual({
      found: [
        {
          title: 'Timeline from Chronos',
          problem:
            'Row 2 has text after its last column. Put quotes around a text with a comma in it.',
        },
      ],
    });
  });

  test('what is no event or no era in its lists is passed over', () => {
    const timeline = {
      title: 'Office move',
      events: [null, 'Launch', eventOf()],
      colors: {
        eras: [null, { label: 'All', startDate: '2027', endDate: '2027' }],
      },
    };
    const { value, notes } = fromChronos(
      JSON.stringify({ chronosExport: true, timeline }),
    ).found[0];
    expect(value.events.map(({ name }) => name)).toEqual(['Launch']);
    expect(value.eras.map(({ name }) => name)).toEqual(['All']);
    expect(notes).toEqual([]);
  });

  test('a title that is a number is a title', () => {
    expect(read([{ title: 2027 }]).value.events[0].name).toBe('2027');
  });
});

describe('R20: signs and colors', () => {
  const detailOf = (description) =>
    read([{ description }]).value.events[0].detail;

  test.each([
    ['It&#39;s &#8364;5', "It's \u20ac5"],
    ['&#x20AC;5 and &#X20ac;6', '\u20ac5 and \u20ac6'],
    ['&#x10FFFF;', '\u{10FFFF}'],
    // There is no such sign, so it stays as it was.
    ['&#0; &#x110000; &#9999999;', '&#0; &#x110000; &#9999999;'],
    ['A --><!-- hidden -->B', 'A --> B'],
  ])('%s is "%s"', (description, detail) => {
    expect(detailOf(description)).toBe(detail);
  });

  test.each([
    // f00 is ff0000. Red is 26, 57 and 53 away, and orange 4, 140 and 0.
    ['#f00', 'red'],
    [' #F00 ', 'red'],
    ['Blue', 'blue'],
    [' purple ', 'purple'],
    ['the color #f00', ''],
    ['pink', ''],
  ])('the color "%s" is "%s"', (color, nearest) => {
    expect(read([{ color }]).value.events[0].color).toBe(nearest);
  });
});

describe('R20: dates', () => {
  const inCsv = (names, cells) =>
    fromChronos(`title,${names}\nPaint,${cells}`).found[0];

  test.each([
    ['102026-03', 'March 2027'],
    ['102026', '2027'],
    [' 102026-03-14 ', 'March 14, 2027'],
  ])('"%s" in its JSON is "%s"', (startDate, start) => {
    expect(read([{ startDate }]).value.events[0].start).toBe(start);
  });

  test.each([
    ['startDate', '102026-03-14', 'March 14, 2027'],
    ['startYear', '2027', '2027'],
    // As Excel changed it.
    ['startYear', '3/14/2027', 'March 14, 2027'],
    ['startYear,startDate', ',2027-03-14', 'March 14, 2027'],
    ['startYear,startMonth,startDay', '2027,3,14th ', 'March 14, 2027'],
  ])('%s of %s in its CSV is "%s"', (names, cells, start) => {
    expect(inCsv(names, cells).value.events[0].start).toBe(start);
  });

  test('spaces around the era before the year 1 make no difference', () => {
    const { value, notes } = inCsv('startYear,startEra', '44, BC ');
    expect(value.events).toEqual([]);
    expect(notes).toEqual(['Left out, before the year 1: 1 event: "Paint".']);
  });

  test.each([
    ['3/14/2027', '"March 14, 2027"', ''],
    ['soon', 'soon ', ''],
    ['3/14/2027', '3/15/2027', 'March 15, 2027'],
  ])('from %s to %s in its CSV, the end is "%s"', (start, end, expected) => {
    const { value } = inCsv('startDate,endDate', `${start},${end}`);
    expect(value.events[0].end).toBe(expected);
  });

  test.each([
    ['102027-03-14', 'March 14, 2028'],
    ['102026-04-14', 'April 14, 2027'],
    ['102026-03-15', 'March 15, 2027'],
    ['102026-03-14', ''],
  ])('from March 14, 2027 to %s, the end is "%s"', (endDate, end) => {
    expect(read([{ endDate }]).value.events[0].end).toBe(end);
  });

  test('the year 1 comes in, and nothing is left out', () => {
    const { value, notes } = read([{ startDate: '100000-01-01' }], {
      colors: {
        eras: [{ label: 'A', startDate: '100000-01-01', endDate: null }],
      },
    });
    expect(readDate(value.events[0].start)).toEqual(day(1, 1, 1));
    expect(readDate(value.eras[0].start)).toEqual(day(1, 1, 1));
    expect(value.eras[0].end).toBe('');
    expect(notes).toEqual([]);
  });
});

test('R20: a chapter goes from its first date to its last, also when that is an end', () => {
  const { value } = read(
    [
      { chapter: 'One', startDate: '102026-05-14' },
      { chapter: 'One', startDate: '102026-05-02', endDate: '102026-05-20' },
      { chapter: 'One', startDate: '102026-05-09', endDate: null },
      { chapter: null, startDate: '102026-01-01' },
    ],
    { chapters: ['', 'One'] },
  );
  expect(value.eras).toMatchObject([
    { name: 'One', start: 'May 2, 2027', end: 'May 20, 2027' },
  ]);
});

test('R8: a lane is the same one in any letter case', () => {
  const { value } = read([{ swimlane: 'IT' }, { swimlane: ' it' }]);
  expect(value.lanes).toHaveLength(1);
  const [{ id }] = value.lanes;
  expect(value.events.map(({ lane }) => lane)).toEqual([id, id]);
});

describe('AC-57: the words for what is left out', () => {
  const notesOf = (events, parts) => read(events, parts).notes;
  const era = (label, startDate, endDate) => ({ label, startDate, endDate });

  test('have the number and the titles', () => {
    expect(
      notesOf([
        {
          title: ' Paint ',
          tags: ['work'],
          location: { name: 'Utrecht', lat: null },
        },
        { title: 'Party', tags: ['work'], endDate: 'soon' },
        { title: 'Launch', description: 'x'.repeat(1001) },
        { title: '', startDate: null, endDate: null },
        { title: 'Rome', startDate: '099999-03-15' },
      ]),
    ).toEqual([
      'The detail is cut at 1,000 characters in 1 event: "Launch". All of it is still in Chronos.',
      'Left out, before the year 1: 1 event: "Rome".',
      'Left out, without a date: 1 event: an event without a title.',
      'Places are left out of 1 event: "Paint".',
      'Tags are left out of 2 events: "Paint" and "Party".',
      'An end that can\'t be read is left out of 1 event: "Party".',
    ]);
  });

  test('a link with more in it is still a link', () => {
    const description = '<a target="_blank" href="https://example.com">x</a>';
    expect(notesOf([{ description }])).toEqual([
      'Links to web pages are left out of 1 event: "Launch".',
    ]);
  });

  test('what belongs to the whole timeline is named too', () => {
    expect(
      notesOf([{}], { description: 'All about it', category: 'Work' }),
    ).toEqual([
      'The description of the whole timeline is left out.',
      'The category of the whole timeline is left out.',
    ]);
  });

  test('a date of an era before the year 1 is left empty, to be asked about', () => {
    const eras = [
      era('Rome', '099950-01-01', '102026-01-01'),
      era('Now', '102026-01-01', '102026-12-31'),
    ];
    const { value, notes } = read([{}], { colors: { eras } });
    expect(value.eras[0]).toMatchObject({ start: '', end: 'January 1, 2027' });
    expect(notes).toEqual([
      'A date before the year 1 is left out of 1 era: "Rome".',
    ]);
    const more = [...eras, era('Greece', '099500-01-01', '099900-01-01')];
    expect(notesOf([{}], { colors: { eras: more } })).toEqual([
      'A date before the year 1 is left out of 2 eras: "Rome" and "Greece".',
    ]);
  });

  test('chapters are named only when the timeline has eras of its own', () => {
    const eras = [era('Now', '102026-01-01', '102026-12-31')];
    const events = [{ chapter: 'One' }, { title: 'Party', chapter: null }];
    expect(notesOf(events, { colors: { eras }, chapters: ['One'] })).toEqual([
      'The chapters are left out, because the timeline has eras of its own.',
    ]);
    expect(notesOf(events, { chapters: ['One'] })).toEqual([]);
    expect(notesOf([{}], { colors: { eras } })).toEqual([]);
  });
});

test('R19: a timeline that does not fit says why, and where', () => {
  expect(read(Array.from({ length: 301 }, () => ({})))).toEqual({
    title: 'Office move',
    problem: 'There are 301 events. The limit is 300.',
  });
  expect(read([{}, { title: 'x'.repeat(121) }]).problem).toMatch(/^Event 2: /);
});
