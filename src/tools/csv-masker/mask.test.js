import { describe, expect, test } from 'vitest';
import { finish } from '../../lib/readCsv.js';
import { sheet } from './logic.js';
import { isOutOfDate, maskInSteps, noteProblem, withCheck } from './mask.js';
import { checkedPlan, maskText, ORDERS, planOf, tableOf } from './testPlan.js';

const mask = (name, parts) => ({ name, use: 'mask', ...parts });
const firstCells = ({ rows }) => rows.map(([cell]) => cell);

describe('R11: masking', () => {
  test('AC-19: the same value is the same one, in any letter case and with any spaces', () => {
    const result = maskText(
      'who,city\nZed Lee,x\nAnn,x\nzed lee,x\n" ZED  LEE ",x\nAnn Lee,x\n',
      [mask('who', { found: 'name' }), 'city'],
    );
    expect(result.headings).toEqual(['who', 'city']);
    expect(result.rows).toEqual([
      ['Person 1', 'x'],
      ['Person 2', 'x'],
      ['Person 1', 'x'],
      ['Person 1', 'x'],
      ['Person 3', 'x'],
    ]);
    expect(result.links.map(({ madeUp }) => madeUp)).toEqual([
      'Person 1',
      'Person 2',
      'Person 3',
    ]);
  });

  test('AC-19: an accent that is written in another way is the same value', () => {
    const result = maskText('who\nJos\u00E9\nJose\u0301\nJose\n', [
      mask('who', { word: 'Client' }),
    ]);
    expect(firstCells(result)).toEqual(['Client 1', 'Client 1', 'Client 2']);
  });

  test('AC-19: columns with the same word share their values, in the order of the file', () => {
    const result = maskText(
      'sender,receiver,mail\nAnn,Bo,x@a.com\nCy,ANN,y@a.com\n',
      [
        mask('sender', { found: 'name' }),
        mask('receiver', { word: 'Person' }),
        mask('mail', { found: 'email' }),
      ],
    );
    expect(result.rows).toEqual([
      ['Person 1', 'Person 2', 'Email 1'],
      ['Person 3', 'Person 1', 'Email 2'],
    ]);
    expect(result.links).toHaveLength(5);
    expect(result.links).toEqual(
      expect.arrayContaining([
        { madeUp: 'Person 1', real: 'Ann' },
        { madeUp: 'Person 2', real: 'Bo' },
        { madeUp: 'Person 3', real: 'Cy' },
        { madeUp: 'Email 1', real: 'x@a.com' },
        { madeUp: 'Email 2', real: 'y@a.com' },
      ]),
    );
  });

  test.each([
    ['Person', { found: 'name' }],
    ['Email', { found: 'email' }],
    ['Card', { found: 'card' }],
    ['Phone', { found: 'phone' }],
    ['ID', { found: 'id' }],
    ['Date', { found: 'birth' }],
    ['Address', { found: 'address' }],
    ['Text', { found: 'text' }],
    ['shop', { found: '' }],
    ['shop', { word: '  ' }],
    ['Client', { found: 'name', word: 'Client' }],
  ])('the word is "%s" with %j', (word, parts) => {
    expect(maskText('shop\nabc\n', [mask('shop', parts)]).rows).toEqual([
      [`${word} 1`],
    ]);
  });

  test('a heading is cut at 40 characters for its word', () => {
    const name = 'x'.repeat(41);
    expect(maskText(`${name}\nabc\n`, [mask(name)])).toMatchObject({
      headings: [name],
      rows: [[`${'x'.repeat(40)} 1`]],
    });
  });

  test('an empty cell stays empty, and takes no number', () => {
    const result = maskText('who,city\nAnn,x\n,x\n"  ",x\nBo,x\n', [
      mask('who', { word: 'Client' }),
      'city',
    ]);
    expect(firstCells(result)).toEqual(['Client 1', '', '', 'Client 2']);
    expect(result.links).toHaveLength(2);
  });

  test('words that a program knows are only text', () => {
    const result = maskText(
      'constructor,city\n__proto__,x\nconstructor,x\ntoString,x\n__proto__,x\n',
      [mask('constructor', { word: 'Client' }), 'city'],
    );
    expect(firstCells(result)).toEqual([
      'Client 1',
      'Client 2',
      'Client 3',
      'Client 1',
    ]);
  });

  test('AC-20: a removed column is not there, and neither is its heading', () => {
    const result = maskText('city,mail,job\nx,a@a.com,y\n', [
      'city',
      { name: 'mail', use: 'remove', found: 'email' },
      'job',
    ]);
    expect(result).toMatchObject({ headings: ['city', 'job'] });
    expect(result.rows).toEqual([['x', 'y']]);
    expect(result.links).toEqual([]);
    expect(JSON.stringify(result)).not.toContain('a.com');
  });

  test('AC-21, AC-22: less exact values, and those that can not be read', () => {
    const result = maskText(
      'day,visit,amount,zip\n2027-05-03,2027-05-03,34,10115\nsoon,3/4/2027,many,123\n,,,\n5/6/27,2027-06-01,,ab\n',
      [
        { name: 'day', use: 'year' },
        { name: 'visit', use: 'month' },
        { name: 'amount', use: 'tens' },
        { name: 'zip', use: 'start' },
      ],
    );
    // The row without anything in it is no row.
    expect(result.rows).toEqual([
      ['2027', '2027-05', '30', '101'],
      ['(hidden)', '(hidden)', '(hidden)', '(hidden)'],
      ['(hidden)', '2027-06', '', '(hidden)'],
    ]);
    expect(result.check.unread).toEqual({
      day: 2,
      visit: 1,
      amount: 1,
      zip: 2,
    });
  });

  test('AC-12: without headings the first row is masked too', () => {
    const result = maskText(
      'Ann,Boston\nBo,Boston\n',
      [mask('Column 1', { word: 'Client' }), 'Column 2'],
      false,
    );
    expect(result).toMatchObject({
      headings: ['Column 1', 'Column 2'],
      rows: [
        ['Client 1', 'Boston'],
        ['Client 2', 'Boston'],
      ],
    });
  });
});

