// Everything that the tool says about many columns, next to what was approved in said.txt.
// When a rule changes, `UPDATE=yes npx vitest run src/tools/column-fixer/said` writes the
// file again. Read what changed before it is committed.
import { readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { expect, test } from 'vitest';
import { fromText } from '../../lib/sheet/in.js';
import { csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem } from '../../lib/sheet/work.js';
import { cleanColumn, REASONS } from './clean.js';
import { asText } from './copy.js';
import { coversRow, formOf, formsIn } from './formula.js';
import {
  choicesFor,
  cleaned,
  counts,
  coveredIn,
  formulaOf,
  isCell,
  nextStep,
  openQuestion,
  sheet,
  withAnswer,
  withKind,
  withPaste,
  yearAsked,
} from './logic.js';
import { keepValues } from './pasted.js';
import { suggestKind } from './read.js';
import samples from './sample.json';
import sampleRows from './sampleRows.js';
import {
  bothMarks,
  bothOrders,
  cut,
  eitherWay,
  findsFor,
  howRead,
  inOrder,
  many as manyOf,
  questionFor,
  signIn,
} from './words.js';

const APPROVED = new URL('./said.txt', import.meta.url);
const NOW = '2027-05-20T09:00:00.000Z';
const NONE = { order: '', mark: '', years: '', serial: '' };

// ---- One value alone ----

const DATES = [
  ...['2027-03-04', '2027/3/4', '2027.3.4', '2027 3 4', '2027-13-04'],
  ...['2027-00-04', '2027-03-00', '2027-03-32', '2027-02-29', '2028-02-29'],
  ...['1900-02-28', '1900-02-29', '2000-02-29', '2100-02-29', '2027-01-31'],
  ...['2027-04-31', '2027-05-31', '2027-06-31', '2027-07-31', '2027-08-31'],
  ...['2027-09-31', '2027-10-31', '2027-11-31', '2027-12-31', '1899-12-31'],
  ...['1900-01-01', '9999-12-31', '12027-03-04', '2027-03-044', '2027-003-04'],
  ...['x2027-03-04', '2027-03', '2027-03-04-', '20270304', '20271304'],
  ...['20270229', '18991231', '19000101', '21991231', '22000101', '2027030'],
  ...['202703041', '20270304 14:30', '45000', '10000', '99999', '09999'],
  ...['100000', '45000.5', '3/4/2027', '3/3/2027', '14/3/2027', '3/14/2027'],
  ...['12/12/2027', '13/12/2027', '12/13/2027', '13/13/2027', '0/3/2027'],
  ...['3/0/2027', '0/0/2027', '31/4/2027', '4/31/2027', '29/2/2027'],
  ...['29/2/2028', '2/29/2028', '3.4.2027', '3-4-2027', '3 4 2027', '3/4'],
  ...['3/4/202', '3/4/20270', '3/4/1899', '14/3/1899', '3/3/1899'],
  ...['31/4/1899', '3/4/1900', '1/1/1900', '003/4/2027', '3/4/2027/'],
  ...['x 3/4/2027', '3/4/27', '3/4/29', '3/4/30', '3/4/31', '14/3/31'],
  ...['3/3/31', '29/2/00', '29/2/31', '29/2/32', '31/4/31', '13/13/31'],
  ...['0/3/31', '27-03-14', '4 March 2027', '4 march 2027', '4-Mar-2027'],
  ...['4/Mar/2027', '4 Sept 2027', '4 Sep 2027', '4 May 2027', '4 Marc 2027'],
  ...['4 March 27', '4 March 31', '31 April 2027', '31 April 27'],
  ...['29 February 2028', '30 February 28', '4 March 1899', '4 March 202'],
  ...['004 March 2027', '4March2027', '4 2027', 'March 4, 2027', 'Mar 4 2027'],
  ...['March 4 27', 'March 2027', 'March 004, 2027', 'June 31, 2027'],
  ...['Thursday, March 4, 2027', 'Thursday March 4 2027', 'Thu, 4 Mar 2027'],
  ...['Thur 4 Mar 2027', 'Thurs 4 Mar 2027', 'Tues 2 March 2027'],
  ...['Friday, March 4, 2027', 'Sun, 7 March 2027', 'Sunday 7 March 27'],
  ...['Someday, March 4, 2027', 'Thursday', 'Thursday 4/3/2027'],
  ...['x Thursday, March 4, 2027', 'March 4, 2027 x', 'soon', 'Q1 2027'],
  ...['2027-03-04 14:30', '2027-03-04T14:30'],
  ...['2027-03-04, 14:30', '2027-03-04T14:30:15', '2027-03-04 14:30:60'],
  ...['2027-03-04 14:60', '2027-03-04 24:00', '2027-03-04 23:59:59'],
  ...['2027-03-04 0:00', '2027-03-04 9:05', '2027-03-04 9:5'],
  ...['2027-03-04 114:30', '2027-03-04 14:30:5', '2027-03-04 14:300'],
  ...['2027-03-04 2:30 PM', '2027-03-04 2:30 am', '2027-03-04 2:30PM'],
  ...['2027-03-04 2:30 p.m.', '2027-03-04 2:30p.m.', '2027-03-04 12:00 AM'],
  ...['2027-03-04 12:00 PM', '2027-03-04 13:00 PM', '2027-03-04 0:30 AM'],
  ...['2027-03-04 1:30:45 AM', '2027-03-04 11:59:59 PM', '2027-03-04 2 PM'],
  ...['2027-03-04 2:30 XM', '2027-03-0414:30', '14/3/2027T14:30'],
  ...['14/3/2027, 14:30', '14/3/2027 24:00', '3/4/2027 14:30', '3/4/31 9:00'],
  ...['4 March 2027, 2:30 PM', 'Mar 4, 2027 14:30:15', '14:30', '4 Mar 14:30'],
  ...['29/2/2027 14:30', '3/4/2027 25:00', '2027-03-04 14:30 x'],
];
const NUMBERS = [
  ...['0', '7', '1250', '-0', '00', '00123', '-00123', '0,5', '0.5', '.5'],
  ...[',5', '5.', '5,', '1,5', '1.5', '12,3456', '12.3456', '1234,567'],
  ...['1234.567', '1,234', '1.234', '-1,234', '0,750', '0.750', '01,234'],
  ...['12,345', '123.456', '1,234,567', '1.234.567', '1,234.567.8'],
  ...['1,234.56', '1.234,56', '1,234.5', '1,234,567.89', '1.234.567,89'],
  ...['1,23,456', '1,2345.6', '12,34.5', '1..5', '1,,5', '1,234,56', '1.2.3'],
  ...['1,234.', '1 200', '1 200 300', '1 20', '1 200,5', '1 200.50'],
  ...["1'200", "1'200'300", "1'200.5", "1'200,5", "1 200'300", '1\u2019200'],
  ...['1\u00a0200', '1\u202f200', '1\u2009200', '1  200', '1234 567'],
  ...['0 200', '(500)', '( 500 )', '(500', '500)', '(-500)', '500-', '500 -'],
  ...['-500', '- 500', '\u2212500', '-500-', '--5', '+5', '(0)', '(5)-'],
  ...['12%', '12 %', '12.5%', '0.5%', '-5%', '(5%)', '5%-', '100%', '1%'],
  ...['1,234%', '%5', '12%%', '0%', '$5', '$ 5', '-$5.50', '$-5.50', '- $5'],
  ...['($1,200.00)', '$1,200.00', '$1,200', '$ (5)', '5 $', '5$', '$5$'],
  ...['1.200,00 €', '€1.200', '€ 5,5', '£5', '¥5', '₹5', '₩5', '₺5', '₽5'],
  ...['₪5', 'USD 1,200.00', 'USD5', 'EUR 5', '5 EUR', '5EUR', '-5 EUR'],
  ...['5 EUR-', '5% EUR', '€5%', 'usd 5', 'XYZ 5', 'GBP 5', 'JPY 5', 'CNY 5'],
  ...['INR 5', 'KRW 5', 'TRY 5', 'RUB 5', 'ILS 5', 'CAD 5', 'AUD 5', 'NZD 5'],
  ...['CHF 5', 'SEK 5', 'NOK 5', 'DKK 5', 'PLN 5', 'CZK 5', 'HUF 5', 'RON 5'],
  ...['MXN 5', 'BRL 5', 'ZAR 5', 'SGD 5', 'HKD 5', 'THB 5', 'AED 5', 'SAR 5'],
  ...['1.2E+05', '1,2E+05', '1.2e+05', '-1.2E+05', '1.25E-03', '2E+03'],
  ...['1E+14', '1E+15', '4.01234567890E+15', '1.2E05', '1.2E+1234', '12E+05'],
  ...['1.2E+05 kg', 'x1.2E+05', '1.23456E+02', '123456789012345'],
  ...['1234567890123456', '1,234,567,890,123,456', '0.1234567890123456'],
  ...['123456789.12', '1234567890.12', '1,234,567,890', '5 kg', 'abc', '#N/A'],
  ...['=1+1', '@x', '5 #', '5=5', '?', '-', '()', '5 👍', '1/2', '10:30'],
  ...['+31 6 1234', '"5"', '5 5', 'a5', '5a'],
];
const ONCE = [
  ['nobody', NONE],
  ['one', { order: 'dmy', mark: 'period', years: '1900', serial: 'yes' }],
  ['other', { order: 'mdy', mark: 'comma', years: '2000', serial: 'no' }],
];
function aboutValue(value, kind) {
  const all = ONCE.map(([, answers]) =>
    cleanColumn([value], { kind, ...answers }),
  );
  const words = all.map(({ rows: [{ becomes, reason }] }) =>
    [becomes, REASONS[reason] ?? reason].join(''),
  );
  const [first] = all;
  const said = [
    // The same with every answer is said once.
    ...(new Set(words).size === 1 ? [words[0]] : words),
    `[${[first.order || first.mark, ...first.asks, ...first.finds].filter(Boolean)}]`,
    all.map(({ rows }) => formsIn(rows).join(' ')).find(Boolean),
  ];
  return said.filter(Boolean).join(' | ');
}
const aboutValues = (kind, values) => [
  `## each ${kind} alone: as it is, with "${Object.values(ONCE[1][1]).join(' ')}", and with "${Object.values(ONCE[2][1]).join(' ')}"`,
  ...values.map(
    (value) =>
      `${JSON.stringify(value)} (${suggestKind([value]) || 'asks'}): ${aboutValue(value, kind)}`,
  ),
];

// ---- A column ----

const written = (item) =>
  [
    ...['kind', 'order', 'orderFrom', 'mark', 'markFrom', 'years', 'serial'],
    ...['total', 'clean', 'left', 'keep'],
  ]
    .filter((part) => item[part] !== '')
    .map((part) => `${part} ${item[part]}`)
    .concat(
      `forms "${item.forms}"`,
      item.reasons.map(({ id, reason, count }) => `${id}=${reason} ${count}`),
    )
    .join(', ');
const goes = (step) =>
  step
    ? `${step.message} [${step.action}] ${JSON.stringify(step.goTo)}`
    : 'nothing';
const inShort = (item) =>
  `${sheet.status(item)}; ${written(item)}; formula for ${item.kind ? coveredIn(item) : 0}, ${formulaOf(item).length} long`;

function questionLines(item, found, values) {
  const open = openQuestion(item);
  if (!open) return [];
  const question = questionFor(open, found?.rows, yearAsked(item));
  const { id, words, about, answers } = question;
  const lines = [
    `question ${id}: ${words} ${about} ${answers.map((one) => one.join('=')).join(' / ')}`,
    `sign: ${signIn(found?.rows)}`,
  ];
  if (found) {
    const withAnswers = (own) =>
      cleaned(
        {
          ...item,
          ...own,
          orderFrom: own.order ? 'answer' : item.orderFrom,
          markFrom: own.mark ? 'answer' : item.markFrom,
        },
        values,
      ).rows;
    const waits = eitherWay(found.rows, question, withAnswers, item.kind);
    lines.push(
      `waits: ${[...waits]
        .slice(0, 6)
        .map(([line, says]) => `${line} ${says}`)
        .join(', ')}`,
      `read, waiting: ${howRead(item, found, waits.size, true).words}`,
    );
  }
  return [
    ...lines,
    ...answers.map(
      ([value]) =>
        `answer ${value}: ${inShort(withAnswer(item, id, value, values))}`,
    ),
  ];
}
const readWords = ({ line, value, words }) =>
  line ? `${value} on line ${line} ${words}` : words;

// Only the first column with a formula shows it.
const formulas = new Map();
function formulaLines(name, item) {
  // Longer in one of them, so it can do less there.
  return ['excel', 'sheets'].flatMap((program) => {
    const formula = formulaOf({ ...item, program });
    const old = formulas.get(formula);
    if (!formula) return [];
    if (old) return old === name ? [] : [`${program}: as in "${old}"`];
    formulas.set(formula, name);
    return [`${program}, for ${coveredIn({ ...item, program })}: ${formula}`];
  });
}

function saysOf(name, item, values, isLong) {
  const found = cleaned(item, values);
  const lines = [
    `status: ${sheet.status(item)}`,
    `next: ${goes(nextStep(item))}`,
    `counts: ${counts(item)
      .map(({ id, count, words }) => `${id} ${count} ${words}`)
      .join(', ')}`,
    `saved: ${written(item)}`,
    ...questionLines(item, found, values),
  ];
  if (item.kind)
    lines.push(
      `read: ${readWords(howRead(item, found, 0, Boolean(openQuestion(item))))}`,
      `the formula does ${coveredIn(item)} of ${item.total}`,
      // A long one is a sample, and has its formula in its text.
      ...(isLong ? [] : formulaLines(name, item)),
    );
  if (!found) return lines;
  const { rows } = found;
  lines.push(
    ...findsFor(found).map(
      ({ id, words, isQuiet }) => `finding ${id} ${isQuiet}: ${words}`,
    ),
  );
  if (found.isMixed) lines.push(`both: ${bothOrders(rows)}`);
  if (found.isMixedMark) lines.push(`both: ${bothMarks(rows)}`);
  if (isLong) return lines;
  const choices = choicesFor(item);
  const { first, rest } = inOrder(rows, formOf);
  return [
    ...lines,
    ...rows.map(
      (row) =>
        `${row.line} ${JSON.stringify(row.value)}: ${row.becomes || REASONS[row.reason] || row.reason}${coversRow(row, choices) ? ', and the formula' : ''}`,
    ),
    `table: ${first.map(({ line }) => line)} then ${rest.map(({ line }) => line)}`,
    `copied: ${JSON.stringify(asText(rows, item.kind === 'date' ? { show: 'mdy' } : { comma: true }))}`,
  ];
}

const many = (count, make) =>
  Array.from({ length: count }, (_, at) => make(at));
const DAY = { order: 'dmy' };
const MONTH = { order: 'mdy' };
const PERIOD = { mark: 'period' };
const COMMA = { mark: 'comma' };
// The values, what is answered, the kind when it is chosen, and other parts of the column.
const CASES = {
  'nothing pasted': [[]],
  'only spaces and a heading': [['Order date', ' ', '']],
  'not clear what they are': [['4 March 2027', '250', 'soon']],
  'nine of ten are dates': [['x 1', ...many(9, (at) => `2027-03-0${at + 1}`)]],
  'eight of nine are dates': [
    ['x 1', ...many(8, (at) => `2027-03-0${at + 1}`)],
  ],
  'nine of ten are numbers': [['5 kg', ...many(9, (at) => `${at}`)]],
  'numbers of days, or numbers': [['45000', '45001']],
  'the day is proved': [
    ['Order date', '3/4/2027', '', '14/3/2027', '15/3/2027', '3/3/2027'],
  ],
  'the month is proved': [['3/4/2027', '3/14/2027', '12/12/2027']],
  'no proof of the order': [['3/4/2027', '5/6/2027', '3/3/2027']],
  'no proof, and other things': [
    ['31/4/2027', 'soon', '13/13/2027', '2027-03-04', ' 5/6/2027', '45000'],
    {},
    'date',
  ],
  'the day is the answer': [['3/4/2027', '5/6/2027'], DAY],
  'the month is the answer': [['3/4/2027', '5/6/2027 9:30'], MONTH],
  'an answer that a value proves wrong': [['3/4/2027', '14/3/2027'], MONTH],
  'both orders': [['3/4/2027', '14/3/2027', '3/14/2027', '3/3/2027', '4/5/31']],
  'both orders, with spaces around them': [
    ['12/12/2027', ' 14/3/2027 ', ' 3/14/2027 '],
  ],
  'the question about the order skips others': [
    ['5 #', '4 March 27', '3/4/2027', '12/11/2027'],
    {},
    'date',
  ],
  'the question about the order has a 12 in it': [
    ['5 #', '12/3/2027'],
    {},
    'date',
  ],
  'the question about the years skips others': [
    ['5 #', '3/3/27', '4 March 31'],
    {},
    'date',
  ],
  'the question about the sign skips others': [
    ['5 #', '1 2', '7,654', '1,5 #'],
    {},
    'number',
  ],
  'the question about days skips others': [
    ['5 #', '123456', '46461'],
    {},
    'date',
  ],
  'both orders, with a reason': [
    ['14/3/2027', '3/14/2027'],
    {},
    'date',
    { keep: 'I asked' },
  ],
  'both orders, and the years are asked': [
    ['3/4/2027', '14/3/2027', '3/14/31'],
  ],
  'the same day and month': [['3/3/2027', '4/4/2027']],
  'a date that proves nothing': [['31/4/2027', '3/4/2027']],
  'a wrong time proves nothing': [['14/3/2027 25:00', '3/4/2027']],
  'an old date in either order': [['3/4/1899', '2027-03-04']],
  'the years are asked': [['14/3/31', '15/3/27', '3/4/99']],
  'only years up to 29': [['14/3/27', '15/3/29']],
  'the order and then the years': [['3/4/31', '5/6/27']],
  'the years are up to 29': [
    ['14/3/29', '14/3/30', '29/2/00'],
    { years: '1900' },
  ],
  'the years are in the 2000s': [
    ['3/14/29', '3/14/30', '3/4/99 14:30'],
    { years: '2000' },
  ],
  'names of months, two digits': [
    ['4-Mar-29', 'Mar 5, 30', 'Thu, 4 Mar 27'],
    { years: '1900' },
  ],
  'the year may be in front': [
    ['x', '27-03-14', '26-01-02'],
    { years: '2000' },
  ],
  'the year is in front, by an answer': [
    ['27-03-14', '26-01-02 14:30'],
    { order: 'ymd', years: '2000' },
  ],
  'three answers': [['05-03-04', '03-04-03', '01-01-01']],
  'only years after 29': [['31-03-04', '31-03-05']],
  '85-03-14 proves that the year is in front': [['85-03-14', '27-03-14']],
  'short dates beside long ones': [['27-03-14', '14/3/2027', '3/4/2027']],
  'short dates that differ': [['14-3-27', '85-03-14', '27-03-14']],
  'numbers of days are asked': [['2027-03-04', '46461', '46462'], {}, 'date'],
  'only numbers of days': [['45000', '45001'], {}, 'date'],
  'numbers of days are dates': [
    ['2027-03-04', '46461', '10000'],
    { serial: 'yes' },
    'date',
  ],
  'numbers of days are none': [
    ['2027-03-04', '46461'],
    { serial: 'no' },
    'date',
  ],
  'a sheet changed some': [['3/4/2027', '2027-03-14'], DAY],
  'a sheet changed some to days': [
    ['3/4/2027', '46461'],
    { ...DAY, serial: 'yes' },
    'date',
  ],
  'year first': [['2027-03-04', '2027/3/4', '2027.3.4', '2027 3 4']],
  'eight digits': [['20270304', '20270305', '20270229'], {}, 'date'],
  'eight digits, or numbers': [['20270304', '20270305']],
  'the month in words': [['4 March 2027', '5-Mar-2027', '6 Sept 2027']],
  'the month in words, in front': [['March 4, 2027', 'Mar 5 2027']],
  'with a weekday': [
    ['Thursday, March 4, 2027', 'Fri 5 Mar 2027', 'Monday, March 4, 2027'],
  ],
  'with a time': [['2027-03-04T14:30', '2027-03-04 09:05', '2027-03-04']],
  'only with a T': [['2027-03-04T14:30:15']],
  'a comma before the time': [['14/3/2027, 14:30', '3/4/2027 9:05']],
  'with seconds and a half': [['3/14/2027 2:30:15 PM', '3/4/2027 12:00:00 AM']],
  'a half, two ways': [['14.3.2027 2:30 PM', '14.3.2027 2:30PM']],
  'hidden spaces in a date': [
    ['14\u200903\u20092027', '\u00a015 03 2027\u202f'],
  ],
  'before 1900 and in it': [['14/3/1899', '14/3/1900', '14/3/1901']],
  'too many ways for one formula': [
    [
      ...['14/3/2027 14:30:15', '14/3/2027 2:30:15 PM', '14/3/2027'],
      ...['Thursday, March 4, 2027, 2:30:15 PM', '4 March 2027 14:30:15'],
      ...['2027-03-04 14:30', '20270304'],
    ],
    {},
    'date',
  ],
  'no date at all': [['soon 1', 'later 2'], {}, 'date'],
  'no number at all': [['abc 1'], {}, 'number'],
  'one is left': [['2027-03-04', 'soon'], {}, 'date'],
  'left with a reason': [['2027-03-04', 'x 2'], {}, 'date', { keep: 'Fine' }],
  'more than a thousand are left': [
    many(1234, (at) => `x ${at}`),
    {},
    'date',
    {},
    { isLong: true },
  ],
  'more than a thousand wait': [
    many(1100, (at) => `${(at % 9) + 1},234`),
    {},
    '',
    {},
    { isLong: true },
  ],
  'no proof of the sign': [['1,234', '5,678']],
  'another first value': [['5,678', '1,234', '-9,876', '100']],
  'a period that is not proved': [
    ['1.234', '56.789'],
    {},
    '',
    {},
    { hasNoRefresh: true },
  ],
  'one that starts with 1': [['1,500', '1,234']],
  'a long number that is not proved': [['123,456', 'EUR 5,678']],
  'the period is the answer': [['1,234', '5,678'], PERIOD],
  'the comma is the answer': [['1,234', '5,678'], COMMA],
  'a decimal comma is proved': [['1.234', '1.234,56', '5,5', '7']],
  'a decimal period is proved': [['Amount', '1,234', '1,234,567', '0.5']],
  'both signs for decimals': [['1,234.56', '1.234,56', '1,234', '7']],
  'both signs, with spaces around them': [
    [' 1.5 ', '7', ' 1,5 ', 'x 1'],
    {},
    'number',
  ],
  'one that proves nothing, an ID': [['007,5', '1,234']],
  'whole numbers': [['1', '20', '-300']],
  'spaces for thousands': [['1 200', '1\u00a0200,5', '1\u202f200\u2009300']],
  "' for thousands": [["1'200", '1\u2019200.5']],
  'spaces, and no sign': [['1 200', '20 300']],
  'every minus': [['-1,234.5', '(1,234.5)', '1,234.5-', '\u22125.5', '5.5']],
  'only between brackets': [['(1.50)', '(2.50)']],
  'only a minus behind': [['1.50-', '2.50-']],
  'only a minus in front': [['-1.50', '-2.50']],
  'spaces in between': [['- 1.5', '( 2.5 )', '3.5 -', '4.5 %']],
  'all are percentages': [['12.5%', '7.5%']],
  'some are percentages': [['12.5%', '12', '(5%)']],
  'money in front': [['$1,200.00', '-$5.50', '$ 7.00']],
  'money behind': [['1.200,00 €', '5,50 EUR']],
  'three currencies': [['$5', '€6', '£7', 'USD 8', 'kr 9'], {}, 'number'],
  'IDs and long ones': [
    ['00123', '1234567890123456', '123456789012345', '0', '1 kg'],
    {},
    'number',
  ],
  'as a narrow cell shows it': [['1.2E+05', '4.01E+15', '7'], {}, 'number'],
  'more digits than a sheet keeps': [['0.1234567890123456', '1.5']],
  '.5 and a long one in groups': [['.5', '1,234,567,890.5', '1.5']],
  'what could run': [['=1+1', '+a 1', '-a 1', '@a 1', '-1 - 2'], {}, 'number'],
  'a cell far away': [['14/3/2027'], {}, '', { cell: ' $xfd$17 ' }],
  'no cell': [['14/3/2027'], {}, '', { cell: '17' }],
  'with ;': [['4 March 2027'], {}, '', { semicolon: 'yes' }],
  'with ; and a decimal comma': [['1.234,56'], {}, '', { semicolon: 'yes' }],
};
function build(values, answers = {}, kind = '', parts = {}) {
  let item = withPaste({ ...createItem(sheet, 'c1', NOW), ...parts }, values);
  if (kind && kind !== item.kind) item = withKind(item, kind, values);
  for (const [id, answer] of Object.entries(answers))
    item = withAnswer(item, id, answer, values);
  // A reason is typed at the end, or the answers take it away.
  return parts.keep ? { ...item, keep: parts.keep } : item;
}

// Not here: a whole number of 5 or 8 digits as a number. The formula takes it for a date.
const isLikeDays = (value) => /^(\d{5}|\d{8})$/.test(value);
function otherKinds(item, values) {
  if (item.total === '0' || !values) return [];
  return ['date', 'number']
    .filter((kind) => kind !== item.kind)
    .filter((kind) => kind === 'date' || !values.some(isLikeDays))
    .flatMap((kind) => [
      `as ${kind}: ${inShort(withKind(item, kind, values))}`,
      `as ${kind}, without the values: ${inShort(withKind(item, kind, null))}`,
    ]);
}
function aboutColumn(name, item, values, { isLong, hasNoRefresh } = {}) {
  const lines = saysOf(name, item, values, isLong);
  // After a refresh the values are gone.
  const after = hasNoRefresh
    ? []
    : saysOf(name, item, null).filter((one) => !lines.includes(one));
  return [
    `## ${name}`,
    ...lines,
    ...(after.length > 0 ? ['-- without the values', ...after] : []),
    ...otherKinds(item, values),
  ].join('\n');
}

// ---- Files ----

const FILES = {
  'dates with a proof':
    '## Dates\n\n- **Kind:** Dates\n- **First:** Day\n- **How we know:** Proof',
  'dates, month first':
    '## Dates\n\n- **Kind:** Dates\n- **First:** Month\n- **Decimals:** Comma\n- **First cell:** B7\n- **Uses ;:** Yes',
  'dates, year first':
    '## Dates\n\n- **For:** Google Sheets\n- **Kind:** Dates\n- **First:** Year\n- **Two-digit years:** All in the 2000s',
  'numbers with an answer':
    '## Numbers\n\n- **Kind:** Numbers\n- **First:** Day\n- **Decimals:** Comma\n- **How we know:** Answer',
  'what was left':
    '## Left\n\n- **Kind:** Dates\n- **First cell:** none\n\n| Left because | How many |\n| --- | --- |\n| Unclear | 1200 |\n| Other | 3 |\n| None | |\n| Some | about 5 |\n| Most | 5 or 6 |',
  'ways of writing by hand':
    '## Ways\n\n- **Kind:** Numbers\n- **Decimals:** Period\n- **Ways of writing:** np...g.d..:3 nm....d..:2 Jansen +s +x ?mark ?later x+s +sx',
  'no kind': '## Nothing\n\n- **For:** Excel',
};
const foundLines = (text) => {
  const { found, ...others } = fromText(sheet, text);
  return [
    JSON.stringify(others),
    ...(found ?? []).map(({ value: item, title, problem }) =>
      item
        ? `${title}: ${sheet.status(item)}; ${written(item)}; ${item.program} ${item.cell} ${item.semicolon}; ${formulaOf(item)}`
        : `${title}: ${problem}`,
    ),
  ];
};
function aboutSample(item) {
  const values = sampleRows[item.paste] ?? null;
  const markdown = toMarkdown(sheet, item);
  return [
    aboutColumn(`sample: ${item.title}`, item, values, { isLong: true }),
    '-- in files',
    markdown,
    ...csvRows(sheet, { ...samples, columns: [item] }).map((row) =>
      JSON.stringify(row),
    ),
  ].join('\n');
}

const saidOf = () =>
  `${[
    aboutValues('date', DATES).join('\n'),
    aboutValues('number', NUMBERS).join('\n'),
    ...Object.entries(CASES).map(([name, given]) => {
      const [values, answers, kind, parts, options] = given;
      const item = build(values, answers, kind, parts);
      return aboutColumn(name, item, values, options);
    }),
    ...samples.columns.map(aboutSample),
    ...Object.entries(FILES).map(([name, text]) =>
      [`## file: ${name}`, ...foundLines(text)].join('\n'),
    ),
  ].join('\n\n')}\n`;

test('everything it says is as it was approved', () => {
  formulas.clear();
  const said = saidOf();
  if (process.env.UPDATE) writeFileSync(APPROVED, said);
  expect(said).toBe(readFileSync(APPROVED, 'utf8').replaceAll('\r\n', '\n'));
});
test('a sample column comes back from its text as it was', () => {
  for (const item of samples.columns.filter(({ kind }) => kind)) {
    const { found } = fromText(sheet, toMarkdown(sheet, item));
    const { program, kind, order, orderFrom, mark, markFrom, forms } = item;
    expect(found[0].value).toMatchObject({
      ...{ program, kind, order, orderFrom, mark, markFrom, forms },
      keep: item.keep,
    });
  }
});
test.each([
  ['A2', true],
  [' b17 ', true],
  ['$XFD$1048576', true],
  ['A$2', true],
  ['XFD1048576', true],
  ['XFE1', false],
  ['A1048577', false],
  ['A0', false],
  ['A', false],
  ['2', false],
  ['ABCD2', false],
  ['A12345678', false],
  ['A2:A9', false],
  ['x A2', false],
  ['', false],
])('whether "%s" is a cell: %s', (text, isRight) => {
  expect(isCell(text)).toBe(isRight);
});
test('each paste gets a name of its own, or the one that a sample has', () => {
  expect(keepValues(['1'])).not.toBe(keepValues(['1']));
  expect(keepValues(['1'], 'own')).toBe('own');
});

// Excel saves the newer names longer, and a formula is longer in the last row of a sheet.
test.each([
  [['2027-03-04 14:30:15', '14/3/27', '45000'], 2],
  [['2027-03-04 2:30 PM', 'March 4, 2027', '2027-03-05'], 2],
  [['14/3/27', '45000', '2027-03-04'], 3],
])('the formula for %j can be saved in the last row', (values, covered) => {
  const answers = { serial: 'yes', years: '2000' };
  const item = build(values, answers, 'date');
  expect(coveredIn(item)).toBe(covered);
  const last = formulaOf({ ...item, cell: 'A1048576' });
  const saved = last.replace(/UNICHAR|NUMBERVALUE/g, '_xlfn.$&');
  expect(saved.length).toBeLessThanOrEqual(8192);
});
test('counts and long values in words', () => {
  expect([0, 1, 2, 1234].map((count) => manyOf(count, 'value'))).toEqual([
    '0 values',
    '1 value',
    '2 values',
    '1,234 values',
  ]);
  expect(cut('x'.repeat(40))).toBe('x'.repeat(40));
  expect(cut('x'.repeat(41))).toBe(`${'x'.repeat(40)}...`);
});
test('what a value proved says nothing about the next paste', () => {
  const dates = withPaste(build(['14/3/2027']), ['3/4/2027']);
  expect(dates).toMatchObject({ order: '', orderFrom: '' });
  expect(openQuestion(dates)).toBe('order');
  const numbers = withPaste(build(['1,5']), ['1,234']);
  expect(numbers).toMatchObject({ mark: '', markFrom: '' });
  expect(openQuestion(numbers)).toBe('mark');
  // An answer stays.
  const answered = withPaste(build(['3/4/2027'], DAY), ['5/6/2027']);
  expect(answered).toMatchObject({ order: 'dmy', orderFrom: 'answer' });
});
test('the values of another paste say what they are, and else it stays', () => {
  const dates = build(['14/3/2027']);
  expect(withPaste(dates, ['1.5']).kind).toBe('number');
  expect(withPaste(dates, ['soon 1']).kind).toBe('date');
});
