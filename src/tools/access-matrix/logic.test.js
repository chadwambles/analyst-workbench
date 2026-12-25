import { describe, expect, test } from 'vitest';
import { counts, nextStep, sheet, STATUS } from './logic.js';
import { ACTIONS, INVOICES, matrixOf } from './testMatrix.js';

const goToRow = (number, part) => ({
  action: `Go to row ${number}`,
  goTo: { row: `r${number}`, part },
});
// The spec says which row, and not which cell of it.
const someCell = expect.any(String);
const addThis = (role, thing) => ({
  action: 'Add this row',
  goTo: { add: 'rows', parts: { role, thing } },
});
const messageOf = (rows) => nextStep(matrixOf(rows)).message;

test('the sheet has the names and limits of the spec', () => {
  const choices = { yes: 'Yes', no: 'No', none: 'N/A' };
  expect(sheet).toMatchObject({
    key: 'matrices',
    item: 'matrix',
    items: 'matrices',
    untitled: 'Untitled matrix',
    column: 'matrix',
    ready: 'Ready',
    tables: {
      rows: {
        item: 'row',
        items: 'rows',
        limit: 200,
        parts: {
          role: { name: 'role', limit: 60 },
          thing: { name: 'thing', limit: 60 },
          see: { name: 'see', choices },
          create: { name: 'create', choices },
          change: { name: 'change', choices },
          approve: { name: 'approve', choices },
          delete: { name: 'delete', choices },
          why: { name: 'why', limit: 200 },
        },
      },
    },
  });
  expect(sheet.fields).toEqual({});
  expect(Object.keys(sheet.tables)).toEqual(['rows']);
  // The order of the columns in the CSV.
  expect(Object.keys(sheet.tables.rows.parts)).toEqual([
    'role',
    'thing',
    'see',
    'create',
    'change',
    'approve',
    'delete',
    'why',
  ]);
});

test('the statuses have the words of the spec', () => {
  expect(Object.values(STATUS).sort()).toEqual(
    [
      'Add a row',
      'Name the role and the thing',
      'Say it once',
      'Cover every role',
      'Decide every action',
      'Let them see it',
      'Check who approves',
      'Say why they may delete',
      'Find who can do it',
      'Ready',
    ].sort(),
  );
});

