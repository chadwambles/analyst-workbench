import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { changeField, createItem } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import { make, same, WEEKS } from './testForecast.js';

const HEADER =
  'forecast,left,length,start,asked for,row,when,finished,50 percent,85 percent,missing,forecast number';
const csv = (...forecasts) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { forecasts, selectedId: null }));
// What is in a forecast, without what an import makes new.
const partsOf = (forecast) => ({
  ...forecast,
  id: '',
  updatedAt: '',
  periods: forecast.periods.map((row) => ({ ...row, id: '' })),
});

const ready = make(
  WEEKS.map((done, index) => [`Week ${index + 1}`, done]),
  { title: 'Online store, first release', target: '2027-06-30' },
);
const odd = make(
  [
    ['=SUM(A1), "all"', '=1+1'],
    ['Caf\u00e9 \u{1F680} | x', '-5'],
    ['March 29', '1,5'],
    ['007', '7.50'],
    ["'quoted", 'ten'],
    ['x'.repeat(40), 'y'.repeat(10)],
    ['Same', '7'],
    ['Same', '7'],
    ['', ''],
  ],
  { left: 'about 40', start: 'May', target: '+3', period: 'three' },
);
const empty = { ...createItem(sheet, 'f2', ''), title: 'Online store' };

describe('CSV', () => {
  test('AC-32: a row for each period, and one for a forecast without any', () => {
    const open = make(
      [
        ['Week 1', 7.5],
        ['May, first', ''],
      ],
      {
        title: 'Shop',
        period: 'two',
        target: '2027-06-30',
      },
    );
    expect(csv(open, empty).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      "Shop,40,2 weeks,'2027-05-03,'2027-06-30,1,Week 1,7.5,,,Fix a period,1",
      `Shop,40,2 weeks,'2027-05-03,'2027-06-30,2,"May, first",,,,Fix a period,1`,
      'Online store,,1 week,,,,,,,,Say how much is left,2',
      '',
    ]);
  });

  test('AC-32: a ready forecast has its dates in every row', () => {
    const weeks = same(10, 5).map((done, index) => [`Week ${index + 1}`, done]);
    const lines = csv(make(weeks, { left: '10', start: '2027-05-10' }))
      .split('\r\n')
      .slice(1, -1);
    expect(lines).toHaveLength(5);
    for (const [index, line] of lines.entries()) {
      // The spec can be read as asking for an apostrophe in front of a date that
      // a spreadsheet would change, so both are fine.
      expect(line).toMatch(
        new RegExp(
          `^Online store,10,1 week,'2027-05-10,,${index + 1},Week ${index + 1},10,"'?May 16, 2027","'?May 16, 2027",,1$`,
        ),
      );
    }
  });

  test('AC-36: what goes out comes back, also with the same title', () => {
    const forecasts = [ready, odd, make(WEEKS), empty, make([''])];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...forecasts));
    expect(found.map(({ value }) => value && partsOf(value))).toEqual(
      forecasts.map(partsOf),
    );
    expect(found.map(({ status }) => status)).toEqual([
      'Ready',
      'Say how much is left',
      'Ready',
      'Say how much is left',
      'Fix a period',
    ]);
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test.each([
    ['1 week', 'week'],
    ['1', 'week'],
    ['', 'week'],
    ['  ', 'week'],
    ['2 weeks', 'two'],
    ['2 WEEKS', 'two'],
    ['2', 'two'],
    ['3 weeks', 'three'],
    ['3', 'three'],
    ['4 weeks', 'four'],
    ['4', 'four'],
  ])('R14: a length of "%s" is read as "%s"', (typed, period) => {
    const { found } = fromCsv(sheet, `forecast,length\nShop,${typed}\n`);
    expect(found[0].value.period).toBe(period);
  });

  test('R14: without a length it is 1 week', () => {
    const { found } = fromCsv(sheet, 'forecast,left\nShop,40\n');
    expect(found[0].value.period).toBe('week');
  });

  test.each(['5 weeks', '5', '0', 'a month'])(
    'R14: a length of "%s" is named, and the forecast is left out',
    (typed) => {
      const { found } = fromCsv(sheet, `forecast,length\nShop,${typed}\n`);
      expect(found).toEqual([
        {
          title: 'Shop',
          problem: `"${typed}" is not known for "Length". It can be "1 week", "2 weeks", "3 weeks" or "4 weeks".`,
        },
      ]);
    },
  );

  test.each([
    ['left', 'about 40', { left: 'about 40' }, 'Say how much is left'],
    ['start', '2027-02-30', { start: '2027-02-30' }, 'Say when it starts'],
    ['asked for', 'June', { target: 'June' }, 'Fix the date'],
  ])(
    'R14: a mistake in "%s" is taken over, and the status names it',
    (column, typed, parts, status) => {
      const good = { left: '40', start: '2027-05-03', 'asked for': '' };
      const line = Object.values({ ...good, [column]: typed }).join(',');
      const rows = same(`Shop,${line},7\n`, 5).join('');
      const { found } = fromCsv(
        sheet,
        `forecast,left,start,asked for,finished\n${rows}`,
      );
      expect(found).toHaveLength(1);
      expect(found[0]).toMatchObject({ status, value: parts });
    },
  );

  test('R14: a mistake under "finished" is taken over as it is', () => {
    const { found } = fromCsv(
      sheet,
      'forecast,left,start,finished\nShop,40,2027-05-03,ten\n',
    );
    expect(found[0].value.periods).toMatchObject([{ when: '', done: 'ten' }]);
    expect(found[0].status).toBe('Fix a period');
  });

  test('R14: what the tool works out is skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'MISSING,85 percent,Finished,Forecast,50 Percent\nReady,"May 1, 2027",7,Shop,"May 1, 2027"\n',
    );
    expect(unused).toEqual([]);
    expect(found[0]).toMatchObject({
      title: 'Shop',
      detail: '1 period.',
      status: 'Say how much is left',
    });
  });

  test('R14: rows without "when" and "finished" give no periods', () => {
    const { found } = fromCsv(
      sheet,
      'forecast,left,start,when,finished\nShop,40,2027-05-03,,\n',
    );
    expect(found[0]).toMatchObject({
      detail: '0 periods.',
      status: 'Add more history',
      value: { periods: [] },
    });
  });

  test.each([
    ['left', '"Left"', 20],
    ['start', '"Start"', 20],
    ['asked for', '"Asked for"', 20],
    ['when', 'Row 2: "When"', 40],
    ['finished', 'Row 2: "Finished"', 10],
  ])('"%s" has a limit, and is never cut', (column, name, limit) => {
    const read = (length) =>
      fromCsv(sheet, `forecast,${column}\nShop,${'x'.repeat(length)}\n`)
        .found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1)).toEqual({
      title: 'Shop',
      problem: `${name} is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test('100 periods fit, and 101 do not', () => {
    const read = (number) =>
      fromCsv(sheet, `forecast,finished\n${'Shop,7\n'.repeat(number)}`)
        .found[0];
    expect(read(100).value.periods).toHaveLength(100);
    expect(read(101)).toEqual({
      title: 'Shop',
      problem: 'There are 101 periods. The limit is 100.',
    });
  });
});

describe('Markdown', () => {
  test('AC-31, AC-37: is the layout of the spec, and comes back', () => {
    const text = `## Online store, first release

- **Left:** 40
- **Length:** 1 week
- **Start:** 2027-05-03
- **Asked for:** 2027-06-30
- **50 percent:** June 13, 2027
- **85 percent:** June 20, 2027

| When | Finished |
| --- | --- |
${WEEKS.map((done, index) => `| Week ${index + 1} | ${done} |`).join('\n')}
`;
    expect(toMarkdown(sheet, ready)).toBe(text);
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(ready));
  });

  test('without a forecast there are no dates, and empty fields are left out', () => {
    const forecast = make([
      ['March 29', 6],
      ['April 5', 9],
    ]);
    expect(toMarkdown(sheet, forecast)).toBe(`## Online store

- **Left:** 40
- **Length:** 1 week
- **Start:** 2027-05-03

| When | Finished |
| --- | --- |
| March 29 | 6 |
| April 5 | 9 |
`);
  });

  test('an empty forecast says so, and comes back', () => {
    const text = toMarkdown(sheet, empty);
    expect(text).toContain('\nNo periods yet.\n');
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].problem).toBeUndefined();
    expect(partsOf(found[0].value)).toEqual(partsOf(empty));
  });

  test('odd text comes back as it was', () => {
    const { found } = fromText(sheet, toMarkdown(sheet, odd));
    expect(partsOf(found[0].value)).toEqual(partsOf(odd));
  });

  test('R14: a length of "2" is read as 2 weeks', () => {
    const { found } = fromText(sheet, '## Shop\n\n- **Length:** 2\n');
    expect(found[0].value.period).toBe('two');
  });
});

describe('R8 and R12: adding several at once', () => {
  const before = make([['Week 1', 6]]);
  const add = (text, forecast = before) => {
    let count = 0;
    const makeId = () => `new${(count += 1)}`;
    return addSeveral(sheet, forecast, 'periods', text, makeId);
  };
  const added = (text) =>
    add(text).item.periods.map(({ when, done }) => [when, done]);

  test.each([
    [
      'AC-17: one column goes under "Finished"',
      '9\n4\n7.5\n',
      ['9', '4', '7.5'],
    ],
    ['also just one number', '9', ['9']],
    ['also with marks in front', '- 9\n- 4\n', ['9', '4']],
    ['also with numbers in front', '1. 9\n2. 4\n', ['9', '4']],
    ['also with a tab after the number in front', '1.\t9\n2.\t4', ['9', '4']],
    ['also with Windows line breaks', '9\r\n4\r\n', ['9', '4']],
    ['also with empty lines and spaces', '\n 9 \n\n4\n   \n', ['9', '4']],
    ['also with the same number twice', '9\n9\n', ['9', '9']],
    ['also with a mistake in it', 'ten\n-5\n=1+1\n', ['ten', '-5', '=1+1']],
  ])('%s', (_, text, numbers) => {
    expect(added(text)).toEqual([
      ['Week 1', '6'],
      ...numbers.map((done) => ['', done]),
    ]);
  });

  test('with two columns, the first one is "When"', () => {
    expect(added('Week 2\t9\n- Week 3\t4\nMarch 29\t0\n')).toEqual([
      ['Week 1', '6'],
      ['Week 2', '9'],
      ['Week 3', '4'],
      ['March 29', '0'],
    ]);
  });

  test.each([
    [
      'a number that is too long',
      '9\n12345678901\n',
      'Line 2: "Finished" is 11 characters. The limit is 10. Nothing was added.',
    ],
    [
      'a name that is too long',
      `Week 2\t9\n${'x'.repeat(41)}\t4\n`,
      'Line 2: "When" is 41 characters. The limit is 40. Nothing was added.',
    ],
    [
      'a third cell',
      'Week 2\t9\nWeek 3\t4\tgood\n',
      'Line 2: There are more than 2 cells. Nothing was added.',
    ],
    ['nothing in it', ' \n\n', 'There is nothing to add yet.'],
  ])('AC-9: %s is named, and nothing is added', (_, text, problem) => {
    expect(add(text)).toEqual({ problem });
  });

  test('AC-10: 100 periods fit, and 101 do not', () => {
    // 1 is there already.
    expect(add('7\n'.repeat(99)).item.periods).toHaveLength(100);
    expect(add('7\n'.repeat(100))).toEqual({
      problem:
        'That would make 101 periods. The limit is 100. Nothing was added.',
    });
  });
});

test('typing stops at the limit of a field', () => {
  const forecast = make([]);
  for (const part of ['left', 'start', 'target']) {
    const next = changeField(sheet, forecast, part, 'x'.repeat(21));
    expect(next[part]).toBe('x'.repeat(20));
  }
});

test('dates with a period after the day keep their day', () => {
  const { item } = addSeveral(
    sheet,
    createItem(sheet, 'f1', '2027-04-28T09:00:00.000Z'),
    'periods',
    '29. March\t6\n5. April\t9',
    () => crypto.randomUUID(),
  );
  expect(item.periods.map(({ when }) => when)).toEqual([
    '29. March',
    '5. April',
  ]);
});

describe('R12: numbers in front of pasted rows', () => {
  const paste = (text) =>
    addSeveral(
      sheet,
      createItem(sheet, 'f1', '2027-04-28T09:00:00.000Z'),
      'periods',
      text,
      () => crypto.randomUUID(),
    ).item.periods.map(({ when, done }) => [when, done]);

  test.each([
    ['every line is 1', '1. 6\n1. 9'],
    ['a line was taken out', '1. 6\n3. 9'],
    ['they are cells of their own', '4.\t6\n6.\t9'],
  ])('are taken off when %s', (_, text) => {
    expect(paste(text)).toEqual([
      ['', '6'],
      ['', '9'],
    ]);
  });

  test('are taken off two columns when they are 1, 2, 3', () => {
    expect(paste('1. Spring\t6\n2. Summer\t9')).toEqual([
      ['Spring', '6'],
      ['Summer', '9'],
    ]);
  });

  test.each([
    ['12. Sprint\t6\n13. Sprint\t9', ['12. Sprint', '13. Sprint']],
    ['1. Feb\t6', ['1. Feb']],
    ['1. Feb\t6\n8. Feb\t9', ['1. Feb', '8. Feb']],
  ])('stay in a name or a date: %j', (text, names) => {
    expect(paste(text).map(([when]) => when)).toEqual(names);
  });
});
