// What a period means in amounts such as 1.234 (AC-63 to AC-66).
import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import {
  copyItem,
  createItem,
  isSavedWork,
  withNewParts,
} from '../../lib/sheet/work.js';
import { findingsFor } from './found.js';
import {
  asSaid,
  counts,
  isPeriodOpen,
  nextStep,
  sheet,
  STATUS,
  withDecimals,
  withRows,
} from './logic.js';
import { pivotOf } from './pivot.js';
import { prepare } from './rows.js';
import { linesUnder, periodQuestion } from './words.js';

const NOW = '2027-05-20T09:00:00.000Z';
const ASKS = 'Say what the period means';
const QUESTION = 'Is 1.234 more than 1 thousand, or a little more than 1?';
// The answers say which sign is for decimals.
const THOUSANDS = 'comma';
const DECIMALS = 'period';

const cut = (line) => line.split('|');
const tableOf = (headings, ...lines) =>
  prepare({ headings: cut(headings), rows: lines.map(cut) });
const amounts = (...all) =>
  tableOf('Region|Amount', ...all.map((amount) => `North|${amount}`));
const EACH = { kind: 'each', measure: 'sum', value: 'Amount', by: 'Region' };
// An answer after the rows were opened, as on the screen.
const plan = (table, answers = EACH) =>
  withRows(
    { ...withRows(createItem(sheet, 'p1', NOW), table), ...answers },
    table,
  );
const answered = (table, answer, answers) =>
  withDecimals(plan(table, answers), answer, table);
const refreshed = (item) => JSON.parse(JSON.stringify(item));
const resultOf = (table, item) => pivotOf(asSaid(table, item), item);
const decimalsOf = (item, name) =>
  item.columns.find((column) => column.name === name).decimals;

const expectAsked = (table, item) => {
  expect(isPeriodOpen(item)).toBe(true);
  expect(sheet.status(item)).toBe(ASKS);
  expect(resultOf(table, item)).toBe(null);
};
const expectNotAsked = (item) => {
  expect(isPeriodOpen(item)).toBe(false);
  expect(sheet.status(item)).not.toBe(ASKS);
};
const expectTotal = (table, item, total) =>
  expect(resultOf(table, item).total).toBeCloseTo(total, 9);

const OPEN = amounts('1.234', '5.678');

describe('AC-63: it asks when nothing proves what the period is for', () => {
  test.each([
    ['one', ['1.234']],
    ['two', ['1.234', '5.678']],
    ['the same one twice', ['1.234', '1.234']],
    ['two digits in front', ['12.345']],
    ['three digits in front', ['123.456']],
    ['zeros behind it', ['1.000']],
    ['a sign for money', ['€1.234']],
    ['a minus', ['-1.234']],
    ['parentheses', ['(1.234)']],
    ['a percent sign', ['1.234%']],
    ['a whole number is no proof', ['1.234', '2']],
    ['an empty cell is no proof', ['1.234', '']],
    ['a text is no proof', ['1.234', '5.678', '9.876', 'n/a']],
  ])('%s', (_, all) => {
    const table = amounts(...all);
    const item = plan(table);
    expect(decimalsOf(item, 'Amount')).toBe('open');
    expectAsked(table, item);
  });
  test('proof in another column is no proof', () => {
    const table = tableOf('Region|Amount|Cost', 'North|1.234|2.5');
    expectAsked(table, plan(table));
  });
  test.each([
    ['an average', { ...EACH, measure: 'average' }],
    ['the lowest', { ...EACH, measure: 'lowest' }],
    ['the highest', { ...EACH, measure: 'highest' }],
    ['a share', { ...EACH, kind: 'share' }],
    [
      'a total over time',
      { ...EACH, by: '', kind: 'time', date: 'Day', step: 'month' },
    ],
  ])('for %s too', (_, answers) => {
    const table = tableOf('Region|Amount|Day', 'North|1.234|2027-03-14');
    expectAsked(table, plan(table, answers));
  });

  test('the bar has the question, also after a refresh', () => {
    expect(STATUS.period).toBe(ASKS);
    const item = plan(OPEN);
    for (const one of [item, refreshed(item)]) {
      expect(sheet.status(one)).toBe(ASKS);
      expect(nextStep(one)).toMatchObject({
        message: QUESTION,
        action: 'Go to the question',
      });
      expect(nextStep(one).goTo).toBeTruthy();
    }
  });
  test('there is no result and no finding yet', () => {
    const item = plan(OPEN);
    expect(findingsFor(asSaid(OPEN, item), item)).toEqual([]);
    expect(counts(item).map(({ count }) => count)).toContain('No result yet');
  });
  test('nothing that is saved holds an amount', () => {
    const table = amounts('8.765', '4.321');
    for (const item of [plan(table), answered(table, THOUSANDS)])
      expect(JSON.stringify(item)).not.toMatch(/8[.,]765|4[.,]321/);
  });
});

