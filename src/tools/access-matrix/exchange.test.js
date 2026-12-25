import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { sheet } from './logic.js';
import { INVOICES, matrixOf, rowOf } from './testMatrix.js';

const HEADER =
  'matrix,row,role,thing,see,create,change,approve,delete,why,missing,matrix number';
const csv = (...matrices) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { matrices, selectedId: null }));
// What is in a matrix, without what an import makes new.
const partsOf = (matrix) => ({
  ...matrix,
  id: '',
  updatedAt: '',
  rows: matrix.rows.map((row) => ({ ...row, id: '' })),
});

const odd = matrixOf([
  ['=SUM(A1), "all"', 'Caf\u00e9 \u{1F680} | x', 'YN-?Y', '+3; or "more"'],
  ['-5', '@home', '-----', "'quoted"],
  ['007', '1.10', 'NNNNN'],
  ['x'.repeat(60), 'y'.repeat(60), 'YYYYY', 'z'.repeat(200)],
  ['Same', 'Same', 'Y????'],
  ['Same', 'Same', '????N'],
]);
const unfinished = matrixOf([
  ['Clerk', '', 'Y????'],
  ['', 'Invoice'],
  ['', '', '?????', 'Ask the owner'],
]);

describe('CSV', () => {
  test('AC-33: a row for each row, and one for an empty matrix', () => {
    const open = matrixOf([['Guest', 'Log', 'YN-N?']], 'Logs');
    expect(csv(INVOICES, matrixOf([], 'Empty'), open).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      'Invoices,1,Clerk,Invoice,Yes,Yes,Yes,No,No,,,1',
      'Invoices,2,Manager,Invoice,Yes,No,No,Yes,Yes,Only one that was never sent,,1',
      'Empty,,,,,,,,,,Add a row,2',
      'Logs,1,Guest,Log,Yes,No,N/A,No,,,Decide every action,3',
      '',
    ]);
  });

  test('AC-37: what goes out comes back, also with the same title', () => {
    const matrices = [INVOICES, odd, unfinished];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...matrices));
    expect(found.map(({ value }) => partsOf(value))).toEqual(
      matrices.map(partsOf),
    );
    expect(found.map(({ status }) => status)).toEqual([
      'Ready',
      'Say it once',
      'Name the role and the thing',
    ]);
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test.each([
    ['Yes', 'yes'],
    ['YES', 'yes'],
    ['y', 'yes'],
    ['Y', 'yes'],
    ['No', 'no'],
    ['n', 'no'],
    ['N', 'no'],
    ['N/A', 'none'],
    ['n/a', 'none'],
    ['Not applicable', 'none'],
    ['not applicable', 'none'],
    ['', ''],
    ['  ', ''],
    ['?', ''],
    ['na', 'none'],
  ])('R14: "%s" is read as "%s" for every action', (typed, value) => {
    const cells = Array(5).fill(typed).join(',');
    const { found } = fromCsv(
      sheet,
      `matrix,role,thing,see,create,change,approve,delete\nInvoices,Clerk,Invoice,${cells}\n`,
    );
    expect(found[0].value.rows).toMatchObject([
      {
        role: 'Clerk',
        thing: 'Invoice',
        see: value,
        create: value,
        change: value,
        approve: value,
        delete: value,
      },
    ]);
  });

  test('R14: any other answer is named, and the matrix is left out', () => {
    const { found } = fromCsv(
      sheet,
      'matrix,role,thing,approve\nInvoices,Clerk,Invoice,Maybe\n',
    );
    expect(found).toEqual([
      {
        title: 'Invoices',
        problem:
          'Row 2: "Maybe" is not known for "Approve". It can be "Yes", "No" or "N/A".',
      },
    ]);
  });

  test('R14: "missing" is skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'MISSING,Thing,Matrix,ROLE\nReady,Invoice,Invoices,Clerk\n',
    );
    expect(unused).toEqual([]);
    expect(found[0].status).toBe('Decide every action');
  });

  test('R14: a file with only titles gives matrices without rows', () => {
    const { found } = fromCsv(
      sheet,
      'matrix,role,thing,see,why\nInvoices,,,,\n',
    );
    expect(found[0]).toMatchObject({ detail: '0 rows.', status: 'Add a row' });
  });

  test.each([
    ['role', '"Role"', 60],
    ['thing', '"Thing"', 60],
    ['why', '"Why"', 200],
  ])('"%s" has a limit, and is never cut', (column, name, limit) => {
    const read = (length) =>
      fromCsv(sheet, `matrix,${column}\nInvoices,${'x'.repeat(length)}\n`)
        .found[0];
    expect(read(limit).value.rows[0][column]).toBe('x'.repeat(limit));
    expect(read(limit + 1)).toEqual({
      title: 'Invoices',
      problem: `Row 2: ${name} is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test('200 rows fit, and 201 do not', () => {
    const read = (number) =>
      fromCsv(sheet, `matrix,role\n${'Invoices,Clerk\n'.repeat(number)}`)
        .found[0];
    expect(read(200).value.rows).toHaveLength(200);
    expect(read(201)).toEqual({
      title: 'Invoices',
      problem: 'There are 201 rows. The limit is 200.',
    });
  });
});

describe('Markdown', () => {
  test('AC-32, AC-38: is the layout of the spec, and comes back', () => {
    const text = `## Invoices

| Role | Thing | See | Create | Change | Approve | Delete | Why |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Clerk | Invoice | Yes | Yes | Yes | No | No |  |
| Manager | Invoice | Yes | No | No | Yes | Yes | Only one that was never sent |
`;
    expect(toMarkdown(sheet, INVOICES)).toBe(text);
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(INVOICES));
  });

  test('an empty matrix says so, and comes back', () => {
    const text = toMarkdown(sheet, matrixOf([]));
    expect(text).toBe('## Invoices\n\nNo rows yet.\n');
    expect(fromText(sheet, text).found[0]).toMatchObject({
      title: 'Invoices',
      status: 'Add a row',
    });
  });

  test.each([
    ['odd text', odd],
    ['an unfinished matrix', unfinished],
  ])('%s comes back as it was', (_, matrix) => {
    const { found } = fromText(sheet, toMarkdown(sheet, matrix));
    expect(partsOf(found[0].value)).toEqual(partsOf(matrix));
  });
});

describe('R12: adding several at once', () => {
  const add = (text) => {
    let count = 0;
    const makeId = () => `new${(count += 1)}`;
    return addSeveral(sheet, INVOICES, 'rows', text, makeId);
  };

  test('AC-15: a role and a thing come in without answers', () => {
    const { item } = add('Guest\tInvoice\nGuest\tOrder\n');
    expect(item.rows).toEqual([
      ...INVOICES.rows,
      { id: 'new1', ...rowOf('Guest', 'Invoice') },
      { id: 'new2', ...rowOf('Guest', 'Order') },
    ]);
  });

  test('cells are in the order of the columns, and marks in front go', () => {
    const { item } = add(
      '- Guest\tInvoice\tyes\tn\tN/A\tNo\tY\tDrafts only\n2. Boss\tOrder\n',
    );
    expect(item.rows.slice(2)).toEqual([
      { id: 'new1', ...rowOf('Guest', 'Invoice', 'YN-NY', 'Drafts only') },
      { id: 'new2', ...rowOf('Boss', 'Order') },
    ]);
  });

  test.each([
    [
      'an answer that is not known',
      'Boss\tOrder\tMaybe',
      '"Maybe" is not known for "See". It can be "Yes", "No" or "N/A".',
    ],
    [
      'a thing that is too long',
      `Boss\t${'x'.repeat(61)}`,
      '"Thing" is 61 characters. The limit is 60.',
    ],
  ])('AC-9: %s is named, and nothing is added', (_, line, problem) => {
    const result = add(`Guest\tOrder\n${line}\n`);
    expect(result).toEqual({
      problem: `Line 2: ${problem} Nothing was added.`,
    });
  });
});

describe('R12: a pasted line with the headings', () => {
  const paste = (text) =>
    addSeveral(sheet, matrixOf([]), 'rows', text, () => crypto.randomUUID());

  test.each([
    ['two columns', 'Role\tThing\n'],
    ['all columns', 'role\tTHING\tSee\tCreate\tChange\tApprove\tDelete\tWhy\n'],
  ])('is left out, with %s', (_, headings) => {
    const { item, message } = paste(`${headings}Clerk\tInvoice`);
    expect(item.rows.map(({ role }) => role)).toEqual(['Clerk']);
    expect(message).toBe(
      'Added 1 row. The line with the headings was left out.',
    );
  });

  test.each([
    ['only one word is a heading', 'Role\nClerk', ['Role', 'Clerk']],
    ['it is not all headings', 'Role\tInvoice', ['Role']],
    ['it comes later', 'Clerk\tInvoice\nRole\tThing', ['Clerk', 'Role']],
  ])('is a row when %s', (_, text, roles) => {
    const { item, message } = paste(text);
    expect(item.rows.map(({ role }) => role)).toEqual(roles);
    expect(message).not.toContain('headings');
  });

  test('alone is nothing to add', () => {
    expect(paste('Role\tThing')).toEqual({
      problem: 'There is nothing to add yet.',
    });
  });
});
