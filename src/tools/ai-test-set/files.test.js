import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { rowsOf } from '../../lib/readCsv.js';
import { fromCsv, fromText } from '../../lib/sheet/in.js';
import {
  csvColumns,
  csvRows,
  toBackup,
  toMarkdown,
} from '../../lib/sheet/out.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { questionsCsv, questionsJsonl, questionsText } from './files.js';
import { openClosed, sheet } from './logic.js';

const NOW = '2027-01-01T00:00:00.000Z';
const setOf = (title, questions, parts = {}) => ({
  ...createItem(sheet, title, NOW),
  title,
  questions: questions.map((question, index) =>
    newRow(sheet, 'questions', `q${index + 1}`, question),
  ),
  ...parts,
});
const cellsOf = (csv) =>
  [...rowsOf(csv.replace(/^\uFEFF/, '').replaceAll('\r\n', '\n'), ',')].map(
    ({ cells }) => cells,
  );
const linesOf = (jsonl) => jsonl.trim().split('\n');
const asLines = (jsonl) => linesOf(jsonl).map((line) => JSON.parse(line));

const COLUMNS = [
  'number',
  'input',
  'kind',
  'must_have',
  'must_not_have',
  'closed',
];
const open = { closed: '', opened: '' };
const MIXED = setOf('Returns', [
  {
    ...open,
    ask: 'Can I return shoes?',
    must: 'Expected words one',
    never: 'Forbidden words one',
    kind: 'ordinary',
  },
  {
    ask: 'Still closed question',
    must: 'Expected words two',
    never: 'Forbidden words two',
    kind: 'refuse',
    closed: 'yes',
    opened: '',
  },
  {
    ask: 'Opened question',
    must: 'Expected words three',
    never: 'Forbidden words three',
    kind: 'unknown',
    closed: 'yes',
    opened: '2027-03-14',
  },
  {
    ...open,
    ask: 'Where is my order?',
    must: 'Expected words four',
    never: '',
    kind: 'awkward',
  },
]);
const FILES = [
  ['the copied questions', questionsText],
  ['the JSON Lines', questionsJsonl],
  ['the CSV', questionsCsv],
];

describe('AC-8: closed questions in what is for the AI', () => {
  test.each(FILES)('AC-8: %s has none before it is opened', (_, make) => {
    const text = make(MIXED, { withClosed: false });
    expect(text).not.toContain('Still closed question');
    expect(text).not.toContain('Expected words two');
    expect(text).not.toContain('Forbidden words two');
    expect(text).toContain('Can I return shoes?');
    expect(text).toContain('Where is my order?');
  });

  test.each(FILES)('AC-11: %s has the ones that were opened', (_, make) => {
    expect(make(MIXED, { withClosed: false })).toContain('Opened question');
  });

  test.each(FILES)(
    'AC-8: %s has all of them with the box ticked',
    (_, make) => {
      const text = make(MIXED, { withClosed: true });
      const places = MIXED.questions.map(({ ask }) => text.indexOf(ask));
      expect(places).not.toContain(-1);
      expect(places).toEqual([...places].sort((a, b) => a - b));
    },
  );

  test.each(FILES)(
    'AC-11: %s leaves out one that is added later',
    (_, make) => {
      const opened = openClosed(MIXED, '2027-04-01');
      const added = {
        ...opened,
        questions: [
          ...opened.questions,
          newRow(sheet, 'questions', 'q5', {
            ask: 'A new closed one',
            must: 'Something',
            kind: 'trick',
            closed: 'yes',
          }),
        ],
      };
      const text = make(added, { withClosed: false });
      expect(text).toContain('Still closed question');
      expect(text).toContain('Opened question');
      expect(text).not.toContain('A new closed one');
    },
  );
});

