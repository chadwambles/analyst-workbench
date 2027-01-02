import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { fromCsv, fromText, readBackup } from '../../lib/sheet/in.js';
import {
  csvColumns,
  csvRows,
  toBackup,
  toMarkdown,
} from '../../lib/sheet/out.js';
import {
  changeField,
  copyItem,
  createItem,
  isFull,
  newRow,
  renameItem,
} from '../../lib/sheet/work.js';
import { counts, findingsOf, nextStep, setReason, sheet } from './logic.js';

const NOW = '2027-01-01T00:00:00.000Z';
const TABLES = ['steps', 'nevers', 'stops', 'keeps'];
// In pieces, so that no scanner takes it for a real key.
const KEY = ['AK', 'IA', 'Q3ZK7TWM', '2NB5XH4R'].join('');

const fresh = () => createItem(sheet, 'i1', NOW);
const rows = (table, list, id = 'i1') =>
  list.map((parts, index) =>
    newRow(sheet, table, `${id}-${table}-${index + 1}`, parts),
  );
const COUNT = {
  step: 'Count the tickets by kind',
  check: 'The counts add up to the total',
  undo: 'yes',
};
const SEND = {
  step: 'Send the report to the team',
  check: 'It is in the sent mail',
  undo: 'no',
  stop: 'Show me the report and who gets it, and wait for my yes',
};
// The set of the layout in the spec.
const report = ({ id = 'i1', steps, nevers, stops, ...fields } = {}) => ({
  ...createItem(sheet, id, NOW),
  title: 'Weekly report',
  name: 'weekly-report',
  does: 'Writes the weekly report of the support team.',
  when: 'When somebody asks for the weekly report, or on Friday.',
  whenNot: 'Reports about one customer.',
  needs: "The export of this week's tickets.",
  tools: 'The ticket export and the mail program.',
  outside: 'yes',
  result: 'One page with 3 numbers and 3 lines about them.',
  ...fields,
  steps: rows('steps', steps ?? [COUNT, SEND], id),
  nevers: rows(
    'nevers',
    (nevers ?? ['Name a customer in the report']).map((never) => ({ never })),
    id,
  ),
  stops: rows(
    'stops',
    (stops ?? ['The export is older than 7 days']).map((when) => ({ when })),
    id,
  ),
});
const empty = (id) => createItem(sheet, id, NOW);

// What is in a set, without what an import makes new.
const partsOf = (item) => ({
  ...item,
  id: '',
  updatedAt: '',
  ...Object.fromEntries(
    TABLES.map((table) => [
      table,
      item[table].map((row) => ({ ...row, id: '' })),
    ]),
  ),
});
const csvOf = (...sets) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { sets, selectedId: null }));
// The cells of a CSV, as a spreadsheet reads them.
function cellsOf(text) {
  const all = [];
  let line = [];
  for (const [, quoted, bare, end] of text
    .replace('\uFEFF', '')
    .matchAll(/(?:"((?:[^"]|"")*)"|([^,\r\n]*))(,|\r\n)/g)) {
    line.push(quoted === undefined ? bare : quoted.replaceAll('""', '"'));
    if (end !== ',') {
      all.push(line);
      line = [];
    }
  }
  return all;
}