describe('the order of the statuses', () => {
  test('an unfinished question comes before the period', () => {
    const item = plan(OPEN, { ...EACH, by: '' });
    expect(sheet.status(item)).toBe('Finish the question');
  });
  test('which comes first is asked before the period', () => {
    const table = tableOf('Day|Amount', '3/4/2027|1.234', '5/6/2027|5.678');
    const time = { ...EACH, by: '', kind: 'time', date: 'Day', step: 'month' };
    const item = plan(table, time);
    expect(sheet.status(item)).toBe('Say which comes first');
    const ordered = withRows({ ...item, order: 'dmy' }, table);
    expectAsked(table, ordered);
    const done = withDecimals(ordered, THOUSANDS, table);
    expect(sheet.status(done)).toBe('Ready');
    expect(
      resultOf(table, done).rows.map(({ label, total }) => [label, total]),
    ).toEqual([
      ['2027-04', 1234],
      ['2027-06', 5678],
    ]);
  });
  test('the period is asked before what was found', () => {
    const table = tableOf('Region|Amount', 'North|1.234', '|5.678');
    const item = plan(table);
    expect(sheet.status(item)).toBe(ASKS);
    expect(sheet.status(withDecimals(item, DECIMALS, table))).toBe(
      'Look at what was found',
    );
  });
});