describe('R12: hidden values in a kept column', () => {
  const inCsv = (text) => `"${text.replaceAll('"', '""')}"`;
  // How many rows of a kept column with this cell show the masked value.
  const shown = (value, cell) =>
    maskText(`who,other\n${inCsv(value)},${inCsv(cell)}\n`, [
      mask('who'),
      'other',
    ]).check.hidden;

  test.each([
    ['Ann Lee', 'Ann Lee'],
    ['Ann Lee', 'ANN lee'],
    [' Ann Lee ', 'Ann Lee'],
    ['Ann Lee', 'Ask Ann Lee first'],
    ['Ann Lee', 'Ask Ann Lee, please'],
    ['Ann Lee', 'It was (Ann Lee).'],
    ['Ann Lee', "Ann Lee's order"],
    ['Ann Lee', 'Ask Ann  Lee'],
    ['Ann Lee', 'Ask Ann\nLee'],
    ['Ann', 'Ask Ann'],
    ['Zo\u00EB', 'Ask Zo\u00EB today'],
    ['\u00C9va', 'Ask \u00E9va today'],
    ['Jos\u00E9', 'Ask Jose\u0301 today'],
    ['\u0410\u043D\u043D\u0430', 'Ask \u0410\u043D\u043D\u0430 today'],
    ['ann@example.com', 'Mail ann@example.com.'],
    ['A12', 'See A12'],
    ['12345', 'Order 12345'],
    ['123-45-6789', 'It is 123-45-6789'],
    ['(555) 010-1234', 'Call (555) 010-1234 now'],
    ['+15550101234', 'Call +15550101234'],
    ['Ann Lee', 'From Lee, Ann'],
    ['Lee, Ann', 'Ask Ann Lee'],
    ['Ann Lee', 'mail annlee now'],
    ['Ann Lee', 'A\u200Bnn Lee'],
    ['5550101234', '(555) 010-1234'],
  ])('AC-23: "%s" is still in %j', (value, cell) => {
    expect(shown(value, cell)).toEqual({ other: 1 });
  });

  test.each([
    ['Ann Lee', 'Boston'],
    ['Ann Lee', 'Joann Leeds'],
    ['Ann', 'Anna'],
    ['Ann', 'Joann'],
    ['Jos', 'Ask Jos\u00E9'],
    ['lan', '\u00C9lan'],
    ['a.b@example.com', 'axb@example.com'],
    // Two characters, and four digits.
    ['Al', 'Al'],
    ['A1', 'See A1'],
    ['1234', '1234'],
    ['12.50', '12.50'],
    ['12345', '123456'],
  ])('"%s" is not in %j, or too short to say', (value, cell) => {
    expect(shown(value, cell)).toEqual({ other: 0 });
  });

  test('AC-23: a value from any row counts, and a row counts once', () => {
    const { check } = maskText(
      'who,mail,remark\nAnn Lee,ann@a.com,Ask Bo Yang\nBo Yang,bo@a.com,Ann Lee and ann lee: ann@a.com\nCy Poe,cy@a.com,none\n',
      [mask('who'), mask('mail'), 'remark'],
    );
    expect(check.hidden).toEqual({ remark: 2 });
  });

  test.each([
    ['masked', { use: 'mask' }, 1],
    ['masked, and looks private', { use: 'mask', found: 'id' }, 1],
    ['removed, and looks private', { use: 'remove', found: 'id' }, 1],
    ['less exact, and looks private', { use: 'start', found: 'id' }, 1],
    ['removed, and does not look private', { use: 'remove' }, 0],
    ['less exact, and does not look private', { use: 'start' }, 0],
    ['kept too', { use: 'keep', found: 'id', why: 'Fine' }, 0],
  ])('a value of a column that is %s', (_, parts, count) => {
    const { check } = maskText('code,remark\nAB-778899,See AB-778899\n', [
      { name: 'code', ...parts },
      { name: 'remark', found: 'text', why: 'A reason does not help' },
    ]);
    expect(check.hidden.remark).toBe(count);
  });

  test('AC-23: a birth date that is only a year here is not whole elsewhere', () => {
    const { check } = maskText('dob,remark\n1987-06-05,Born 1987-06-05\n', [
      { name: 'dob', use: 'year', found: 'birth' },
      'remark',
    ]);
    expect(check.hidden).toEqual({ remark: 1 });
  });
});