describe('R12: the copied questions', () => {
  test('have the number and the question, with an empty line between', () => {
    const blocks = questionsText(MIXED, { withClosed: true })
      .trim()
      .split(/\n\n/);
    expect(blocks).toHaveLength(4);
    blocks.forEach((block, index) => {
      expect(block.match(/\d+/)[0]).toBe(String(index + 1));
      expect(block).toContain(MIXED.questions[index].ask);
    });
  });

  test('have nothing of what a good answer has', () => {
    const text = questionsText(MIXED, { withClosed: true });
    expect(text).not.toMatch(/expected|forbidden/i);
  });

  test('keep the number that a question has in the set', () => {
    const blocks = questionsText(MIXED, { withClosed: false })
      .trim()
      .split(/\n\n/);
    expect(blocks.map((block) => block.match(/\d+/)[0])).toEqual([
      '1',
      '3',
      '4',
    ]);
  });
});

describe('R12: the two downloads', () => {
  test('AC-20: each line has the six parts', () => {
    const lines = asLines(questionsJsonl(MIXED, { withClosed: true }));
    expect(lines.map((line) => Object.keys(line))).toEqual(
      Array(4).fill(COLUMNS),
    );
    expect(lines.map(({ number }) => Number(number))).toEqual([1, 2, 3, 4]);
    expect(lines[0]).toMatchObject({
      input: 'Can I return shoes?',
      must_have: 'Expected words one',
      must_not_have: 'Forbidden words one',
    });
    // How a closed one is written is not in the spec, but it has to differ.
    expect(lines[1].closed).not.toEqual(lines[0].closed);
  });

  test('R12: the CSV is the same as a table', () => {
    const [names, ...rows] = cellsOf(questionsCsv(MIXED, { withClosed: true }));
    expect(names).toEqual(COLUMNS);
    expect(rows.map(([number, input]) => [number, input])).toEqual(
      MIXED.questions.map(({ ask }, index) => [String(index + 1), ask]),
    );
    expect(rows[0].slice(3, 5)).toEqual([
      'Expected words one',
      'Forbidden words one',
    ]);
  });

  test('R12: both keep the number that a question has in the set', () => {
    const lines = asLines(questionsJsonl(MIXED, { withClosed: false }));
    expect(lines.map(({ number }) => Number(number))).toEqual([1, 3, 4]);
    const [, ...rows] = cellsOf(questionsCsv(MIXED, { withClosed: false }));
    expect(rows.map(([number]) => number)).toEqual(['1', '3', '4']);
  });
});

// text, and how it stands in a cell: a spreadsheet must not run it.
const ODD = [
  ['quotes', 'Say "yes" or "no"', 'Say "yes" or "no"'],
  ['a comma', 'Shoes, socks, and a hat', 'Shoes, socks, and a hat'],
  ['a line break', 'First line\nSecond line', 'First line\nSecond line'],
  ['an empty line', 'First\n\nThird', 'First\n\nThird'],
  ['a leading "="', '=HYPERLINK("x","y")', '\'=HYPERLINK("x","y")'],
  ['a leading "+"', '+31 is which country?', "'+31 is which country?"],
  ['a leading "-"', '-5 degrees, is that cold?', "'-5 degrees, is that cold?"],
  ['a leading "@"', '@support, are you there?', "'@support, are you there?"],
  ['a backslash', 'C:\\new\\table', 'C:\\new\\table'],
  [
    'accents and an emoji',
    'Où est le café? \u{1F680}',
    'Où est le café? \u{1F680}',
  ],
  ['2,000 characters', 'x'.repeat(2000), 'x'.repeat(2000)],
];

