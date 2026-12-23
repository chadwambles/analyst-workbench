import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { csvRows, toMarkdown } from './exports.js';
import {
  rankingsFromCsv,
  rankingsFromText,
  readRows,
  REQUIRED,
} from './import.js';
import { createRanking, CSV_COLUMNS, newOption } from './logic.js';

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
      'The title is 81 characters. The most is 80.',
    ],
    [
      { ...good, option: 'x'.repeat(121) },
      `The name of "${'x'.repeat(60)}..." is 121 characters. The most is 120.`,
    ],
    [
      { ...good, option: '', 'moscow effort': '1'.repeat(21) },
      'The effort of row 2 is 21 characters. The most is 20.',
    ],
    [
      { ...good, 'reach counts': 'x'.repeat(61) },
      '"Reach counts" is 61 characters. The most is 60.',
    ],
    [
      { ...good, why: 'a,b' },
      'Row 2 has text after its last column. Put quotes around a text with a comma in it.',
    ],
  ])('leaves out %j', (cells, problem) => {
    expect(row(cells)).toBe(problem);
  });

  test('leaves out more than 200 options, and rows that disagree', () => {
    const many = 'Ideas,RICE,A\n'.repeat(201);
    expect(problems(rankingsFromCsv(`ranking,method,option\n${many}`))).toEqual(
      ['It has 201 options. The most is 200.'],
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
      lines('', '**A.** Reach: 1.'),
      'It does not say its method. Put "Method: RICE.", "Method: WSJF." or "Method: MoSCoW." under the heading.',
    ],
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
      '"Reach:" is there more than once. Put a backslash before the colon of one that is part of the text: "Reach: 3. Reach: 2."',
    ],
    [
      lines('Method: RICE.', '**A.** A good idea. Reach: 3.'),
      'The option "A" has text before its scores: "A good idea. Reach: 3."',
    ],
  ])('%#. says why it is left out', (result, problem) => {
    expect(problems(result)).toEqual([problem]);
  });

  test('another table is named, and text without a heading is not read', () => {
    expect(
      problems(
        rankingsFromText('## A\nMethod: RICE.\n\n| Name | Notes |\n|---|---|'),
      )[0],
    ).toContain('has the method "RICE. | Name | Notes |');
    expect(rankingsFromText('Dark mode').problem).toContain(
      'No rankings were found.',
    );
  });
});

test.todo('the example in SKILL.md is ready, with no errors');
