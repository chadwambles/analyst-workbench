// Everything that the tool says about many pivots, next to what was approved in said.txt.
// When a rule changes, `UPDATE=yes npx vitest run src/tools/pivot-planner/said` writes the
// file again. Read what changed before it is committed.
import { readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { finish } from '../../lib/readCsv.js';
import { fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem } from '../../lib/sheet/work.js';
import { findingsFor, wordsWithoutRows } from './found.js';
import {
  asSaid,
  counts,
  foundIn,
  hasKept,
  lostIn,
  nextStep,
  sheet,
  withDecimals,
  withoutRows,
  withRows,
} from './logic.js';
import { decimalsIn, showCell } from './numbers.js';
import { readInSteps } from './opened.js';
import { pivotOf, valuesIn } from './pivot.js';
import { apart } from './question.js';
import { numberIn, prepare, twoWays } from './rows.js';
import samples from './sample.json';
import sampleRows from './sampleRows.js';
import { moreWords, shownOf } from './shown.js';
import {
  inWords,
  isStep,
  markedSteps,
  markedWords,
  partsOf,
  planOf,
  stepsFor,
} from './steps.js';
import {
  examplesFor,
  hasSides,
  linesUnder,
  orderQuestion,
  otherColumns,
  periodQuestion,
  resultCells,
  sizeOf,
  usesIn,
} from './words.js';

const APPROVED = new URL('./said.txt', import.meta.url);
const NOW = '2027-05-20T09:00:00.000Z';

const read = (lines) => finish(readInSteps(lines.join('\n')));
const listed = (all) => (all.length > 0 ? all.join('\n') : '(nothing)');

function resultLines(item, result) {
  if (!result) return ['no result'];
  const decimals = decimalsIn(result);
  const show = (number) => showCell(number, item, decimals);
  const { rows, across, totals, total } = result;
  const line = (label, values, last) =>
    [label, ...values.map(show), show(last)].join(' | ');
  return [
    `result of ${result.size} [${result.notes.join(' ')}]${hasSides(item) ? ' side by side' : ''}`,
    ['', ...across, 'Total'].join(' | '),
    ...rows.slice(0, 14).map((row) => line(row.label, row.values, row.total)),
    ...(rows.length > 14 ? [`and ${rows.length - 14} more`] : []),
    line('Total', totals, total),
    ...linesUnder(item, result).map((words) => `line: ${words}`),
  ];
}
// What is there with the rows and without them.
const planLines = (item, result) => [
  `status: ${sheet.status(item)}`,
  `next: ${nextStep(item) ? `${nextStep(item).message} [${nextStep(item).action}] ${JSON.stringify(nextStep(item).goTo)}` : 'nothing'}`,
  `counts: ${counts(item)
    .map(({ count, words }) => `${count} ${words}`.trim())
    .join(', ')}`,
  ...stepsFor(item, result).map((step, at) => `${at + 1}. ${step}`),
];
function saysOf(item, table) {
  const own = asSaid(table, item);
  const result = pivotOf(own, item);
  const isAsked = item.kind && inWordsOf(item);
  return [
    `columns: ${item.columns.map((one) => [one.name, one.kind, one.use, one.cells, one.order].filter(Boolean).join(' ')).join(', ')}`,
    ...(isAsked
      ? [
          `words: ${isAsked}`,
          `plan: ${planOf(item)
            .map(({ place, words }) => `${place}: ${words}`)
            .join('; ')}`,
        ]
      : []),
    ...findingsFor(own, item, result).map(
      ({ finding, column, words }) => `found ${finding} (${column}): ${words}`,
    ),
    ...resultLines(item, result),
    ...planLines(item, result),
  ];
}
const inWordsOf = (item) =>
  sheet.status(item) === 'Finish the question' ? '' : inWords(item);
const withoutLines = (item) => {
  const after = withoutRows(item);
  return [
    ...planLines(after, null),
    ...foundIn(after).map((one) => `found: ${wordsWithoutRows(one, after)}`),
  ];
};

const EACH = { kind: 'each', value: 'Amount', by: 'Region' };
function build(lines, { uses = {}, why = {}, ...parts } = {}) {
  const table = read(lines);
  const settle = (item) => withRows(item, table);
  let item = settle(createItem(sheet, 'p1', NOW));
  item = settle({
    ...item,
    columns: item.columns.map((column, at) => ({
      ...column,
      id: `c${at}`,
      use: uses[column.name] ?? column.use,
    })),
    ...EACH,
    ...parts,
  });
  const keeps = item.keeps.map((keep) => ({
    ...keep,
    why: why[keep.finding] ?? '',
  }));
  return { item: { ...item, keeps }, table };
}

const times = (count, make) =>
  Array.from({ length: count }, (_, at) => make(at));
const SALES = [
  'Region|Year|Amount|Status|Day|Customer ID',
  'North|2026|10.5|Paid|2026-03-04|C1',
  'North|2027|20|Paid|2026-03-20|C2',
  'South|2026|5|Open|2027-01-31|C1',
  'South|2027|1200|Paid|2027-03-01|C3',
  'North|2027|30|Open|2027-12-31|c3',
];
const PAID = { filter: 'Status', keepOnly: 'Paid' };
const SHEETS = { program: 'sheets' };
const TIME = { kind: 'time', by: '', date: 'Day' };
const SHARE = { kind: 'share' };
const DIFFERENT = { kind: 'different', value: 'Customer ID' };
const COUNT = { measure: 'count', value: '' };
// Both programs, for what differs between them.
const inBoth = (name, lines, parts) => ({
  [`${name}, Excel`]: [lines, parts],
  [`${name}, Google Sheets`]: [lines, { ...parts, ...SHEETS }],
});
const amounts = (...cells) => [
  'Region|Amount',
  ...cells.map((cell, at) => `${at % 2 ? 'South' : 'North'}|${cell}`),
];
const days = (...cells) => [
  'Day|Amount',
  ...cells.map((cell, at) => `${cell}|${2 ** at}`),
];
const regions = (...cells) => [
  'Region|Amount',
  ...cells.map((cell, at) => `${cell}|${2 ** at}`),
];

const CASES = {
  'no question': [SALES, { kind: '' }],
  'no amounts chosen': [SALES, { value: '' }],
  'nothing to count': [SALES, { ...DIFFERENT, value: '' }],
  'no group': [SALES, { by: '' }],
  'no date': [SALES, { ...TIME, date: '' }],
  'no value of the filter': [SALES, { filter: 'Status' }],
  ...inBoth('a total', SALES, {}),
  ...inBoth('everything', SALES, { across: 'Year', ...PAID, largest: 'yes' }),
  ...inBoth('largest first', SALES, { largest: 'yes' }),
  ...inBoth('an average', SALES, { measure: 'average', across: 'Status' }),
  ...inBoth('the lowest', SALES, { measure: 'lowest', across: 'Year' }),
  ...inBoth('the highest', SALES, { measure: 'highest', ...PAID }),
  ...inBoth('a count', SALES, { ...COUNT }),
  'a count side by side': [
    SALES,
    { ...COUNT, across: 'Status', ...PAID, filter: 'Year', keepOnly: '2027' },
  ],
  'a count of IDs that are in the rows': [
    SALES,
    { ...COUNT, by: 'Customer ID' },
  ],
  ...inBoth('a share', SALES, SHARE),
  'a share of a count': [SALES, { ...SHARE, ...COUNT, ...PAID }],
  'a share of what is no total': [
    SALES,
    { ...SHARE, measure: 'highest', across: 'Year', largest: 'yes' },
  ],
  ...inBoth('different ones', SALES, DIFFERENT),
  'different ones, side by side is left out': [
    SALES,
    { ...DIFFERENT, across: 'Year', ...PAID },
  ],
  ...inBoth('by day', SALES, { ...TIME, step: 'day', across: 'Region' }),
  ...inBoth('by month', SALES, { ...TIME, step: 'month', largest: 'yes' }),
  ...inBoth('by quarter', SALES, {
    ...TIME,
    step: 'quarter',
    measure: 'average',
  }),
  ...inBoth('by year', SALES, { ...TIME, step: 'year', ...COUNT, ...PAID }),
  'a day in the rows, by itself': [SALES, { by: 'Day', across: 'Status' }],
  'a day in the columns': [SALES, { across: 'Day', ...COUNT }],
  'a day in the columns, over time': [
    [
      'Day|Paid on|Amount',
      '2027-03-04|2027-03-05|1',
      '2027-04-04|2027-03-05|2',
    ],
    { ...TIME, across: 'Paid on' },
  ],
  // ---- What was found ----
  'a total of IDs': [
    SALES.map((line) => line.replace(/\|[Cc](\d)$/, '|$1')),
    { value: 'Customer ID' },
  ],
  'the highest year': [SALES, { value: 'Year', measure: 'highest' }],
  'an ID that is an amount': [
    ['Region|Points number', 'North|5', 'South|6', 'North|5'],
    { value: 'Points number', uses: { 'Points number': 'amount' } },
  ],
  'a total of rates': [
    ['Region|Tax rate', 'North|0.2', 'South|0.05', 'North|0.117'],
    { value: 'Tax rate' },
  ],
  'an average of percentages': [
    amounts('10%', '20%', '12.5%'),
    { measure: 'average' },
  ],
  'the lowest rate, with a small one': [
    amounts('0.004', '-0.05', '0'),
    { measure: 'lowest' },
  ],
  'a reason': [SALES, { value: 'Year', why: { ids: 'I only want to see it' } }],
  ...Object.fromEntries(
    [
      'Customer ID',
      'Company number',
      'Box No',
      'Dish key',
      'Boy ID',
      'Sales person ID',
      'Zip',
      'Bus ID',
      'Fox ID',
      'Topaz ID',
      'Batch ID',
      'NR ID',
    ].map((name) => [
      `counted twice: ${name}`,
      [[`Region|${name}`, 'North|7', 'South|7', 'South|8', 'East|'], COUNT],
    ]),
  ),
  'counted twice, of a thousand': [
    ['Region|Client ID', ...times(1234, (at) => `North|${at % 1100}`)],
    COUNT,
  ],
  'two IDs, and the second is there twice': [
    ['Region|Order ID|Client ID', 'North|1|a', 'South|2|A ', 'South|3|b'],
    COUNT,
  ],
  'all of one client': [['Region|Client ID', 'North|1', 'South|1'], COUNT],
  'twice, but not where it is Paid': [
    ['Region|Status|Client ID', 'North|Paid|1', 'South|Open|1', 'South|Paid|2'],
    { ...COUNT, ...PAID },
  ],
  ...inBoth('one date that is text', days('2027-03-04', 'soon', '2027-04-05'), {
    ...TIME,
  }),
  'more dates that are text': [
    days(
      '2027-03-04',
      'soon',
      '2027-04-05',
      'later',
      '',
      '2027-05-01',
      '2027-05-02',
    ),
    { ...TIME, step: 'quarter' },
  ],
  ...inBoth(
    'a date before 1900',
    days('1899-12-31', '1900-01-01', '2027-01-01'),
    { ...TIME, step: 'year' },
  ),
  'two dates before 1900': [
    days('1899-12-31', '1850-01-01', '2027-01-01'),
    TIME,
  ],
  'an old date and a text': [days('1899-12-31', 'x', '2027-01-01'), TIME],
  ...inBoth(
    'a date with a time zone',
    days('2027-03-04 10:30Z', '2027-03-05', '2027-03-05 10:30+01:00'),
    { ...TIME, step: 'day' },
  ),
  'by the time': [
    days(
      '2027-03-04T10:30',
      '2027-03-04 9:05',
      '2027-03-04 12:05 AM',
      '2027-03-04 12:05 PM',
      '2027-03-04 1:05:30 pm',
      '2027-03-04 00:00:00',
      '2027-03-05T1:00',
      '2027-03-04 7:08:09 AM',
    ),
    { by: 'Day' },
  ],
  'day first and month first': [
    days('25/3/2027', '3/25/2027', '3/4/2027'),
    { ...TIME },
  ],
  'day first and month first, by year': [
    days('25/3/2027', '3/25/2027', '3/4/2027'),
    { ...TIME, step: 'year' },
  ],
  'day first and month first, as a group': [
    days('25/3/2027', '3/25/2027', '3/4/2027'),
    { by: 'Day' },
  ],
  'no order yet': [days('3/4/2027', '5/6/2027', '2/2/2027'), TIME],
  'no order yet, and the group': [days('3/4/2027', '5/6/2027'), { by: 'Day' }],
  'no order, by year': [
    days('3/4/2027', '5/6/2028'),
    { ...TIME, step: 'year' },
  ],
  ...inBoth(
    'the day first, as answered',
    days('3/4/2027', '5/6/2027', '2027-12-01'),
    { ...TIME, order: 'dmy' },
  ),
  'the month first, as answered': [
    days('3/4/2027', '5/6/2027'),
    { ...TIME, step: 'day', order: 'mdy' },
  ],
  'the day first, as proven': [
    days('3/4/2027', '25/6/2027'),
    { ...TIME, step: 'quarter' },
  ],
  'the month first, as proven': [
    days('3/4/2027', '6/25/2027'),
    { ...TIME, step: 'day', order: 'dmy' },
  ],
  'names of months': [
    days('4 Mar 2027', 'March 5, 2027', '1-Apr-99', '1-Apr-27'),
    TIME,
  ],
  'one amount that is text': [amounts('1', 'n/a', '3'), {}],
  'a few amounts that are text': [
    amounts('1', ' to be decided', '3', 'x', '', '4', '5'),
    { measure: 'average' },
  ],
  'only texts as amounts': [amounts('a', 'b'), {}],
  'only texts, the highest': [amounts('a', 'b'), { measure: 'highest' }],
  'only empty amounts': [['Region|Amount|Other', 'North||1', 'South||2'], {}],
  'a total of dates': [amounts('2027-03-04', '2027-03-05'), {}],
  'the lowest date': [
    amounts('2027-03-04', '2027-03-05'),
    { measure: 'lowest' },
  ],
  'the highest date': [
    amounts('2027-03-04', '2027-03-05'),
    { measure: 'highest' },
  ],
  'a share of dates': [amounts('2027-03-04', '2027-03-05'), SHARE],
  'one or a thousand': [amounts('1.234', '2'), {}],
  'one or a thousand, with money': [amounts('$ 12.500', '2'), {}],
  'a comma in one and a period in another': [
    amounts('1.234', '2,5', '2.5'),
    {},
  ],
  'a comma for decimals': [amounts('1.234', '2,5', '1,250', '1.234,5'), {}],
  thousands: [amounts('1,250', '2', '1,234'), {}],
  'numbers in many ways': [
    amounts('1E+03', '.5', '+5', '12.', '-  3', '(7)', '€ 4', '5 $'),
    {},
  ],
  'what adds up to nothing': [amounts('0.1', '0.1', '0.2', '-0.1', '-0.3'), {}],
  'a share of nothing': [amounts('5', '-5'), SHARE],
  'shares that are rounded': [
    regions('a', 'b', 'c').map((line) => line.replace(/\|\d+$/, '|1')),
    SHARE,
  ],
  'shares with an empty one': [amounts('5', '', '15', ''), SHARE],
  ...inBoth(
    'empty cells',
    ['Region|Shop|Amount', '|a|1', 'North||2', '||4', 'North|a|8'],
    { across: 'Shop' },
  ),
  'only cells with a space': [regions(' ', '  ', 'North'), {}],
  'one cell with a space': [regions(' ', 'North'), {}],
  'some of more have a space': [regions(' ', '  ', '', 'North'), {}],
  'a space in the Data Model': [
    regions(' ', '', 'North', 'North '),
    { kind: 'different' },
  ],
  ...inBoth('empty dates', days('', '2027-03-04', '', '2027-04-04'), TIME),
  ...inBoth(
    'different ones with an empty one',
    ['Region|Client', 'North|a', 'North|', 'South|A', 'South|b '],
    { kind: 'different', value: 'Client' },
  ),
  'every column has empty cells': [
    ['Region|Amount', 'North|', '|3', 'South|4'],
    COUNT,
  ],
  'only the group is full': [
    ['Region|Amount', 'North|', 'West|3', 'South|4'],
    { ...COUNT, ...SHEETS },
  ],
  ...inBoth(
    'codes',
    ['Region|Amount', '0012|1', '12|2', '0013|4', '000|8'],
    {},
  ),
  'long codes': [
    [
      'Region|Amount',
      '1234567890123456|1',
      '1234567890123457|2',
      '123456789012345|4',
    ],
    { ...SHARE, why: { code: 'It is text' } },
  ],
  'a code with a reason': [
    ['Region|Amount', '0012|1', '12|2'],
    { why: { code: 'It is text' } },
  ],
  'codes side by side': [
    ['Region|Shop|Amount', 'a|0012|1', 'b|12|2'],
    { across: 'Shop', why: { code: 'It is text' } },
  ],
  'four lines, and three of them show': [
    ['Region|Client', '0012|C1', 'ab|c1', 'AB|', '12|C2'],
    {
      kind: 'different',
      value: 'Client',
      ...SHEETS,
      why: { code: 'It is text' },
    },
  ],
  'a code in the filter': [
    ['Region|Shop|Amount', 'a|0012|1', 'b|12|2', 'c|0013|2'],
    { filter: 'Shop', keepOnly: '12' },
  ],
  'another code in the filter': [
    ['Region|Shop|Amount', 'a|0012|1', 'b|12|2', 'c|0013|2'],
    { filter: 'Shop', keepOnly: '14' },
  ],
  'a code that is counted': [
    ['Region|Shop', 'a|0012', 'b|12', 'b|0012'],
    { kind: 'different', value: 'Shop' },
  ],
  'a space at the end': [regions('North', 'North ', 'South'), {}],
  'a space in front': [regions(' North', 'north', 'South'), SHEETS],
  'spaces on both sides': [regions('North', ' North ', 'South'), {}],
  'the same space in both': [regions(' North', ' North', 'South'), {}],
  'a space in the filter': [
    ['Region|Status|Amount', 'a|Paid|1', 'b|Paid |2', 'c| paid|4', 'd|Open|8'],
    PAID,
  ],
  'a space in what the filter leaves out': [
    ['Region|Status|Amount', 'a|Paid|1', 'b|Open |2', 'c|Open|4'],
    PAID,
  ],
  'a space in the filter, in the Data Model': [
    ['Region|Status|Client', 'a|Paid|1', 'b|Paid |2', 'c| Paid|4'],
    { kind: 'different', value: 'Client', ...PAID },
  ],
  'capital letters': [regions('North', 'north', 'NORTH', 'South'), {}],
  ...inBoth(
    'capital letters side by side',
    ['Region|Shop|Amount', 'a|One|1', 'a|one|2'],
    { across: 'Shop' },
  ),
  ...inBoth(
    'capital letters in the filter',
    ['Region|Status|Amount', 'a|Paid|1', 'a|paid|2', 'b|Open|2'],
    PAID,
  ),
  'capital letters in what is counted': [
    ['Region|Client', 'a|C1', 'a|c1', 'b|C2'],
    { kind: 'different', value: 'Client', ...SHEETS },
  ],
  ...inBoth('names of days', regions('Monday', 'Friday', 'sunday'), {}),
  'names of months in a list': [
    regions('Jan', 'Feb', '', 'Dec'),
    { largest: 'yes' },
  ],
  'one name of a month': [regions('May', 'May'), {}],
  'May and June': [regions('May', 'June', 'Ann'), {}],
  'days side by side': [
    ['Region|Shop|Amount', 'a|Tue|1', 'a|Mon|2'],
    { across: 'Shop' },
  ],
  'a filter that keeps nothing': [
    SALES,
    { filter: 'Status', keepOnly: 'Lost', across: 'Year' },
  ],
  'a filter on nothing': [
    ['Region|Status|Amount', 'a|Paid|1', 'b||2', 'c||4'],
    { filter: 'Status', keepOnly: '(Blank)' },
  ],
  'a filter on a number': [
    ['Region|Size|Amount', 'a|5|1', 'b|5.0|2', 'c|50|4'],
    { filter: 'Size', keepOnly: '5.0' },
  ],
  'a filter on a date': [
    ['Region|Day|Amount', 'a|2027-03-14|1', 'b|14/3/2027|2', 'c|2027-03-15|4'],
    { filter: 'Day', keepOnly: '2027-03-14' },
  ],
  // ---- How large ----
  '50 rows': [
    regions(...times(50, (at) => `r${at}`)).map((line) =>
      line.replace(/\|\d+$/, '|1'),
    ),
    {},
  ],
  '51 rows': [
    regions(...times(51, (at) => `r${at}`)).map((line) =>
      line.replace(/\|\d+$/, '|1'),
    ),
    {},
  ],
  '1,200 rows': [['Region|Amount', ...times(1200, (at) => `r${at}|2`)], SHARE],
  '13 columns': [
    ['Region|Shop|Amount', ...times(13, (at) => `a|${at + 1}|${at}`)],
    { across: 'Shop' },
  ],
  '12 columns': [
    ['Region|Shop|Amount', ...times(12, (at) => `a|${at + 1}|${at}`)],
    { across: 'Shop' },
  ],
  '51 days as a group': [
    [
      'Day|Amount',
      ...times(
        51,
        (at) =>
          `2027-${at < 28 ? '01' : '02'}-${String((at % 28) + 1).padStart(2, '0')}|1`,
      ),
    ],
    { by: 'Day' },
  ],
  '51 days': [
    [
      'Day|Amount',
      ...times(
        51,
        (at) =>
          `2027-${at < 28 ? '01' : '02'}-${String((at % 28) + 1).padStart(2, '0')}|1`,
      ),
    ],
    { ...TIME, step: 'day' },
  ],
  // ---- Headings and what is around the rows ----
  'no heading above one': [
    ['Region||Amount', 'North|x|1', 'South|y|2'],
    { by: 'Column B' },
  ],
  'no heading above two': [
    ['|Amount||Shop', 'North|1|x|z', 'South|2|y|z'],
    { by: 'Column A', across: 'Column C', ...SHEETS },
  ],
  ...inBoth(
    'the same heading twice',
    ['Region|Amount|Amount|amount', 'North|1|2|3', 'South|4|5|6'],
    { value: 'Amount (2)', filter: 'amount (3)', keepOnly: '3' },
  ),
  'the same heading, not used': [['Region|Amount|Amount', 'North|1|2'], {}],
  ...inBoth(
    'empty rows between',
    ['Region|Amount', 'North|1', '|', 'South|2'],
    {},
  ),
  ...inBoth(
    'a title above',
    ['Sales of 2027', '', 'Region|Amount', 'North|1', 'South|2'],
    {},
  ),
  'a row of commas above': [[',,', 'Region,Amount', 'North,1', 'South,2'], {}],
  'a title, and a row that is empty': [
    ['Sales,', ',', 'Region,Amount', 'North,1', 'South,2'],
    {},
  ],
  'large amounts': [amounts('1234567.891', '0.005', '1000'), {}],
  'a small one, and then large ones': [
    regions('a', 'a', 'a').map((line, at) =>
      line.replace(
        /\|\d+$/,
        `|${['', '0.01', '123456789012', '-123456789012'][at]}`,
      ),
    ),
    {},
  ],
  'large ones around a small one': [
    regions('a', 'a', 'a').map((line, at) =>
      line.replace(
        /\|\d+$/,
        `|${['', '123456789012', '0.01', '-123456789012'][at]}`,
      ),
    ),
    {},
  ],
  'one decimal': [amounts('1.5', '2'), {}],
  'long names': [
    [
      'Region|Amount',
      `${'North '.repeat(8)}|1`,
      `${'North '.repeat(8)} |2`,
      `${'x'.repeat(40)}|4`,
      `${'x'.repeat(40)} |8`,
    ],
    SHEETS,
  ],
  'a long name that is there twice': [
    regions('x'.repeat(40), `${'x'.repeat(40)} `),
    {},
  ],
  'a small total': [amounts('0.1234', '0.05', '0.0001'), {}],
};

// ---- What a column is ----

const TWENTY = times(20, (at) => String(at + 3));
const COLUMNS = {
  ...Object.fromEntries(
    [
      'Order ID',
      'orderId',
      'Total number',
      'Order #',
      'Order # ',
      '# of orders',
      'PO# date',
      'Zip',
      'SKU',
      'Postcode',
      'Average',
      'Tax %',
      'Pct',
      'Win%',
      'Price each',
      'Unit price',
      'Price',
      'Unit',
      'Cost per hour',
      'Year',
      'Fiscal_Year',
      'Amount',
      'Size',
      'Sales--ratio',
    ].map((name) => [name, ['2026', '2027', '2026']]),
  ),
  'Year ': ['2026', '1899'],
  'year of birth': ['1900', '2100'],
  'Year (2)': ['2101'],
  'Year half': ['2026.5'],
  'Start number': ['2027-03-04'],
  Plain: TWENTY,
  'Order hours': TWENTY,
  'Nineteen of them': TWENTY.slice(1),
  'One is twice': [...TWENTY, '3'],
  'One is not whole': [...TWENTY, '1.5'],
  Discount: ['10%', '5'],
  Codes: ['007', '12'],
  Zero: ['0', '0.5'],
  'Long ones': ['1234567890123456', '1'],
  'As long as it can be': ['123456789012345', '1'],
  'Half of them': ['1', 'a'],
  'More than half': ['1', '2', 'a'],
  'Half are dates': ['2027-03-04', 'a'],
  'More are dates': ['2027-03-04', '2027-03-05', 'a', ''],
  Nothing: ['', ' '],
  Answer: ['yes', 'no'],
  'Both dates': ['25/3/2027', '3/25/2027'],
  'Open dates': ['2027-01-01', ' 3/4/2027 ', '5/6/2027'],
};
const columnsSaid = () =>
  Object.entries(COLUMNS).map(([name, cells]) => {
    const { columns, info } = prepare({
      headings: [name],
      rows: cells.map((cell) => [cell]),
    });
    const [{ name: own, kind, use }] = columns;
    const { empty, codes, order, example } = info[0];
    return `${own}: ${kind} ${use || '-'}, ${empty} empty, ${codes} codes, ${order || '-'} ${example}`.trim();
  });
const HEADINGS = [
  ['Amount', 'amount', 'Amount (2)', 'AMOUNT', ''],
  ['', 'Column A', ' ', 'Two\n lines', 'Two \r\n\n words'],
  ['x'.repeat(81), 'x'.repeat(80), 'x'.repeat(79)],
];
const headingsSaid = () =>
  HEADINGS.map((headings) => {
    const { columns, unnamed } = prepare({ headings, rows: [headings] });
    return `${columns.map(({ name }) => name).join(' | ')} [${unnamed}]`;
  });
// One cell, alone in a column, and in one with a comma for decimals.
const CELLS = [
  '1E+05',
  '1e3',
  '-2.5E-1',
  '.5e1',
  '1E',
  '1E999',
  '.5',
  '-.5',
  '- .5',
  '+5',
  '+ 5',
  '+.5',
  '5+',
  '12.',
  '-12.',
  '-  3',
  '1.2.',
  'a+5',
  'a- 5',
  '10%',
  '12.5 %',
  '-3%',
  '(5)',
  '($1,234.50)',
  '$5',
  '€ 1.234,56',
  '1.234.567',
  '1,250',
  '$1,250',
  '0,250',
  '1,250,000',
  '1.250',
  '10.000%',
  '0',
  '007',
  '0.7',
  '00',
  '1234567890123456',
  '12a',
  'a12',
  '$',
  '-',
  'n/a',
  '1 000',
  '12 34',
  '2027',
  '5 USD',
];
const cellsSaid = () =>
  CELLS.map((cell) => {
    const said = (others) => {
      const table = prepare({ headings: ['A'], rows: [[cell], ...others] });
      const ways = twoWays(table, 0);
      return `${numberIn(table, 0, cell)}${ways ? ` two ways ${JSON.stringify(ways)}` : ''}`;
    };
    const { kind } = prepare({
      headings: ['A'],
      rows: [[cell]],
    }).info[0].cells.get(cell);
    return `${cell}: ${kind} ${said([])}; with 2,5: ${said([['2,5']])}; with 2.5: ${said([['2.5']])}`;
  });

// ---- The words around the question ----

const WORDS = {
  sales: SALES,
  'no amounts and no dates': ['Region|Name', 'North|a', 'South|b'],
  'a group with one value': [
    'Shop|Region|Amount|Points',
    'a|North|1|7',
    'a|South|2|8',
  ],
  'only dates': ['Day', '2027-03-04'],
  'two IDs, years and rates': [
    'Client ID|Order ID|Year|Year of sale|Tax rate|Share',
    'a|b|2026|2027|0.1|0.2',
    'a|c|2026|2027|0.1|0.3',
  ],
  'more than ten without a number': [
    times(12, (at) => `Name ${at}`).join('|'),
    times(12, () => 'a').join('|'),
  ],
  'ten without a number': [
    times(10, (at) => `Name ${at}`).join('|'),
    times(10, () => 'a').join('|'),
  ],
  'fifty groups': [
    'Region|Shop|Amount',
    ...times(51, (at) => `r${at}|s${at % 50}|1`),
  ],
};
const wordsSaid = () =>
  Object.entries(WORDS).flatMap(([name, lines]) => {
    const { item, table } = build(lines);
    const own = examplesFor(item, table);
    const alone = examplesFor(item);
    return [
      `${name}: ${sizeOf(item)}. ${usesIn(item.columns)}. ${otherColumns(item.columns)}`,
      ...Object.keys(own).map((kind) => `  ${kind}: ${own[kind]}`),
      ...Object.keys(own)
        .filter((kind) => own[kind] !== alone[kind])
        .map((kind) => `  ${kind}, without the rows: ${alone[kind]}`),
    ];
  });
const questionsSaid = () =>
  [['3/4/2027'], ['2027-01-01', ' 12-1-27 '], ['11.10.2027 9:30'], []].map(
    (cells) => {
      const { item, table } = build(
        ['Day|Amount', 'x|1', ...cells.map((cell) => `${cell}|1`)],
        TIME,
      );
      const { words, answers } = orderQuestion(
        item,
        cells.length > 0 ? table : undefined,
      );
      return `${words} ${answers.map((one) => one.join(' ')).join(', ')}`;
    },
  );

// ---- What is copied, and what a filter offers ----

const COPIED = {
  'a total': [
    'Region|Year|Amount',
    '=1+1|2026|0.1',
    '-5|2027|0.2',
    '007||1234567.125',
    '"""a"|2026|',
    ' two  words|2027|-3',
    '12345678901234|2027|1',
    '1234567890123456|2027|1',
  ],
  'a share': [
    'Region|Year|Amount',
    '10|2026|1',
    '1.50|2027|2',
    '-0.5|2027|2',
    '.5|2027|2',
    '1.|2027|0',
  ],
};
const copiedSaid = () => [
  ...['excel', 'sheets'].flatMap((program) => {
    const { item, table } = build(COPIED['a total'], {
      across: 'Year',
      program,
    });
    const result = pivotOf(asSaid(table, item), item);
    return resultCells(item, result, ['Region', ...result.across, 'Total'])
      .split('\n')
      .map((line) => JSON.stringify(line));
  }),
  ...[SHARE].flatMap((parts) => {
    const { item, table } = build(COPIED['a share'], parts);
    const result = pivotOf(asSaid(table, item), item);
    return resultCells(item, result, ['Region', 'Share'])
      .split('\n')
      .map((line) => JSON.stringify(line));
  }),
];
const OFFERED = {
  texts: ['b', 'B', 'a ', ' a', '', 'C1', '10'],
  numbers: ['10', '9', '9.0', '-1', '', '$ 9', 'x'],
  dates: [
    '2027-03-14',
    '14/3/2027',
    '2027-03-14 10:30',
    '1/3/2027',
    '',
    'soon',
  ],
  'dates of two orders': ['25/3/2027', '3/25/2027', '1/3/2027'],
  codes: ['0012', '12', '0012'],
};
const offeredSaid = () =>
  Object.entries(OFFERED).flatMap(([name, cells]) => {
    const lines = [
      'Status|Region|Amount',
      ...cells.map((cell, at) => `${cell}|r|${2 ** at}`),
    ];
    const { item, table } = build(lines, { filter: 'Status' });
    const all = valuesIn(table, item, 'Status', 99);
    const kept = (program, keepOnly) => {
      const own = withRows({ ...item, program, keepOnly }, table);
      const { total, size, notes } = pivotOf(asSaid(table, own), own);
      return `${total} of ${size}${hasKept(own, table) ? '' : ', not there'}${notes.length > 0 ? ` [${notes.join(' ')}]` : ''}`;
    };
    return [
      `${name}: ${all.join(' | ')}`,
      `  up to ${all.length}: ${valuesIn(table, item, 'Status', all.length)?.length}, and up to ${all.length - 1}: ${valuesIn(table, item, 'Status', all.length - 1)}`,
      ...[...all, ' B ', 'lost', '9.00'].map(
        (value) => `  ${value}: ${kept('excel', value)}`,
      ),
      `  a different kind: ${all
        .map((value) => {
          const own = withRows(
            { ...item, kind: 'different', keepOnly: value },
            table,
          );
          return pivotOf(asSaid(table, own), own).total;
        })
        .join(', ')}`,
    ];
  });

// ---- How much of a large result is there ----

const SIZES = [
  [3, 0],
  [50, 12],
  [51, 0],
  [50, 13],
  [340, 4],
  [12000, 0],
  [100000, 3],
  [20, 150],
  [2000, 250],
  [60, 99],
  [4998, 0],
  [4999, 0],
  [5000, 0],
  [5001, 0],
];
const sizesSaid = () =>
  SIZES.map(([rows, columns]) => {
    const result = { rows: Array(rows), across: Array(columns) };
    return `${rows} by ${columns}: ${times(4, (at) => {
      const shown = shownOf(result, at);
      return `${shown.rows} by ${shown.columns}, ${moreWords(result, at)}`;
    }).join('; ')}`;
  });

// ---- The page as the visitor changes the question ----

const APART = [
  [
    {
      kind: 'each',
      by: 'A',
      across: 'B',
      filter: 'C',
      keepOnly: 'c',
      date: 'D',
    },
    { across: 'A' },
  ],
  [
    { kind: 'each', by: 'A', across: 'B', filter: 'C', keepOnly: 'c' },
    { by: 'C' },
  ],
  [
    { kind: 'each', by: 'A', across: 'B', filter: 'C', keepOnly: 'c' },
    { filter: 'B' },
  ],
  [
    { kind: 'each', by: 'A', across: '', filter: 'C', keepOnly: 'c' },
    { filter: '' },
  ],
  [
    {
      kind: 'each',
      by: 'A',
      across: 'B',
      filter: 'C',
      keepOnly: 'c',
      date: 'B',
    },
    { kind: 'time' },
  ],
  [
    {
      kind: 'time',
      by: 'A',
      across: 'B',
      filter: 'C',
      keepOnly: 'c',
      date: 'D',
    },
    { date: 'C' },
  ],
  [
    {
      kind: 'time',
      by: 'A',
      across: 'B',
      filter: 'C',
      keepOnly: 'c',
      date: 'D',
    },
    { across: 'D' },
  ],
  [
    {
      kind: 'time',
      by: 'A',
      across: 'B',
      filter: 'A',
      keepOnly: 'c',
      date: 'D',
    },
    { kind: 'each' },
  ],
  [
    { kind: '', by: 'A', across: 'A', filter: '', keepOnly: 'c', date: 'D' },
    { by: 'A' },
  ],
];
const apartSaid = () =>
  APART.map(
    ([item, parts]) =>
      `${JSON.stringify(item)} and ${JSON.stringify(parts)}: ${JSON.stringify(apart(item, parts))}`,
  );

// What the visitor said stays when the question or the rows change.
const OTHER_ROWS = [
  'Amount|Area|Day|Status',
  '2|North|1/2/2027|Paid',
  '2|South|3/4/2027|Paid',
];
const staysSaid = () => {
  const lines = [
    'Region|Amount|Day|Client ID',
    'North|1|3/4/2027|7',
    '|n/a|5/6/2027|7',
    'North |2|7/8/2027|8',
  ];
  const { item, table } = build(lines, {
    why: { numbers: 'Known', empty: 'Online', space: 'Sorry' },
  });
  const line = (words, own) =>
    `${words}: ${sheet.status(own)}, ${own.shape || '-'}, order ${own.order || '-'}, ${own.keeps.map((one) => [one.finding, one.column, one.why, one.gone].map((word) => word || '-').join(' ')).join(', ')}`;
  const change = (own, parts) => withRows({ ...own, ...parts }, table);
  const counted = change(item, COUNT);
  const time = change(item, { ...TIME, order: 'dmy' });
  const others = read(OTHER_ROWS);
  const moved = withRows(
    { ...time, by: 'Region', filter: 'Region', keepOnly: 'North' },
    others,
  );
  const named = (own, name, said) => ({
    ...own,
    columns: own.columns.map((column) =>
      column.name === name ? { ...column, use: said } : column,
    ),
  });
  const manyReasons = times(25, (at) => ({
    id: `k${at}`,
    finding: 'space',
    column: `c${at}`,
    why: 'x',
    gone: '',
  }));
  return [
    line('the total', item),
    line('a count', counted),
    line(
      'and the total again',
      change(counted, { measure: 'sum', value: 'Amount' }),
    ),
    line('over time', time),
    line('over time, by year', change(time, { step: 'year' })),
    line('without the rows, a count', withoutRows({ ...item, ...COUNT })),
    line(
      'without the rows, over time',
      withoutRows({ ...counted, ...TIME, measure: 'sum', value: 'Amount' }),
    ),
    line(
      'without the rows, a rate',
      withoutRows(named(item, 'Amount', 'rate')),
    ),
    line(
      'without the rows, different ones',
      withoutRows({ ...item, ...DIFFERENT, value: 'Client ID' }),
    ),
    line('without the rows, nothing asked', withoutRows({ ...item, kind: '' })),
    line('25 reasons', change(item, { keeps: manyReasons })),
    `lost: ${lostIn({ ...time, by: 'Region', filter: 'Region' }, others).join(', ')}, and in its own rows: ${lostIn(time, table).join(', ') || '-'}`,
    line('other rows', moved),
    `  by ${moved.by || '-'}, filter ${moved.filter || '-'} ${moved.keepOnly || '-'}, date ${moved.date}, size ${moved.size}`,
    `  ${moved.columns.map((one) => [one.name, one.kind, one.use || '-', one.order || '-'].join(' ')).join(', ')}`,
    `what a column is, stays: ${withRows(named(item, 'Amount', 'rate'), table)
      .columns.map(({ use: own }) => own || '-')
      .join(', ')}`,
    `and not for another kind: ${withRows(
      {
        ...item,
        columns: item.columns.map((one) => ({
          ...one,
          kind: 'text',
          use: 'rate',
        })),
      },
      table,
    )
      .columns.map(({ use: own }) => own || '-')
      .join(', ')}`,
    `a filter without a value: ${hasKept({ ...item, filter: 'Region', keepOnly: ' ' }, table)}, and none: ${hasKept(item, table)}`,
  ];
};

// ---- Files ----

const shortly = ({ value, title, problem, notes, detail }) => {
  if (problem) return `  ${title}: ${problem}`;
  const said = Object.keys(sheet.fields)
    .filter((part) => value[part])
    .map((part) => `${part} ${value[part]}`)
    .join(', ');
  return [
    `  ${value.title}: ${said}`,
    `    columns: ${value.columns.map((one) => [one.name, one.kind, one.use, one.cells, one.order].map((word) => word || '-').join(' ')).join(', ')}`,
    `    findings: ${value.keeps.map((one) => [one.finding, one.column, one.why, one.gone].map((word) => word || '-').join(' ')).join(', ')}`,
    `    status: ${sheet.status(value)}`,
    ...(notes?.length > 0 ? [`    notes: ${JSON.stringify(notes)}`] : []),
    `    ${detail}`,
  ].join('\n');
};
const importSaid = ({ problem, found = [], ...other }) => [
  ...(problem ? [`  ${problem}`] : []),
  ...found.map(shortly),
  ...Object.entries(other).flatMap(([name, value]) =>
    value && value.length !== 0 ? [`  ${name}: ${JSON.stringify(value)}`] : [],
  ),
];
const plan = (...lines) =>
  ['## Mine', '', '- **For:** Excel', ...lines].join('\n');
const rowsOf = (head, ...rows) =>
  [
    '',
    `| ${head.join(' | ')} |`,
    `| ${head.map(() => '---').join(' | ')} |`,
    ...rows.map((row) => `| ${row} |`),
  ].join('\n');
const COLUMN = ['Column', 'Kind', 'What it is'];
const FINDING = ['Finding', 'Column', "That's fine because"];
const EACH_LINES = [
  '- **Question:** How much for each',
  '- **Of:** Amount',
  '- **For each:** Region',
];
const FORTY = 'y'.repeat(40);
const TEXTS = {
  'only a question': plan(...EACH_LINES),
  'names in other letters': plan(
    '- **Question:** how it changes over time',
    '- **Of:** amount',
    '- **Date:** DAY ',
    '- **By:** quarter',
    '- **Side by side:** region',
    rowsOf(
      COLUMN,
      'Region | Text | ',
      'Day | Date, day or month first? | ',
      'Amount | Number | An amount',
    ),
    '- **Comes first:** Day',
  ),
  'an open date': plan(
    '- **Question:** How it changes over time',
    '- **Measure:** Count',
    '- **Date:** Day',
    rowsOf(COLUMN, 'Day | Date, day or month first? | '),
  ),
  'a date that is not in the list': plan(
    '- **Question:** How it changes over time',
    '- **Of:** Tax rate',
    '- **Date:** Sold on',
    '- **Only where:** Shop is a',
    rowsOf(COLUMN, 'Tax rate | Number | An average or a percentage'),
  ),
  'two columns with one name': plan(
    ...EACH_LINES,
    rowsOf(
      COLUMN,
      'Region | Text | ',
      'Amount | Number | An amount',
      ' region | Text | ',
    ),
  ),
  'two columns with one long name': plan(
    ...EACH_LINES,
    rowsOf(COLUMN, `${FORTY}z | Text | `, `${FORTY}z | Text | `),
  ),
  'two columns with a name of 40': plan(
    ...EACH_LINES,
    rowsOf(COLUMN, `${FORTY} | Text | `, `${FORTY} | Text | `),
  ),
  'one column in two places': plan(...EACH_LINES, '- **Side by side:** region'),
  'in two places, without a question': plan(
    '- **For each:** Region',
    '- **Side by side:** Region',
  ),
  'the filter in two places': plan(
    ...EACH_LINES,
    '- **Only where:** Region is North',
  ),
  'a filter without a value': plan(...EACH_LINES, '- **Only where:** Status'),
  'a filter with is in its name': plan(
    ...EACH_LINES,
    '- **Only where:** This is new is yes it is',
    rowsOf(COLUMN, 'This | Text | ', 'This is new | Text | '),
  ),
  'a filter with is in a name that is not known': plan(
    ...EACH_LINES,
    '- **Only where:** This is new is yes',
  ),
  'a filter in other letters': plan(
    ...EACH_LINES,
    '- **Only where:** STATUS is  Paid ',
    rowsOf(COLUMN, 'Status | Text | '),
  ),
  'a filter that is only the name': plan(
    ...EACH_LINES,
    '- **Only where:** what is it',
    rowsOf(COLUMN, 'What is it | Text | '),
  ),
  'a filter of 80 and 80': plan(
    ...EACH_LINES,
    `- **Only where:** ${'a'.repeat(80)} is ${'b'.repeat(80)}`,
  ),
  'a filter of 81': plan(
    ...EACH_LINES,
    `- **Only where:** ${'a'.repeat(81)} is b`,
  ),
  'a value of 81': plan(
    ...EACH_LINES,
    `- **Only where:** a is ${'b'.repeat(81)}`,
  ),
  'findings with reasons': plan(
    ...EACH_LINES,
    '- **Only where:** Shop is a',
    rowsOf(
      COLUMN,
      'Region | Code | An ID',
      'Amount | Number | An ID',
      'Shop | Text | ',
    ),
    rowsOf(
      FINDING,
      ' a total of ids or years | amount | Only to see it',
      'Numbers that are text | Amount | ',
      'Empty cells | REGION | It is fine',
      'A code in the sheet | Region | ',
      'A space too many | Shop | Yes',
      'A space too many | Region | ',
      'Too large to read | Region | I like it',
      'People counted twice | Client ID | It is not there now',
      'Dates that are text | Day | ',
    ),
  ),
  'findings over time': plan(
    '- **Question:** How it changes over time',
    '- **Measure:** Average',
    '- **Of:** Rate',
    '- **Date:** Day',
    '- **By:** Year',
    rowsOf(
      COLUMN,
      'Rate | Number | An average or a percentage',
      'Day | Date | ',
    ),
    rowsOf(
      FINDING,
      'Day first and month first | Day | Known',
      'Dates that are text | Day | ',
      'Empty cells | Day | ',
      'An average of averages | Rate | Fine',
    ),
  ),
  'day and month first': plan(
    '- **Question:** How it changes over time',
    '- **Measure:** Count',
    '- **Date:** Day',
    rowsOf(
      FINDING,
      'Day first and month first | Day | Known',
      'People counted twice | Client | ',
      'People counted twice | Day | ',
    ),
  ),
  'a finding of something else': plan(
    ...EACH_LINES,
    rowsOf(FINDING, 'Too few rows | Region | '),
  ),
  'a long finding of something else': plan(
    ...EACH_LINES,
    rowsOf(FINDING, `${'Too few '.repeat(5)} | Region | `),
  ),
  'a finding without a column': plan(
    ...EACH_LINES,
    rowsOf(FINDING, 'Empty cells |  | Yes'),
  ),
  'a result that is too large': plan(
    ...EACH_LINES,
    rowsOf(FINDING, 'Too large to read |  | Yes'),
  ),
  '96 columns, and four of the question': plan(
    ...EACH_LINES,
    '- **Only where:** Shop is a',
    '- **Side by side:** Year',
    rowsOf(COLUMN, ...times(96, (at) => `c${at} | Text | `)),
  ).replace(/(c\d+ \| Text)/g, '$1'),
  '97 columns, and four of the question': plan(
    ...EACH_LINES,
    '- **Only where:** Shop is a',
    '- **Side by side:** Year',
    rowsOf(COLUMN, ...times(97, (at) => `c${at} | Text | `)),
  ),
  'steps, and a note': `${plan(...EACH_LINES)}\n\n1. Click in your rows. Choose Insert, PivotTable, and then OK.\n2. Ask Ana.\n`,
};
const HEAD =
  "name,question,measure,of,for each,only where,is,column,kind,column is,finding,that's fine because";
const START = 'Mine,How much for each,Total,Amount,Region,,';
const CSVS = {
  'a reason and two findings': [
    `${START},Region,Text,,Empty cells,Fine`,
    `${START},Region,,,A space too many,`,
    `${START},Amount,Number,An amount,,`,
    `${START},,,,Too large to read,Yes`,
  ],
  'a finding about a column that is not there': [
    `${START},Amount,Number,An amount,,`,
    `${START},Region,,,Empty cells,x`,
  ],
  'a reason without a finding': [`${START},Region,Text,,,Fine`],
  'the same column twice': [
    `${START},Region,Text,,Empty cells,`,
    `${START},region,Text,,A space too many,`,
  ],
  'the same column twice, with what it is': [
    `${START},Region,Text,,Empty cells,`,
    `${START},region,,An ID,A space too many,`,
  ],
  'the same column twice, without a finding': [
    `${START},Region,Text,,,`,
    `${START},region,,,,`,
  ],
  '20 findings': times(20, (at) => `${START},c${at},,,Empty cells,`),
  '21 findings': times(21, (at) => `${START},c${at},,,Empty cells,`),
  'a finding of something else': [`${START},Region,Text,,Too few rows,`],
  'an open date': [
    'Mine,How it changes over time,Count,,,,,Day,"Date, day or month first?",,,',
  ],
  'a value without a filter': [
    'Mine,How much for each,Total,Amount,Region,,Paid,Region,Text,,,',
  ],
  'no columns': ['Mine,Which share,Total,Amount,Region,,,,,,,'],
};
const filesSaid = () => [
  ...Object.entries(TEXTS).flatMap(([name, text]) => [
    `${name}:`,
    ...importSaid(fromText(sheet, text)),
  ]),
  ...Object.entries(CSVS).flatMap(([name, lines]) => [
    `CSV, ${name}:`,
    ...importSaid(fromCsv(sheet, [HEAD, ...lines].join('\n'))),
  ]),
];
// Fields that say nothing about the question, and rows of their own in a file.
const EXPORTED = {
  'an open date by day': [
    days('3/4/2027', '5/6/2027'),
    { ...TIME, step: 'day' },
  ],
  'an open date with an answer': [
    days('3/4/2027', '5/6/2027'),
    { ...TIME, order: 'dmy', largest: 'yes' },
  ],
  'by day, and not over time': [SALES, { step: 'day' }],
  'different ones, and a measure': [SALES, { ...DIFFERENT, measure: 'lowest' }],
  'different ones': [SALES, DIFFERENT],
  'the lowest share': [SALES, { ...SHARE, measure: 'lowest' }],
  'a share of a count': [SALES, { ...SHARE, ...COUNT }],
  'no question': [SALES, { kind: '', measure: 'average' }],
  'a filter without a value': [SALES, { filter: 'Status' }],
  'two findings about one column, and one about none': [
    regions('n', 'n ', '', ...times(50, (at) => `r${at}`)).map((line) =>
      line.replace(/\|\d+$/, '|1'),
    ),
    { why: { large: 'All of them' } },
  ],
};
const csvLines = (item) => {
  const [first, ...others] = csvRows(sheet, { ...samples, pivots: [item] });
  const filled = (row) =>
    Object.entries(row).filter(([, value]) => value !== '');
  return [
    filled(first)
      .map((one) => one.join(': '))
      .join('; '),
    ...others.map((row) =>
      filled(row)
        .filter(([name, value]) => first[name] !== value)
        .map((one) => one.join(': '))
        .join('; '),
    ),
  ];
};
const exportedSaid = () =>
  Object.entries(EXPORTED).flatMap(([name, given]) => {
    const { item } = build(...given);
    return [`${name}:`, toMarkdown(sheet, item).trim(), ...csvLines(item)];
  });

const periodSaid = () =>
  [
    ['1.234', '2'],
    ['$ 12.500', '2'],
    ['-12.000', '2'],
    ['1.234%', '2%'],
  ].flatMap((all) => {
    const table = read(amounts(...all));
    const item = withRows({ ...build(amounts(...all), {}).item }, table);
    const { words, answers } = periodQuestion(item, table);
    return [
      `${words} ${answers.map(([, own]) => own).join(' / ')}`,
      ...answers.flatMap(([answer]) => {
        const own = withDecimals(item, answer, table);
        const result = pivotOf(asSaid(table, own), own);
        return [
          `${answer}: ${result.total}, ${sheet.status(own)}`,
          ...linesUnder(own, result),
        ];
      }),
    ];
  });

const SECTIONS = {
  'what a column is': columnsSaid,
  headings: headingsSaid,
  cells: cellsSaid,
  'the words around the question': wordsSaid,
  'the question about a date': questionsSaid,
  'the question about a period': periodSaid,
  'what is copied': copiedSaid,
  'what a filter offers and keeps': offeredSaid,
  'how much is shown': sizesSaid,
  'a column in one place': apartSaid,
  'what stays': staysSaid,
  'what a file gives': filesSaid,
  'what a file gets': exportedSaid,
};

const saidOf = () => {
  const parts = Object.entries(CASES).map(([name, [lines, given]]) => {
    const { item, table } = build(lines, given);
    const says = saysOf(item, table);
    const after = withoutLines(item).filter((line) => !says.includes(line));
    return `## ${name}\n${says.join('\n')}\n-- without the rows\n${listed(after)}`;
  });
  const own = samples.pivots.map((item) => {
    const rows = sampleRows[item.opened];
    const says = rows
      ? saysOf(
          item,
          read([
            rows.headings.join('|'),
            ...rows.rows.map((row) => row.join('|')),
          ]),
        )
      : planLines(item, null);
    return `## sample: ${item.title}\n${says.join('\n')}\n${toMarkdown(sheet, item)}${csvLines(item).join('\n')}`;
  });
  const sections = Object.entries(SECTIONS).map(
    ([name, lines]) => `## ${name}\n${lines().join('\n')}`,
  );
  const all = `${[...parts, ...own, ...sections].join('\n\n')}\n`;
  return all.replace(
    /([a-z])\1{38,}/g,
    (long) => `(${long.length} ${long[0]})`,
  );
};

test('every sentence is as it was approved', () => {
  const said = saidOf();
  if (process.env.UPDATE) writeFileSync(APPROVED, said);
  expect(said).toBe(readFileSync(APPROVED, 'utf8').replaceAll('\r\n', '\n'));
});

test('a pivot comes back from both kinds of files as it was', () => {
  const all = { ...CASES, ...EXPORTED };
  // Without the rows nobody knows that no code becomes the value of the filter.
  delete all['another code in the filter'];
  for (const [name, given] of Object.entries(all)) {
    const item = { ...build(...given).item, title: name };
    // A file doesn't say which columns have empty cells or what the dates prove, so its
    // steps are less sure.
    const text = (one) =>
      toMarkdown(sheet, one)
        .split('\n')
        .filter((line) => !/^\d+\. /.test(line));
    const data = (one) => ({ pivots: [one], selectedId: null });
    const csv = (one) => toCsv(csvColumns(sheet), csvRows(sheet, data(one)));
    const fromMarkdown = fromText(sheet, toMarkdown(sheet, item)).found[0];
    const fromFile = fromCsv(sheet, csv({ ...item, size: '' })).found[0];
    expect([name, fromMarkdown.problem]).toEqual([name, undefined]);
    expect([name, fromFile.problem]).toEqual([name, undefined]);
    expect(text(fromMarkdown.value)).toEqual(text(item));
    expect(text(fromFile.value)).toEqual(text(item));
    expect(csv(fromFile.value)).toBe(csv({ ...item, size: '' }));
  }
});
test('every step of the file is known as one', () => {
  for (const given of Object.values(CASES)) {
    const { item } = build(...given);
    for (const step of stepsFor(item, null))
      expect([step, isStep(step)]).toEqual([step, true]);
  }
  for (const note of [
    'Click here',
    'Ask Ana',
    'A Drag',
    'Undertaker',
    'Next to Ana',
    'Dragging',
  ])
    expect([note, isStep(note)]).toEqual([note, false]);
});
test('the page can make the names of the visitor stand out', () => {
  const { item } = build(SALES, { across: 'Year', ...PAID });
  const named = (words) =>
    partsOf(words)
      .map((part) => (part.isNamed ? `<${part.words}>` : part.words))
      .join('');
  expect(named(markedWords(item))).toBe(
    'The total of <Amount> for each <Region>, side by side for <Year>, only where <Status> is <Paid>.',
  );
  expect(markedSteps(item, null).map(named)[1]).toBe('Drag <Region> to Rows.');
  expect(partsOf(markedWords({ ...item, by: 'a\uE000b\uE001' }))[3]).toEqual({
    words: 'ab',
    isNamed: true,
  });
  expect(partsOf('\uE000Only a name\uE001')).toEqual([
    { words: 'Only a name', isNamed: true },
  ]);
});

test.each(['sum', 'average'])(
  'one date between the amounts leaves no %s to compare with',
  (measure) => {
    const { item, table } = build(amounts('5', '2027-03-05', '7'), { measure });
    const { rows, total } = pivotOf(asSaid(table, item), item);
    expect(rows.map((row) => row.total)).toEqual([
      measure === 'sum' ? 12 : 6,
      null,
    ]);
    expect(total).toBe(null);
  },
);
test('a file does not say which column has no empty cells', () => {
  const text = plan(
    '- **Question:** How much for each',
    '- **Measure:** Count',
    '- **For each:** Region',
  );
  const { value } = fromText(sheet, text).found[0];
  expect(stepsFor(value, null)[2]).toBe(
    'Drag a column without empty cells to Values. Right-click a number there, choose Summarize Values By, and then Count.',
  );
});