describe('R12: the rows that stand out', () => {
  const checkOf = (...parts) => maskText(...parts).check;

  test('AC-24: the mix of the kept columns counts, and each column alone', () => {
    // Two rows with x and a. The others are the only one with their mix.
    expect(checkOf('city,job\nx,a\nx,a\nx,b\ny,a\n', ['city', 'job'])).toEqual({
      unique: 2,
      alone: { city: 1, job: 1 },
      hidden: { city: 0, job: 0 },
      unread: {},
      notInFile: [],
    });
  });

  test('a mix can stand out when no value does', () => {
    const { unique, alone } = checkOf('a,b\nx,p\nx,q\ny,p\ny,q\n', ['a', 'b']);
    expect(unique).toBe(4);
    expect(alone).toEqual({ a: 0, b: 0 });
  });

  test('masked and removed columns do not count', () => {
    const { unique, alone } = checkOf('who,job,city\nAnn,p,x\nBo,q,x\n', [
      mask('who'),
      { name: 'job', use: 'remove' },
      'city',
    ]);
    expect(unique).toBe(0);
    expect(alone).toEqual({ city: 0 });
  });

  test('less exact values count as they are in the copy', () => {
    const text = 'dob,age\n1990-01-02,31\n1990-05-06,39\n1991-07-08,34\n';
    const { unique, alone } = checkOf(text, [
      { name: 'dob', use: 'year' },
      { name: 'age', use: 'tens' },
    ]);
    // 1990 and 30 twice, 1991 and 30 once.
    expect(unique).toBe(1);
    expect(alone).toEqual({ dob: 1, age: 0 });
    expect(checkOf(text, ['dob', 'age']).unique).toBe(3);
  });

  test('two values do not run into each other', () => {
    expect(checkOf('a,b\n"x, y",z\nx,"y, z"\n', ['a', 'b']).unique).toBe(2);
  });

  test('all rows are the same when every column is masked', () => {
    expect(checkOf('who\nAnn\nBo\n', [mask('who')])).toMatchObject({
      unique: 0,
      alone: {},
    });
  });
});

describe('R12: what stops the check', () => {
  test.each([
    [
      'AC-26: a column of the file that is not in the plan',
      ['city'],
      '"email" is in the file and not in this plan. Open the file again to add it.',
    ],
    [
      'AC-26: one in another letter case',
      ['city', 'Email'],
      '"email" is in the file and not in this plan. Open the file again to add it.',
    ],
    [
      'no column that is left',
      [
        { name: 'city', use: 'remove' },
        { name: 'email', use: 'remove' },
      ],
      'Every column is removed, so there is nothing to copy.',
    ],
    [
      'AC-17: a column without a choice',
      ['city', { name: 'email', use: '' }],
      'Choose what to do with every column first.',
    ],
  ])('%s', (_, columns, problem) => {
    expect(maskText('city,email\nx,a@a.com\n', columns)).toEqual({ problem });
  });

  test('a column that is not in the file is skipped and named', () => {
    const result = maskText('city\nx\n', ['town', ' city ', mask('who')]);
    expect(result.headings).toHaveLength(1);
    expect(result.rows).toEqual([['x']]);
    expect(result.check).toMatchObject({
      alone: { [result.headings[0]]: 1 },
      notInFile: ['town', 'who'],
    });
  });
});

