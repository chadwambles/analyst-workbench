import { describe, expect, test } from 'vitest';
import {
  addColumn,
  addImported,
  addTable,
  changeDatabase,
  changeName,
  copyTable,
  countLabels,
  createTable,
  CSV_COLUMNS,
  deleteColumns,
  deleteTable,
  EMPTY,
  isFull,
  isSameWork,
  isSavedWork,
  listChecks,
  newColumn,
  nextStep,
  pickColumns,
  renameTable,
  restoreColumn,
  restoreTable,
  selectTable,
  STATUS,
  tableStatus,
  TITLE_LIMIT,
  titleFollows,
  undoImport,
  UNTITLED,
  updateColumn,
  updateTable,
} from './logic.js';
import sample from './sample.json';

const NOW = '2026-12-22T10:00:00.000Z';
const column = (name, parts) =>
  newColumn(`c-${name || 'none'}`, { name, ...parts });
const KEY = column('order_id', { type: 'number', needed: 'key' });
const tableOf = (columns, parts) => ({
  ...createTable('t1', NOW),
  name: 'sales.orders',
  title: 'Orders',
  columns,
  ...parts,
});
const words = (table) => listChecks(table).map((check) => check.words);
const counts = (table) =>
  Object.fromEntries(countLabels(table).map(({ id, count }) => [id, count]));

test('no status or column is there twice', () => {
  const labels = CSV_COLUMNS.map(({ label }) => label);
  const statuses = Object.values(STATUS);
  expect(new Set(labels).size).toBe(labels.length);
  expect(new Set(statuses).size).toBe(statuses.length);
  expect(statuses.at(-1)).toBe('Ready');
});

describe('R1 and R10. The status and what the callout says', () => {
  const text = (name, parts) => column(name, { needed: 'required', ...parts });
  test.each([
    [
      'no name',
      tableOf([KEY], { name: ' ' }),
      STATUS.noTableName,
      'What is the table called in the database?',
      't1-name',
    ],
    [
      'an open quote',
      tableOf([KEY], { name: '"orders' }),
      STATUS.noTableName,
      'The name has an open quote.',
      't1-name',
    ],
    [
      'no columns',
      tableOf([]),
      STATUS.noColumns,
      'Start with the columns you rely on.',
      undefined,
    ],
    [
      'a column without a name',
      tableOf([KEY, column('total', { type: 'number' }), column(' ')]),
      STATUS.noName,
      'Column 3 has no name yet.',
      'c- -name',
    ],
    [
      'limits the wrong way around',
      tableOf([KEY, column('total', { type: 'number', allowed: '100 to 0' })]),
      STATUS.broken,
      'total: the lowest is above the highest.',
      'c-total-allowed',
    ],
    [
      'a range on a text',
      tableOf([KEY, text('total', { allowed: '0 to 100' })]),
      STATUS.broken,
      'Is total a number or a date? Change its type.',
      'c-total-type',
    ],
    [
      'the same name twice',
      tableOf([column('ID', { needed: 'key' }), text('"id"')]),
      STATUS.broken,
      'id: another column has this name.',
      'c-"id"-name',
    ],
    [
      'a Key that can not be compared',
      tableOf([column('doc', { type: 'other', needed: 'key' })]),
      STATUS.broken,
      "doc: a column of the type Other can't be a Key.",
      'c-doc-needed',
    ],
    [
      'a "Found in" without a table',
      tableOf([KEY, text('customer', { foundIn: 'customers' })]),
      STATUS.broken,
      'customer: "Found in" needs a table and a column, such as customers.id.',
      'c-customer-foundIn',
    ],
    [
      'no Key',
      tableOf([text('status')]),
      STATUS.noKey,
      'Which column, or columns together, is never the same in two rows?',
      'c-status-needed',
    ],
    [
      'a Required number without a limit',
      tableOf([KEY, column('total', { type: 'number', needed: 'required' })]),
      STATUS.noLimit,
      'What value of total would be wrong?',
      'c-total-allowed',
    ],
    ...['date', 'datetime'].map((type) => [
      `a Required ${type} without a limit`,
      tableOf([KEY, column('sent', { type, needed: 'required' })]),
      STATUS.noLimit,
      'What value of sent would be wrong?',
      'c-sent-allowed',
    ]),
    [
      'an Optional text without a rule',
      tableOf([KEY, column('notes')]),
      STATUS.noRule,
      'Nothing checks notes yet. Add a rule, or say why not.',
      'c-notes-allowed',
    ],
    [
      'an Optional yes or no without a rule',
      tableOf([KEY, column('paid', { type: 'yesno' })]),
      STATUS.noRule,
      'Nothing checks paid yet. Add a rule, or say why not.',
      'c-paid-needed',
    ],
  ])('%s', (_, table, status, message, fieldId) => {
    expect(tableStatus(table)).toBe(status);
    expect(nextStep(table)).toMatchObject({ message });
    expect(nextStep(table).fieldId).toBe(fieldId);
  });

  test.each([
    ['a Key alone', [KEY]],
    ['a Required text', [KEY, text('status')]],
    ['a limit', [KEY, column('total', { type: 'number', allowed: 'from 0' })]],
    ['a "Found in"', [KEY, column('c', { type: 'number', foundIn: 'c.id' })]],
    ['a reason', [KEY, column('n', { type: 'date', notChecked: 'Old data' })]],
    ['a Required Other', [KEY, text('doc', { type: 'other' })]],
  ])('%s is Ready', (_, columns) => {
    expect(tableStatus(tableOf(columns))).toBe('Ready');
    expect(nextStep(tableOf(columns))).toBeNull();
  });

  test('a reason does not hide what can not be used', () => {
    const total = column('total', { allowed: '1 to 0', notChecked: 'x' });
    const table = tableOf([KEY, { ...total, type: 'number' }]);
    expect(tableStatus(table)).toBe(STATUS.broken);
  });

  test('changing the database can change the status, and nothing typed', () => {
    const table = tableOf([KEY], { name: 'shop.sales.orders' });
    const other = changeDatabase(table, 'mysql');
    expect(tableStatus(table)).toBe('Ready');
    expect(tableStatus(other)).toBe(STATUS.noTableName);
    expect({ ...other, database: 'postgresql' }).toEqual(table);
  });

  test('the button names the column, or its place', () => {
    const go = (columns) => nextStep(tableOf(columns)).action;
    expect(go([KEY, column('')])).toBe('Go to column 2');
    expect(go([KEY, column('Notes')])).toBe('Go to Notes');
    expect(go([KEY, column('x'.repeat(41))])).toBe(
      `Go to ${'x'.repeat(40)}...`,
    );
    expect(go([])).toBe('Add a column');
  });
});

