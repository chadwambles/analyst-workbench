import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { matricesFromCsv, matricesFromText, readRows } from './import.js';
import {
  allRows,
  CSV_COLUMNS,
  csvRows,
  importedMatrix,
  readLinks,
  toMarkdown,
  trace,
} from './logic.js';
import sample from './sample.json';
import skill from './SKILL.md?raw';

const HEADER = CSV_COLUMNS.map(({ label }) => label).join(',');

// What a matrix says, without its ids.
const words = (matrix) => [
  matrix.title,
  ...allRows(matrix).map(({ kind, row }) => [
    kind,
    row.reference,
    row.text,
    row.links ?? row.leftOut,
  ]),
];
const wordsOf = ({ found }) =>
  found.map(({ value, problem }) => problem ?? words(value));
const row = (kind, reference, text, extra = '') => ({
  kind,
  reference,
  text,
  extra,
});
const ODD = [
  'a, "b"',
  '=1+1',
  "'=1",
  '+3',
  '-5',
  "'quoted",
  'one\ntwo',
  'ends with.',
  'and so on...',
  'Really?',
  '*star* _line_ [x] `y` <z> \\ | end\\',
  'Search for: a class. For: R1 Checks: S1 Left out because: no',
  'Left out because: this',
  '(no text yet)',
  '- dash',
  '1. one',
  '# hash',
  '**Story S9.** text',
];

describe('A CSV file', () => {
  test('from this tool comes back with nothing lost', () => {
    const references = [
      '1.1',
      '1.10',
      "'1.10",
      '=x',
      '-1',
      'REQ 1.',
      'a*b',
      '"q',
      'REQ  1',
      'REQ 1',
    ];
    const odd = importedMatrix('=Odd,  "title"', [
      ...references.map((name) => row('requirement', name, 'x')),
      ...ODD.map((text) => row('requirement', '', text, text)),
      ...ODD.map((text) => row('story', '', text, '1.10,\n1.1; =x, REQ  1')),
      row('test', '', '', '1.10'),
    ]);
    const twin = importedMatrix('Same', [row('requirement', 'R1', 'same')]);
    const empty = importedMatrix('Empty', []);
    const matrices = [odd, twin, twin, empty, empty, ...sample.matrices];
    const csv = toCsv(CSV_COLUMNS, csvRows({ matrices }));
    const read = matricesFromCsv(csv);
    expect(wordsOf(read)).toEqual(matrices.map(words));
    expect(read.unused).toEqual([]);
  });

  test('columns in any order, without references or numbers', () => {
    const read = matricesFromCsv(
      'TEXT;Links to;kind;Matrix;owner\nBook;;Requirement;Gym;Ana\nCancel;;REQUIREMENT;Gym;\nClass;R2;story;Gym;\nx;;test;Shop;\n',
    );
    expect(wordsOf(read)).toEqual([
      [
        'Gym',
        ['requirement', 'R1', 'Book', ''],
        ['requirement', 'R2', 'Cancel', ''],
        ['story', 'S1', 'Class', 'R2'],
      ],
      ['Shop', ['test', 'T1', 'x', '']],
    ]);
    expect(read.unused).toEqual(['owner']);
    expect(read.found[0]).toMatchObject({
      detail: '2 requirements, 1 story, 0 tests.',
      status: 'Requirement not covered',
      ready: false,
    });
  });

  test('a row without a reference gets the first number not in the file', () => {
    const read = matricesFromCsv(
      `matrix,kind,reference,text\nA,requirement,,x\nA,requirement,r1,x\nA,story,R2,x\nA,requirement,,x\n`,
    );
    expect(
      wordsOf(read)[0]
        .slice(1)
        .map(([, name]) => name),
    ).toEqual(['R3', 'r1', 'R4', 'R2']);
  });

  test.each([
    [
      'epic,E1,x,,,',
      'Row 2 has the kind "epic". It can be "requirement", "story" or "test".',
    ],
    [',R1,x,,,', 'Row 2 has no kind.'],
    [
      'story,"S1, S2",x,,,',
      'The reference "S1, S2" has a comma or semicolon in it.',
    ],
    [
      'requirement,R1,x,S1,,',
      'Row 2 is a requirement with links. Only stories and tests have them.',
    ],
    [
      'test,T1,x,,Later,',
      'Row 2 is a test with a reason in "left out because". Only requirements have one.',
    ],
    [
      `story,S1,${'x'.repeat(241)},,,`,
      'The text of S1 is 241 characters. The limit is 240.',
    ],
    [
      `story,S1,x,${'R'.repeat(241)},,`,
      'The list of links of S1 is 241 characters. The limit is 240.',
    ],
    [
      `requirement,R1,x,,${'y'.repeat(241)},`,
      'The "left out because" text of R1 is 241 characters. The limit is 240.',
    ],
    [
      `story,${'S'.repeat(21)},x,,,`,
      `The reference "${'S'.repeat(21)}" is 21 characters. The limit is 20.`,
    ],
    ['story,S1,x,,,\nBad,test,s1,y,,,', 's1 is used twice.'],
  ])('leaves out the whole matrix: %s', (line, problem) => {
    const { found } = matricesFromCsv(
      `${HEADER.replace(',matrix number', '')}\nBad,${line}\nGood,story,S1,x,,,\n`,
    );
    expect(found).toHaveLength(2);
    expect(found[0]).toEqual({ title: 'Bad', problem });
    expect(found[1].value).toBeTruthy();
  });

  test('says where a row without a reference is, and names an empty title', () => {
    const { found } = matricesFromCsv(
      `matrix,kind,text\nA,story,x\nA,story,${'x'.repeat(241)}\n,epic,x\n`,
    );
    expect(found).toMatchObject([
      { problem: 'The text in row 3 is 241 characters. The limit is 240.' },
      { title: 'Untitled matrix' },
    ]);
  });

  test('text after a comma without quotes is not dropped in silence', () => {
    const { found } = matricesFromCsv(
      'matrix,kind,text\nGym,requirement,Book online, then pay\n',
    );
    expect(found[0].problem).toBe(
      'Row 2 has text after its last column. Put quotes around a text with a comma in it.',
    );
  });

  test('a title that is too long, or a number used for two titles', () => {
    const { found } = matricesFromCsv(
      `matrix,kind,text,matrix number\n${'x'.repeat(81)},story,a,1\nOne,story,a,2\nTwo,story,b,2\n`,
    );
    expect(found.map(({ problem }) => problem)).toEqual([
      'The title is 81 characters. The limit is 80.',
      'Rows 3 and 4 have the same matrix number, but "matrix" is different.',
    ]);
  });

  test('says why a file cannot be used', () => {
    expect(readRows('matrix,text\na,b\n').problem).toBe(
      'The file has no "kind" column. Nothing was added.',
    );
    expect(readRows(HEADER).problem).toContain('no matrices');
  });
});