test('AC-27: a large file is checked a bit at a time', () => {
  const lines = Array.from({ length: 20000 }, (_, i) => `n${i},x\n`);
  const steps = maskInSteps(
    planOf({}, [mask('who', { word: 'Client' }), 'city']),
    tableOf(`who,city\n${lines.join('')}`),
  );
  expect(steps.next().done).toBe(false);
  // The rest still gives the whole answer.
  const { rows, check } = finish(steps);
  expect(rows).toHaveLength(20000);
  expect(rows.at(-1)).toEqual(['Client 20000', 'x']);
  expect(check.unique).toBe(0);
});

describe('R12: the check in the plan', () => {
  const COLUMNS = [
    mask('who', { word: 'Client', found: 'name', alone: '5', hidden: '5' }),
    'city',
    { name: 'dob', use: 'year', found: 'birth' },
    { name: 'town', alone: '9' },
  ];
  const plan = planOf({ file: '3 rows, 3 columns.' }, COLUMNS);
  const result = finish(
    maskInSteps(
      plan,
      tableOf(
        'who,city,dob\nAnn,x,1990-01-02\nBo,x,soon\nCy,ask ann,1990-03-04\n',
      ),
    ),
  );
  const done = withCheck(plan, result);
  const edit = (id, parts) => ({
    ...done,
    columns: done.columns.map((column) =>
      column.id === id ? { ...column, ...parts } : column,
    ),
  });

  test('the counts are text, and those of before are gone', () => {
    // x with 1990, x with (hidden) and ann with 1990 are each there once.
    expect(done).toMatchObject({ title: 'Mine', unique: '3' });
    expect(
      done.columns.map(({ name, alone, hidden, unread }) => [
        name,
        alone,
        hidden,
        unread,
      ]),
    ).toEqual([
      ['who', '', '', ''],
      ['city', '1', '1', ''],
      ['dob', '1', '', '1'],
      ['town', '', '', ''],
    ]);
    expect(isOutOfDate(plan)).toBe(true);
    expect(isOutOfDate(done)).toBe(false);
    expect(sheet.status(done)).toBe('Hide the value in every column');
  });

  test('AC-29: no value of the file is in it', () => {
    expect(JSON.stringify(done)).not.toMatch(/ann|bo\b|cy\b|1990|soon/i);
  });

  test.each([
    ['the title', { ...done, title: 'Other' }],
    ['a reason', edit('c2', { why: 'Because' })],
    ['the other reason', { ...done, whyUnique: 'Because' }],
  ])('AC-25: %s makes no difference', (_, item) => {
    expect(isOutOfDate(item)).toBe(false);
  });

  test.each([
    ['a masked column that is kept now', edit('c1', { use: 'keep' })],
    ['another less exact choice', edit('c3', { use: 'month' })],
    ['no choice', edit('c2', { use: '' })],
    ['another name', edit('c2', { name: 'place' })],
    ['a name in another letter case', edit('c2', { name: 'City' })],
    ['another made-up name', edit('c1', { word: 'Buyer' })],
    ['no made-up name', edit('c1', { word: '' })],
    [
      'two names that changed places',
      {
        ...done,
        columns: done.columns.map((column) => ({
          ...column,
          name: { who: 'city', city: 'who' }[column.name] ?? column.name,
        })),
      },
    ],
    [
      'a column that is gone',
      { ...done, columns: done.columns.filter(({ id }) => id !== 'c2') },
    ],
    [
      'a column more',
      { ...done, columns: [...done.columns, ...planOf({}, ['job']).columns] },
    ],
    ['no code', { ...done, unique: '', settings: '' }],
    ['the code of another plan', { ...done, settings: ORDERS.settings }],
  ])('AC-25: with %s, the copy has to be checked again', (_, item) => {
    expect(isOutOfDate(item)).toBe(true);
    expect(sheet.status(item)).not.toBe('Ready');
  });

  test('a comma in a name is not the end of it', () => {
    const { settings } = checkedPlan({}, ['a', 'b,c']);
    const other = planOf({ file: '1 row, 2 columns.', settings }, ['a,b', 'c']);
    expect(isOutOfDate(other)).toBe(true);
  });

  test('the code fits, also with 100 long names, and has no name in it', () => {
    const { settings } = checkedPlan(
      {},
      Array.from({ length: 100 }, (_, i) => `${i}${'x'.repeat(190)}`),
    );
    expect(settings.length).toBeGreaterThan(0);
    expect(settings.length).toBeLessThanOrEqual(20);
    expect(checkedPlan({}, ['Zqann']).settings).not.toMatch(/zqann/i);
  });
});