describe('the sheet', () => {
  test('a new set has the title of the spec, and is empty', () => {
    expect(sheet.key).toBe('sets');
    expect(fresh()).toEqual({
      id: 'i1',
      title: 'Untitled instruction set',
      name: '',
      does: '',
      when: '',
      whenNot: '',
      needs: '',
      tools: '',
      outside: '',
      result: '',
      example: '',
      steps: [],
      nevers: [],
      stops: [],
      keeps: [],
      updatedAt: NOW,
    });
  });

  test.each(['', '   '])('AC-5: the title "%s" is untitled again', (title) => {
    expect(renameItem(sheet, report(), title).title).toBe(
      'Untitled instruction set',
    );
  });

  test('AC-5: a title has up to 80 characters', () => {
    const named = (length) =>
      renameItem(sheet, report(), 'x'.repeat(length)).title;
    expect(named(80)).toHaveLength(80);
    expect(named(81)).toHaveLength(80);
  });

  test('AC-4: a copy has everything in it, and the first stays as it was', () => {
    const first = report();
    const before = structuredClone(first);
    let last = 0;
    const copy = copyItem(sheet, first, () => `new-${(last += 1)}`, NOW);
    expect(partsOf(copy)).toEqual({
      ...partsOf(first),
      title: 'Copy of Weekly report',
    });
    expect(changeField(sheet, copy, 'does', 'Other').does).toBe('Other');
    expect(first).toEqual(before);
  });

  test.each([
    ['name', 64],
    ['does', 400],
    ['when', 350],
    ['whenNot', 200],
    ['needs', 1000],
    ['tools', 1000],
    ['result', 1000],
    ['example', 4000],
  ])('"%s" has up to %d characters', (part, limit) => {
    const change = (length) =>
      changeField(sheet, fresh(), part, 'x'.repeat(length))[part];
    expect(change(limit)).toHaveLength(limit);
    expect(change(limit + 1)).toHaveLength(limit);
  });

  test.each([
    ['steps', 'step', 500],
    ['steps', 'check', 300],
    ['steps', 'stop', 300],
    ['steps', 'why', 200],
    ['nevers', 'never', 300],
    ['stops', 'when', 300],
    ['keeps', 'finding', 40],
    ['keeps', 'part', 200],
    ['keeps', 'why', 200],
  ])('in "%s", "%s" has up to %d characters', (table, part, limit) => {
    expect(sheet.tables[table].parts[part].limit).toBe(limit);
  });

  test.each([
    ['steps', 40],
    ['nevers', 30],
    ['stops', 30],
    ['keeps', 60],
  ])('"%s" has up to %d rows', (table, limit) => {
    const item = (length) => ({
      ...fresh(),
      [table]: rows(table, Array(length).fill({})),
    });
    expect(isFull(sheet, item(limit - 1), table)).toBe(false);
    expect(isFull(sheet, item(limit), table)).toBe(true);
  });
});

const NAME = [
  'Give it a name',
  'Use small letters, numbers and hyphens, such as weekly-report.',
  'Go to "Name"',
];
const DOES = [
  'Say what it does',
  'What does the agent do, in one or two sentences?',
  'Go to "What it does"',
];
const WHEN = [
  'Say when to use it',
  'When should the agent use this? Name the words that people say when they want it.',
  'Go to "When to use it"',
];
const STEPS = [
  'Write the steps',
  'What does the agent do first?',
  'Add a step',
];
const OUTSIDE = [
  'Say if it reads text from others',
  'Does it read emails, web pages or files from others? They can hold text that looks like an instruction.',
  'Go to that question',
];
const RESULT = [
  'Say what the result looks like',
  'How do you see that it is done?',
  'Go to "What the result looks like"',
];

const expectStep = (item, [status, message, action]) => {
  expect(sheet.status(item)).toBe(status);
  expect(nextStep(item)).toMatchObject({ message, action });
};

