import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { readRows, REQUIRED, setsFromCsv, setsFromText } from './import.js';
import skill from './SKILL.md?raw';
import { CSV_COLUMNS, csvRows, importedSet, toMarkdown } from './logic.js';

const HEADER = CSV_COLUMNS.map(({ label }) => label).join(',');

const RULE = 'Rule: A rule';
const CASE = '- **Positive.** Set up: a. Steps: b. Expected: c.';
const one = (kind, setup, steps, data, expected) => ({
  kind,
  setup,
  steps,
  data,
  expected,
});
const values = ({ found }) => found.map(({ value }) => value);
const problems = ({ found }) => found.map(({ problem }) => problem);

test('reads a file with the columns from "Download CSV"', () => {
  const { rows } = readRows(`${HEADER}\nsome text\n`);
  expect(rows).toHaveLength(1);
});

test('says why a file cannot be used', () => {
  expect(REQUIRED).toEqual(['test set', 'kind']);
  expect(
    readRows(
      'rule,kind,set up,steps,test data,expected result,status,set number\nx\n',
    ).problem,
  ).toContain('"test set"');
  expect(readRows(HEADER).problem).toContain('no test sets');
  // What the user story writer exports.
  expect(setsFromCsv('story,who,kind,given\nA,b,allow,c\n').problem).toBe(
    'The file has no "test set" column. Nothing was added.',
  );
});

test('AC-53: text after the last column leaves out that test set only', () => {
  const { found } = setsFromCsv(
    `test set,kind,expected result\nOne,positive,a\nOne,negative,it is refused, and says why\nTwo,positive,"a, b",,\n,,,lost\n`,
  );
  expect(found.map(({ title, problem }) => [title, problem])).toEqual([
    [
      'One',
      'Row 3 has text after its last column. Put quotes around a text with a comma in it.',
    ],
    ['Two', undefined],
    [
      'Untitled test set',
      'Row 5 has text after its last column. Put quotes around a text with a comma in it.',
    ],
  ]);
  expect(found[1].value.cases[0].expected).toBe('a, b');
});

test('reads the blank template, filled in and saved as CSV by Excel', () => {
  const read = setsFromCsv(
    [
      '\uFEFFtest set,rule,kind,set up,steps,test data,expected result',
      'Prices,"0.01 to 999, even ""free""",Positive,a shop,I save it,007,it is kept',
      'Prices,"0.01 to 999, even ""free""",Negative,Jos\u00e9,+3,1/2,=5',
      'Only an idea,,,,,,',
      '',
    ].join('\r\n'),
  );
  expect(read.unused).toEqual([]);
  expect(values(read)).toMatchObject([
    {
      title: 'Prices',
      rule: '0.01 to 999, even "free"',
      cases: [
        one('positive', 'a shop', 'I save it', '007', 'it is kept'),
        one('negative', 'Jos\u00e9', '+3', '1/2', '=5'),
      ],
    },
    { title: 'Only an idea', cases: [] },
  ]);
});

