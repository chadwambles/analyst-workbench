import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

const HEADER =
  'checklist,the way back,when to go back,go or no-go,decided by,day,why,row,condition,kind,state,owner,evidence,waived by,reason,result,counts as,missing,checklist number';

const launch = (title, rows, parts = {}) => ({
  ...createItem(sheet, title, '2027-05-20T09:00:00.000Z'),
  title,
  ...parts,
  conditions: rows.map((row, index) =>
    newRow(sheet, 'conditions', `${title}-${index}`, row),
  ),
});
const csv = (...checklists) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { checklists, selectedId: null }));
// What is in a checklist, without what an import makes new.
const partsOf = (checklist) => ({
  ...checklist,
  id: '',
  updatedAt: '',
  conditions: checklist.conditions.map((row) => ({ ...row, id: '' })),
});

const shop = launch(
  'Shop',
  [
    {
      text: 'Orders arrive',
      state: 'done',
      owner: 'Ana',
      evidence: 'Report 7',
    },
    {
      text: 'Backups are tested',
      state: 'waived',
      owner: 'Ben',
      waivedBy: 'Ana',
      reason: 'It can wait, until June',
    },
    { text: 'It works in French', kind: 'nice', owner: 'Cas' },
  ],
  {
    back: 'Turn it back, fast',
    decision: 'go',
    by: 'Ana',
    day: 'May 3, 2027',
  },
);
const draft = launch('Shop', [
  { text: 'Backups are tested', state: 'done', owner: 'Ana' },
  { text: 'It works in French', kind: 'nice', state: 'waived', owner: 'Ana' },
]);
const odd = launch(
  'Odd',
  [
    { text: '=SUM(A1), "all"', owner: '@home', evidence: '-5' },
    {
      text: 'Caf\u00e9 \u{1F680} | x',
      state: 'waived',
      waivedBy: '+3',
      reason: "'quoted",
    },
    { text: '', kind: 'nice', evidence: '1.10' },
    { text: 'x'.repeat(200), owner: 'y'.repeat(80), reason: 'z'.repeat(300) },
    { text: '007', state: 'done' },
    { text: '007', state: 'done' },
  ],
  {
    back: '=1+1',
    trigger: '- 5 failed',
    decision: 'no',
    by: '"Ana"',
    day: '29 February',
    why: '1. It is late',
  },
);
const empty = launch('Empty', []);

