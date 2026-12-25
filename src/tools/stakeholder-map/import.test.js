import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { csvRows, toMarkdown } from './exports.js';
import { mapsFromCsv, mapsFromText, readRows, REQUIRED } from './import.js';
import {
  createMap,
  CSV_COLUMNS,
  LIMITS,
  newPerson,
  PEOPLE_LIMIT,
  REASON_LIMIT,
  STATUS,
  TITLE_LIMIT,
} from './logic.js';
import { GROUPS } from './values.js';

const skill = readFileSync(
  new URL('./SKILL.md', import.meta.url),
  'utf8',
).replaceAll('\r\n', '\n');

const HEADER = CSV_COLUMNS.map(({ label }) => label).join(',');
const mapOf = (people, parts) => ({
  ...createMap('', ''),
  title: 'New rota',
  people: people.map((person, index) => newPerson(`person-${index}`, person)),
  ...parts,
});
const values = ({ found }) => found.map(({ value }) => value);
const problems = ({ found }) => found.map(({ problem }) => problem);

// Text that has gone wrong in a CSV or in Markdown before.
const AWKWARD = [
  'a, "b"',
  '=1+1',
  "'quoted",
  "''=2",
  'mar2',
  'DEC-1',
  '1.10',
  'true',
  '2026-01-31',
  'a | b',
  '**bold** _x_ `code` <b>',
  'back\\slash\\',
  'Test: big. Found: so',
  'test: big',
  'Belief: they. Result: Held up.',
  'Why nobody to keep informed: x',
  'ends with a period.',
  'three dots...',
  'a question?',
  'two  spaces',
  '- a dash',
  '1. one',
  '# hash',
  'It\\.',
  '(no name yet) almost',
  'influence\\: x',
  'No people yet.',
  '100%',
];

const FULL = [
  mapOf(
    AWKWARD.map((text) => ({
      name: text,
      influence: 'high',
      interest: 'low',
      belief: text,
      test: text,
      result: 'unclear',
      found: text,
    })),
  ),
  mapOf(
    [
      { name: 'A', influence: 'low', interest: 'high' },
      { name: '' },
      { name: 'B', result: 'held' },
      { name: 'C', interest: 'low', found: 'x', result: 'wrong' },
    ],
    { nobodyReason: 'The team: only them. Really.' },
  ),
  mapOf([], { nobodyReason: 'Test: x' }),
  mapOf([]),
];

