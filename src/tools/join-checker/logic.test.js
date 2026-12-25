import { describe, expect, test } from 'vitest';
import { newRow } from '../../lib/sheet/work.js';
import { counts, nextStep, sheet } from './logic.js';
import { CUSTOMERS, emptyJoin, joinOf, LINK } from './testJoin.js';

const statusOf = (parts, links) => sheet.status(joinOf(parts, links));
const nextOf = (parts, links) => nextStep(joinOf(parts, links));

const TWICE = { rightTwice: 'yes', sum: 'a.total' };
const FILTER = { filter: "b.status = 'paid'" };
const BOTH = { leftTwice: 'yes', rightTwice: 'yes' };
const EMPTY = { ...LINK, aEmpty: 'yes' };
const REASON = 'We only look at one day';

test('the sheet has the names and limits of the spec', () => {
  const answers = { no: 'No', yes: 'Yes' };
  expect(sheet).toMatchObject({
    key: 'joins',
    item: 'join',
    items: 'joins',
    untitled: 'Untitled join',
    column: 'join',
    ready: 'Ready',
    fields: {
      database: {
        name: 'database',
        choices: {
          postgresql: 'PostgreSQL',
          sqlserver: 'SQL Server',
          mysql: 'MySQL',
        },
      },
      left: { name: 'first table', limit: 120 },
      leftRow: { name: 'one row of the first is', limit: 120 },
      leftTwice: { name: 'same link twice in the first', choices: answers },
      right: { name: 'second table', limit: 120 },
      rightRow: { name: 'one row of the second is', limit: 120 },
      rightTwice: { name: 'same link twice in the second', choices: answers },
      kind: { name: 'kind of join' },
      sum: { name: 'column to add up', limit: 120 },
      filter: { name: 'filter', limit: 300 },
      place: { name: 'where it goes' },
      keep: { name: 'keep it because', limit: 200 },
    },
    tables: {
      links: {
        item: 'link',
        items: 'links',
        limit: 5,
        parts: {
          a: { name: 'column in the first table', limit: 120 },
          b: { name: 'column in the second table', limit: 120 },
          aEmpty: { name: 'empty in the first', choices: answers },
          bEmpty: { name: 'empty in the second', choices: answers },
        },
      },
    },
  });
  expect(Object.keys(sheet.fields.kind.choices).sort()).toEqual([
    'inner',
    'left',
  ]);
  expect(Object.keys(sheet.fields.place.choices).sort()).toEqual([
    'on',
    'where',
  ]);
  expect(Object.keys(sheet.tables)).toEqual(['links']);
});

test('R7 and R8: what a new join and a new link start with', () => {
  expect(emptyJoin('Shop')).toMatchObject({
    database: 'postgresql',
    left: '',
    leftRow: '',
    leftTwice: '',
    right: '',
    rightRow: '',
    rightTwice: '',
    kind: 'left',
    sum: '',
    filter: '',
    place: 'where',
    keep: '',
    links: [],
  });
  expect(newRow(sheet, 'links', 'l1')).toEqual({
    id: 'l1',
    a: '',
    b: '',
    aEmpty: '',
    bEmpty: '',
  });
});