describe('CSV', () => {
  test('AC-34: a row for each condition, and one for a checklist without any', () => {
    // The apostrophe keeps a spreadsheet from making a date of the day.
    expect(csv(shop, draft, empty).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      `Shop,"Turn it back, fast",,Go,Ana,"'May 3, 2027",,1,Orders arrive,Must-have,Done,Ana,Report 7,,,"Decided: go. Ana, May 3, 2027",Done,,1`,
      `Shop,"Turn it back, fast",,Go,Ana,"'May 3, 2027",,2,Backups are tested,Must-have,Waived,Ben,,Ana,"It can wait, until June","Decided: go. Ana, May 3, 2027",Waived,,1`,
      `Shop,"Turn it back, fast",,Go,Ana,"'May 3, 2027",,3,It works in French,Nice-to-have,Open,Cas,,,,"Decided: go. Ana, May 3, 2027",Open,,1`,
      'Shop,,,,,,,1,Backups are tested,Must-have,Done,Ana,,,,Not ready,Open,Show the evidence,2',
      'Shop,,,,,,,2,It works in French,Nice-to-have,Waived,Ana,,,,Not ready,Waived,Show the evidence,2',
      'Empty,,,,,,,,,,,,,,,,,Add a condition,3',
      '',
    ]);
  });

  test('"missing" is empty when it is ready to decide', () => {
    const lines = csv({ ...shop, decision: '', by: '', day: '' }).split('\r\n');
    expect(lines[1]).toBe(
      'Shop,"Turn it back, fast",,,,,,1,Orders arrive,Must-have,Done,Ana,Report 7,,,Ready to decide,Done,,1',
    );
  });

  test('AC-38: what goes out comes back, also with the same title', () => {
    const all = [shop, draft, odd, empty];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...all));
    expect(found.map(({ value }) => partsOf(value))).toEqual(all.map(partsOf));
    expect(found.map(({ status, ready }) => [status, ready])).toEqual([
      ['Decided', true],
      ['Show the evidence', false],
      ['Write every condition', false],
      ['Add a condition', false],
    ]);
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test('"Ready to decide" is ready in the preview', () => {
    const { found } = fromCsv(sheet, csv({ ...shop, decision: '' }));
    expect(found[0]).toMatchObject({
      detail: '3 conditions.',
      status: 'Ready to decide',
      ready: true,
    });
  });

  test('what the tool works out is skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'RESULT,Counts as,MISSING,Condition,Checklist\nDecided: go,Done,,Orders arrive,Shop\n',
    );
    expect(unused).toEqual([]);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Give every condition an owner');
    expect(partsOf(found[0].value)).toEqual(
      partsOf(launch('Shop', [{ text: 'Orders arrive' }])),
    );
  });

  test.each([
    ['the way back,result', 'Turn it off,Not ready', 'Add a condition', 0],
    ['row', '1', 'Write every condition', 1],
  ])('no text for a condition, under "%s"', (columns, cells, status, rows) => {
    const { found } = fromCsv(sheet, `checklist,${columns}\nShop,${cells}\n`);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe(status);
    expect(found[0].value.conditions).toHaveLength(rows);
  });

  const readOne = (column, text) =>
    fromCsv(sheet, `checklist,condition,${column}\nShop,One,${text}\n`)
      .found[0];

  test.each([
    ['kind', 'MUST-HAVE', 'must'],
    ['kind', 'must', 'must'],
    ['kind', 'Must have', 'must'],
    ['kind', '', 'must'],
    ['kind', 'nice-to-have', 'nice'],
    ['kind', 'Nice', 'nice'],
    ['kind', 'nice to have', 'nice'],
    ['state', 'OPEN', 'open'],
    ['state', '', 'open'],
    ['state', 'done', 'done'],
    ['state', 'Waived', 'waived'],
  ])('"%s" of "%s" is read as %s', (column, text, value) => {
    expect(readOne(column, text).value.conditions[0][column]).toBe(value);
  });

  test.each([
    ['GO', 'go'],
    ['no-go', 'no'],
    ['No go', 'no'],
    ['Not decided yet', ''],
    ['', ''],
  ])('"go or no-go" of "%s" is read as "%s"', (text, value) => {
    expect(readOne('go or no-go', text).value.decision).toBe(value);
  });

  test.each([
    [
      'kind',
      'maybe',
      'Row 2: "maybe" is not known for "Kind". It can be "Must-have" or "Nice-to-have".',
    ],
    [
      'state',
      'busy',
      'Row 2: "busy" is not known for "State". It can be "Open", "Done" or "Waived".',
    ],
    [
      'go or no-go',
      'maybe',
      '"maybe" is not known for "Go or no-go". It can be "Go" or "No-go".',
    ],
  ])('"%s" of "%s" is a problem', (column, text, problem) => {
    expect(readOne(column, text)).toEqual({ title: 'Shop', problem });
  });

  test.each([
    ['the way back', 'The way back', 300, ''],
    ['when to go back', 'When to go back', 200, ''],
    ['decided by', 'Decided by', 80, ''],
    ['day', 'Day', 40, ''],
    ['why', 'Why', 300, ''],
    ['condition', 'Condition', 200, 'Row 2: '],
    ['owner', 'Owner', 80, 'Row 2: '],
    ['evidence', 'Evidence', 300, 'Row 2: '],
    ['waived by', 'Waived by', 80, 'Row 2: '],
    ['reason', 'Reason', 300, 'Row 2: '],
  ])('"%s" has a limit, and is never cut', (column, name, limit, where) => {
    const read = (length) =>
      fromCsv(sheet, `checklist,${column}\nShop,${'x'.repeat(length)}\n`)
        .found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1)).toEqual({
      title: 'Shop',
      problem: `${where}"${name}" is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test('100 conditions fit, and 101 do not', () => {
    const read = (number) =>
      fromCsv(sheet, `checklist,condition\n${'Shop,One\n'.repeat(number)}`)
        .found[0];
    expect(read(100).value.conditions).toHaveLength(100);
    expect(read(101)).toEqual({
      title: 'Shop',
      problem: 'There are 101 conditions. The limit is 100.',
    });
  });

  test('the way back cannot differ from row to row', () => {
    const { found } = fromCsv(
      sheet,
      'checklist,condition,the way back\nShop,One,Turn it off\nShop,Two,Wait\n',
    );
    expect(found).toEqual([
      {
        title: 'Shop',
        problem:
          'Rows 2 and 3 have the same title, but "the way back" is different.',
      },
    ]);
  });
});

describe('Markdown', () => {
  test('AC-33: is the layout of the spec, and comes back', () => {
    const checklist = launch(
      'New online store',
      [
        {
          text: 'A test order arrives at the warehouse',
          state: 'done',
          owner: 'Warehouse lead',
          evidence: 'Three test orders on April 28',
        },
        {
          text: 'Backups are tested',
          state: 'waived',
          owner: 'Operations lead',
          waivedBy: 'The head of sales',
          reason: 'The old system keeps its own backups until June',
        },
        {
          text: 'The store works in Spanish',
          kind: 'nice',
          owner: 'Content lead',
        },
      ],
      {
        back: 'Turn the old store back on. It takes 10 minutes',
        trigger: 'More than 5 failed payments in 10 minutes',
      },
    );
    const text = `## New online store

- **The way back:** Turn the old store back on. It takes 10 minutes
- **When to go back:** More than 5 failed payments in 10 minutes
- **Result:** Ready to decide

| Condition | Kind | State | Owner | Evidence | Waived by | Reason | Counts as |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A test order arrives at the warehouse | Must-have | Done | Warehouse lead | Three test orders on April 28 |  |  | Done |
| Backups are tested | Must-have | Waived | Operations lead |  | The head of sales | The old system keeps its own backups until June | Waived |
| The store works in Spanish | Nice-to-have | Open | Content lead |  |  |  | Open |
`;
    expect(toMarkdown(sheet, checklist)).toBe(text);
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready to decide');
    expect(partsOf(found[0].value)).toEqual(partsOf(checklist));
  });

  test.each([
    ['decided', shop],
    ['unfinished', draft],
    ['odd', odd],
    ['empty', empty],
  ])('AC-39: one that is %s comes back as it was', (_, checklist) => {
    const { found } = fromText(sheet, toMarkdown(sheet, checklist));
    expect(found).toHaveLength(1);
    expect(partsOf(found[0].value)).toEqual(partsOf(checklist));
  });

  test('done without evidence counts as open', () => {
    expect(toMarkdown(sheet, draft)).toContain(
      '| Backups are tested | Must-have | Done | Ana |  |  |  | Open |',
    );
  });

  test('an empty checklist says so', () => {
    expect(toMarkdown(sheet, empty)).toBe('## Empty\n\nNo conditions yet.\n');
  });
});

describe('R13: adding several at once', () => {
  const add = (text, item = empty) => {
    let last = 0;
    return addSeveral(sheet, item, 'conditions', text, () => `n${(last += 1)}`);
  };

  test('AC-8: the cells are in the order of the columns, and go to the end', () => {
    const { item, message } = add(
      'Backups are tested\tmust have\twaived\tBen\t\tAna\tJune\nIt works in French\tnice\n',
      draft,
    );
    expect(message).toBe('Added 2 conditions.');
    expect(item.conditions).toEqual([
      ...draft.conditions,
      newRow(sheet, 'conditions', 'n1', {
        text: 'Backups are tested',
        state: 'waived',
        owner: 'Ben',
        waivedBy: 'Ana',
        reason: 'June',
      }),
      newRow(sheet, 'conditions', 'n2', {
        text: 'It works in French',
        kind: 'nice',
      }),
    ]);
  });

  test('marks in front are taken off', () => {
    for (const text of ['- One\n- Two', '1. One\n2. Two']) {
      expect(add(text).item.conditions.map((row) => row.text)).toEqual([
        'One',
        'Two',
      ]);
    }
  });

  test('a line with only the headings is left out, and the message says so', () => {
    const { item, message } = add('Condition\tKind\nOne\tNice-to-have\n');
    expect(item.conditions).toHaveLength(1);
    expect(message).toBe(
      'Added 1 condition. The line with the headings was left out.',
    );
  });

  test('AC-9: the first line with a problem is named', () => {
    expect(add(`One\n${'x'.repeat(200)}`).item.conditions).toHaveLength(2);
    expect(add(`One\n${'x'.repeat(201)}\n${'x'.repeat(202)}`)).toEqual({
      problem:
        'Line 2: "Condition" is 201 characters. The limit is 200. Nothing was added.',
    });
    expect(add('One\tmaybe')).toEqual({
      problem:
        'Line 1: "maybe" is not known for "Kind". It can be "Must-have" or "Nice-to-have". Nothing was added.',
    });
  });

  test('AC-10: 100 conditions fit, and one more does not', () => {
    const { item } = add('One\n'.repeat(100));
    expect(item.conditions).toHaveLength(100);
    expect(add('Two', item)).toEqual({
      problem:
        'That would make 101 conditions. The limit is 100. Nothing was added.',
    });
  });
});