describe('AC-20: the status and the callout', () => {
  test('everything is missing, and is filled in from the top down', () => {
    let item = { ...fresh(), steps: [] };
    const fill = (parts) => {
      item = { ...item, ...parts };
    };
    expectStep(item, NAME);
    fill({ name: 'weekly-report' });
    expectStep(item, DOES);
    fill({ does: 'Writes the weekly report.' });
    expectStep(item, WHEN);
    fill({ when: 'When somebody asks for the numbers.' });
    expectStep(item, STEPS);
    fill({
      steps: rows('steps', [
        { step: 'Send it', undo: 'no' },
        { step: 'Check everything' },
      ]),
    });
    expect(sheet.status(item)).toBe('Add a stop');
    fill({
      steps: rows('steps', [SEND, { step: 'Check everything' }]),
    });
    expectStep(item, OUTSIDE);
    fill({ outside: 'no' });
    expectStep(item, RESULT);
    fill({ result: 'One page.' });
    expect(sheet.status(item)).toBe('Look at what was found');
    fill({ steps: rows('steps', [SEND]) });
    expect(sheet.status(item)).toBe('Ready to try');
    expect(nextStep(item)).toBeNull();
  });

  test('a key comes before everything else', () => {
    const item = {
      ...fresh(),
      steps: rows('steps', [{ step: 'Count' }, { step: `Use ${KEY}` }]),
    };
    expectStep(item, [
      'Take out the key',
      'There is a password or a key in step 2. Anybody who gets these instructions can read it.',
      'Go to step 2',
    ]);
  });

  test('the callout never repeats the key', () => {
    for (const item of [
      report({ tools: KEY }),
      report({ name: KEY }),
      report({ steps: [{ step: KEY }] }),
    ]) {
      expect(sheet.status(item)).toBe('Take out the key');
      expect(JSON.stringify(nextStep(item))).not.toContain(KEY);
    }
  });

  test.each([
    ['name', '', NAME],
    ['name', '   ', NAME],
    ['name', 'Weekly report', NAME],
    ['name', 'weekly--report', NAME],
    ['name', 'x'.repeat(65), NAME],
    ['does', '', DOES],
    ['does', '  \n ', DOES],
    ['when', '', WHEN],
    ['when', '   ', WHEN],
    ['outside', '', OUTSIDE],
    ['result', '', RESULT],
    ['result', '   ', RESULT],
  ])('"%s" is "%s"', (part, value, step) => {
    expectStep(report({ [part]: value }), step);
  });

  test.each(['claude-report', 'my-anthropic-report', 'synced'])(
    'the name "%s" is not taken',
    (name) => {
      expect(sheet.status(report({ name }))).toBe('Give it a name');
    },
  );

  test('there are no steps', () => {
    expectStep(report({ steps: [] }), STEPS);
  });

  test.each(['', '   '])('a step has the words "%s"', (step) => {
    expect(sheet.status(report({ steps: [COUNT, { step }] }))).toBe(
      'Write the steps',
    );
  });

  test('a step that cannot be undone has no stop', () => {
    const steps = [
      COUNT,
      COUNT,
      COUNT,
      { step: 'Send the report to the team', undo: 'no' },
    ];
    expectStep(report({ steps }), [
      'Add a stop',
      "Step 4 sends something, and that can't be undone. What should the agent show you before it does that?",
      'Go to step 4',
    ]);
  });

  test('something was found', () => {
    const steps = [
      COUNT,
      {
        step: 'Delete files as you see fit',
        undo: 'agreed',
        why: 'Only files that the agent made itself',
      },
    ];
    expectStep(report({ steps }), [
      'Look at what was found',
      'Step 2 deletes files "as you see fit". Say which ones, or when to ask.',
      'Go to step 2',
    ]);
  });
});

describe('AC-21: everything that is needed is there', () => {
  test.each([
    ['the set of the spec', report()],
    [
      'without what can be empty',
      report({
        whenNot: '',
        needs: '',
        tools: '',
        example: '',
        nevers: [],
        stops: [],
      }),
    ],
    ['the longest name', report({ name: 'x'.repeat(64) })],
  ])('%s', (_, item) => {
    expect(sheet.status(item)).toBe('Ready to try');
    expect(nextStep(item)).toBeNull();
  });
});

describe('R4: the counts', () => {
  const shown = (item) =>
    counts(item).map(
      ({ count, words }) => `${count.toLocaleString('en-US')} ${words}`,
    );

  test('they have the words of the spec', () => {
    const steps = [
      COUNT,
      COUNT,
      SEND,
      SEND,
      COUNT,
      { step: 'Check everything' },
    ];
    expect(shown(report({ steps }))).toEqual([
      '6 steps',
      "2 marked as can't be undone",
      '1 to look at',
    ]);
  });

  test('zero is shown too', () => {
    expect(shown(fresh())).toEqual([
      '0 steps',
      "0 marked as can't be undone",
      '0 to look at',
    ]);
  });

  test('a finding with a reason is no longer counted', () => {
    const item = report({
      steps: [{ step: 'Check everything' }, { step: 'Do it properly' }],
    });
    expect(shown(item)[2]).toBe('2 to look at');
    const kept = setReason(item, findingsOf(item)[0], 'Step 2 says it');
    expect(shown(kept)[2]).toBe('1 to look at');
  });
});

