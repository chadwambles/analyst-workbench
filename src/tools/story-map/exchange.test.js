import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { withRowNumbers } from '../../lib/sheet/random.js';
import { sheet } from './logic.js';
import { GYM, GYM_TEXT, SMALL, storyMap } from './testMap.js';

const csv = (...maps) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { maps, selectedId: null }));
// What is in a map, without the ids and the time, which an import makes new.
// What points to a row has its place instead.
const partsOf = (map) => {
  const { title, ...tables } = withRowNumbers(sheet, map);
  const withoutIds = Object.keys(sheet.tables).map((name) => [
    name,
    tables[name].map((row) => ({ ...row, id: '' })),
  ]);
  return { title, ...Object.fromEntries(withoutIds) };
};

const odd = storyMap(
  {
    activities: [
      ['=SUM(A1), "all"', '+3; or "more"'],
      ['Caf\u00e9 \u{1F680} | x', '-5'],
      '2',
      'Same',
      'Same',
    ],
    steps: [
      ['@home', 1, "'quoted"],
      ['Same', 4],
      ['Same', 5],
      ['x'.repeat(80), 3, 'y'.repeat(200)],
      ['1.10', 2],
    ],
    releases: ['1', '=1+1', 'Same', 'Same'],
    stories: [
      ['z'.repeat(200), 4, 1],
      ['- **Bold:** #1 `code` | x', 1, 2],
      ['Same', 2, 3],
      ['Same', 3, 4],
      ['007', 5, 1],
    ],
  },
  GYM.title,
);
const unfinished = storyMap(
  {
    activities: ['Book', ''],
    steps: ['Choose a time', ['', 2]],
    releases: ['', 'Summer'],
    stories: ['Take an open spot', ['Pay later', 2], ['Show it', 0, 2], ''],
  },
  'Unfinished',
);