describe('A CSV file', () => {
  const roundTrip = (maps) =>
    mapsFromCsv(toCsv(CSV_COLUMNS, csvRows({ maps })));

  test('from this tool comes back with nothing lost', () => {
    expect(values(roundTrip(FULL))).toEqual(FULL);
  });

  test('keeps line breaks, and two maps with the same words', () => {
    const map = mapOf([{ name: 'one\ntwo', belief: 'x\ny' }]);
    expect(values(roundTrip([map, map]))).toEqual([map, map]);
  });

  test('keeps an empty person, and a map with none', () => {
    const some = [
      mapOf([{ name: 'A' }, {}, { name: 'B' }]),
      mapOf([]),
      mapOf([{}]),
    ];
    expect(values(roundTrip(some))).toEqual(some);
  });

  test('can have its columns in any order, from Excel', () => {
    const { found, unused } = mapsFromCsv(
      'Result;Interest;PERSON;Map;Owner;Influence;Found\nheld up;LOW;A;Rota;Me;high;x\n;;B;Rota;;;\n',
    );
    expect(unused).toEqual(['Owner']);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({
      title: 'Rota',
      detail: '2 people.',
      status: 'Place every person',
      ready: false,
    });
    expect(found[0].value.people).toMatchObject([
      {
        name: 'A',
        influence: 'high',
        interest: 'low',
        result: 'held',
        found: 'x',
      },
      { name: 'B', influence: '', interest: '', result: '' },
    ]);
  });

  test('says why it cannot be used', () => {
    expect(REQUIRED).toEqual(['map', 'person']);
    expect(readRows('map,influence\nx,High\n').problem).toBe(
      'The file has no "person" column. Nothing was added.',
    );
    expect(readRows(HEADER).problem).toContain('no maps');
  });

  const row = (cells) => {
    const names = Object.keys(cells).join(',');
    return problems(
      mapsFromCsv(`${names}\n${Object.values(cells).join(',')}\n`),
    )[0];
  };
  const good = { map: 'Rota', person: 'A' };

  test.each([
    [
      { ...good, interest: 'Medium' },
      'Row 2: "Medium" is not an interest. It can be High or Low.',
    ],
    [
      { ...good, result: 'Yes' },
      'Row 2: "Yes" is not a result. It can be Not tested yet, Held up, Was wrong or Can\'t tell yet.',
    ],
    [
      { ...good, map: 'x'.repeat(81) },
      'The title is 81 characters. The limit is 80.',
    ],
    [
      { ...good, person: 'x'.repeat(121) },
      `The name of "${'x'.repeat(60)}..." is 121 characters. The limit is 120.`,
    ],
    [
      { ...good, person: '', belief: 'x'.repeat(241) },
      'The belief of row 2 is 241 characters. The limit is 240.',
    ],
    [
      { ...good, found: 'x'.repeat(241) },
      'What was found of "A" is 241 characters. The limit is 240.',
    ],
    [
      { ...good, 'why nobody to keep informed': 'x'.repeat(241) },
      '"Why nobody to keep informed" is 241 characters. The limit is 240.',
    ],
    [
      { ...good, belief: 'a,b' },
      'Row 2 has text after its last column. Put quotes around a text with a comma in it.',
    ],
  ])('leaves out %j', (cells, problem) => {
    expect(row(cells)).toBe(problem);
  });

  test('leaves out more than 200 people, and rows that disagree', () => {
    expect(
      problems(mapsFromCsv(`map,person\n${'Rota,A\n'.repeat(201)}`)),
    ).toEqual(['It has 201 people. The limit is 200.']);
    expect(
      problems(
        mapsFromCsv(
          'map number,map,person,why nobody to keep informed\n1,A,x,\n1,B,y,\n2,C,x,a\n2,,y,b\n3,D,x,a\n3,,y,\n',
        ),
      ),
    ).toEqual([
      'Rows 2 and 3 have the same map number, but "map" is different.',
      'Rows 4 and 5 have the same map number, but "why nobody to keep informed" is different.',
      undefined,
    ]);
  });
});

describe('Pasted text', () => {
  test('from "Copy as Markdown" comes back', () => {
    expect(values(mapsFromText(FULL.map(toMarkdown).join('\n')))).toEqual(FULL);
  });

  test.each(AWKWARD)('a title such as %s comes back', (title) => {
    const map = mapOf([], { title });
    expect(values(mapsFromText(toMarkdown(map)))).toEqual([map]);
  });

  test.each(AWKWARD)('a reason such as %s comes back', (nobodyReason) => {
    const map = mapOf([{ name: 'A' }], { nobodyReason });
    expect(values(mapsFromText(toMarkdown(map)))).toEqual([map]);
  });

  const lines = (...points) =>
    mapsFromText(
      `## Rota\n\n${points.map((point) => `- ${point}`).join('\n')}`,
    );

  test('can be written the ways an agent does', () => {
    const { found } = mapsFromText(
      'Here you go:\n```\n## Rota\n**Why nobody to keep informed:** Only the team\n\n* **Night shift**: **Influence:** high. **Interest:** Low. **Belief:** They said: often. Really. **Test:** Ask.\n\n| **Group** | **Person** |\n|---|---|\n| Monitor | Night shift |\n```\nAnything else?',
    );
    expect(found[0].value).toMatchObject({
      nobodyReason: 'Only the team',
      people: [
        {
          name: 'Night shift',
          influence: 'high',
          interest: 'low',
          belief: 'They said: often. Really',
          test: 'Ask',
          result: '',
        },
      ],
    });
  });

  test.each([
    ['Night shift', 'This is not a person in the right form: "Night shift"'],
    [
      '**A.** Influence: Medium.',
      '"A": "Medium" is not an influence. It can be High or Low.',
    ],
    [
      '**A.** Test: x. Test: y.',
      '"Test:" appears more than once. Put a backslash before the colon of one that is part of the text: "Test: x. Test: y."',
    ],
    [
      '**A.** They worry. Influence: Low.',
      '"A" has text before "Influence:" or another label: "They worry. Influence: Low."',
    ],
  ])('says why %j is left out', (point, problem) => {
    expect(problems(lines(point))).toEqual([problem]);
  });

  test('a heading with nothing under it is not a map', () => {
    const { found } = mapsFromText('# My work\n\n## Rota\n- **A.**');
    expect(found.map(({ problem, detail }) => problem ?? detail)).toEqual([
      'There is nothing to import under this heading.',
      '1 person.',
    ]);
  });

  test.each([
    ['These are first guesses.', 'These are first guesses.'],
    ['1. **B.** Influence: Low.', '1. **B.** Influence: Low.'],
    ['| Name | Notes |\n|---|---|', '| Name | Notes |'],
  ])('text that is not a person is named, not read: %j', (note, words) => {
    for (const reason of ['', 'Why nobody to keep informed: x.\n\n']) {
      const [problem] = problems(
        mapsFromText(`## A\n${reason}- **A.** Influence: Low.\n\n${note}`),
      );
      expect(problem).toContain(`This is not part of a map: "${words}`);
    }
  });

  test.each([
    '1. **Head of reception.** Influence: High. Interest: High.',
    '**Head of reception.**',
    'Head of reception. Influence: High.',
  ])(
    'a person right after the reason is not read as the reason: %s',
    (line) => {
      const [problem] = problems(
        mapsFromText(`## A\nWhy nobody to keep informed: Only us.\n${line}`),
      );
      expect(problem).toContain('Put an empty line after the reason');
    },
  );

  test('only the table of the groups is skipped', () => {
    const table = (heads) =>
      mapsFromText(
        `## A\n- **B.** Influence: Low.\n\n${heads}\n|---|---|\n| x | B |`,
      );
    for (const heads of [
      '| Group | Person |',
      '| **Group** | **Person** | **What to do** |',
    ]) {
      expect(table(heads).found[0].problem).toBeUndefined();
    }
    expect(problems(table('| Group | Person | Notes |'))[0]).toContain(
      'This is not part of a map: "| Group | Person | Notes |',
    );
  });

  test('text without a heading is not read', () => {
    expect(mapsFromText('Night shift').problem).toContain(
      'No maps were found.',
    );
  });
});