const COLUMNS =
  'instruction set,name,what it does,when to use it,when not to use it,what it needs,what it can use,reads text from others,what the result looks like,example,row kind,row,text,how you see that it worked,can it be undone,stop first,finding,why,found,missing,set number'.split(
    ',',
  );
// One with a reason for a finding, as the tool writes it.
const withReason = (() => {
  const item = report({
    id: 'i2',
    steps: [COUNT, { step: 'Check everything' }],
  });
  return setReason(item, findingsOf(item)[0], 'The next step, "two", says it');
})();
const HARD = [
  '=SUM(A1), "all"',
  '+3 | -5',
  '-5',
  '@home',
  "'quoted",
  '1. One',
  '- One',
  '007',
  'Caf\u00e9 \u{1F680} <b> *x* `y`',
  'May 3, 2027',
  'C:\\new\\table',
];
const odd = report({
  id: 'i3',
  title: '=1+1, "odd"',
  does: HARD[0],
  when: HARD[1],
  whenNot: HARD[2],
  needs: HARD[3],
  tools: HARD[4],
  outside: 'no',
  result: HARD[5],
  example: '=1+1\n\n  two, "three"\n- four\n| five |\n```\nsix\n```',
  steps: [
    ...HARD.map((text) => ({
      step: text,
      check: text,
      undo: 'nothing',
      stop: text,
      why: text,
    })),
    { step: 'Same' },
    { step: 'Same' },
    { step: '', undo: 'no' },
    { step: 'Send it', undo: 'agreed', why: 'It goes to me only' },
    { step: 'x'.repeat(500), check: 'y'.repeat(300), why: 'z'.repeat(200) },
  ],
  nevers: [...HARD, 'Guess', 'Guess'],
  stops: [...HARD, 'It is late', 'It is late'],
});
const ALL = [
  ['finished', report()],
  ['with a reason', withReason],
  ['odd', odd],
  ['with only steps', report({ id: 'i4', nevers: [], stops: [] })],
  ['empty', empty('i5')],
];