describe('CSV', () => {
  test('AC-32: a row for each activity, step, release and story, and one for an empty map', () => {
    // An apostrophe keeps a spreadsheet from changing a text. If "1. Pay" needs
    // one is up to the shared code, so this looks past it.
    const lines = csv(
      GYM,
      storyMap({}, 'Empty'),
      storyMap({ activities: ['Book'] }, 'Open'),
    )
      .replace(/(^|,)'/gm, '$1')
      .split('\r\n');
    const gym = 'Book a class at the gym';
    expect(lines).toEqual([
      '\uFEFFmap,row,activity,leave it out because,step,part of activity,release,story,part of step,in release,missing,map number',
      `${gym},activity 1,Find a class,,,,,,,,,1`,
      `${gym},activity 2,Book it,,,,,,,,,1`,
      `${gym},activity 3,Pay,People pay at the desk for now,,,,,,,,1`,
      `${gym},step 1,,,See the class schedule,1. Find a class,,,,,,1`,
      `${gym},step 2,,,Choose a time,2. Book it,,,,,,1`,
      `${gym},step 3,,,Pay with a card,3. Pay,,,,,,1`,
      `${gym},release 1,,,,,First version,,,,,1`,
      `${gym},release 2,,,,,Summer,,,,,1`,
      `${gym},story 1,,,,,,See every class with its time,1. See the class schedule,1. First version,,1`,
      `${gym},story 2,,,,,,Show only yoga,1. See the class schedule,2. Summer,,1`,
      `${gym},story 3,,,,,,Take an open spot,2. Choose a time,1. First version,,1`,
      `${gym},story 4,,,,,,Pay in the app,3. Pay with a card,2. Summer,,1`,
      'Empty,,,,,,,,,,Add an activity,2',
      'Open,activity 1,Book,,,,,,,,Give every activity a step,3',
      '',
    ]);
  });

  test('AC-36: what goes out comes back, also with the same title', () => {
    const maps = [GYM, odd, unfinished, storyMap({}, 'Empty')];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...maps));
    expect(found.map(({ value }) => partsOf(value))).toEqual(maps.map(partsOf));
    expect(found[0].status).toBe('Ready');
    expect(found[2].status).toBe('Fill in every name');
    expect(found[3].status).toBe('Add an activity');
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  // The second row of each table is what the third one can point to.
  const withStory = (step, release) =>
    fromCsv(
      sheet,
      [
        'map,row,activity,step,part of activity,release,story,part of step,in release',
        'Gym,activity 1,Book,,,,,,',
        'Gym,activity 2,Pay,,,,,,',
        'Gym,step 1,,Choose a time,1,,,,',
        'Gym,step 2,,Pay with a card,pay,,,,',
        'Gym,release 1,,,,First version,,,',
        'Gym,release 2,,,,Summer,,,',
        `Gym,story 1,,,,,Pay in the app,${step},${release}`,
      ].join('\n'),
    ).found[0];

  test.each([
    ['the number', '2', '2'],
    ['the number and the name', '2. Pay with a card', '2. Summer'],
    ['the name', 'pay with a CARD', ' summer '],
    ['a number that does not fit the name', '1. Pay with a card', '1. Summer'],
  ])('R14: a story finds its step and release by %s', (_, step, release) => {
    const { value } = withStory(step, release);
    expect(value.stories[0]).toMatchObject({
      step: value.steps[1].id,
      release: value.releases[1].id,
    });
    expect(value.steps.map(({ activity }) => activity)).toEqual(
      value.activities.map(({ id }) => id),
    );
  });

  test.each([
    ['a step', 'Gone', '1', 'Gone'],
    ['a release', '1', '3', '3'],
  ])('R14: %s that is not in the map is named', (_, step, release, name) => {
    const { problem, value } = withStory(step, release);
    expect(problem).toMatch(/^Row 8: /);
    expect(problem).toContain(`"${name}"`);
    expect(value).toBeUndefined();
  });

  test('R14: "missing" is skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'MISSING,Activity,Map\nReady,Book,Gym\n',
    );
    expect(unused).toEqual([]);
    expect(found[0].status).toBe('Give every activity a step');
  });

  test.each([
    ['activity 1', 'activity', '"Activity"', 80],
    ['activity 1', 'leave it out because', '"Leave it out because"', 200],
    ['step 1', 'step', '"Step"', 80],
    ['step 1', 'leave it out because', '"Leave it out because"', 200],
    ['release 1', 'release', '"Release"', 80],
    ['story 1', 'story', '"Story"', 200],
  ])('%s: "%s" has a limit, and is never cut', (row, column, name, limit) => {
    const read = (length) =>
      fromCsv(sheet, `map,row,${column}\nGym,${row},${'x'.repeat(length)}\n`)
        .found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1)).toEqual({
      title: 'Gym',
      problem: `Row 2: ${name} is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test.each([
    ['activities', 'activity', 15],
    ['steps', 'step', 60],
    ['releases', 'release', 10],
    ['stories', 'story', 200],
  ])('no more %s than fit', (table, column, limit) => {
    const read = (number) =>
      fromCsv(sheet, `map,${column}\n${'Gym,Some\n'.repeat(number)}`).found[0];
    expect(read(limit).value[table]).toHaveLength(limit);
    expect(read(limit + 1)).toEqual({
      title: 'Gym',
      problem: `There are ${limit + 1} ${table}. The limit is ${limit}.`,
    });
  });
});

describe('Markdown', () => {
  test('AC-31, AC-37: is the layout of the spec, and comes back', () => {
    expect(toMarkdown(sheet, GYM)).toBe(GYM_TEXT);
    const { found } = fromText(sheet, GYM_TEXT);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(GYM));
  });

  test('an empty map says so, and comes back', () => {
    const text = toMarkdown(sheet, storyMap({}));
    expect(text).toBe('## Gym\n\nNo stories yet.\n');
    expect(fromText(sheet, text).found[0]).toMatchObject({
      title: 'Gym',
      status: 'Add an activity',
    });
  });

  test.each([
    ['odd text', odd],
    ['an unfinished map', unfinished],
  ])('%s comes back as it was', (_, map) => {
    const { found } = fromText(sheet, toMarkdown(sheet, map));
    expect(partsOf(found[0].value)).toEqual(partsOf(map));
  });

  test('AC-44: a note after the stories is named, and in no field', () => {
    const { found } = fromText(sheet, `${GYM_TEXT}\nAsk them on Monday.\n`);
    expect(found).toEqual([
      {
        title: GYM.title,
        problem: 'This is not part of a map: "Ask them on Monday."',
      },
    ]);
  });
});

describe('R12: adding several at once', () => {
  const map = storyMap(SMALL);
  const add = (table, text) => {
    let count = 0;
    return addSeveral(sheet, map, table, text, () => `new${(count += 1)}`);
  };

  test.each([
    [
      'activities',
      '- Cancel\n* Change it\tCall us for now\n',
      [
        { id: 'new1', text: 'Cancel', keep: '' },
        { id: 'new2', text: 'Change it', keep: 'Call us for now' },
      ],
    ],
    [
      'steps',
      'Get a receipt\t2\tThey get one by email\nPick a class\tBook\n',
      [
        {
          id: 'new1',
          text: 'Get a receipt',
          activity: 'a2',
          keep: 'They get one by email',
        },
        { id: 'new2', text: 'Pick a class', activity: 'a1', keep: '' },
      ],
    ],
    [
      'releases',
      '1. Autumn\n2. Later\n',
      [
        { id: 'new1', text: 'Autumn' },
        { id: 'new2', text: 'Later' },
      ],
    ],
    [
      'stories',
      'Pay later\t2. Pay with a card\tSummer\nShow the price\n',
      [
        { id: 'new1', text: 'Pay later', step: 's2', release: 'r2' },
        { id: 'new2', text: 'Show the price', step: '', release: '' },
      ],
    ],
  ])('AC-8: %s, in the order of the columns', (table, text, rows) => {
    const { item } = add(table, text);
    expect(item[table]).toEqual([...map[table], ...rows]);
  });

  test('the headings of the columns are left out, and the message says so', () => {
    const { item, message } = add(
      'stories',
      'Story\tStep\tRelease\nPay later\t2\t1\n',
    );
    expect(item.stories.slice(2)).toEqual([
      { id: 'new1', text: 'Pay later', step: 's2', release: 'r1' },
    ]);
    expect(message).toBe(
      'Added 1 story. The line with the headings was left out.',
    );
  });

  test.each([
    ['a step that is not there', 'Pay later\t2\t1\nMore\tGone\t1', /"Gone"/],
    ['AC-9: a text that is too long', `Good\n${'x'.repeat(201)}`, /200/],
  ])('%s is named, and nothing is added', (_, text, words) => {
    const { problem, item } = add('stories', text);
    expect(problem).toMatch(/^Line 2: .* Nothing was added\.$/);
    expect(problem).toMatch(words);
    expect(item).toBeUndefined();
  });

  test('AC-10: what does not fit is refused as a whole', () => {
    // 2 are there, so 198 fit.
    expect(add('stories', 'More\n'.repeat(198)).item.stories).toHaveLength(200);
    expect(add('stories', 'More\n'.repeat(199))).toEqual({
      problem:
        'That would make 201 stories. The limit is 200. Nothing was added.',
    });
  });
});
