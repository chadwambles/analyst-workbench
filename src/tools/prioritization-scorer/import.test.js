import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { csvRows, toMarkdown } from './exports.js';
import {
  rankingsFromCsv,
  rankingsFromText,
  readRows,
  REQUIRED,
} from './import.js';
import {
  createRanking,
  CSV_COLUMNS,
  LIMITS,
  MUST_REASON_LIMIT,
  newOption,
  OPTION_LIMIT,
  REACH_UNIT_LIMIT,
  STATUS,
  TITLE_LIMIT,
} from './logic.js';

const skill = readFileSync(
  new URL('./SKILL.md', import.meta.url),
  'utf8',
).replaceAll('\r\n', '\n');

const HEADER = CSV_COLUMNS.map(({ label }) => label).join(',');
const rankingOf = (method, options, parts) => ({
  ...createRanking('', '', method),
  title: 'Ideas',
  options: options.map((option, index) => newOption(`option-${index}`, option)),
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
  'Effort: big. Why: so',
  'effort: big',
  'Method: RICE. Job size: 3.',
  'Why more than 60%: x',
  'ends with a period.',
  'three dots...',
  'a question?',
  'two  spaces',
  '- a dash',
  '1. one',
  '# hash',
  'It\\.',
  '(no name yet) almost',
  'reach\\: x',
  '100%',
];

const FULL = [
  rankingOf(
    'rice',
    AWKWARD.map((text) => ({
      name: text,
      reach: '1.5',
      impact: '0.25',
      confidence: '80',
      effort: '3',
      why: text,
    })),
    { reachUnit: 'customers: per 1/4.' },
  ),
  rankingOf('wsjf', [
    { name: 'A', value: '1', urgency: '20', risk: '13', size: '5' },
    { name: '' },
    { name: 'B' },
  ]),
  rankingOf(
    'moscow',
    [
      { name: 'A', group: 'must', work: '9', why: 'x' },
      { name: 'B', group: 'wont', work: 'lots' },
      { name: 'C', group: 'could', work: '1' },
    ],
    { mustReason: 'The law. Really.' },
  ),
];

describe('A CSV file', () => {
  const roundTrip = (rankings) =>
    rankingsFromCsv(toCsv(CSV_COLUMNS, csvRows({ rankings })));

  test('from this tool comes back with nothing lost', () => {
    expect(values(roundTrip(FULL))).toEqual(FULL);
  });

  test('keeps the scores of all three methods, and line breaks', () => {
    const all = rankingOf(
      'wsjf',
      [
        {
          name: 'one\ntwo',
          reach: '1,000',
          impact: '3',
          confidence: '100',
          effort: '1/2',
          value: '1',
          urgency: '2',
          risk: '3',
          size: '5',
          group: 'wont',
          work: '-1',
          why: 'x\ny',
        },
      ],
      { reachUnit: 'a', mustReason: 'b' },
    );
    expect(values(roundTrip([all, all]))).toEqual([all, all]);
  });

  test('keeps an empty option, and a ranking with none', () => {
    const some = [
      rankingOf('rice', [{ name: 'A' }, {}, { name: 'B' }]),
      rankingOf('rice', []),
      rankingOf('moscow', [{}]),
    ];
    expect(values(roundTrip(some))).toEqual(some);
  });

  test('can have its columns in any order, from Excel', () => {
    const { found, unused } = rankingsFromCsv(
      'Why;Confidence;OPTION;Method;Ranking;Owner;Impact\nx;80%;A;rice;Ideas;Me;0,5\ny;0,5;B;;Ideas;;High\n',
    );
    expect(unused).toEqual(['Owner']);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({
      title: 'Ideas',
      detail: 'RICE. 2 options.',
      status: 'Score every option',
      ready: false,
    });
    expect(found[0].value.options).toMatchObject([
      { name: 'A', impact: '0.5', confidence: '80', why: 'x' },
      { name: 'B', impact: '2', confidence: '50', why: 'y' },
    ]);
  });

  test('says why it cannot be used', () => {
    expect(REQUIRED).toEqual(['ranking', 'method', 'option']);
    expect(readRows('ranking,option\nx,y\n').problem).toBe(
      'The file has no "method" column. Nothing was added.',
    );
    expect(readRows(HEADER).problem).toContain('no rankings');
  });

  const row = (cells) => {
    const names = Object.keys(cells).join(',');
    return problems(
      rankingsFromCsv(`${names}\n${Object.values(cells).join(',')}\n`),
    )[0];
  };
  const good = { ranking: 'Ideas', method: 'WSJF', option: 'A' };

  test.each([
    [
      { ...good, method: 'ICE' },
      'Row 2 has the method "ICE". It can be RICE, WSJF or MoSCoW.',
    ],
    [
      { ...good, 'job size': 4 },
      'Row 2: "4" is not a job size. It can be 1, 2, 3, 5, 8, 13 or 20.',
    ],
    [
      { ...good, group: 'Maybe' },
      'Row 2: "Maybe" is not a group. It can be Must, Should, Could or Won\'t this time.',
    ],
    [
      { ...good, ranking: 'x'.repeat(81) },
      'The title is 81 characters. The limit is 80.',
    ],
    [
      { ...good, option: 'x'.repeat(121) },
      `The name of "${'x'.repeat(60)}..." is 121 characters. The limit is 120.`,
    ],
    [
      { ...good, option: '', 'moscow effort': '1'.repeat(21) },
      'The effort of row 2 is 21 characters. The limit is 20.',
    ],
    [
      { ...good, 'reach counts': 'x'.repeat(61) },
      '"Reach counts" is 61 characters. The limit is 60.',
    ],
    [
      { ...good, why: 'a,b' },
      'Row 2 has text after its last column. Put quotes around a text with a comma in it.',
    ],
  ])('leaves out %j', (cells, problem) => {
    expect(row(cells)).toBe(problem);
  });

  test('a comma without quotes is named, wherever it is', () => {
    const { found } = rankingsFromCsv(
      'ranking,method,option\nIdeas, spring,RICE,A\n',
    );
    expect(found[0].problem).toContain('Row 2 has text after its last column.');
  });

  test('leaves out more than 200 options, and rows that disagree', () => {
    const many = 'Ideas,RICE,A\n'.repeat(201);
    expect(problems(rankingsFromCsv(`ranking,method,option\n${many}`))).toEqual(
      ['It has 201 options. The limit is 200.'],
    );
    const names = 'ranking number,ranking,method,option,reach counts\n';
    expect(
      problems(
        rankingsFromCsv(
          `${names}1,A,RICE,x,\n1,B,RICE,y,\n2,C,RICE,x,\n2,C,WSJF,y,\n3,D,,x,a\n3,,rice,y,b\n4,E,,x,\n4,,rice,y,`,
        ),
      ),
    ).toEqual([
      'Rows 2 and 3 have the same ranking number, but "ranking" is different.',
      'Rows 4 and 5 have the same ranking number, but "method" is different.',
      'Rows 6 and 7 have the same ranking number, but "reach counts" is different.',
      undefined,
    ]);
  });
});

describe('Pasted text', () => {
  test('from "Copy as Markdown" comes back', () => {
    expect(values(rankingsFromText(FULL.map(toMarkdown).join('\n')))).toEqual(
      FULL,
    );
  });

  test.each(AWKWARD)('a title such as %s comes back', (title) => {
    const ranking = rankingOf('rice', [], { title });
    expect(values(rankingsFromText(toMarkdown(ranking)))).toEqual([ranking]);
  });

  const lines = (method, ...points) =>
    rankingsFromText(
      `## Ideas\n${method}\n\n${points.map((point) => `- ${point}`).join('\n')}`,
    );

  test('can be written the ways an agent does', () => {
    const { found } = rankingsFromText(
      'Here you go:\n```\n## Ideas\n**Method:** rice\n**Reach counts:** users per month\n* **Dark mode**: **Reach:** 1200. **Impact:** 2 High. **Confidence:** 80%. **Effort:** 1.5. **Why:** Asked for: often. Really.\n\n| **Rank** | **Option** | Score | How |\n|---|---|---|---|\n| 1 | Dark mode | 1280 | x |\n```\nAnything else?',
    );
    expect(found[0].value).toMatchObject({
      method: 'rice',
      reachUnit: 'users per month',
      options: [
        {
          name: 'Dark mode',
          reach: '1200',
          impact: '2',
          confidence: '80',
          effort: '1.5',
          why: 'Asked for: often. Really',
        },
      ],
    });
  });

  test('a number that cannot be used comes in as it is', () => {
    const { found } = lines('Method: RICE.', '**A.** Reach: 1,200 people.');
    expect(found[0].value.options[0].reach).toBe('1,200 people');
  });

  test.each([
    [
      lines('Method: ICE.'),
      'It has the method "ICE". It can be RICE, WSJF or MoSCoW.',
    ],
    [
      lines('My notes. Method: RICE.'),
      'This is not part of a ranking: "My notes."',
    ],
    [
      lines('Method: RICE.', 'Dark mode'),
      'This is not an option in the right form: "Dark mode"',
    ],
    [
      lines('Method: RICE.', '**A.** Impact: Huge.'),
      'The option "A": "Huge" is not an impact. It can be 3, 2, 1, 0.5 or 0.25.',
    ],
    [
      lines('Method: RICE.', '**A.** Effort: 3. Risk: 2.'),
      'The option "A" has "Risk:", which is not a score of RICE: "Effort: 3. Risk: 2."',
    ],
    [
      lines('Method: RICE.', '**A.** Reach: 3. Reach: 2.'),
      '"Reach:" appears more than once. Put a backslash before the colon of one that is part of the text: "Reach: 3. Reach: 2."',
    ],
    [
      lines('Method: RICE.', '**A.** A good idea. Reach: 3.'),
      'The option "A" has text before its scores: "A good idea. Reach: 3."',
    ],
  ])('%#. says why it is left out', (result, problem) => {
    expect(problems(result)).toEqual([problem]);
  });

  test('without a method it is RICE, as in a CSV file', () => {
    const { found } = lines('', '**A.** Reach: 1.');
    expect(found[0].value).toMatchObject({ method: 'rice', reachUnit: '' });
  });

  test('a heading with nothing under it is not a ranking', () => {
    const { found } = rankingsFromText('# My backlog\n\n## A\nMethod: WSJF.');
    expect(found.map(({ problem, detail }) => problem ?? detail)).toEqual([
      'There is nothing under this heading.',
      'WSJF. 0 options.',
    ]);
  });

  test('the first lines can stand apart', () => {
    const { found } = rankingsFromText(
      '## A\n\n**Method:** RICE\n\nReach counts: users\n\n- **B.** Reach: 1.',
    );
    expect(found[0].value).toMatchObject({
      method: 'rice',
      reachUnit: 'users',
    });
  });

  test.each([
    ['These are first guesses.', 'These are first guesses.'],
    ['1. **B.** Reach: 5.', '1. **B.** Reach: 5.'],
    ['| Name | Notes |\n|---|---|', '| Name | Notes |'],
  ])('text after the options is named, not read: %j', (note, words) => {
    for (const head of [
      'Method: RICE. Reach counts: users.',
      'Method: RICE.',
    ]) {
      const [problem] = problems(
        rankingsFromText(`## A\n${head}\n\n- **A.** Reach: 5.\n\n${note}`),
      );
      expect(problem).toContain(`This is not part of a ranking: "${words}`);
    }
  });

  test('text without a heading is not read', () => {
    expect(rankingsFromText('Dark mode').problem).toContain(
      'No rankings were found.',
    );
  });
});

test('the example in SKILL.md is ready, with no errors', () => {
  const { found } = rankingsFromText(skill);
  expect(found).toMatchObject([
    {
      title: 'Ideas for the library site',
      detail: 'RICE. 3 options.',
      status: 'Ready',
    },
  ]);
  // It is written the way "Copy as Markdown" writes it, with its order.
  expect(skill).toContain(toMarkdown(found[0].value));
});

test('what SKILL.md says about the other methods is what import reads', () => {
  const line = (start) => skill.match(new RegExp(`\`(${start}[^\`]*)\``))[1];
  const [wsjf, moscow] = skill.match(/`- \*\*[^`]*`/g);
  const read = (head, point) =>
    rankingsFromText(`## A\n\n${head}\n\n${point.slice(1, -1)}`).found[0].value;
  const scored = read(line('Method: WSJF'), wsjf);
  expect(scored).toMatchObject({
    method: 'wsjf',
    options: [{ name: 'Dark mode', value: '2', size: '3' }],
  });
  expect(toMarkdown(scored)).toContain(`| ${line('\\(2')} |`);
  const grouped = read(
    `${line('Method: MoSCoW')} ${line('Why more than 60%')}`,
    moscow,
  );
  expect(grouped).toMatchObject({
    method: 'moscow',
    mustReason: 'The law requires it',
    options: [{ name: 'Dark mode', group: 'could', work: '5' }],
  });
  expect(toMarkdown(grouped)).toContain(line('\\| Group'));
});

test('what SKILL.md says about marks and limits is what import does', () => {
  const [label, period] = skill.match(/(?<=`)Why: [^`]*\\[^`]*(?=`)/g);
  const { found } = rankingsFromText(
    `## A\nMethod: RICE.\n\n- **(no name yet).** ${label}\n- **B.** ${period}`,
  );
  expect(found[0].value.options).toMatchObject([
    { name: '', why: 'The note says effort: small' },
    { name: 'B', why: 'Asked for by Smith Inc.' },
  ]);
  for (const limit of [
    TITLE_LIMIT,
    REACH_UNIT_LIMIT,
    MUST_REASON_LIMIT,
    OPTION_LIMIT,
    LIMITS.name,
    LIMITS.why,
  ]) {
    expect(skill).toMatch(new RegExp(`\\b${limit}\\b`));
  }
  for (const status of Object.values(STATUS)) {
    expect(skill).toMatch(new RegExp(`- ${status}( \\(|\\n)`));
  }
});

describe('The rows of a CSV file', () => {
  const read = (...lines) => rankingsFromCsv(lines.join('\n'));

  test('a missing column is named, and nothing else is given', () => {
    expect(read('ranking', 'x')).toEqual({
      problem:
        'The file has no "method" or "option" column. Nothing was added.',
    });
  });

  test('without a number, neighbors with the same title are one', () => {
    const result = read(
      'ranking,method,option',
      'A,RICE,x',
      'A,RICE,y',
      'B,RICE,x',
      'A,RICE,z',
    );
    expect(result.found.map(({ title, detail }) => [title, detail])).toEqual([
      ['A', 'RICE. 2 options.'],
      ['B', 'RICE. 1 option.'],
      ['A', 'RICE. 1 option.'],
    ]);
  });

  test.each([
    ['A,RICE,x', 'A,WSJF,y', 'title, but "method"'],
    ['A,RICE,x,1', 'A,WSJF,y,1', 'ranking number, but "method"'],
    ['Rice,RICE,x,1', 'RICE,RICE,y,1', 'ranking number, but "ranking"'],
  ])('%s and %s do not fit together', (first, second, words) => {
    const result = read('ranking,method,option,ranking number', first, second);
    expect(problems(result)).toEqual([
      `Rows 2 and 3 have the same ${words} is different.`,
    ]);
  });

  test('letter case and spaces do not make them different', () => {
    const result = read(
      'ranking,method,option,ranking number',
      'A,RICE,x,1',
      ' A , rice ,y,1',
    );
    expect(problems(result)).toEqual([undefined]);
    expect(result.found[0].detail).toBe('RICE. 2 options.');
  });

  test('a title is one line, and "(no name yet)" is no name', () => {
    const result = read(
      'ranking,method,option,why',
      '" Ideas  \n  for spring ",RICE, (No name yet) ,x',
      '"Ideas\nfor fall",RICE,A,x',
    );
    expect(result.found.map(({ title }) => title)).toEqual([
      'Ideas for spring',
      'Ideas for fall',
    ]);
    expect(result.found[0].value.options).toMatchObject([
      { name: '', why: 'x' },
    ]);
  });

  test('200 options can be used', () => {
    const { found } = read(
      'ranking,method,option',
      ...Array(200).fill('A,RICE,x'),
    );
    expect(found[0].detail).toBe('RICE. 200 options.');
  });

  test('says when one is ready', () => {
    const one = 'A,MoSCoW,x,must,1,The law';
    const two = 'A,MoSCoW,y,should,1,Asked for';
    const names = 'ranking,method,option,group,moscow effort,why';
    expect(read(names, one, two).found[0]).toMatchObject({
      status: 'Ready',
      ready: true,
    });
    expect(read(names, one).found[0]).toMatchObject({
      status: 'Add another option',
      ready: false,
    });
  });

  const short = 'x'.repeat(60);
  test.each([
    [`A,RICE,${short},${'y'.repeat(241)},`, `The reason of "${short}" is 241`],
    [`A,RICE,x,,${'y'.repeat(241)}`, '"Why more than 60%" is 241'],
  ])('%#. says which text is too long', (line, words) => {
    const result = read('ranking,method,option,why,why more than 60%', line);
    expect(problems(result)).toEqual([
      `${words} characters. The limit is 240.`,
    ]);
  });

  test('a method that is not one is shown without its spaces', () => {
    expect(problems(read('ranking,method,option', 'A, ICE ,x'))).toEqual([
      'Row 2 has the method "ICE". It can be RICE, WSJF or MoSCoW.',
    ]);
  });
});

describe('Lines of pasted text', () => {
  const read = (points, head = 'Method: RICE.') =>
    rankingsFromText(`## Ideas\n${head}\n\n${points}`);
  const first = (points) => read(points).found[0].value.options[0];

  // Read inside the test, so that each one is about the reading itself.
  test.each([
    ['Dark mode', 'This is not an option in the right form: "Dark mode"'],
    [
      '**A.** Impact: Huge.',
      'The option "A": "Huge" is not an impact. It can be 3, 2, 1, 0.5 or 0.25.',
    ],
    [
      '**(no name yet).** Impact: Huge.',
      'An option without a name: "Huge" is not an impact. It can be 3, 2, 1, 0.5 or 0.25.',
    ],
    [
      '**A.** Effort: 3. Risk: 2.',
      'The option "A" has "Risk:", which is not a score of RICE: "Effort: 3. Risk: 2."',
    ],
    [
      '**A.** Effort: 3. big risk: 2.',
      'The option "A" has "risk:", which is not a score of RICE: "Effort: 3. big risk: 2."',
    ],
    [
      '**A.** Reach: 5. Effort:Risk: 2.',
      'The option "A" has "Risk:", which is not a score of RICE: "Reach: 5. Effort:Risk: 2."',
    ],
    [
      '**A.** Reach: 3. Reach: 2.',
      '"Reach:" appears more than once. Put a backslash before the colon of one that is part of the text: "Reach: 3. Reach: 2."',
    ],
    [
      '**A.** A good idea. Reach: 3.',
      'The option "A" has text before its scores: "A good idea. Reach: 3."',
    ],
    [
      `**(no name yet).** Why: ${'x'.repeat(241)}.`,
      'The reason of an option without a name is 241 characters. The limit is 240.',
    ],
  ])('%s is left out with the reason', (point, problem) => {
    expect(problems(read(`- ${point}`))).toEqual([problem]);
  });

  test.each([
    [
      'Method: RICE. Method: WSJF.',
      '"Method:" appears more than once. Put a backslash before the colon of one that is part of the text: "Method: RICE. Method: WSJF."',
    ],
    ['My notes.  Method: RICE.', 'This is not part of a ranking: "My notes."'],
  ])('the first line %s is left out', (head, problem) => {
    expect(problems(read('- **A.** Reach: 1.', head))).toEqual([problem]);
  });

  test('labels can be in small letters at the start of a sentence', () => {
    expect(first('- **A.** reach: 5.  effort: 2')).toMatchObject({
      reach: '5',
      effort: '2',
    });
    expect(first('- **A.** Reach: 5. Why: The effort: small.')).toMatchObject({
      effort: '',
      why: 'The effort: small',
    });
  });

  test.each(['back\\. More', 'a.. b', '(no name yet)', 'Why? Yes'])(
    'the reason and name "%s" come back',
    (text) => {
      const ranking = rankingOf('rice', [{ name: text, why: text }]);
      expect(values(rankingsFromText(toMarkdown(ranking)))).toEqual([ranking]);
    },
  );

  test('nothing is said to be left out when all of it was read', () => {
    expect(read('- **A.** Reach: 1.').leftOut).toBe(false);
  });

  test.each([
    '|Rank|Option|Score|How|',
    '  |  **Rank**  |  **Option**  |  Score  |',
    '| group | option | Effort | Share |',
  ])('the order %s is skipped', (heading) => {
    const result = read(`- **A.** Reach: 1.\n${heading}\n|---|---|\n| 1 | A |`);
    expect(problems(result)).toEqual([undefined]);
    expect(result.found[0].value.options).toMatchObject([{ reach: '1' }]);
  });

  test('a table that only has the same words in it is not', () => {
    const [problem] = problems(
      read('- **A.** Reach: 1.\n\n| Notes | Rank | Option |\n|---|---|---|'),
    );
    expect(problem).toContain('"| Notes | Rank | Option |');
  });

  test('a line that goes on can have a | in it', () => {
    expect(first('- **A.** Why: one\ntwo | three').why).toBe('one two | three');
    expect(first('- **A.** Why: one\ntwo|three').why).toBe('one two|three');
  });

  test('every kind of line ending can be read', () => {
    const text = toMarkdown(FULL[1]);
    for (const ending of ['\r', '\r\n']) {
      expect(values(rankingsFromText(text.replaceAll('\n', ending)))).toEqual([
        FULL[1],
      ]);
    }
  });
});