describe('R1 and R3: the status and the callout', () => {
  test.each([
    [
      'no first table',
      { left: '  ' },
      [LINK],
      'Name both tables',
      'Which table do you start with?',
      'Go to the first table',
      { part: 'left' },
    ],
    [
      'no second table',
      { right: '' },
      [LINK],
      'Name both tables',
      'Which table do you join to the first one?',
      'Go to the second table',
      { part: 'right' },
    ],
    [
      'AC-11: an open quote in the first',
      { left: '"orders' },
      [LINK],
      'Name both tables',
      "The name of the first table can't be used: the name has an open quote.",
      'Go to the first table',
      { part: 'left' },
    ],
    [
      'AC-11: an open quote in the second',
      { right: '"payments' },
      [LINK],
      'Name both tables',
      "The name of the second table can't be used: the name has an open quote.",
      'Go to the second table',
      { part: 'right' },
    ],
    [
      'AC-12: nothing about a row of the first',
      { leftRow: ' ' },
      [LINK],
      'Say what one row is',
      'What is one row in "orders"?',
      'Go to the first table',
      { part: 'leftRow' },
    ],
    [
      'AC-12: nothing about a row of the second',
      { rightRow: '' },
      [LINK],
      'Say what one row is',
      'What is one row in "payments"?',
      'Go to the second table',
      { part: 'rightRow' },
    ],
    [
      'no links',
      {},
      [],
      'Add a link',
      'Which column links the two tables?',
      'Add a link',
      'links',
    ],
    [
      'no first column',
      {},
      [LINK, { ...LINK, a: '' }],
      'Name both columns',
      'Which column of "orders" is in link 2?',
      'Go to link 2',
      { row: 'l2', part: 'a' },
    ],
    [
      'no second column',
      {},
      [{ ...LINK, b: '  ' }],
      'Name both columns',
      'Which column of "payments" is in link 1?',
      'Go to link 1',
      { row: 'l1', part: 'b' },
    ],
    [
      'AC-13: twice in the first is not said',
      { leftTwice: '' },
      [LINK],
      'Say if it can repeat',
      `Can two rows of "orders" have the same link? If you're not sure, run the SQL below.`,
      'Go to the first table',
      { part: 'leftTwice' },
    ],
    [
      'AC-13: twice in the second is not said',
      { rightTwice: '' },
      [LINK],
      'Say if it can repeat',
      `Can two rows of "payments" have the same link? If you're not sure, run the SQL below.`,
      'Go to the second table',
      { part: 'rightTwice' },
    ],
    [
      'AC-13: empty in the first is not said',
      {},
      [LINK, { ...LINK, aEmpty: '' }],
      'Say if it can be empty',
      `Can the link be empty in "orders"? If you're not sure, run the SQL below.`,
      'Go to link 2',
      { row: 'l2', part: 'aEmpty' },
    ],
    [
      'AC-13: empty in the second is not said',
      {},
      [{ ...LINK, bEmpty: '' }],
      'Say if it can be empty',
      `Can the link be empty in "payments"? If you're not sure, run the SQL below.`,
      'Go to link 1',
      { row: 'l1', part: 'bEmpty' },
    ],
    [
      'a sum without its table',
      { sum: 'total' },
      [LINK],
      'Fix the sum',
      'Put a. or b. in front of the column to add up, such as a.amount or b.amount.',
      'Go to the sum',
      { part: 'sum' },
    ],
    [
      'AC-20: a filter without its table',
      { filter: "status = 'paid'" },
      [LINK],
      'Fix the filter',
      'Put a. or b. in front of each column in the filter, so it is clear which table it comes from.',
      'Go to the filter',
      { part: 'filter' },
    ],
    [
      'a semicolon in the filter',
      { filter: 'b.paid = 1; select 1' },
      [LINK],
      'Fix the filter',
      'Take any ; and comments out of the filter.',
      'Go to the filter',
      { part: 'filter' },
    ],
    [
      'AC-18: a sum that counts twice',
      TWICE,
      [LINK],
      'The sum counts twice',
      'A row of "orders" appears once for each match in "payments", so a.total is added up more than once. Can you get the other table down to one row for each link first, and then join?',
      'Go to the sum',
      { part: 'sum' },
    ],
    [
      'the same for the second table',
      { leftTwice: 'yes', sum: 'b.amount' },
      [LINK],
      'The sum counts twice',
      'A row of "payments" appears once for each match in "orders", so b.amount is added up more than once. Can you get the other table down to one row for each link first, and then join?',
      'Go to the sum',
      { part: 'sum' },
    ],
    [
      'AC-19: a filter that undoes the join',
      FILTER,
      [LINK],
      'The filter drops rows',
      'The filter on "payments" also drops the rows of "orders" without a match. Did you want to keep those?',
      'Go to the filter',
      { part: 'filter' },
    ],
    [
      'AC-22: an empty link',
      {},
      [LINK, EMPTY],
      'Empty links never match',
      'Rows of "orders" with an empty link never match. Is that fine? If so, say why under "Keep it because".',
      'Go to link 2',
      { row: 'l2', part: 'aEmpty' },
    ],
    [
      'AC-22: an empty link in the second table of an inner join',
      { kind: 'inner' },
      [{ ...LINK, bEmpty: 'yes' }],
      'Empty links never match',
      'Rows of "payments" with an empty link never match. Is that fine? If so, say why under "Keep it because".',
      'Go to link 1',
      { row: 'l1', part: 'bEmpty' },
    ],
  ])('%s', (_, parts, links, status, message, action, goTo) => {
    expect(statusOf(parts, links)).toBe(status);
    expect(nextOf(parts, links)).toEqual({ message, action, goTo });
  });

  test('AC-21: rows that repeat both ways', () => {
    expect(statusOf(BOTH)).toBe('Rows repeat both ways');
    // The spec names the link, and not the field in it.
    expect(nextOf(BOTH)).toMatchObject({
      message:
        'The same link can appear more than once in both tables. Two rows that match three rows become six. Is there another column that links them?',
      action: 'Go to link 1',
      goTo: { row: 'l1' },
    });
  });

  test('the first table comes before the second, whatever is wrong', () => {
    expect(nextOf({ left: '"orders', right: '' }).goTo.part).toBe('left');
    expect(nextOf({ leftRow: '', rightRow: '' }).goTo.part).toBe('leftRow');
    expect(nextOf({ leftTwice: '', rightTwice: '' }).goTo.part).toBe(
      'leftTwice',
    );
    expect(nextOf({}, [{}]).goTo).toEqual({ row: 'l1', part: 'a' });
    expect(nextOf({}, [{ a: 'id', b: 'order_id' }]).goTo).toEqual({
      row: 'l1',
      part: 'aEmpty',
    });
  });

  test('the first status that fits wins', () => {
    const wrong = {
      left: '',
      leftRow: '',
      leftTwice: '',
      rightTwice: 'yes',
      sum: 'total',
      filter: "status = 'paid'",
    };
    const parts = { ...wrong };
    const links = [];
    const statuses = [statusOf(parts, links)];
    // Each step puts right what the status says.
    for (const step of [
      () => (parts.left = 'orders'),
      () => (parts.leftRow = 'One order'),
      () => links.push({}),
      () => (links[0] = { a: 'id', b: 'order_id' }),
      () => (parts.leftTwice = 'yes'),
      () => (links[0] = EMPTY),
      () => (parts.sum = 'a.total'),
      () => (parts.filter = FILTER.filter),
      () => (parts.sum = ''),
      () => (parts.place = 'on'),
      () => (parts.leftTwice = 'no'),
      () => (links[0] = LINK),
    ]) {
      step();
      statuses.push(statusOf(parts, links));
    }
    expect(statuses).toEqual([
      'Name both tables',
      'Say what one row is',
      'Add a link',
      'Name both columns',
      'Say if it can repeat',
      'Say if it can be empty',
      'Fix the sum',
      'Fix the filter',
      'The sum counts twice',
      'The filter drops rows',
      'Rows repeat both ways',
      'Empty links never match',
      'Ready',
    ]);
  });

  test('a complete join is ready, without a callout', () => {
    for (const join of [CUSTOMERS, joinOf(), joinOf({ kind: 'inner' })]) {
      expect(sheet.status(join)).toBe('Ready');
      expect(nextStep(join)).toBeNull();
    }
  });
});