describe('R2. The title', () => {
  const blank = createTable('t1', NOW);

  test('follows the name until I type one of my own', () => {
    const named = changeName(blank, 'sales.orders');
    expect(named.title).toBe('sales.orders');
    expect(changeName(named, '').title).toBe(UNTITLED);
    const mine = renameTable(named, ' My orders ');
    expect(changeName(mine, 'x').title).toBe('My orders');
    expect(renameTable(mine, ' ').title).toBe('sales.orders');
    expect(renameTable(blank, '').title).toBe(UNTITLED);
  });

  test('my own title stays, also while a longer name is typed over it', () => {
    let table = renameTable(blank, 'orders');
    const follows = titleFollows(table);
    for (const name of ['order', 'orders', 'orders_', 'orders_2024']) {
      table = changeName(table, name, follows);
    }
    expect(table.title).toBe('orders');
  });

  test('a long name is cut, and still followed', () => {
    const named = changeName(blank, 'x'.repeat(120));
    expect(named.title).toHaveLength(TITLE_LIMIT);
    expect(changeName(named, 'short').title).toBe('short');
  });

  test('a copy has its own ids', () => {
    let id = 0;
    const table = tableOf([KEY], { title: 'x'.repeat(80) });
    const copy = copyTable(table, () => `new${(id += 1)}`, 'later');
    expect(copy.title).toBe(`Copy of ${'x'.repeat(72)}`);
    expect(new Set([copy.id, copy.columns[0].id, 't1', KEY.id]).size).toBe(4);
    expect(copy.columns[0].name).toBe('order_id');
  });
});