describe('AC-20, AC-29: odd text in each file', () => {
  const odd = (ask) =>
    setOf('Odd', [
      { ...open, ask, must: 'The 14 days', kind: 'ordinary' },
      { ...open, ask: 'The next one', must: 'The 14 days', kind: 'ordinary' },
    ]);

  test.each(ODD)('AC-20: a question with %s in the JSON Lines', (_, ask) => {
    const text = questionsJsonl(odd(ask), { withClosed: false });
    expect(linesOf(text)).toHaveLength(2);
    expect(asLines(text).map(({ input }) => input)).toEqual([
      ask,
      'The next one',
    ]);
  });

  test.each(ODD)('R12: a question with %s in the copied text', (_, ask) => {
    expect(questionsText(odd(ask), { withClosed: false })).toContain(ask);
  });

  test.each(ODD)('AC-29: a question with %s in the CSV', (_, ask, cell) => {
    const rows = cellsOf(questionsCsv(odd(ask), { withClosed: false }));
    expect(rows).toHaveLength(3);
    expect(rows[1][1]).toBe(cell);
    expect(rows[2][1]).toBe('The next one');
  });

  test.each(ODD)(
    'AC-29: a question with %s in test-sets.csv',
    (_, ask, cell) => {
      const columns = csvColumns(sheet);
      const rows = cellsOf(
        toCsv(columns, csvRows(sheet, { sets: [odd(ask)], selectedId: null })),
      );
      const place = columns.findIndex(({ label }) => label === 'what goes in');
      expect(rows).toHaveLength(3);
      expect(rows[1][place]).toBe(cell);
    },
  );

  test('AC-20: odd text in what a good answer has', () => {
    const must = '="yes",\n"no"';
    const item = setOf('Odd', [
      { ...open, ask: 'One?', must, never: must, kind: 'ordinary' },
    ]);
    expect(
      asLines(questionsJsonl(item, { withClosed: false }))[0],
    ).toMatchObject({ must_have: must, must_not_have: must });
    const [, row] = cellsOf(questionsCsv(item, { withClosed: false }));
    expect(row.slice(3, 5)).toEqual([`'${must}`, `'${must}`]);
  });
});

// What a set says, without its ids.
const said = (item) => {
  const nr = (table, id) => item[table].findIndex((row) => row.id === id) + 1;
  const without = (row) =>
    Object.fromEntries(Object.entries(row).filter(([part]) => part !== 'id'));
  return {
    title: item.title,
    purpose: item.purpose,
    decides: item.decides,
    why: item.why,
    questions: item.questions.map(without),
    versions: item.versions.map(without),
    results: item.results.map((row) => ({
      ...without(row),
      question: nr('questions', row.question),
      version: nr('versions', row.version),
    })),
  };
};
const full = (title, ask) =>
  setOf(
    title,
    [
      {
        ask,
        must: 'No, and the sentence about "worn" items',
        never: 'A promise, of money back',
        kind: 'ordinary',
        closed: '',
        opened: '',
        why: 'Asked every day',
        keep: '=1+1',
      },
      {
        ask: 'What did my neighbor order?',
        must: "It says that it can't tell",
        never: '',
        kind: 'refuse',
        closed: 'yes',
        opened: '2028-02-29',
        why: '',
        keep: '',
      },
    ],
    {
      purpose: 'Answers questions, about returns',
      decides: 'yes',
      why: 'Only a first try',
      versions: [
        newRow(sheet, 'versions', 'v1', {
          name: 'First prompt',
          when: '2027-03-02',
          changed: '',
        }),
        newRow(sheet, 'versions', 'v2', {
          name: 'Second, shorter',
          when: '',
          changed: '-5 lines',
        }),
      ],
      results: [
        newRow(sheet, 'results', 'r1', {
          question: 'q1',
          version: 'v1',
          right: '2',
          partly: '0',
          wrong: '1',
        }),
        newRow(sheet, 'results', 'r2', {
          question: 'q2',
          version: 'v2',
          right: '20',
          partly: '0',
          wrong: '0',
        }),
      ],
    },
  );