describe('R1 and R3: the status and the callout', () => {
  test.each([
    [
      'a new matrix',
      [],
      'Add a row',
      {
        message: 'Who uses it, and what is in it?',
        action: 'Add a row',
        goTo: { add: 'rows', parts: {} },
      },
    ],
    [
      'AC-12: a row without a role',
      [
        ['Clerk', 'Invoice', 'YYYNN'],
        ['', 'Invoice', 'YNNYN'],
      ],
      'Name the role and the thing',
      {
        message: 'Row 2 has no role. Who is it about?',
        ...goToRow(2, 'role'),
      },
    ],
    [
      'AC-12: a row without a thing',
      [
        ['Clerk', 'Invoice', 'YYYNN'],
        ['Manager', '', 'YNNYN'],
      ],
      'Name the role and the thing',
      {
        message: 'Row 2 has no thing. What is it that they may see or change?',
        ...goToRow(2, 'thing'),
      },
    ],
    [
      'a row without both',
      [['', '']],
      'Name the role and the thing',
      {
        message: 'Row 1 has no role. Who is it about?',
        ...goToRow(1, 'role'),
      },
    ],
    [
      'a role of only spaces',
      [['   ', 'Invoice', 'YYYYY', 'Two people']],
      'Name the role and the thing',
      {
        message: 'Row 1 has no role. Who is it about?',
        ...goToRow(1, 'role'),
      },
    ],
    [
      'a thing of only spaces',
      [['Clerk', '   ', 'YYYYY', 'Two people']],
      'Name the role and the thing',
      {
        message: 'Row 1 has no thing. What is it that they may see or change?',
        ...goToRow(1, 'thing'),
      },
    ],
    [
      'AC-13: a role and a thing twice',
      [
        ['Clerk', 'Invoice', 'YYYNN'],
        ['Manager', 'Invoice', 'YNNYN'],
        ['Clerk', 'Invoice', 'YNNNN'],
      ],
      'Say it once',
      {
        message:
          'Rows 1 and 3 are both about "Clerk" and "Invoice". Which one is right?',
        ...goToRow(3, someCell),
      },
    ],
    [
      'AC-16: a role and a thing without a row',
      [
        ['Clerk', 'Invoice', 'YYYYY', 'Two people'],
        ['Clerk', 'Order', 'YYYYY', 'Two people'],
        ['Guest', 'Order', 'YNNNN'],
      ],
      'Cover every role',
      {
        message: 'What may "Guest" do with "Invoice"? Nobody has said.',
        ...addThis('Guest', 'Invoice'),
      },
    ],
    [
      'AC-14: an action without an answer',
      [['Clerk', 'Invoice', 'YYYN?']],
      'Decide every action',
      {
        message: 'May "Clerk" delete "Invoice"?',
        ...goToRow(1, 'delete'),
      },
    ],
    [
      'AC-18: a role that can change what it does not see',
      [['Clerk', 'Invoice', 'NNYNN']],
      'Let them see it',
      {
        message: '"Clerk" may change "Invoice", but not see it. Is that right?',
        ...goToRow(1, someCell),
      },
    ],
    [
      'AC-19: a role that can create and approve',
      [['Clerk', 'Invoice', 'YYNYN']],
      'Check who approves',
      {
        message:
          '"Clerk" may create "Invoice" and approve it too. Who checks their work?',
        ...goToRow(1, 'why'),
      },
    ],
    [
      'AC-20: a role that can delete',
      [['Clerk', 'Invoice', 'YNNNY']],
      'Say why they may delete',
      {
        message: 'Why may "Clerk" delete "Invoice"? What if it is a mistake?',
        ...goToRow(1, 'why'),
      },
    ],
    [
      'AC-21: an action nobody can do',
      [['Clerk', 'Invoice', 'YYYNY', 'Drafts only']],
      'Find who can do it',
      {
        message:
          'Nobody may approve "Invoice". Who can, or does it never happen?',
        ...goToRow(1, 'approve'),
      },
    ],
  ])('%s', (_, rows, status, next) => {
    const matrix = matrixOf(rows);
    expect(sheet.status(matrix)).toBe(status);
    expect(nextStep(matrix)).toEqual(next);
  });

  test('AC-23: nothing missing', () => {
    expect(sheet.status(INVOICES)).toBe('Ready');
    expect(nextStep(INVOICES)).toBeNull();
  });

  test('the first status that fits wins, whatever comes after it', () => {
    // Each one puts right what the one before it says.
    const steps = [
      [],
      [
        ['Clerk', 'Invoice', 'NY??Y'],
        ['Clerk', 'Invoice', 'NY??Y'],
        ['Guest', ''],
      ],
      [
        ['Clerk', 'Invoice', 'NY??Y'],
        ['Clerk', 'Invoice', 'NY??Y'],
        ['Guest', 'Order', 'NY??Y'],
      ],
      [
        ['Clerk', 'Invoice', 'NYNY?'],
        ['Guest', 'Order', 'NYNY?'],
      ],
      [['Clerk', 'Invoice', 'NYNY?']],
      [['Clerk', 'Invoice', 'NYNYY']],
      [['Clerk', 'Invoice', 'YYNYY']],
      [['Clerk', 'Invoice', 'YNNYY']],
      [['Clerk', 'Invoice', 'YNNYY', 'Drafts only']],
      [['Clerk', 'Invoice', 'Y--YY', 'Drafts only']],
    ];
    expect(steps.map((rows) => sheet.status(matrixOf(rows)))).toEqual([
      'Add a row',
      'Name the role and the thing',
      'Say it once',
      'Cover every role',
      'Decide every action',
      'Let them see it',
      'Check who approves',
      'Say why they may delete',
      'Find who can do it',
      'Ready',
    ]);
  });

  test.each([
    [
      'no name',
      [
        ['Clerk', 'Invoice'],
        ['Guest', ''],
        ['', 'Invoice'],
      ],
      'Row 2 has no thing. What is it that they may see or change?',
    ],
    [
      'no answer, also when a later row misses an earlier action',
      [
        ['Clerk', 'Invoice', 'YYYN?'],
        ['Guest', 'Invoice', '?YYNN'],
      ],
      'May "Clerk" delete "Invoice"?',
    ],
    [
      'not seen, also when a later row has an earlier action',
      [
        ['Clerk', 'Invoice', 'NNNNY'],
        ['Guest', 'Invoice', 'NYNNN'],
      ],
      '"Clerk" may delete "Invoice", but not see it. Is that right?',
    ],
    [
      'approving their own work',
      [
        ['Boss', 'Invoice', 'YYYYY', 'It is their shop'],
        ['Clerk', 'Invoice', 'YNYYN'],
        ['Guest', 'Invoice', 'YYNYN'],
      ],
      '"Clerk" may change "Invoice" and approve it too. Who checks their work?',
    ],
    [
      'deleting',
      [
        ['Clerk', 'Invoice', 'YYYNN'],
        ['Guest', 'Invoice', 'YNNNY'],
        ['Boss', 'Invoice', 'YNNYY'],
      ],
      'Why may "Guest" delete "Invoice"? What if it is a mistake?',
    ],
  ])('the first row with the problem is named: %s', (_, rows, message) => {
    expect(messageOf(rows)).toBe(message);
  });
});