describe('R7. The checks', () => {
  test('come in order, in words', () => {
    const table = tableOf([
      column('status', { needed: 'required', allowed: 'new, paid' }),
      KEY,
      column('kind', { allowed: 'a' }),
      column('total', { type: 'number', allowed: '0 to 100' }),
      column('sent', { type: 'date', allowed: 'up to today' }),
      column('customer', { type: 'number', foundIn: 'sales.customers.id' }),
      column('since', { type: 'date', allowed: 'from 2020-01-01' }),
    ]);
    expect(words(table)).toEqual([
      'The table has rows',
      'order_id is unique',
      'status is filled',
      'status is one of 2 values',
      'order_id is filled',
      'kind is a',
      'total is 0 to 100',
      'sent is up to today',
      'customer is in sales.customers.id',
      'since is from 2020-01-01',
    ]);
  });

  test('several Key columns are unique together', () => {
    const key = (name) => column(name, { needed: 'key' });
    expect(words(tableOf(['a', 'b'].map(key)))).toEqual([
      'The table has rows',
      'a and b are unique together',
      'a is filled',
      'b is filled',
    ]);
    expect(words(tableOf(['a', 'b', 'c'].map(key)))[1]).toBe(
      'a, b and c are unique together',
    );
  });

  test('a Key column that can not be used takes the unique check with it', () => {
    const table = tableOf([KEY, column('"line', { needed: 'key' })]);
    expect(words(table)).toEqual(['The table has rows', 'order_id is filled']);
  });

  test('a rule that can not be read leaves out only its own check', () => {
    const total = { type: 'number', needed: 'required', allowed: '9 to 1' };
    expect(words(tableOf([column('total', total)]))).toEqual([
      'The table has rows',
      'total is filled',
    ]);
  });
});

test('R11. A column with two problems is one gap, and no Key is one more', () => {
  const bad = column('total', {
    type: 'number',
    allowed: 'x',
    foundIn: 'y',
  });
  const skipped = column('notes', { notChecked: 'Free text' });
  expect(counts(tableOf([KEY, bad, skipped]))).toEqual({
    columns: 3,
    checks: 3,
    notChecked: 1,
    gaps: 1,
  });
  expect(counts(tableOf([bad])).gaps).toBe(2);
  expect(counts(tableOf([KEY], { name: '' })).checks).toBe(0);
  expect(countLabels(tableOf([KEY]))[0].words).toBe('column');
});

describe('Columns', () => {
  test('a new one is Text and Optional, at the end', () => {
    const table = addColumn(tableOf([KEY]), 'new');
    expect(table.columns[1]).toMatchObject({
      id: 'new',
      name: '',
      type: 'text',
      needed: 'optional',
    });
  });

  test('there are 200 at most', () => {
    const many = Array.from({ length: 200 }, (_, i) => column(`c${i}`));
    const table = tableOf(many);
    expect(isFull(table)).toBe(true);
    expect(addColumn(table, 'new')).toBe(table);
    expect(isFull(tableOf(many.slice(1)))).toBe(false);
  });

  test('changing the type keeps what was typed', () => {
    const total = column('total', { type: 'number', allowed: '0 to 100' });
    const table = updateColumn(
      tableOf([KEY, total]),
      total.id,
      'type',
      'yesno',
    );
    expect(table.columns[1]).toEqual({ ...total, type: 'yesno' });
    expect(tableStatus(table)).toBe(STATUS.broken);
  });

  test('text is cut at its limit', () => {
    const table = updateColumn(tableOf([KEY]), KEY.id, 'name', 'x'.repeat(999));
    expect(table.columns[0].name).toHaveLength(128);
  });

  test('R12. a deleted one comes back in its place', () => {
    const table = tableOf(['a', 'b', 'c'].map((name) => column(name)));
    const [, b] = table.columns;
    const without = deleteColumns(table, [b.id]);
    expect(pickColumns(without, [b.id])).toEqual([]);
    expect(restoreColumn(without, { column: b, index: 1 })).toEqual(table);
    expect(restoreColumn(table, { column: b, index: 1 })).toBe(table);
  });
});