describe('CSV', () => {
  test('a CSV from this tool comes back with nothing lost', () => {
    const awkward = importedSet({
      title: 'Twin, "one"',
      rule: '=SUM(A1)\nsecond line',
      cases: [
        one('positive', 'a, "b"', '=1+1', '007', "'quoted"),
        one('negative', "'=2", 'one\ntwo', '+3', ' José 東京 '),
        one('boundary', '', 'unfinished', '', '@home'),
      ],
    });
    const none = importedSet({ title: 'No cases', rule: '', cases: [] });
    const sets = [awkward, awkward, none];
    const read = setsFromCsv(toCsv(CSV_COLUMNS, csvRows({ sets })));
    expect(values(read)).toEqual(sets);
    expect(read.unused).toEqual([]);
    expect(read.found[0]).toMatchObject({
      detail: '3 cases, 1 not finished.',
      status: 'Finish the cases',
      ready: false,
    });
  });

  test('without set numbers, neighbors with the same words are one set', () => {
    const read = setsFromCsv(
      'KIND,Test Set,rule\nPOSITIVE,A,r\n negative ,A,r\nboundary,A,other\npositive,A,r\n',
    );
    expect(values(read).map(({ cases }) => cases.length)).toEqual([2, 1, 1]);
    expect(values(read)[0].cases[1].kind).toBe('negative');
  });

  test.each([
    [
      'A,r,maybe,x,1',
      'Row 2 has the kind "maybe". It can be "positive", "negative" or "boundary".',
    ],
    ['A,r,,x,1', 'Row 2 has no kind.'],
    [
      'A,r,toString,x,1',
      'Row 2 has the kind "toString". It can be "positive", "negative" or "boundary".',
    ],
    [
      'A,r,positive,x,1\nA,s,positive,x,1',
      'Rows 2 and 3 have the same set number, but "rule" is different.',
    ],
    [
      'A,r,positive,x,1\nB,r,positive,x,1',
      'Rows 2 and 3 have the same set number, but "test set" is different.',
    ],
    [
      `${'x'.repeat(81)},r,positive,x,1`,
      'The title is 81 characters. The limit is 80.',
    ],
    [
      `A,${'x'.repeat(241)},positive,x,1`,
      'The rule is 241 characters. The limit is 240.',
    ],
    [
      `A,r,positive,x,1\nA,r,positive,${'x'.repeat(121)},1`,
      'The test data in case 2 is 121 characters. The limit is 120.',
    ],
  ])('leaves out a set with a problem: %.30s', (rows, words) => {
    const read = setsFromCsv(
      `test set,rule,kind,test data,set number\n${rows}\nGood,r,positive,x,9\n`,
    );
    expect(problems(read)).toEqual([words, undefined]);
  });

  test('spaces around a title and a kind do not count', () => {
    const read = setsFromCsv(
      'test set,kind,set up\n Mine , positive ,a\nTwo, maybe ,a\nThree,  ,a\nFour,  ,  \n',
    );
    expect(read.found).toMatchObject([
      { title: 'Mine', detail: '1 case, 1 not finished.' },
      {
        problem:
          'Row 3 has the kind "maybe". It can be "positive", "negative" or "boundary".',
      },
      { problem: 'Row 4 has no kind.' },
      { title: 'Four', detail: '0 cases.' },
    ]);
  });

  test('says whether a set is ready', () => {
    const rows = ['positive', 'negative', 'boundary'].map(
      (kind) => `A,r,${kind},a,b,c\n`,
    );
    const { found } = setsFromCsv(
      `test set,rule,kind,set up,steps,expected result\n${rows.join('')}B,r,positive,a,b,c\n`,
    );
    expect(found).toMatchObject([
      { detail: '3 cases.', status: 'Ready', ready: true },
      { detail: '1 case.', status: 'No negative case yet', ready: false },
    ]);
  });

  test('without any column it needs, it names them all', () => {
    expect(setsFromCsv('rule,steps\nr,b\n')).toEqual({
      problem:
        'The file has no "test set" or "kind" column. Nothing was added.',
    });
  });

  test('a title of its own stays, and "Untitled test set" follows the rule', () => {
    const read = setsFromCsv(
      'test set,rule,kind\nUntitled test set,The rule,\nMine,The rule,\n',
    );
    expect(values(read)).toMatchObject([
      { title: 'The rule', renamed: false },
      { title: 'Mine', renamed: true },
    ]);
  });
});