describe('AC-13: the same role and thing', () => {
  test.each([
    ['another letter case', 'CLERK', 'invoice'],
    ['spaces around it', '  Clerk ', ' Invoice  '],
  ])('%s is the same', (_, role, thing) => {
    const matrix = matrixOf([
      ['Clerk', 'Invoice', 'YYYNN'],
      [role, thing, 'YNNYN'],
    ]);
    expect(sheet.status(matrix)).toBe('Say it once');
    // The spec does not say which of the two spellings is named.
    expect(nextStep(matrix).message).toMatch(
      /^Rows 1 and 2 are both about "\s*clerk\s*" and "\s*invoice\s*"\. Which one is right\?$/i,
    );
  });

  test('more spaces between two words are the same', () => {
    const matrix = matrixOf([
      ['Shop owner', 'Invoice', 'Y----'],
      ['Shop   owner', 'Invoice', 'Y----'],
    ]);
    expect(sheet.status(matrix)).toBe('Say it once');
  });

  test.each([
    ['another role', 'Clerk 2', 'Invoice'],
    ['another thing', 'Clerk', 'Invoice 2'],
  ])('%s is not the same', (_, role, thing) => {
    const matrix = matrixOf([
      ['Clerk', 'Invoice', 'Y----'],
      [role, thing, 'Y----'],
    ]);
    expect(sheet.status(matrix)).toBe('Ready');
  });
});

describe('R8: every role and every thing', () => {
  test('the first role comes first, and then its first thing', () => {
    // Missing: Clerk with Order and Log, Guest with Invoice and Log, Boss with
    // Invoice and Order.
    const rows = [
      ['Clerk', 'Invoice'],
      ['Guest', 'Order'],
      ['Boss', 'Log'],
    ];
    expect(nextStep(matrixOf(rows))).toEqual({
      message: 'What may "Clerk" do with "Order"? Nobody has said.',
      ...addThis('Clerk', 'Order'),
    });
  });

  test('a row in another letter case covers it', () => {
    const matrix = matrixOf([
      ['Clerk', 'Invoice', 'Y----'],
      ['Guest', 'Order', 'Y----'],
      ['clerk', 'ORDER', 'Y----'],
      ['GUEST', 'invoice', 'Y----'],
    ]);
    expect(sheet.status(matrix)).toBe('Ready');
  });
});