describe('Pasted text', () => {
  test('from "Copy as Markdown" comes back', () => {
    const references = [
      '1.1',
      '1.10',
      'REQ 1.',
      'a*b',
      '**',
      '1.',
      'A.',
      '\\',
      'For:',
    ];
    const flat = ODD.map((text) => text.replace('\n', ' '));
    const odd = importedMatrix('*Odd* title.', [
      ...references.map((name) => row('requirement', name, 'x')),
      ...flat.map((text) => row('requirement', '', text, text)),
      ...flat.map((text) => row('story', '', text, 'a*b, 1., For:')),
      row('story', '', '', '1.10'),
      row('test', '', '', ''),
      row('test', '', 'x', ''),
    ]);
    const matrices = [odd, importedMatrix('Empty', []), ...sample.matrices];
    const text = matrices.map(toMarkdown).join('\n');
    const read = matricesFromText(text);
    // Links are written the same way, however they were typed.
    const tidy = matrices.map((matrix) => ({
      ...matrix,
      ...Object.fromEntries(
        ['stories', 'tests'].map((list) => [
          list,
          matrix[list].map((one) => ({
            ...one,
            links: readLinks(one.links).join(', '),
          })),
        ]),
      ),
    }));
    expect(wordsOf(read)).toEqual(tidy.map(words));
    const gaps = (matrix) => trace(matrix).table.map((line) => line.gaps);
    expect(read.found.map(({ value }) => gaps(value))).toEqual(
      matrices.map(gaps),
    );
    expect(read.leftOut).toBe(false);
  });

  test('the ways an agent may write it', () => {
    const read = matricesFromText(`Here it is:

\`\`\`markdown
# Gym
* **Test T1:** Books once. Checks: S1.
- **Requirement R1**: Book online
  from home. **Left out because:** Later.
- Story S1. Book a class For: R1, R2.
- **Story.** Cancel
| Requirement | Stories |
|---|---|
| R1 | S1 |
\`\`\`
Please confirm the links.`);
    expect(wordsOf(read)).toEqual([
      [
        'Gym',
        ['requirement', 'R1', 'Book online from home', 'Later'],
        ['story', 'S1', 'Book a class', 'R1, R2'],
        ['story', 'S2', 'Cancel', ''],
        ['test', 'T1', 'Books once', 'S1'],
      ],
    ]);
    expect(read.leftOut).toBe(true);
  });

  test.each([
    [
      '- Just a line',
      'This is not a requirement, story or test in the right form: "Just a line"',
    ],
    ['Some words', 'This is not part of a matrix: "Some words"'],
    [
      '- **Requirement R1.** x. For: R2',
      '"For:" can\'t be used for a requirement: "**Requirement R1.** x. For: R2"',
    ],
    [
      '- **Test T1.** x. For: R2',
      '"For:" can\'t be used for a test: "**Test T1.** x. For: R2"',
    ],
    ['- **Story S1.** x\n- **Test S1.** x', 'S1 is used twice.'],
    [
      '- **Story S1.** x. For: R1. For: R2',
      '"For:" appears more than once. Put a backslash before the colon of one that is part of the text: "**Story S1.** x. For: R1. For: R2"',
    ],
    [
      '- **Story S1: Book** For: R1',
      'This is not a requirement, story or test in the right form: "**Story S1: Book** For: R1"',
    ],
  ])('leaves out the whole matrix: %s', (line, problem) => {
    expect(matricesFromText(`## Bad\n${line}\n`).found).toEqual([
      { title: 'Bad', problem },
    ]);
  });

  test('labels are read in any letter case, and a long list of links fits', () => {
    const links = Array.from({ length: 60 }, (_, index) => `R${index + 10}`);
    const [{ value }] = matricesFromText(
      `## A\n- **Requirement R1.** Search for: a book. left out Because: Later.\n- **Story S1.** Search for: a book. FOR: ${links.join(', ')}\n`,
    ).found;
    expect(words(value)).toEqual([
      'A',
      ['requirement', 'R1', 'Search for: a book', 'Later'],
      ['story', 'S1', 'Search for: a book', links.join(',')],
    ]);
  });

  test('says when there is nothing in it', () => {
    expect(matricesFromText('words').problem).toContain('No matrices');
  });
});