describe('AC-64: the answer', () => {
  // 500 and 1000 are the same in both, so each answer gives other shares too.
  const SALES = tableOf(
    'Region|Amount',
    'North|1.500',
    'North|500',
    'South|2.000',
    'South|1000',
  );
  test.each([
    // 1500 + 500, 2000 + 1000, and 2000 + 3000
    ['sum', THOUSANDS, 2000, 3000, 5000],
    // 1.5 + 500, 2 + 1000, and 501.5 + 1002
    ['sum', DECIMALS, 501.5, 1002, 1503.5],
    // 2000 / 2, 3000 / 2, and 5000 / 4
    ['average', THOUSANDS, 1000, 1500, 1250],
    // 501.5 / 2, 1002 / 2, and 1503.5 / 4
    ['average', DECIMALS, 250.75, 501, 375.875],
    ['lowest', THOUSANDS, 500, 1000, 500],
    ['lowest', DECIMALS, 1.5, 2, 1.5],
    ['highest', THOUSANDS, 1500, 2000, 2000],
    ['highest', DECIMALS, 500, 1000, 1000],
  ])('%s, with the %s for decimals', (measure, answer, north, south, total) => {
    const item = answered(SALES, answer, { ...EACH, measure });
    expectNotAsked(item);
    const { rows } = resultOf(SALES, item);
    expect(rows.map(({ label }) => label)).toEqual(['North', 'South']);
    expect(rows[0].total).toBeCloseTo(north, 9);
    expect(rows[1].total).toBeCloseTo(south, 9);
    expectTotal(SALES, item, total);
  });
  test.each([
    [THOUSANDS, 0.4, 0.6], // 2000 / 5000 and 3000 / 5000
    [DECIMALS, 0.333555, 0.666445], // 501.5 / 1503.5 and 1002 / 1503.5
  ])('shares, with the %s for decimals', (answer, north, south) => {
    const item = answered(SALES, answer, { ...EACH, kind: 'share' });
    const { rows, total } = resultOf(SALES, item);
    expect(rows[0].total).toBeCloseTo(north, 6);
    expect(rows[1].total).toBeCloseTo(south, 6);
    expect(total).toBeCloseTo(1, 9);
  });
  test.each([
    ['1.234', 1234, 1.234],
    ['€1.234', 1234, 1.234],
    ['-1.234', -1234, -1.234],
    ['(1.234)', -1234, -1.234],
    ['123.456', 123456, 123.456],
    ['1.000', 1000, 1],
  ])('%s is %d or %d', (amount, thousands, decimals) => {
    const table = amounts(amount);
    expectTotal(table, answered(table, THOUSANDS), thousands);
    expectTotal(table, answered(table, DECIMALS), decimals);
  });

  test.each([THOUSANDS, DECIMALS])('%s is all that it needs', (answer) => {
    const item = answered(OPEN, answer);
    expect(decimalsOf(item, 'Amount')).toBe(answer);
    expect(sheet.status(item)).toBe('Ready');
    expect(nextStep(item)).toBe(null);
    // The old line about how the page reads it is gone.
    expect(findingsFor(asSaid(OPEN, item), item)).toEqual([]);
  });
  test('it can be changed, and changed back', () => {
    const first = answered(OPEN, THOUSANDS);
    expectTotal(OPEN, first, 6912); // 1234 + 5678
    const second = withDecimals(first, DECIMALS, OPEN);
    expectTotal(OPEN, second, 6.912); // 1.234 + 5.678
    expectTotal(OPEN, withDecimals(second, THOUSANDS, OPEN), 6912);
  });
  test.each([
    [
      'another amount is asked with first',
      ['12.000', '-1.234', '5.678'],
      '5.678',
    ],
    ['one below 0 without its minus', ['-1.234'], '1.234'],
  ])('%s', (_, all, example) => {
    const table = amounts(...all);
    expect(periodQuestion(plan(table), table).words).toContain(
      `Is ${example} more than`,
    );
  });
  test('12.000 is no more than 12 thousand', () => {
    const table = amounts('12.000');
    expect(periodQuestion(plan(table), table)).toEqual({
      words: 'Is 12.000 12 thousand, or only 12?',
      answers: [
        ['comma', '12 thousand'],
        ['period', '12'],
      ],
    });
  });
  test('the work that is given is not changed', () => {
    const item = plan(OPEN);
    const before = refreshed(item);
    withDecimals(item, THOUSANDS, OPEN);
    expect(item).toEqual(before);
  });

  test.each([
    [
      THOUSANDS,
      'Is 1.234 also more than 1 thousand in your sheet? If not, the date and number fixer can clean the column first.',
    ],
    [
      DECIMALS,
      'Is 1.234 also a little more than 1 in your sheet? If not, the date and number fixer can clean the column first.',
    ],
  ])('a line by the result, for %s', (answer, words) => {
    const item = answered(OPEN, answer);
    expect(linesUnder(item, resultOf(OPEN, item))).toContain(words);
  });
  test('no such line when nothing was asked', () => {
    const table = amounts('1.234', '2.5');
    const item = plan(table);
    const lines = linesUnder(item, resultOf(table, item)).join(' ');
    expect(lines).not.toContain('the date and number fixer');
  });
});

describe('another column of amounts', () => {
  const TWO = tableOf(
    'Region|Amount|Cost|Points',
    'North|1.234|3.000|7',
    'South|5.678|4.000|8',
  );
  test('has a question of its own, and the first answer stays', () => {
    const first = answered(TWO, THOUSANDS);
    const cost = withRows({ ...first, value: 'Cost' }, TWO);
    expectAsked(TWO, cost);
    const both = withDecimals(cost, DECIMALS, TWO);
    expectTotal(TWO, both, 7); // 3 + 4
    const back = withRows({ ...both, value: 'Amount' }, TWO);
    expectNotAsked(back);
    expectTotal(TWO, back, 6912); // 1234 + 5678
  });
  test('without such numbers there is nothing to ask', () => {
    const item = withRows({ ...plan(TWO), value: 'Points' }, TWO);
    expectNotAsked(item);
    expectTotal(TWO, item, 15);
  });
});