describe('AC-14: every action needs an answer', () => {
  test.each([
    ['see', '?????'],
    ['create', 'Y????'],
    ['change', 'YN???'],
    ['approve', 'YNN??'],
    ['delete', 'YNN-?'],
  ])('%s is asked for in its turn', (action, answers) => {
    const matrix = matrixOf([['Clerk', 'Invoice', answers]]);
    expect(nextStep(matrix)).toEqual({
      message: `May "Clerk" ${action} "Invoice"?`,
      ...goToRow(1, action),
    });
  });

  test('"N/A" is an answer', () => {
    expect(sheet.status(matrixOf([['Clerk', 'Log', '-----']]))).toBe('Ready');
  });
});

describe('AC-18: they have to see it', () => {
  test.each([
    ['create', 'NYNNN'],
    ['change', 'NNYNN'],
    ['approve', 'NNNYN'],
    ['delete', 'NNNNY'],
    ['create', 'NYYYY'],
  ])('to %s it, with the first action named (%s)', (action, answers) => {
    const matrix = matrixOf([['Clerk', 'Invoice', answers, 'A reason']]);
    expect(sheet.status(matrix)).toBe('Let them see it');
    expect(nextStep(matrix).message).toBe(
      `"Clerk" may ${action} "Invoice", but not see it. Is that right?`,
    );
  });

  test('a role that can do nothing does not have to', () => {
    const matrix = matrixOf([
      ['Clerk', 'Invoice', 'Y----'],
      ['Guest', 'Invoice', 'NNNNN'],
    ]);
    expect(sheet.status(matrix)).toBe('Ready');
  });
});

describe('AC-19 and R9: approving your own work', () => {
  test.each([
    ['create', 'YYNY-'],
    ['change', 'YNYY-'],
    ['create', 'YYYY-'],
  ])('who can %s it is asked about (%s)', (action, answers) => {
    const matrix = matrixOf([['Clerk', 'Invoice', answers]]);
    expect(sheet.status(matrix)).toBe('Check who approves');
    expect(nextStep(matrix).message).toBe(
      `"Clerk" may ${action} "Invoice" and approve it too. Who checks their work?`,
    );
  });

  test.each([
    ['a reason closes it', 'Two people', 'Ready'],
    ['only spaces are no reason', '   ', 'Check who approves'],
  ])('%s', (_, why, status) => {
    const matrix = matrixOf([['Clerk', 'Invoice', 'YYYY-', why]]);
    expect(sheet.status(matrix)).toBe(status);
  });

  test('a reason in the row of another role does not close it', () => {
    const matrix = matrixOf([
      ['Clerk', 'Invoice', 'YYYY-'],
      ['Boss', 'Invoice', 'YYYY-', 'It is their shop'],
    ]);
    expect(sheet.status(matrix)).toBe('Check who approves');
  });

  test('approving one thing and creating another needs no reason', () => {
    const matrix = matrixOf([
      ['Clerk', 'Invoice', 'YYYN-'],
      ['Clerk', 'Order', 'YNNY-'],
      ['Boss', 'Invoice', 'YNNY-'],
      ['Boss', 'Order', 'YYYN-'],
    ]);
    expect(sheet.status(matrix)).toBe('Ready');
  });
});

test.each([
  ['a reason closes it', 'Drafts only', 'Ready'],
  ['only spaces are no reason', '   ', 'Say why they may delete'],
])('AC-20: deleting, %s', (_, why, status) => {
  const matrix = matrixOf([['Clerk', 'Invoice', 'YYY-Y', why]]);
  expect(sheet.status(matrix)).toBe(status);
});