test('AC-55: the example in SKILL.md is one matrix, with the gaps it names', () => {
  const read = matricesFromText(skill);
  expect(read.found).toMatchObject([
    {
      title: 'Library app, release 1',
      detail: '4 requirements, 3 stories, 2 tests.',
      status: 'Requirement not covered',
    },
  ]);
  const matrix = read.found[0].value;
  expect(trace(matrix).table.map(({ gaps }) => gaps)).toEqual([
    [],
    ['S2 has no test'],
    ['No story or test'],
    [],
    ['S3 has no requirement'],
  ]);
  // It is written the way "Copy as Markdown" writes it, with its table.
  expect(skill.replaceAll('\r\n', '\n')).toContain(toMarkdown(matrix));
});

test('what SKILL.md says about marks and empty text is what import reads', () => {
  const read = matricesFromText(
    '## A\n- **Requirement REQ-014.** Search For\\: a book.\n- **Story S1.** (no text yet) For: REQ-014, R9',
  );
  expect(wordsOf(read)).toEqual([
    [
      'A',
      ['requirement', 'REQ-014', 'Search For: a book', ''],
      ['story', 'S1', '', 'REQ-014, R9'],
    ],
  ]);
});

describe('Small differences in a CSV file', () => {
  const read = (...lines) => matricesFromCsv(lines.join('\n'));
  const NAMES = 'matrix,kind,reference,text,links to,left out because';

  test('a file without two of the columns names both', () => {
    expect(read('matrix', 'x')).toEqual({
      problem: 'The file has no "kind" or "text" column. Nothing was added.',
    });
  });

  test('spaces and line breaks around a title, a kind and a reference', () => {
    const result = read(
      NAMES,
      '" Gym  \n  app ", Story ," REQ  \n  1 ",x,,',
      '"Gym\napp",story,"REQ\n1",x,,',
    );
    const story = ['story', 'REQ 1', 'x', ''];
    expect(wordsOf(result)).toEqual([
      ['Gym app', story],
      ['Gym app', story],
    ]);
  });

  test('a cell with only spaces is an empty one', () => {
    expect(wordsOf(read(NAMES, 'A, , , , , '))).toEqual([['A']]);
    expect(
      wordsOf(read(NAMES, 'A,requirement,R1,x, ,', 'A,story,S1,x,R1, ')),
    ).toEqual([
      ['A', ['requirement', 'R1', 'x', ''], ['story', 'S1', 'x', 'R1']],
    ]);
    expect(wordsOf(read(NAMES, 'A, ,R1,x,,'))).toEqual(['Row 2 has no kind.']);
  });

  test("an apostrophe that was typed stays, where Excel doesn't need one", () => {
    const matrix = importedMatrix("'true", [
      row('requirement', "'R1", "'mar2", "'2026"),
    ]);
    const csv = toCsv(CSV_COLUMNS, csvRows({ matrices: [matrix] }));
    expect(wordsOf(matricesFromCsv(csv))).toEqual([words(matrix)]);
  });

  test('says when one is ready', () => {
    const { found } = read(NAMES, 'A,requirement,R1,x,,Later');
    expect(found[0]).toMatchObject({ status: 'Ready', ready: true });
  });

  test('a long kind is cut in the message after 60 characters', () => {
    const say = (kind) => wordsOf(read(NAMES, `A,${kind},R1,x,,`))[0];
    const start = 'Row 2 has the kind';
    expect(say('x'.repeat(60))).toContain(`${start} "${'x'.repeat(60)}". It`);
    expect(say('x'.repeat(61))).toContain(
      `${start} "${'x'.repeat(60)}...". It`,
    );
  });
});