describe('AC-65: the answer stays', () => {
  test('after a refresh, and with the same rows again', () => {
    const item = refreshed(answered(OPEN, THOUSANDS));
    expectNotAsked(item);
    expect(sheet.status(item)).toBe('Ready');
    const again = withRows(item, OPEN);
    expectNotAsked(again);
    expectTotal(OPEN, again, 6912); // 1234 + 5678
  });
  test('the question can be answered without the rows', () => {
    const item = withDecimals(refreshed(plan(OPEN)), DECIMALS, null);
    expect(decimalsOf(item, 'Amount')).toBe('period');
    expectNotAsked(item);
    expectTotal(OPEN, withRows(item, OPEN), 6.912); // 1.234 + 5.678
  });
  test('and be changed without them', () => {
    const first = refreshed(answered(OPEN, DECIMALS));
    const item = withDecimals(first, THOUSANDS, null);
    expect(decimalsOf(item, 'Amount')).toBe('comma');
    expectTotal(OPEN, withRows(item, OPEN), 6912); // 1234 + 5678
  });
  test('other rows that are still unclear', () => {
    const other = amounts('3.000', '4.500');
    const item = withRows(answered(OPEN, THOUSANDS), other);
    expectNotAsked(item);
    expectTotal(other, item, 7500); // 3000 + 4500
  });
  test.each([
    // 1.234 + 2.5
    ['decimals', THOUSANDS, ['1.234', '2.5'], 3.734],
    // 1234 + 1234.5
    ['thousands', DECIMALS, ['1.234', '1.234,5'], 2468.5],
  ])(
    'other rows that prove %s win from the answer',
    (_, answer, all, total) => {
      const other = amounts(...all);
      const item = withRows(answered(OPEN, answer), other);
      expectNotAsked(item);
      expectTotal(other, item, total);
    },
  );
  test('other rows that prove it take the question away', () => {
    const other = amounts('1.234', '2.5');
    const item = withRows(plan(OPEN), other);
    expectNotAsked(item);
    expectTotal(other, item, 3.734); // 1.234 + 2.5
  });
  test('rows without proof after rows with it are asked about', () => {
    const item = withRows(plan(amounts('1.234', '2.5')), OPEN);
    expectAsked(OPEN, item);
  });

  test('a duplicate has it, and changing the copy leaves the first', () => {
    let count = 0;
    const first = answered(OPEN, THOUSANDS);
    const copy = copyItem(sheet, first, () => `n${(count += 1)}`, NOW);
    expect(decimalsOf(copy, 'Amount')).toBe('comma');
    expectTotal(OPEN, copy, 6912); // 1234 + 5678
    expectTotal(OPEN, withDecimals(copy, DECIMALS, OPEN), 6.912);
    expect(decimalsOf(first, 'Amount')).toBe('comma');
    expectTotal(OPEN, first, 6912);
  });
  test('saved work can be opened, also from before the question was there', () => {
    const item = refreshed(answered(OPEN, THOUSANDS));
    const work = (one) => ({ pivots: [one], selectedId: one.id });
    expect(isSavedWork(sheet, work(item))).toBe(true);
    const old = {
      ...item,
      columns: item.columns.map((column) => {
        const before = { ...column };
        delete before.decimals;
        return before;
      }),
    };
    const opened = withNewParts(sheet, work(old));
    expect(isSavedWork(sheet, opened)).toBe(true);
    expectAsked(OPEN, withRows(opened.pivots[0], OPEN));
  });
});