describe('AC-21, AC-22 and R10: an action nobody can do', () => {
  test.each(ACTIONS.map((action, index) => [action, index]))(
    'nobody can %s it',
    (action, index) => {
      const answers = [...'-----'];
      answers[index] = 'N';
      const matrix = matrixOf([['Clerk', 'Invoice', answers.join('')]]);
      expect(sheet.status(matrix)).toBe('Find who can do it');
      expect(nextStep(matrix)).toEqual({
        message: `Nobody may ${action} "Invoice". Who can, or does it never happen?`,
        ...goToRow(1, action),
      });
    },
  );

  test.each([
    ['one "Yes" is enough', 'YYYN-', 'YNNY-', 'Ready'],
    ['AC-22: one "N/A" is enough', 'YYYN-', 'YNN--', 'Ready'],
    ['AC-22: also in the first row', 'YYY--', 'YNNN-', 'Ready'],
    ['"No" in every row is not', 'YYYN-', 'YNNN-', 'Find who can do it'],
  ])('%s', (_, clerk, manager, status) => {
    const matrix = matrixOf([
      ['Clerk', 'Invoice', clerk],
      ['Manager', 'Invoice', manager],
    ]);
    expect(sheet.status(matrix)).toBe(status);
  });

  test('the first thing comes before the first action', () => {
    // Nobody deletes an invoice, and nobody sees an order.
    const rows = [
      ['Clerk', 'Invoice', 'Y---N'],
      ['Clerk', 'Order', 'N----'],
    ];
    expect(messageOf(rows)).toBe(
      'Nobody may delete "Invoice". Who can, or does it never happen?',
    );
  });

  test('it goes to the first row about that thing', () => {
    const matrix = matrixOf([
      ['Clerk', 'Order', 'Y----'],
      ['Clerk', 'Invoice', 'YYYN-'],
      ['Manager', 'Order', 'YNNNN'],
      ['Manager', 'Invoice', 'YNNN-'],
    ]);
    expect(nextStep(matrix)).toEqual({
      message:
        'Nobody may approve "Invoice". Who can, or does it never happen?',
      ...goToRow(2, 'approve'),
    });
  });
});

describe('R4: the counts', () => {
  const words = (rows) =>
    counts(matrixOf(rows)).map((one) => `${one.count} ${one.words}`);

  test('each has an id, a number and words', () => {
    // Clerk has 1 open, for Invoice. Guest has 3 open for Order, and no row for
    // Invoice. 1 + 3 + 5 = 9
    const matrix = matrixOf([
      ['Clerk', 'Invoice', 'YYYY?'],
      ['Clerk', 'Order', 'YNN-N'],
      ['Guest', 'Order', 'YN???'],
    ]);
    expect(counts(matrix)).toEqual([
      { id: 'roles', count: 2, words: 'roles' },
      { id: 'things', count: 2, words: 'things' },
      { id: 'open', count: 9, words: 'not decided' },
    ]);
  });

  test.each([
    ['zero still shows', [], ['0 roles', '0 things', '0 not decided']],
    [
      'one is one',
      [['Clerk', 'Invoice', 'YYYY?']],
      ['1 role', '1 thing', '1 not decided'],
    ],
    [
      'a name in other letters counts once',
      [
        ['Clerk', 'Invoice', 'YYYYY'],
        ['clerk', 'Order', 'YYYYY'],
      ],
      ['1 role', '2 things', '0 not decided'],
    ],
    [
      'a row without a role or a thing is not counted',
      [
        ['Clerk', 'Invoice', 'YYYY?'],
        ['Guest', '', '?????'],
        ['  ', 'Order', '?????'],
      ],
      ['1 role', '1 thing', '1 not decided'],
    ],
  ])('%s', (_, rows, expected) => {
    expect(words(rows)).toEqual(expected);
  });

  test('AC-23: a ready matrix has nothing open', () => {
    expect(counts(INVOICES).at(-1)).toEqual({
      id: 'open',
      count: 0,
      words: 'not decided',
    });
  });
});

test('a name with spaces around it is named without them', () => {
  expect(nextStep(matrixOf([[' Clerk ', ' Invoice ']])).message).toBe(
    'May "Clerk" see "Invoice"?',
  );
});