describe('R8: names that can be read', () => {
  test.each([
    ['postgresql', 'shop.sales.orders', 'Ready'],
    ['postgresql', 'a.shop.sales.orders', 'Name both tables'],
    ['sqlserver', 'shop.sales.orders', 'Ready'],
    ['mysql', 'sales.orders', 'Ready'],
    ['mysql', 'shop.sales.orders', 'Name both tables'],
    ['postgresql', 'order', 'Ready'],
    ['postgresql', '"my orders"', 'Ready'],
    ['postgresql', '"sales.2027"', 'Ready'],
    ['postgresql', 'sales..orders', 'Name both tables'],
  ])('%s: the table %s gives "%s"', (database, name, status) => {
    expect(statusOf({ database, left: name })).toBe(status);
    expect(statusOf({ database, right: name })).toBe(status);
  });

  test.each([
    ['order_id', 'Ready'],
    ['"order id"', 'Ready'],
    ['orders.id', 'Name both columns'],
    ['"id', 'Name both columns'],
  ])('the column %s gives "%s"', (name, status) => {
    expect(statusOf({}, [{ ...LINK, a: name }])).toBe(status);
    expect(statusOf({}, [{ ...LINK, b: name }])).toBe(status);
  });

  test('a column that cannot be read says why', () => {
    expect(nextOf({}, [LINK, { ...LINK, b: '"id' }])).toMatchObject({
      message: expect.stringContaining('open quote'),
      action: 'Go to link 2',
      goTo: { row: 'l2', part: 'b' },
    });
  });
});