describe('CSV', () => {
  test('AC-27: the columns are in the order of the spec', () => {
    expect(cellsOf(csvOf(report()))[0]).toEqual(COLUMNS);
  });

  test('AC-27: a row for each step, line, moment and reason, and one without any', () => {
    // 2 steps, 1 never and 1 stop. Then 2, 1, 1 and a reason. Then an empty one.
    const [, ...lines] = cellsOf(csvOf(report(), withReason, empty('i5')));
    const numbers = lines.map((line) => line[COLUMNS.indexOf('set number')]);
    expect(numbers.join('')).toBe('1111222223');
    for (const line of lines) expect(line).toHaveLength(COLUMNS.length);
    const kinds = lines.slice(4, 9).map((line) => line[10]);
    expect(new Set(kinds).size).toBe(4);
    expect(lines.at(-1)[0]).toBe('Untitled instruction set');
  });

  test('what it says about a step', () => {
    const [, , line] = cellsOf(csvOf(report()));
    const cell = (name) => line[COLUMNS.indexOf(name)];
    expect(cell('instruction set')).toBe('Weekly report');
    expect(cell('name')).toBe('weekly-report');
    expect(cell('reads text from others')).toBe('Yes');
    expect(cell('text')).toBe('Send the report to the team');
    expect(cell('how you see that it worked')).toBe('It is in the sent mail');
    expect(cell('can it be undone')).toBe('No');
    expect(cell('stop first')).toBe(SEND.stop);
    expect(cell('missing')).toBe('');
  });

  test.each([
    ['', ''],
    ['yes', 'Yes'],
    ['no', 'No'],
    ['nothing', 'It changes nothing'],
    ['agreed', 'No, and it was agreed before'],
  ])('"%s" under "Can it be undone?" is "%s"', (undo, words) => {
    const item = report({ steps: [{ step: 'Count', undo }] });
    const [, line] = cellsOf(csvOf(item));
    expect(line[COLUMNS.indexOf('can it be undone')]).toBe(words);
    const { found } = fromCsv(sheet, csvOf(item));
    expect(found[0].value.steps[0].undo).toBe(undo);
  });

  test('"missing" has the status', () => {
    const [, line] = cellsOf(csvOf(report({ name: '' })));
    expect(line[COLUMNS.indexOf('missing')]).toBe('Give it a name');
  });

  test('AC-28: no cell starts like a formula', () => {
    const text = csvOf(odd);
    expect(text).toContain('"\'=SUM(A1), ""all"""');
    for (const cell of cellsOf(text).flat()) {
      expect(cell).not.toMatch(/^[=+@]/);
    }
  });

  test('AC-31: everything comes back, also with the same title twice', () => {
    const sets = [...ALL.map(([, item]) => item), report({ id: 'i6' })];
    const { found, unused, unnamed } = fromCsv(sheet, csvOf(...sets));
    expect(found.map(({ value }) => partsOf(value))).toEqual(sets.map(partsOf));
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test('AC-37: semicolons, and the columns in another order and letter case', () => {
    const reordered = cellsOf(csvOf(report(), withReason))
      .map((line, index) =>
        [...line]
          .reverse()
          .map((cell) => (index === 0 ? cell.toUpperCase() : cell))
          .map((cell) => `"${cell.replaceAll('"', '""')}"`)
          .join(';'),
      )
      .join('\r\n');
    const { found } = fromCsv(sheet, reordered);
    expect(found.map(({ value }) => partsOf(value))).toEqual(
      [report(), withReason].map(partsOf),
    );
  });

  test('AC-35: the column that is not there is named', () => {
    expect(fromCsv(sheet, 'name,text\nweekly-report,Count\n')).toEqual({
      problem: 'The file has no "instruction set" column. Nothing was added.',
    });
  });

  test('AC-36: a title of 81 characters is left out, and the other is not', () => {
    const text = `instruction set,name\nGood,good\n${'x'.repeat(81)},long\n`;
    const { found } = fromCsv(sheet, text);
    expect(found).toHaveLength(2);
    expect(found[0].value).toMatchObject({ title: 'Good', name: 'good' });
    expect(found[1].value).toBeUndefined();
    expect(found[1].problem).toBe(
      'The title is 81 characters. The limit is 80.',
    );
  });

  test.each([
    ['name', 64],
    ['what it does', 400],
    ['when to use it', 350],
    ['when not to use it', 200],
    ['what it needs', 1000],
    ['what it can use', 1000],
    ['what the result looks like', 1000],
    ['example', 4000],
  ])('a text over the limit of "%s" is never cut', (column, limit) => {
    const read = (length) =>
      fromCsv(sheet, `instruction set,${column}\nA,${'x'.repeat(length)}\n`)
        .found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1).value).toBeUndefined();
    expect(read(limit + 1).problem).toContain(
      `is ${limit + 1} characters. The limit is ${limit}.`,
    );
  });

  test('40 steps fit, and 41 do not', () => {
    const read = (length) => {
      const steps = Array(length).fill({ step: 'Count' });
      return fromCsv(sheet, csvOf(report({ steps }))).found[0];
    };
    expect(read(40).value.steps).toHaveLength(40);
    expect(read(41).value).toBeUndefined();
    expect(read(41).problem).toContain('41');
  });

  test('a field cannot differ from row to row', () => {
    const cells = cellsOf(csvOf(report()));
    cells[2][COLUMNS.indexOf('what it does')] = 'Something else';
    const text = cells
      .map((line) => line.map((cell) => `"${cell}"`).join(','))
      .join('\r\n');
    const { found } = fromCsv(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].value).toBeUndefined();
    expect(found[0].problem).toContain('"what it does" is different');
  });

  test('AC-38: text after the last column, and under no heading', () => {
    const after = fromCsv(sheet, 'instruction set,name\nA,a,more\n');
    expect(after.found[0].value).toBeUndefined();
    expect(after.found[0].problem).toBeTruthy();
    const under = fromCsv(sheet, 'instruction set,,name\nA,more,a\n');
    expect(under.unnamed).toBe(true);
    expect(under.found[0].value.name).toBe('a');
  });
});