describe('The list of tables', () => {
  const [a, b, c] = ['a', 'b', 'c'].map((id) => createTable(id, NOW));
  const data = { tables: [a, b, c], selectedId: 'b' };

  test('a new one goes on top, for the database it was given', () => {
    const added = addTable(EMPTY, createTable('x', NOW, 'mysql'));
    expect(added.selectedId).toBe('x');
    expect(added.tables[0].database).toBe('mysql');
    expect(a.database).toBe('postgresql');
  });

  test('selecting one that is gone changes nothing', () => {
    expect(selectTable(data, 'z')).toBe(data);
    expect(selectTable(data, 'c').selectedId).toBe('c');
  });

  test('R12. a deleted one comes back in its place', () => {
    const after = deleteTable(data, 'b');
    expect(after).toEqual({ tables: [a, c], selectedId: 'c' });
    expect(restoreTable(after, data, 'b')).toEqual(data);
    expect(deleteTable({ tables: [a], selectedId: 'a' }, 'a')).toEqual(EMPTY);
  });

  test('R15. an import goes at the end, and can be taken back', () => {
    let id = 0;
    const makeId = () => `new${(id += 1)}`;
    const after = addImported(data, [a, tableOf([KEY])], makeId, 'later');
    expect(after.tables.slice(0, 3)).toEqual(data.tables);
    expect(after.tables.slice(3).map((table) => table.id)).toEqual([
      'new1',
      'new2',
    ]);
    expect(after.selectedId).toBe('new1');
    expect(undoImport(after, data, ['new1', 'new2'])).toEqual(data);
    const other = selectTable(after, 'c');
    expect(undoImport(other, data, ['new1', 'new2']).selectedId).toBe('c');
  });

  test('a change has the time it was made', () => {
    const after = updateTable(data, 'b', (t) => renameTable(t, 'B'), 'later');
    expect(after.tables[1]).toMatchObject({ title: 'B', updatedAt: 'later' });
    expect(after.tables[0]).toBe(a);
    expect(isSameWork(after, data)).toBe(false);
    expect(isSameWork({ ...data, selectedId: 'c' }, data)).toBe(true);
  });
});

describe('R13. Saved work', () => {
  const good = { tables: [tableOf([KEY])], selectedId: 't1' };

  test('has the shape in the spec', () => {
    expect(isSavedWork(EMPTY)).toBe(true);
    expect(isSavedWork(good)).toBe(true);
  });

  test.each([
    ['nothing', null],
    ['another tool', { stories: [], selectedId: null }],
    ['an unknown type', [{ ...KEY, type: 'json' }]],
    ['a name from inside JavaScript', [{ ...KEY, needed: 'toString' }]],
    ['a missing part', [{ ...KEY, foundIn: undefined }]],
    ['the same id twice', [KEY, KEY]],
  ])('%s is not', (_, value) => {
    const data = Array.isArray(value)
      ? { ...good, tables: [tableOf(value)] }
      : value;
    expect(isSavedWork(data)).toBe(false);
  });

  test('an unknown database is not', () => {
    const table = tableOf([KEY], { database: 'oracle' });
    expect(isSavedWork({ ...good, tables: [table] })).toBe(false);
  });
});

test('AC-75: the samples are saved work, and show every status', () => {
  expect(isSavedWork(sample)).toBe(true);
  expect(sample.tables).toHaveLength(12);
  expect(new Set(sample.tables.map(tableStatus))).toEqual(
    new Set(Object.values(STATUS)),
  );
  // R14. Every database too, and one that is long.
  expect(new Set(sample.tables.map(({ database }) => database)).size).toBe(3);
  const sizes = sample.tables.map(({ columns }) => columns.length);
  expect(Math.max(...sizes)).toBeGreaterThanOrEqual(10);
});