test('the example in SKILL.md is ready, with no errors', () => {
  const { found } = mapsFromText(skill);
  expect(found).toMatchObject([
    {
      title: 'Self-service desks at the library',
      detail: '4 people.',
      status: 'Ready',
    },
  ]);
  // It is written the way "Copy as Markdown" writes it, with its groups.
  expect(skill).toContain(toMarkdown(found[0].value));
});

test('what SKILL.md says about marks, limits and words is what import does', () => {
  const [belief] = skill.match(/(?<=`)Belief: [^`]*(?=`)/);
  const [finding] = skill.match(/(?<=`)Found: [^`]*(?=`)/);
  const [reason] = skill.match(/(?<=`)Why nobody [^`]*(?=`)/);
  const { found } = mapsFromText(
    `## A\n${reason}\n\n- **(no name yet).** ${belief}\n- **B.** ${finding}`,
  );
  expect(found[0].value).toMatchObject({
    nobodyReason: 'Only the team that asked for it will notice',
    people: [
      { name: '', belief: 'They will say test: later' },
      { name: 'B', found: 'The contract is with Smith Inc.' },
    ],
  });
  for (const limit of [
    TITLE_LIMIT,
    REASON_LIMIT,
    PEOPLE_LIMIT,
    ...Object.values(LIMITS),
  ]) {
    expect(skill).toMatch(new RegExp(`\\b${limit}\\b`));
  }
  for (const status of Object.values(STATUS)) {
    expect(skill).toMatch(new RegExp(`- ${status}( \\(|\\n)`));
  }
  for (const { words, influence, interest } of GROUPS) {
    expect(skill.toLowerCase()).toContain(
      `| ${words.toLowerCase()} | ${influence} | ${interest} |`,
    );
  }
});

describe('The rows of a CSV file', () => {
  const read = (...rows) => mapsFromCsv(rows.join('\n'));

  test('a file without either column names both', () => {
    expect(read('influence', 'High')).toEqual({
      problem: 'The file has no "map" or "person" column. Nothing was added.',
    });
  });

  test('without a number, neighbors with the same title are one map', () => {
    const { found } = read('map,person', 'A,x', 'A,y', 'B,x', 'A,z');
    expect(found.map(({ title, detail }) => [title, detail])).toEqual([
      ['A', '2 people.'],
      ['B', '1 person.'],
      ['A', '1 person.'],
    ]);
  });

  test('two reasons in one map are a problem, also without a number', () => {
    const names = 'map,person,why nobody to keep informed';
    expect(problems(read(names, 'A,x,one', 'A,y,two'))).toEqual([
      'Rows 2 and 3 have the same title, but "why nobody to keep informed" is different.',
    ]);
    expect(problems(read(names, 'A,x, one', 'A,y,one '))).toEqual([undefined]);
  });

  test('a title is one line, and "(no name yet)" is no name', () => {
    const { found } = read(
      'map,person,belief',
      '" New  \n  rota ", (No name yet) ,x',
      '"Old\nrota",A,x',
    );
    expect(found.map(({ title }) => title)).toEqual(['New rota', 'Old rota']);
    expect(found[0].value.people).toMatchObject([{ name: '', belief: 'x' }]);
  });

  test('200 people can be used', () => {
    const { found } = read('map,person', ...Array(200).fill('A,x'));
    expect(found[0].detail).toBe('200 people.');
  });

  test('says when one is ready', () => {
    const names = 'map,person,influence,interest';
    const { found } = read(names, 'A,x,low,high', 'A,y,low,low');
    expect(found[0]).toMatchObject({ status: 'Ready', ready: true });
  });

  test('a name of 60 characters is not cut in a message', () => {
    const name = 'x'.repeat(60);
    const line = `A,${name},${'y'.repeat(241)}`;
    expect(problems(read('map,person,belief', line))).toEqual([
      `The belief of "${name}" is 241 characters. The limit is 240.`,
    ]);
  });
});

describe('Lines of pasted text', () => {
  const read = (...rows) => mapsFromText(['## A', ...rows].join('\n'));
  const first = (line) => read(line).found[0].value.people[0];

  // Read inside the test, so that each one is about the reading itself.
  test.each([
    [
      '- **(no name yet).** Influence: Medium.',
      'A person without a name: "Medium" is not an influence. It can be High or Low.',
    ],
    [
      `- **(no name yet).** Belief: ${'x'.repeat(241)}.`,
      'The belief of a person without a name is 241 characters. The limit is 240.',
    ],
    [
      '- **A.** Test: x. Test: y.',
      '"Test:" appears more than once. Put a backslash before the colon of one that is part of the text: "Test: x. Test: y."',
    ],
    [
      '- **A.** They worry. Influence: Low.',
      '"A" has text before "Influence:" or another label: "They worry. Influence: Low."',
    ],
    [
      'Why nobody to keep informed: Only us.\nTest: x. Test: y.',
      'Put an empty line after the reason, and a dash before each person: "Only us. Test: x. Test: y."',
    ],
  ])('%s is left out with the reason', (line, problem) => {
    expect(problems(read(line))).toEqual([problem]);
  });

  test('labels can be in small letters at the start of a sentence', () => {
    expect(first('- **A.** influence: low.  interest: high')).toMatchObject({
      influence: 'low',
      interest: 'high',
    });
    expect(first('- **A.** Belief: The big test: later.')).toMatchObject({
      belief: 'The big test: later',
      test: '',
    });
  });

  test.each(['back\\. More', 'a.. b', '(no name yet)'])(
    'the name and belief "%s" come back',
    (text) => {
      const map = mapOf([{ name: text, belief: text }]);
      expect(values(mapsFromText(toMarkdown(map)))).toEqual([map]);
    },
  );

  test('nothing is said to be left out when all of it was read', () => {
    expect(read('- **A.**').leftOut).toBe(false);
  });

  test('the table of the groups can be written close together, or apart', () => {
    for (const heads of ['|Group|Person|', '  |  **Group**  |  Person  |']) {
      const result = read('- **A.** Influence: Low.', heads, '|---|---|');
      expect(problems(result)).toEqual([undefined]);
      expect(result.found[0].value.people).toMatchObject([
        { name: 'A', influence: 'low' },
      ]);
    }
  });

  test('a line that goes on can have a | in it', () => {
    const line = '- **A.** Belief: one';
    expect(first(`${line}\ntwo | three`).belief).toBe('one two | three');
    expect(first(`${line}\ntwo|three`).belief).toBe('one two|three');
  });

  test('every kind of line ending can be read', () => {
    const text = toMarkdown(FULL[1]);
    for (const ending of ['\r', '\r\n']) {
      expect(values(mapsFromText(text.replaceAll('\n', ending)))).toEqual([
        FULL[1],
      ]);
    }
  });
});