describe('Pasted text', () => {
  test('copied Markdown comes back', () => {
    const texts = [
      ['a member', 'Check "Expected:" shows.', 'books: 5', 'it works!'],
      ['see Set up: 1, steps: 2', 'wait...', 'Test data: x', 'Really?'],
      ['a\\.', '5.', '1. one', '*bold* [x] <b> \\'],
      ['# Expected\\: x', '- Rule: y', '.', 'e.g. this, etc.'],
      ['+3', '=1+1', '', '**Positive.** Set up: a.'],
      ['cd ..\\', 'a.\\.', 'the latest data: 5, Test data:6', 'b\\\\'],
    ];
    const sets = [
      importedSet({
        title: '# 1. *Loans*',
        rule: 'Rule: 1 to 5.',
        cases: texts.map((parts) => one('boundary', ...parts)),
      }),
      importedSet({ title: 'Empty', rule: '', cases: [] }),
    ];
    const read = setsFromText(sets.map(toMarkdown).join('\n'));
    expect(problems(read)).toEqual([undefined, undefined]);
    expect(values(read)).toEqual(sets);
  });

  test('text from an agent, with a code block and other words around it', () => {
    const read = setsFromText(
      'Here you go:\n```markdown\n## Loans\n**Rule:** A rule\n* **negative**: **Set up:** a\n  Steps: b... Expected: c\n```\nEnjoy!',
    );
    expect(read.leftOut).toBe(true);
    expect(values(read)).toMatchObject([
      {
        title: 'Loans',
        rule: 'A rule',
        cases: [one('negative', 'a', 'b...', '', 'c')],
      },
    ]);
  });

  test.each([
    [CASE, 'It needs a line like "Rule: Members can borrow 1 to 5 books".'],
    [
      'As a user, I want it, so that it works.',
      'It needs a line like "Rule: Members can borrow 1 to 5 books".',
    ],
    [`${RULE}\n\nMore words`, 'This is not part of a test set: "More words"'],
    [
      `${RULE}\n- Maybe. Set up: a.`,
      'This is not a case in the right form: "Maybe. Set up: a."',
    ],
    [
      `${RULE}\n- Positive. Set up: a. Expected: c.`,
      'This is not a case in the right form: "Positive. Set up: a. Expected: c."',
    ],
    [
      `${RULE}\n- Positive. Steps: b. Set up: a. Expected: c.`,
      expect.stringContaining('not a case'),
    ],
    [
      `${RULE}\n- Positive. Set up: a. Steps: b. Steps: b. Expected: c.`,
      expect.stringContaining('not a case'),
    ],
    [
      `${RULE}\n- Positive. Oh. Set up: a. Steps: b. Expected: c.`,
      expect.stringContaining('not a case'),
    ],
  ])('says what is wrong: %s', (body, words) => {
    const read = setsFromText(`## Bad\n${body}\n\n## Good\n${RULE}\n${CASE}\n`);
    expect(problems(read)).toEqual([words, undefined]);
  });

  test.each([
    'Set up: a. Steps: b. Test data:5. Expected: c.',
    '**Set up**: a. **Steps**: b. **Test data**: 5. **Expected**: c.',
    'Set up: a. Steps: b. Test data: 5. Expected: c.',
  ])('reads labels in other styles: %s', (words) => {
    const read = setsFromText(`## A\n${RULE}\n- Positive. ${words}`);
    expect(values(read)[0].cases).toEqual([
      one('positive', 'a', 'b', '5', 'c'),
    ]);
  });

  test.each([
    ['x'.repeat(60), 'x'.repeat(60)],
    ['x'.repeat(61), `${'x'.repeat(60)}...`],
  ])('names the first 60 characters of a long text: %s', (words, named) => {
    expect(problems(setsFromText(`## A\n${RULE}\n- ${words}`))).toEqual([
      `This is not a case in the right form: "${named}"`,
    ]);
  });

  test('a label after the last part is not left out without saying so', () => {
    const read = setsFromText(
      `## A\n${RULE}\n- Positive. Set up: a. Steps: b. Expected: c. Steps: d.`,
    );
    expect(problems(read)[0]).toContain('not a case in the right form');
  });

  test('a backslash before a period, and two spaces between parts', () => {
    const path = 'Open C:\\.git first';
    const set = importedSet({
      title: 'A',
      rule: 'A rule',
      cases: [one('positive', path, path, path, path)],
    });
    expect(values(setsFromText(toMarkdown(set)))).toEqual([set]);
    const read = setsFromText(
      `## A\n${RULE}\n- Positive. Set up: a.  Steps: b.  Expected: c.`,
    );
    expect(values(read)[0].cases).toEqual([one('positive', 'a', 'b', '', 'c')]);
  });

  test('a set without a title or a rule is called what the tool calls it', () => {
    expect(setsFromText('## Untitled test set').found).toEqual([
      {
        title: 'Untitled test set',
        problem:
          'It needs a line like "Rule: Members can borrow 1 to 5 books".',
      },
    ]);
  });

  test('test data that cannot be told apart is not put in the steps', () => {
    const read = setsFromText(
      `## A\n${RULE}\n- Positive. Set up: a. Steps: b (test data: 5). Expected: c.`,
    );
    expect(problems(read)[0]).toContain('not a case in the right form');
  });

  test('what SKILL.md says about empty parts and marks is what import reads', () => {
    const read = setsFromText(
      '## A\nRule: (what are you testing?)\n- **Negative.** Set up: a. Steps: b. Test data: code: AB1\\.. Expected:\n- **Negative.** Set up: a. Steps: b. Test data: \\\\\\\\server\\\\x. Expected: c.',
    );
    expect(values(read)[0]).toMatchObject({
      rule: '',
      cases: [
        one('negative', 'a', 'b', 'code: AB1.', ''),
        one('negative', 'a', 'b', '\\\\server\\x', 'c'),
      ],
    });
  });

  test('text without a heading', () => {
    expect(setsFromText('some words').problem).toContain(
      'No test sets were found.',
    );
  });
});

test('AC-42: the example in SKILL.md is one ready test set', () => {
  const read = setsFromText(skill);
  expect(read.found).toMatchObject([
    { title: 'Borrowing limit', detail: '6 cases.', status: 'Ready' },
  ]);
  expect(problems(read)).toEqual([undefined]);
  // It is written the way "Copy as Markdown" writes it.
  expect(skill.replaceAll('\r\n', '\n')).toContain(toMarkdown(values(read)[0]));
});

test('rows with a space after the title are one item', () => {
  const { found } = setsFromCsv(
    'test set,rule,kind,test case,steps\nA,r,Positive,b,c\nA ,r ,Negative,d,e',
  );
  expect(found).toHaveLength(1);
  expect(found[0].problem).toBeUndefined();
});