describe('AC-65: export and import', () => {
  const csvOf = (item) =>
    toCsv(csvColumns(sheet), csvRows(sheet, { pivots: [item] }));
  // No cell of these pivots has a comma in it.
  const decimalsIn = (item) => {
    const [head, ...rows] = csvOf(item)
      .replace('\uFEFF', '')
      .trim()
      .split('\r\n')
      .map((line) => line.split(','));
    expect(head).toContain('decimals');
    const at = (row, name) => row[head.indexOf(name)];
    return Object.fromEntries(
      rows.map((row) => [at(row, 'column'), at(row, 'decimals')]),
    );
  };
  const only = ({ found, problem }) => {
    expect(problem).toBeUndefined();
    expect(found).toHaveLength(1);
    return found[0];
  };
  const added = (read) => {
    const { problem, value } = only(read);
    expect(problem).toBeUndefined();
    return value;
  };
  const named = (item) => ({ ...item, title: 'Sales' });

  test.each([
    [DECIMALS, 'Period'],
    [THOUSANDS, 'Comma'],
  ])('the CSV has %s as "%s"', (answer, word) => {
    expect(decimalsIn(named(answered(OPEN, answer)))).toEqual({
      Region: '',
      Amount: word,
    });
  });
  test('it is empty when nothing was asked', () => {
    expect(decimalsIn(named(plan(amounts('1.234', '2.5'))))).toEqual({
      Region: '',
      Amount: '',
    });
  });
  test.each([
    [DECIMALS, 'Period'],
    [THOUSANDS, 'Comma'],
  ])('Markdown has %s as "%s"', (answer, word) => {
    const lines = toMarkdown(sheet, named(answered(OPEN, answer))).split('\n');
    const cellsOf = (start) =>
      lines
        .find((line) => line.startsWith(start))
        .split('|')
        .map((cell) => cell.trim());
    const at = cellsOf('| Column |').indexOf('Decimals');
    expect(at).toBeGreaterThan(0);
    expect(cellsOf('| Amount |')[at]).toBe(word);
    expect(cellsOf('| Region |')[at]).toBe('');
  });

  describe.each([
    ['CSV', (item) => fromCsv(sheet, csvOf(item))],
    ['Markdown', (item) => fromText(sheet, toMarkdown(sheet, item))],
  ])('%s', (_, sent) => {
    test.each([
      [DECIMALS, 6.912], // 1.234 + 5.678
      [THOUSANDS, 6912], // 1234 + 5678
    ])('brings %s back', (answer, total) => {
      const value = added(sent(named(answered(OPEN, answer))));
      expect(decimalsOf(value, 'Amount')).toBe(answer);
      expectNotAsked(value);
      const item = withRows(value, OPEN);
      expectNotAsked(item);
      expectTotal(OPEN, item, total);
    });
    test('without an answer, the same rows are asked about again', () => {
      const value = added(sent(named(plan(OPEN))));
      expectAsked(OPEN, withRows(value, OPEN));
    });
  });

  const HEAD = 'name,question,measure,of,for each,column,kind,column is';
  const START = 'Sales,How much for each,Total,Amount,Region';
  const fileOf = (word) =>
    [
      `${HEAD},decimals`,
      `${START},Region,Text,,`,
      `${START},Amount,Number,An amount,${word}`,
    ].join('\n');
  const textOf = (word) =>
    [
      '## Sales',
      '',
      '- **For:** Excel',
      '- **Question:** How much for each',
      '- **Measure:** Total',
      '- **Of:** Amount',
      '- **For each:** Region',
      '',
      '| Column | Kind | What it is | Decimals |',
      '| --- | --- | --- | --- |',
      '| Region | Text | | |',
      `| Amount | Number | An amount | ${word} |`,
    ].join('\n');
  test.each([
    ['Period', 'period'],
    ['Comma', 'comma'],
    ['COMMA', 'comma'],
    ['', ''],
  ])('"%s" is read as "%s"', (word, decimals) => {
    for (const read of [
      fromCsv(sheet, fileOf(word)),
      fromText(sheet, textOf(word)),
    ])
      expect(decimalsOf(added(read), 'Amount')).toBe(decimals);
  });
  test('the column is known', () => {
    expect(fromCsv(sheet, fileOf('Comma')).unused).toEqual([]);
  });
  test('another word leaves the pivot out, with the reason', () => {
    for (const read of [
      fromCsv(sheet, fileOf('Semicolon')),
      fromText(sheet, textOf('Semicolon')),
    ]) {
      const { problem, value } = only(read);
      expect(problem ?? '').toContain(
        '"Semicolon" is not known for "Decimals".',
      );
      expect(value).toBeUndefined();
    }
  });
  test('a file without the column still imports', () => {
    const file = [
      HEAD,
      `${START},Region,Text,`,
      `${START},Amount,Number,An amount`,
    ].join('\n');
    const text = textOf('')
      .replace(' Decimals |', '')
      .replace('| --- | --- | --- | --- |', '| --- | --- | --- |')
      .replace('| Region | Text | | |', '| Region | Text | |')
      .replace('| An amount |  |', '| An amount |');
    expect(text).toContain('\n| Amount | Number | An amount |');
    expect(text.endsWith('| An amount |')).toBe(true);
    for (const read of [fromCsv(sheet, file), fromText(sheet, text)]) {
      const value = added(read);
      expect(decimalsOf(value, 'Amount')).toBe('');
      expectNotAsked(value);
      expectAsked(OPEN, withRows(value, OPEN));
    }
  });
});