describe('Small differences in pasted text', () => {
  const read = (...lines) => matricesFromText(['## A', ...lines].join('\n'));
  const first = (line) => wordsOf(read(line))[0][1] ?? wordsOf(read(line))[0];

  test.each([
    ['- Story S1.', ['story', 'S1', '', '']],
    ['- **Story S1.** For: R1', ['story', 'S1', '', 'R1']],
    ['- **Story S1.** for: R1', ['story', 'S1', '', 'R1']],
    ['- **Story S1.** Book.  for: R1', ['story', 'S1', 'Book', 'R1']],
    [
      '- **Story S1.** Open. checks: the book. For: R1',
      ['story', 'S1', 'Open. checks: the book', 'R1'],
    ],
    ['- **Story S1.** (no text yet)  For: R1', ['story', 'S1', '', 'R1']],
    ['- **Story S1.** (No text yet). For: R1', ['story', 'S1', '', 'R1']],
    ['- **Story A. B.** Book.', ['story', 'A. B', 'Book', '']],
    ['- **Story S1.** back\\\\. More.', ['story', 'S1', 'back\\. More', '']],
  ])('%s', (line, expected) => {
    expect(first(line)).toEqual(expected);
  });

  test('a list of links of exactly 240 characters stays as it is', () => {
    const many = Array.from({ length: 47 }, (_, index) => `R${index + 10}`);
    const links = [...many, 'R1000'].join(', ');
    expect(links).toHaveLength(240);
    expect(first(`- **Story S1.** x. For: ${links}`)[3]).toBe(links);
  });

  test.each([
    [
      `- **Story.** ${'x'.repeat(241)}`,
      'The text of a story without a reference is 241 characters. The limit is 240.',
    ],
    [
      `- **Requirement R1.** x. Left out because: ${'no, '.repeat(61)}no`,
      'The "left out because" text of R1 is 246 characters. The limit is 240.',
    ],
  ])('%#. text that is too long is not made shorter', (line, problem) => {
    expect(wordsOf(read(line))).toEqual([problem]);
  });

  test('a line that goes on can have a | in it, and a table is skipped', () => {
    const result = read(
      '- **Story S1.** Pay by',
      'cash|card today',
      '  | Requirement | Stories |',
      '  |---|---|',
    );
    expect(wordsOf(result)).toEqual([
      ['A', ['story', 'S1', 'Pay by cash|card today', '']],
    ]);
  });

  test('every kind of line ending can be read', () => {
    const [matrix] = sample.matrices;
    const text = toMarkdown(matrix);
    const expected = wordsOf(matricesFromText(text));
    for (const ending of ['\r', '\r\n']) {
      const other = text.replaceAll('\n', ending);
      expect(wordsOf(matricesFromText(other))).toEqual(expected);
    }
  });
});

test('rows with a space after the title are one item', () => {
  const { found } = matricesFromCsv(
    'matrix,kind,reference,text\nA,Requirement,R1,b\nA ,Story,S1,c',
  );
  expect(found).toHaveLength(1);
  expect(found[0].problem).toBeUndefined();
});