describe('R10: the column to add up', () => {
  test.each([
    ['', 'Ready'],
    ['   ', 'Ready'],
    ['a.total', 'Ready'],
    ['b.amount', 'Ready'],
    ['a."order total"', 'Ready'],
    ['total', 'Fix the sum'],
    ['orders.total', 'Fix the sum'],
    ['c.total', 'Fix the sum'],
    ['a.', 'Fix the sum'],
    ['a."total', 'Fix the sum'],
  ])('%j gives "%s"', (sum, status) => {
    expect(statusOf({ sum })).toBe(status);
  });

  test.each([
    ['no', 'no', 'Ready', 'Ready'],
    ['no', 'yes', 'The sum counts twice', 'Ready'],
    ['yes', 'no', 'Ready', 'The sum counts twice'],
    ['yes', 'yes', 'The sum counts twice', 'The sum counts twice'],
  ])(
    'AC-18: twice in the first "%s", in the second "%s"',
    (leftTwice, rightTwice, first, second) => {
      for (const kind of ['left', 'inner']) {
        const parts = { kind, leftTwice, rightTwice };
        expect(statusOf({ ...parts, sum: 'a.total' })).toBe(first);
        expect(statusOf({ ...parts, sum: 'b.amount' })).toBe(second);
      }
    },
  );
});

describe('R11: the filter', () => {
  const DROPS = 'The filter drops rows';
  const FIX = 'Fix the filter';

  test.each([
    ['', 'Ready'],
    ['   ', 'Ready'],
    ["b.status = 'paid'", DROPS],
    ["a.day > '2027-01-01' and b.status = 'paid'", DROPS],
    ['b.status is not null', DROPS],
    ["b.status = 'a;b -- c /* d'", DROPS],
    ["b.status = 'it''s; paid'", DROPS],
    ["a.status = 'open'", 'Ready'],
    ["a.status = 'b.x'", 'Ready'],
    ['b.status is null', 'Ready'],
    ['b.status IS NULL', 'Ready'],
    ["b.status = 'paid' or b.status is null", 'Ready'],
    ["coalesce(b.status, 'paid') = 'paid'", 'Ready'],
    ["COALESCE(b.status, 'paid') = 'paid'", 'Ready'],
    ["status = 'paid'", FIX],
    ["status = 'b.x'", FIX],
    ['tab.status = 1', FIX],
    ['b.paid = 1;', FIX],
    ['b.paid = 1 -- only paid', FIX],
    ['b.paid = 1 /* only paid */', FIX],
    ["b.status = 'paid'; select 'x'", FIX],
  ])(
    'AC-19, AC-20: %j in WHERE of a left join gives "%s"',
    (filter, status) => {
      expect(statusOf({ filter })).toBe(status);
      // In ON, or in an inner join, it undoes nothing.
      const other = status === FIX ? FIX : 'Ready';
      expect(statusOf({ filter, place: 'on' })).toBe(other);
      expect(statusOf({ filter, kind: 'inner' })).toBe(other);
    },
  );
});