describe('The status and the callout, at their edges', () => {
  test('a name that can not be read is a column to fix', () => {
    const table = tableOf([KEY, column('"line', { needed: 'required' })]);
    expect(tableStatus(table)).toBe(STATUS.broken);
    expect(nextStep(table)).toMatchObject({
      message: '"line: the name has an open quote.',
      fieldId: 'c-"line-name',
    });
  });

  test('the button says where it goes', () => {
    const go = (columns, parts) => nextStep(tableOf(columns, parts)).action;
    const fine = column('a', { needed: 'required' });
    expect(go([KEY], { name: '' })).toBe('Go to the name');
    expect(go([fine])).toBe('Go to the columns');
    expect(go([KEY, column('  ')])).toBe('Go to column 2');
    expect(go([KEY, column('Column A')])).toBe('Go to Column A');
    expect(go([KEY, column('x'.repeat(40))])).toBe(`Go to ${'x'.repeat(40)}`);
  });

  test('R11. each count has its own words, for one and for more', () => {
    const labels = (columns) =>
      countLabels(tableOf(columns)).map(
        ({ count, words: w }) => `${count} ${w}`,
      );
    expect(labels([column('a', { notChecked: 'x' })])).toEqual([
      '1 column',
      '1 check',
      '1 not checked',
      '1 gap',
    ]);
    expect(labels([KEY, column('a'), column('b')])).toEqual([
      '3 columns',
      '3 checks',
      '0 not checked',
      '2 gaps',
    ]);
  });
});

test('R7. a Key of the type Other takes the unique check with it', () => {
  const doc = column('doc', { type: 'other', needed: 'key' });
  expect(words(tableOf([KEY, doc]))).toEqual([
    'The table has rows',
    'order_id is filled',
    'doc is filled',
  ]);
});

test('every check of a table can be told apart', () => {
  const all = { needed: 'key', allowed: 'x', foundIn: 'a.b' };
  const checks = listChecks(tableOf([column('a', all), column('b', all)]));
  expect(checks).toHaveLength(8);
  expect(new Set(checks.map(({ id }) => id)).size).toBe(8);
  expect(checks.every(({ id }) => id)).toBe(true);
});

describe('R2. A title or name at its limit', () => {
  const blank = createTable('t1', NOW);

  test('a new table is empty', () => {
    expect(createTable('t1', NOW)).toEqual({
      id: 't1',
      title: UNTITLED,
      name: '',
      database: 'postgresql',
      columns: [],
      updatedAt: NOW,
    });
  });

  test.each([
    [`  ${'x'.repeat(80)}`, 'x'.repeat(80)],
    [`${'x'.repeat(79)} yy`, 'x'.repeat(79)],
  ])('%j becomes a title without spaces around it', (text, title) => {
    expect(renameTable(blank, text).title).toBe(title);
  });

  test('a name stops at 200 characters', () => {
    expect(changeName(blank, 'x'.repeat(200)).name).toHaveLength(200);
    expect(changeName(blank, 'x'.repeat(201)).name).toHaveLength(200);
  });
});

describe('Changes that touch only what they have to', () => {
  const [a, b, c] = ['a', 'b', 'c'].map((id) => createTable(id, NOW));
  const data = { tables: [a, b, c], selectedId: 'b' };

  test('one column changes, and the others stay', () => {
    const table = tableOf([column('a'), column('b')]);
    const after = updateColumn(table, 'c-b', 'allowed', 'x');
    expect(after.columns).toEqual([column('a'), column('b', { allowed: 'x' })]);
    expect(pickColumns(after, ['c-b'])).toEqual([after.columns[1]]);
  });

  test('deleting the last table opens the one above', () => {
    expect(deleteTable(data, 'c')).toEqual({ tables: [a, b], selectedId: 'b' });
    expect(deleteTable(data, 'z')).toBe(data);
  });

  test('a table that is still there is not put back twice', () => {
    expect(restoreTable(data, data, 'b')).toBe(data);
  });

  test('taking back an import into an empty tool leaves it empty', () => {
    const after = addImported(EMPTY, [a], () => 'new', NOW);
    expect(undoImport(after, EMPTY, ['new'])).toEqual(EMPTY);
  });
});

test.each([
  ['an empty place for a table', { tables: [null], selectedId: null }],
  ...['title', 'name', 'updatedAt'].map((part) => [
    `a table without ${part}`,
    { tables: [tableOf([KEY], { [part]: undefined })], selectedId: null },
  ]),
  ['a wrong selection', { tables: [tableOf([KEY])], selectedId: 4 }],
])('R13. %s is not saved work', (_, data) => {
  expect(isSavedWork(data)).toBe(false);
});

test('R3. a column called "Column 2" is not the same as one without a name', () => {
  const named = column('Column 2', { needed: 'required' });
  expect(counts(tableOf([KEY, column(''), named])).gaps).toBe(1);
});