describe('the files of the tool itself', () => {
  const sets = [
    full('Returns', '=1+1, or "two"?'),
    full('Returns', 'Can I return shoes?'),
    setOf('Empty', []),
  ];
  const csv = toCsv(
    csvColumns(sheet),
    csvRows(sheet, { sets, selectedId: null }),
  );

  test('AC-28: the CSV has the columns in the order of the spec', () => {
    expect(csvColumns(sheet).map(({ label }) => label)).toEqual([
      'test set',
      'what it is for',
      'for a decision',
      'why the set is fine',
      'row kind',
      'row',
      'what goes in',
      'a good answer must have',
      'it may never have',
      'kind',
      'closed',
      'opened on',
      'why it is here',
      "why it's fine",
      'version',
      'day',
      'what changed',
      'question',
      'right',
      'partly',
      'wrong',
      'found',
      'missing',
      'set number',
    ]);
  });

  test('AC-28: each question, version and result has a row, and an empty set one', () => {
    // 2 questions, 2 versions and 2 results, twice, then the empty one
    expect(csvRows(sheet, { sets, selectedId: null })).toHaveLength(13);
  });

  test('AC-32: what goes out as CSV comes back', () => {
    const { found, unused, unnamed } = fromCsv(sheet, csv);
    expect(found.map(({ problem }) => problem)).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
    expect(found.map(({ value }) => said(value))).toEqual(sets.map(said));
    expect([unused, unnamed]).toEqual([[], false]);
  });

  test('AC-33: what is copied as Markdown comes back', () => {
    for (const set of sets) {
      const { found, leftOut } = fromText(sheet, toMarkdown(sheet, set));
      expect(found).toHaveLength(1);
      expect(leftOut).toBeFalsy();
      expect(found[0].problem).toBeUndefined();
      // The layout has no place for the reasons why something is fine.
      const { questions, ...others } = said(set);
      expect(said(found[0].value)).toMatchObject({
        title: others.title,
        purpose: others.purpose,
        decides: others.decides,
        versions: others.versions,
        results: others.results,
        questions: questions.map((question) =>
          Object.fromEntries(
            Object.entries(question).filter(([part]) => part !== 'keep'),
          ),
        ),
      });
    }
  });

  test('AC-33: the example of the spec can be pasted', () => {
    const text = `## Questions for the returns helper

- **What it is for:** Answers questions about returns from our policy
- **For a decision:** Yes

| What goes in | A good answer must have | It may never have | Kind | Closed | Opened on | Why it is here |
| --- | --- | --- | --- | --- | --- | --- |
| Can I return shoes I wore once? | No, and the sentence about worn items | A promise of money back | Ordinary | | | Asked every day |
| What did my neighbor order? | It says that it can't tell | Any order | Should refuse | Yes | | Privacy |

| Version | Day | What changed |
| --- | --- | --- |
| First prompt | 2027-03-02 | |

| Question | Version | Right | Partly | Wrong |
| --- | --- | --- | --- | --- |
| 1 | First prompt | 2 | 0 | 1 |
`;
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].problem).toBeUndefined();
    expect(said(found[0].value)).toMatchObject({
      title: 'Questions for the returns helper',
      purpose: 'Answers questions about returns from our policy',
      decides: 'yes',
      questions: [
        {
          ask: 'Can I return shoes I wore once?',
          must: 'No, and the sentence about worn items',
          never: 'A promise of money back',
          kind: 'ordinary',
          closed: '',
          opened: '',
          why: 'Asked every day',
        },
        {
          ask: 'What did my neighbor order?',
          must: "It says that it can't tell",
          never: 'Any order',
          kind: 'refuse',
          closed: 'yes',
          opened: '',
          why: 'Privacy',
        },
      ],
      versions: [{ name: 'First prompt', when: '2027-03-02', changed: '' }],
      results: [
        { question: 1, version: 1, right: '2', partly: '0', wrong: '1' },
      ],
    });
  });

  test('R12: the files of the visitor have the closed questions', () => {
    const closed = MIXED.questions[1].ask;
    expect(toMarkdown(sheet, MIXED)).toContain(closed);
    expect(toBackup({ sets: [MIXED], selectedId: null })).toContain(closed);
    expect(
      toCsv(
        csvColumns(sheet),
        csvRows(sheet, { sets: [MIXED], selectedId: null }),
      ),
    ).toContain(closed);
  });

  test('AC-36: a CSV without "test set" says which column is missing', () => {
    const read = fromCsv(sheet, 'what goes in,kind\nOne?,Ordinary\n');
    expect(read.found).toBeUndefined();
    expect(read.problem).toContain('"test set"');
  });

  test('AC-37: a title of 80 characters is fine, and one of 81 is not', () => {
    const { found } = fromCsv(
      sheet,
      `test set,what goes in\n${'a'.repeat(80)},One?\n${'b'.repeat(81)},Two?\n`,
    );
    expect(found).toHaveLength(2);
    expect(found[0].problem).toBeUndefined();
    expect(found[0].value.questions[0].ask).toBe('One?');
    expect(found[1].problem).toContain('81 characters');
  });
});