test.each([
  ['left', 'no', 'no', 'Ready'],
  ['left', 'yes', 'no', 'Empty links never match'],
  ['left', 'no', 'yes', 'Ready'],
  ['left', 'yes', 'yes', 'Empty links never match'],
  ['inner', 'no', 'no', 'Ready'],
  ['inner', 'yes', 'no', 'Empty links never match'],
  ['inner', 'no', 'yes', 'Empty links never match'],
  ['inner', 'yes', 'yes', 'Empty links never match'],
])(
  'AC-22: %s join, empty in the first "%s", in the second "%s"',
  (kind, aEmpty, bEmpty, status) => {
    expect(statusOf({ kind }, [{ ...LINK, aEmpty, bEmpty }])).toBe(status);
    expect(statusOf({ kind }, [LINK, { ...LINK, aEmpty, bEmpty }])).toBe(
      status,
    );
  },
);

describe('R14: a reason to keep it', () => {
  test.each([
    ['The sum counts twice', TWICE, [LINK]],
    ['The filter drops rows', FILTER, [LINK]],
    ['Rows repeat both ways', BOTH, [LINK]],
    ['Empty links never match', {}, [EMPTY]],
    ['The sum counts twice', { ...TWICE, ...FILTER, ...BOTH }, [EMPTY]],
  ])('AC-23: it closes "%s", and spaces do not', (status, parts, links) => {
    expect(statusOf(parts, links)).toBe(status);
    expect(statusOf({ ...parts, keep: '  ' }, links)).toBe(status);
    expect(statusOf({ ...parts, keep: REASON }, links)).toBe('Ready');
    expect(nextOf({ ...parts, keep: REASON }, links)).toBeNull();
  });

  test.each([
    ['Name both tables', { left: '' }, [LINK]],
    ['Say what one row is', { rightRow: '' }, [LINK]],
    ['Add a link', {}, []],
    ['Name both columns', {}, [{ ...LINK, b: '' }]],
    ['Say if it can repeat', { rightTwice: '' }, [LINK]],
    ['Say if it can be empty', {}, [{ ...LINK, bEmpty: '' }]],
    ['Fix the sum', { sum: 'total' }, [LINK]],
    ['Fix the filter', { filter: 'paid = 1' }, [LINK]],
  ])('it does not stand in for "%s"', (status, parts, links) => {
    expect(statusOf({ ...parts, keep: REASON }, links)).toBe(status);
  });
});

describe('R4: the counts', () => {
  const words = (join) =>
    counts(join).map((one) => `${one.count} ${one.words}`);

  test('zero is still shown', () => {
    expect(words(emptyJoin('Shop'))).toEqual([
      '0 links',
      '0 to look at',
      '0 kept',
    ]);
  });

  test('one is "1 link"', () => {
    expect(words(joinOf())).toEqual(['1 link', '0 to look at', '0 kept']);
  });

  test('each of the four counts at most once, open or kept', () => {
    const all = { ...TWICE, ...FILTER, ...BOTH };
    const links = [EMPTY, EMPTY];
    expect(words(joinOf(TWICE))).toEqual(['1 link', '1 to look at', '0 kept']);
    expect(words(joinOf(all, links))).toEqual([
      '2 links',
      '4 to look at',
      '0 kept',
    ]);
    expect(words(joinOf({ ...all, keep: ' ' }, links))[1]).toBe('4 to look at');
    expect(words(joinOf({ ...all, keep: REASON }, links))).toEqual([
      '2 links',
      '0 to look at',
      '4 kept',
    ]);
  });
});