describe('R12: more ways for a value to come through', () => {
  test.each([
    '1984-05-03',
    '5/3/1984',
    '05/03/1984',
    '3.5.1984',
    'born 19840503',
    'Born May 3, 1984',
    '03-May-1984',
    '3 may 1984',
  ])('a birth date that is written as %s', (cell) => {
    const { check } = maskText(`dob,other\n1984-05-03,"${cell}"\n`, [
      { name: 'dob', use: 'year' },
      'other',
    ]);
    expect(check.hidden).toEqual({ other: 1 });
  });

  test('another date, a yes and an empty word are in many columns', () => {
    const { check } = maskText(
      'a,b,c,x,y,z\n2027-05-03,yes,unknown,2027-05-03,yes,unknown\n',
      [mask('a'), mask('b'), mask('c'), 'x', 'y', 'z'],
    );
    expect(check.hidden).toEqual({ x: 0, y: 0, z: 0 });
  });

  test('the start of one value can be another value', () => {
    const { check } = maskText('who,street\nAnn,Annandale\n', [
      mask('who'),
      { name: 'street', use: 'start' },
    ]);
    expect(check.hidden).toEqual({ street: 1 });
  });

  test('a made-up name can not be one of the real ones', () => {
    const { problem, rows } = maskText('who\nAnn Lee\n', [
      mask('who', { word: 'ann lee' }),
    ]);
    expect(problem).toBe(
      'The made-up name for "who" is also a value that you hide. Choose another word.',
    );
    expect(rows).toBeUndefined();
  });

  test('a reason can not have a hidden value in it', () => {
    const columns = (why) => [mask('who'), { name: 'boss', why }];
    const { hiddenValues } = maskText('who,boss\nAnn Lee,x\n', columns(''));
    const problem = (why, whyUnique = '') =>
      noteProblem(planOf({ whyUnique }, columns(why)), hiddenValues);
    expect(problem('Only Ann Lee is in it')).toBe(
      'The reason for "boss" has a value in it that you hide. Write it without that value.',
    );
    expect(problem('Fine', 'Ann Lee said so')).toBe(
      'The reason for the rows that stand out has a value in it that you hide. Write it without that value.',
    );
    expect(problem('Fine', 'Fine')).toBe('');
    expect(
      noteProblem(
        { ...planOf({}, columns('')), title: 'Orders of ann lee' },
        hiddenValues,
      ),
    ).toBe(
      'The name of this plan has a value in it that you hide. Give it another name.',
    );
  });

  test('a heading can not have a hidden value in it', () => {
    const columns = [mask('who'), 'ann lee'];
    expect(maskText('who,ann lee\nAnn Lee,5\n', columns).problem).toBe(
      'The heading "ann lee" has a value in it that you hide. Remove that column, or change its heading in the file and open it again.',
    );
    // Two files put together have their headings twice.
    expect(
      maskText('who,city\nwho,city\nAnn,x\n', [mask('who'), 'city']).problem,
    ).toBeUndefined();
  });

  test('a column that was typed in again is looked at again', () => {
    const plan = planOf({ file: '1 row, 1 column.' }, ['contact']);
    const table = tableOf('contact\nann@example.com\n');
    const next = withCheck(plan, finish(maskInSteps(plan, table)));
    expect(next.columns[0].found).toBe('email');
    expect(sheet.status(next)).toBe('Look at a column');
  });
});

describe('what the breaker found', () => {
  test('a number that is still whole after rounding down', () => {
    const { check } = maskText('id,ref\n4512340,4512340\n4512350,4512357\n', [
      mask('id'),
      { name: 'ref', use: 'tens' },
    ]);
    expect(check.hidden).toEqual({ ref: 2 });
  });

  test('a space at the end is in the copy, so it makes a row stand out', () => {
    const { check } = maskText('who,city\nAnn,Leeds \nBob,Leeds\n', [
      mask('who'),
      'city',
    ]);
    expect(check).toMatchObject({ unique: 2, alone: { city: 2 } });
  });
});