describe('Markdown', () => {
  const LAYOUT = `## Weekly report

- **Name:** weekly-report
- **What it does:** Writes the weekly report of the support team.
- **When to use it:** When somebody asks for the weekly report, or on Friday.
- **When not to use it:** Reports about one customer.
- **What it needs:** The export of this week's tickets.
- **What it can use:** The ticket export and the mail program.
- **Reads text from others:** Yes
- **What the result looks like:** One page with 3 numbers and 3 lines about them.

| Step | How you see that it worked | Can it be undone? | Stop first | Why |
| --- | --- | --- | --- | --- |
| Count the tickets by kind | The counts add up to the total | Yes | | |
| Send the report to the team | It is in the sent mail | No | Show me the report and who gets it, and wait for my yes | |

| It may never |
| --- |
| Name a customer in the report |

| Stop and ask when |
| --- |
| The export is older than 7 days |
`;
  // An empty cell can have one space or two.
  const tight = (text) => text.replace(/\| +(?=\|)/g, '| ');

  test('AC-26: it is the layout of the spec', () => {
    expect(tight(toMarkdown(sheet, report()))).toBe(tight(LAYOUT));
  });

  test('AC-32: the layout of the spec comes back', () => {
    const { found } = fromText(sheet, LAYOUT);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready to try');
    expect(partsOf(found[0].value)).toEqual(partsOf(report()));
  });

  test.each(ALL)('AC-32: one that is %s comes back as it was', (_, item) => {
    const { found } = fromText(sheet, toMarkdown(sheet, item));
    expect(found).toHaveLength(1);
    expect(partsOf(found[0].value)).toEqual(partsOf(item));
  });

  test('the example comes after the tables, in a block with four marks', () => {
    const example = 'Tickets: 41\n\n  Solved: 38';
    const text = toMarkdown(sheet, report({ example }));
    expect(text).toMatch(/\n````\w*\nTickets: 41\n\n {2}Solved: 38\n````\n/);
    expect(text.indexOf('\n````')).toBeGreaterThan(text.lastIndexOf('\n|'));
  });

  test('marks around the whole text are ignored', () => {
    const { found } = fromText(sheet, `\`\`\`\n${LAYOUT}\`\`\``);
    expect(found).toHaveLength(1);
    expect(partsOf(found[0].value)).toEqual(partsOf(report()));
  });

  test('each heading starts a new one', () => {
    const { found } = fromText(sheet, `${LAYOUT}\n${LAYOUT}`);
    expect(found.map(({ value }) => partsOf(value))).toEqual([
      partsOf(report()),
      partsOf(report()),
    ]);
  });

  test('AC-39: a note after it is named, and is in no field', () => {
    const note = 'Tell me if you want it shorter.';
    const result = fromText(sheet, `${LAYOUT}\n${note}\n`);
    expect(JSON.stringify(result)).toContain(note);
    for (const { value } of result.found) {
      expect(JSON.stringify(value ?? '')).not.toContain(note);
    }
  });

  test('a SKILL.md from elsewhere is not read', () => {
    const skill =
      '---\nname: other\ndescription: Does a thing.\n---\n\n# Other\n\nDo the thing.\n';
    const { found = [] } = fromText(sheet, skill);
    expect(found.filter(({ value }) => value)).toEqual([]);
  });
});

describe('the backup', () => {
  test('it comes back as it was', () => {
    const data = { sets: ALL.map(([, item]) => item), selectedId: 'i2' };
    expect(readBackup(sheet, toBackup(data))).toEqual(data);
  });

  test.each([
    ['nothing', ''],
    ['no JSON', 'x'],
    ['another tool', '{"jobs":[],"selectedId":null}'],
    ['a set without a title', '{"sets":[{"id":"a"}],"selectedId":null}'],
    [
      'an answer that does not exist',
      toBackup({ sets: [report({ outside: 'maybe' })], selectedId: null }),
    ],
  ])('AC-30: it is not read: %s', (_, text) => {
    expect(readBackup(sheet, text)).toBeNull();
  });
});
