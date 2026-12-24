import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { csvRows, toMarkdown } from './exports.js';
import { END, NEXT } from './flow.js';
import { mapsFromCsv, mapsFromText, readRows, REQUIRED } from './import.js';
import {
  createMap,
  CSV_COLUMNS,
  LIMITS,
  newStep,
  REASON_LIMIT,
  STATUS,
  STEP_LIMIT,
  TITLE_LIMIT,
} from './logic.js';

const skill = readFileSync(
  new URL('./SKILL.md', import.meta.url),
  'utf8',
).replaceAll('\r\n', '\n');

const HEADER = CSV_COLUMNS.map(({ label }) => label).join(',');
const mapOf = (steps, parts) => ({
  ...createMap('', ''),
  title: 'New order',
  steps: steps.map((step, index) => newStep(`step-${index}`, step)),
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
  'Who: big. Next: so',
  'who: big',
  'If yes: they. If no: The end.',
  'Why nothing can go wrong: x',
  '(not chosen yet)',
  'ends with a star*',
  'the last word is bold **x**',
  'ends with a period.',
  'three dots...',
  'a question?',
  'two  spaces',
  '- a dash',
  '1. one',
  '# hash',
  'It\\.',
  '(no name yet) almost',
  'next\\: x',
  'No steps yet.',
  '100%',
];

const FULL = [
  mapOf(
    AWKWARD.map((text, index) => ({
      name: text,
      who: text,
      next: [NEXT, END, '', `step-${(index + 5) % AWKWARD.length}`][index % 4],
      ifNo: ['', `step-${(index + 9) % AWKWARD.length}`, END, NEXT][index % 4],
    })),
  ),
  mapOf([{ name: 'A' }, { name: '' }, { name: 'B', next: '' }, { name: 'B' }], {
    noQuestionReason: 'Who: only them. Really.',
  }),
  mapOf([{}, { who: 'Sales' }]),
  mapOf([], { noQuestionReason: 'Next: x' }),
  mapOf([]),
];

describe('A CSV file', () => {
  const roundTrip = (maps) =>
    mapsFromCsv(toCsv(CSV_COLUMNS, csvRows({ maps })));

  test('from this tool comes back with nothing lost', () => {
    expect(values(roundTrip(FULL))).toEqual(FULL);
  });

  test('keeps line breaks, and two maps with the same words', () => {
    const map = mapOf([{ name: 'one\ntwo', who: 'x\ny' }]);
    expect(values(roundTrip([map, map]))).toEqual([map, map]);
  });

  test('with only map and step, each step goes to the next one', () => {
    const { found, unused } = mapsFromCsv(
      'STEP;Map;Owner\nA;Orders;Me\nB?;Orders;\nC;Other;\n',
    );
    expect(unused).toEqual(['Owner']);
    expect(found.map(({ title, detail }) => [title, detail])).toEqual([
      ['Orders', '2 steps.'],
      ['Other', '1 step.'],
    ]);
    expect(found[0].value.steps).toEqual([
      newStep('step-0', { name: 'A' }),
      newStep('step-1', { name: 'B?' }),
    ]);
  });

  test('a number is a step number, or without those a place', () => {
    const nexts = (text) =>
      mapsFromCsv(text).found[0].value.steps.map(({ next }) => next);
    expect(
      nexts(
        'map,step number,step,next\nx,10,A,30\nx,20,B,Step 10\nx,30,C,THE END\n',
      ),
    ).toEqual(['step-2', 'step-0', END]);
    expect(nexts('map,step,next\nx,A,3\nx,B,\nx,C,step 1\n')).toEqual([
      'step-2',
      NEXT,
      'step-0',
    ]);
  });

  test('says why it cannot be used', () => {
    expect(REQUIRED).toEqual(['map', 'step']);
    expect(readRows('map,next\nx,The end\n').problem).toBe(
      'The file has no "step" column. Nothing was added.',
    );
    expect(readRows(HEADER).problem).toContain('no maps');
  });

  test.each([
    [
      'map,step,next\nx,A,Later\n',
      'Row 2: "Later" is not somewhere to go. It can be "The next step", "The end" or the number of a step, such as 4.',
    ],
    ['map,step,if no\nx,A?,\nx,B,7\n', 'Row 3: There is no step 7 to go to.'],
    ['map,step,next\nx,A,\nx,B,2\n', 'Row 3: It goes to itself.'],
    [
      'map,step number,step,next\nx,1,A,2\nx,2,B,\nx,2,C,\n',
      'Row 2: It goes to step 2, but 2 have that number.',
    ],
    [
      'map,step number,step\nx,1,A\nx,,B\n',
      'Row 3 has no step number, and other steps of this map do.',
    ],
    [
      'map,step number,step\nx,1,A\nx,two,B\n',
      'Row 3: "two" is not a step number, such as 4.',
    ],
    [
      `map,step\n${'x'.repeat(81)},A\n`,
      'The title is 81 characters. The most is 80.',
    ],
    [
      `map,step\nx,${'A'.repeat(121)}\n`,
      'Row 2: The step is 121 characters. The most is 120.',
    ],
    [
      `map,step,who does it\nx,A,${'A'.repeat(61)}\n`,
      'Row 2: "Who does it" is 61 characters. The most is 60.',
    ],
    [
      `map,step,why nothing can go wrong\nx,A,${'A'.repeat(241)}\n`,
      '"Why nothing can go wrong" is 241 characters. The most is 240.',
    ],
    [
      'map,step\nx,a,b\n',
      'Row 2 has text after its last column. Put quotes around a text with a comma in it.',
    ],
    [`map,step\n${'x,A\n'.repeat(61)}`, 'It has 61 steps. The most is 60.'],
    [
      'map number,map,step\n1,A,x\n1,B,y\n',
      'Rows 2 and 3 have the same map number, but "map" is different.',
    ],
    [
      'map,step,why nothing can go wrong\nA,x,one\nA,y,two\n',
      'Rows 2 and 3 have the same title, but "why nothing can go wrong" is different.',
    ],
  ])('leaves out a map with a problem: %j', (text, problem) => {
    expect(problems(mapsFromCsv(text))).toEqual([problem]);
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

  test.each(AWKWARD)('a reason such as %s comes back', (noQuestionReason) => {
    const map = mapOf([{ name: 'A' }], { noQuestionReason });
    expect(values(mapsFromText(toMarkdown(map)))).toEqual([map]);
  });

  test('can be written the ways an agent does', () => {
    const { found } = mapsFromText(
      'Here you go:\n```\n## Orders\n**Why nothing can go wrong:** A machine does it\n1. **Paid?** **Who:** Sales **If yes:** step 3. **If no:** the end\n2) **Ask**: Who: Sales, Next: 1\n3. **Send it**\n```\nAnything else?',
    );
    expect(found[0].value).toMatchObject({
      noQuestionReason: 'A machine does it',
      steps: [
        { name: 'Paid?', who: 'Sales', next: 'step-2', ifNo: END },
        { name: 'Ask', who: 'Sales', next: 'step-0', ifNo: '' },
        { name: 'Send it', next: NEXT },
      ],
    });
  });

  const lines = (...all) => mapsFromText(`## Orders\n\n${all.join('\n')}`);

  test.each([
    [['1. Pay'], 'This is not a step in the right form: "1. Pay"'],
    [
      ['1. **A.**', '2. **B.**', '4. **C.**'],
      'The steps have to be numbered 1, 2, 3 and on. Step 4 is where step 3 should be.',
    ],
    [
      ['1. **A.** Who: x. Who: y.'],
      'Step 1: "Who:" is there more than once. Put a backslash before the colon of one that is part of the text: "Who: x. Who: y."',
    ],
    [
      ['1. **A.** Next: The end. If yes: The end.'],
      'Step 1: "Next:" and "If yes:" say the same, so there can only be one of them: "Next: The end. If yes: The end."',
    ],
    [
      ['1. **A.** Who: Sales, next: Step 3.'],
      'Step 1: "next:" is in the middle of a sentence. Put a period before it if it is a label, or a backslash before its colon if it is part of the text: "Who: Sales, next: Step 3."',
    ],
    [
      ['1. **Pay**, who: **Sales**'],
      'This is not a step in the right form: "1. **Pay**, who: **Sales**"',
    ],
    [
      ['1. **A.** They pay. Who: x.'],
      'Step 1 has text before "Who:" or another label: "They pay. Who: x."',
    ],
    [
      ['1. **A.** Next: Later.'],
      'Step 1: "Later" is not somewhere to go. It can be "The next step", "The end" or the number of a step, such as 4.',
    ],
    [['1. **A.** Next: Step 9.'], 'Step 1: There is no step 9 to go to.'],
  ])('says why %j is left out', (all, problem) => {
    expect(problems(lines(...all))).toEqual([problem]);
  });

  test('a heading with nothing under it is not a map', () => {
    const { found } = mapsFromText('# My work\n\n## Orders\n1. **A.**');
    expect(found.map(({ problem, detail }) => problem ?? detail)).toEqual([
      'There is nothing to import under this heading.',
      '1 step.',
    ]);
  });

  test.each([
    'These are first guesses.',
    '- **B.** Who: Sales.',
    '   - Who: Sales.',
    '| Name | Notes |',
  ])('text that is not a step is named, not read: %j', (note) => {
    for (const reason of ['', 'Why nothing can go wrong: x.']) {
      for (const space of ['', '\n']) {
        const [problem] = problems(
          lines(reason, '1. **A.** Who: Sales', `${space}${note}`),
        );
        expect(problem).toBe(`This is not part of a map: "${note.trim()}"`);
      }
    }
    const [problem] = problems(lines('Why nothing can go wrong: x.', note));
    expect(problem).toContain('This is not part of a map');
  });

  test('text without a heading is not read', () => {
    expect(mapsFromText('1. **A.**').problem).toContain('No maps were found.');
  });
});

test('the example in SKILL.md is ready, with no errors', () => {
  const { found } = mapsFromText(skill);
  expect(found).toMatchObject([
    { title: 'Repairing a bike', detail: '7 steps.', status: 'Ready' },
  ]);
  // It is written the way "Copy as Markdown" writes it.
  expect(skill).toContain(toMarkdown(found[0].value));
});

test('what SKILL.md says about marks, limits and words is what import does', () => {
  const pick = (start) =>
    skill.match(new RegExp(`(?<=\`)${start}[^\`]*(?=\`)`))[0];
  const { found } = mapsFromText(
    `## A
${pick('Why nothing')}

1. ${pick('\\*\\*Fill')} ${pick('Who:')} ${pick('Next:')}
2. **Paid?** ${pick('If yes:')}
3. ${pick('\\*\\*\\(no')} Who: Sales.`,
  );
  expect(found[0].value).toMatchObject({
    noQuestionReason: 'A machine does every step, and stops by itself',
    steps: [
      { name: 'Fill in the field Next: of kin', who: 'Smith Inc.', next: '' },
      { name: 'Paid?', next: '', ifNo: '' },
      { name: '', who: 'Sales' },
    ],
  });
  for (const limit of [
    TITLE_LIMIT,
    REASON_LIMIT,
    STEP_LIMIT,
    ...Object.values(LIMITS),
  ]) {
    expect(skill).toMatch(new RegExp(`\\b${limit}\\b`));
  }
  for (const status of Object.values(STATUS)) {
    expect(skill).toMatch(new RegExp(`- ${status}( \\(|\\n)`));
  }
});