describe('AC-66: nothing is asked', () => {
  test.each([
    // 1.234 + 2.5
    ['1.234 with 2.5', ['1.234', '2.5'], 3.734],
    // The proof can be in any row.
    ['2.5 with 1.234', ['2.5', '1.234'], 3.734],
    // 1234 + 2.5
    ['1.234 with 2,5', ['1.234', '2,5'], 1236.5],
    // 1234 + 1234.5
    ['1.234 with 1.234,5', ['1.234', '1.234,5'], 2468.5],
    // 1.234 + 1234.5
    ['1.234 with 1,234.5', ['1.234', '1,234.5'], 1235.734],
    // 1234 + 1234567
    ['1.234 with 1.234.567', ['1.234', '1.234.567'], 1235801],
    // 1.234 + 0.123, because nobody writes 123 as 0.123
    ['1.234 with 0.123', ['1.234', '0.123'], 1.357],
    // 1.234 + 1234567, because two commas can't be for decimals
    ['1.234 with 1,234,567', ['1.234', '1,234,567'], 1234568.234],
    ['0.123 alone', ['0.123'], 0.123],
    ['1.234.567 alone', ['1.234.567'], 1234567],
    ['1,234 alone', ['1,234'], 1234],
    ['1,234 twice', ['1,234', '1,234'], 2468],
    ['two digits behind the period', ['1.23'], 1.23],
    ['four digits behind the period', ['1.2345'], 1.2345],
    ['four digits in front of the period', ['1234.567'], 1234.567],
    ['whole numbers', ['0', '1234'], 1234],
  ])('%s', (_, all, total) => {
    const table = amounts(...all);
    const item = plan(table);
    expect(decimalsOf(item, 'Amount')).toBe('');
    expectNotAsked(item);
    expect(sheet.status(item)).toBe('Ready');
    expectTotal(table, item, total);
  });
  test('proof in a row that the filter leaves out', () => {
    const table = tableOf(
      'Region|Amount|Status',
      'North|1.234|Paid',
      'North|2.5|Open',
    );
    const item = plan(table, { ...EACH, filter: 'Status', keepOnly: 'Paid' });
    expectNotAsked(item);
    expectTotal(table, item, 1.234);
  });
  test.each([
    ['a count of rows', { ...EACH, measure: 'count', value: '' }],
    ['a count with a column', { ...EACH, measure: 'count' }],
    ['a share of a count', { ...EACH, kind: 'share', measure: 'count' }],
    ['different ones', { ...EACH, kind: 'different' }],
    ['a total of another column', { ...EACH, value: 'Points' }],
    ['a total for each of them', { ...EACH, value: 'Points', by: 'Amount' }],
  ])('for %s', (_, answers) => {
    const table = tableOf(
      'Region|Amount|Points',
      'North|1.234|7',
      'North|5.678|8',
    );
    const item = plan(table, answers);
    expectNotAsked(item);
    expect(resultOf(table, item).size).toBe(2);
  });
  test('without a question, or without rows', () => {
    expectNotAsked(plan(OPEN, { ...EACH, kind: '' }));
    expectNotAsked(createItem(sheet, 'p1', NOW));
  });
  test('a count that becomes a total is asked about', () => {
    const count = plan(OPEN, { ...EACH, measure: 'count' });
    expectAsked(OPEN, withRows({ ...count, measure: 'sum' }, OPEN));
  });
});
