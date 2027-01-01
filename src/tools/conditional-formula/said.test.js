// Everything that the tool says about many rule sets, next to what was approved in said.txt.
// When a rule changes, `UPDATE=yes npx vitest run src/tools/conditional-formula/said` writes
// the file again. Read what changed before it is committed.
import { readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem } from '../../lib/sheet/work.js';
import {
  conditionProblem,
  dateOf,
  dateProblem,
  daysOf,
  digitsOf,
  numberProblem,
  shiftDate,
} from './conditions.js';
import {
  emptyGets,
  never,
  twoFit,
  uncovered,
  uncoveredCount,
} from './cover.js';
import { aboutAnswers, readAnswerWords, readCondition } from './files.js';
import { formulasFor, writeAll } from './formula.js';
import {
  columnsIn,
  counts,
  newRule,
  nextStep,
  otherwiseProblem,
  sheet,
  withoutColumn,
} from './logic.js';
import { coveredWords, notesFor, sayGives } from './notes.js';
import {
  answerProblem,
  cellProblem,
  finished,
  isTotal,
  kindAfter,
  readAnswer,
} from './parts.js';
import { readsAs } from './readsAs.js';
import { answerFor, counts as isIn, totalOf, tryRows } from './result.js';
import samples from './sample.json';

const APPROVED = new URL('./said.txt', import.meta.url);
const NOW = '2027-05-20T09:00:00.000Z';

// columns: 'Total number B2 | Region text C2', where _ is a space and - is nothing.
// rules: 'under^100 | is^North => Low', with # in front of a number and @ in front of a cell.
const list = (text) => (text === '' ? [] : text.split(' | '));
const typed = (text) => (text === '-' ? '' : text.replaceAll('_', ' '));
function answerOf(text) {
  const answerKind = { '#': 'number', '@': 'cell' }[text[0]] ?? 'text';
  return { answer: answerKind === 'text' ? text : text.slice(1), answerKind };
}
function build(columns, rules, { otherwise = '', ...parts } = {}) {
  const last = answerOf(otherwise);
  return {
    ...createItem(sheet, 'set', NOW),
    title: 'Mine',
    otherwise: last.answer,
    otherwiseKind: otherwise === '' ? 'empty' : last.answerKind,
    ...parts,
    columns: list(columns).map((column, at) => {
      const [name, kind, cell] = column.split(' ');
      return { id: `c${at + 1}`, name: typed(name), kind, cell: typed(cell) };
    }),
    rules: rules.map((rule, nr) => {
      const [conditions, answer = ''] = rule.split(' => ');
      const all = list(conditions).map((one) => one.split('^'));
      const own = { id: `r${nr + 1}`, ...answerOf(answer) };
      for (const at of [0, 1, 2]) {
        const [op = 'any', a = '', b = ''] = all[at] ?? [];
        Object.assign(own, {
          [`op${at + 1}`]: op,
          [`a${at + 1}`]: a,
          [`b${at + 1}`]: b,
        });
      }
      return own;
    }),
  };
}

const json = (value) => JSON.stringify(value);
const sayCell = (cell) => {
  if (cell === null) return 'empty';
  if (typeof cell === 'object') return dateOf(Math.floor(cell.date));
  return typeof cell === 'number' ? digitsOf(cell) : `"${cell}"`;
};
const sayRow = ({ cells, rule, gives, add, counts: isCounted }) =>
  `${cells.map(sayCell).join(' + ')} > ${
    add === undefined
      ? `${rule ?? 'none'}, ${sayGives(gives)}`
      : `${isCounted ? 'counts' : 'no'}, ${add}`
  }`;

// What is there after a trip through a file: the same, or each part that differs.
function sayBack(item, { found, problem }) {
  if (problem) return problem;
  const [{ value, problem: reason }, ...others] = found;
  if (others.length > 0) return `${found.length} rule sets`;
  if (!value) return reason;
  const partsOf = (one) => {
    const { rules, columns, ...fields } = one;
    const rows = [...columns, ...rules].flatMap((row, nr) =>
      Object.entries(row).map(([part, own]) => [`${nr + 1} ${part}`, own]),
    );
    return new Map([...Object.entries(fields), ...rows]);
  };
  const [was, is] = [partsOf(item), partsOf(value)];
  const other = [...new Set([...was.keys(), ...is.keys()])].filter(
    (part) => !/(id|updatedAt)$/.test(part) && was.get(part) !== is.get(part),
  );
  return other.length === 0
    ? 'the same'
    : other
        .map(
          (part) => `${part} ${json(was.get(part))} is ${json(is.get(part))}`,
        )
        .join(', ');
}
const csvOf = (...sets) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { sets, selectedId: null }));

function saysOf(item) {
  const step = nextStep(item);
  const lines = [
    toMarkdown(sheet, item).trimEnd(),
    '',
    `status: ${sheet.status(item)}`,
    step
      ? `next: ${step.message} [${step.action}] ${json(step.goTo)}`
      : 'next: nothing',
    `counts: ${counts(item)
      .map(({ count, words }) => `${count} ${words}`)
      .join(', ')}`,
  ];
  // As on the page, there are no notes before there is a formula.
  const all = writeAll(item);
  if (all.length > formulasFor(item).length) lines.push('too long');
  if (all.length > 0)
    lines.push(
      ...notesFor(item).map(
        ({ words, isWrong }) => `${isWrong ? 'wrong' : 'note'}: ${words}`,
      ),
    );
  // The rest is about the rules that are finished.
  const done = finished({ ...item, columns: columnsIn(item) });
  if (done.rules.length > 0) {
    if (!isTotal(done)) {
      const left = uncoveredCount(done);
      if (left > 0)
        lines.push(
          `left: ${uncovered(done, 10)
            .map(({ words }) => words)
            .join('; ')} (${left})`,
        );
      // Without "Otherwise" the page names what is left in its place.
      if (left === 0 || sheet.worked.fields['not covered'](done) === '')
        lines.push(`covered: ${coveredWords(done)}`);
      lines.push(
        ...never(done).map(
          ({ number, by, words }) => `never: ${number} ${json(by)} ${words}`,
        ),
      );
      // With 20 rules there are 171 of them.
      const pairs = twoFit(done).map(({ words }) => `two: ${words}`);
      lines.push(...pairs.slice(0, 20));
      if (pairs.length > 20) lines.push(`two: ${pairs.length} in all`);
    }
    const empty = emptyGets(done);
    if (empty)
      lines.push(`empty: rule ${empty.rule} ${empty.isSize} ${empty.words}`);
    lines.push(`try: ${tryRows(done).map(sayRow).join('; ')}`);
  }
  const text = fromText(sheet, toMarkdown(sheet, item));
  // The preview of an import says how each answer was read.
  const about = text.found?.[0].value && aboutAnswers(text.found[0].value);
  if (about) lines.push(`about: ${about}`);
  lines.push(
    `text: ${sayBack(item, text)}`,
    `csv: ${sayBack(item, fromCsv(sheet, csvOf(item)))}`,
  );
  return lines;
}

const NUMBER = 'Total number B2';
const DATE = 'Sold_on date A2';
const TEXT = 'Region text C2';
const TWO = `${NUMBER} | ${TEXT}`;
const THREE = `${NUMBER} | ${DATE} | ${TEXT}`;
const SUM = { kind: 'total', total: 'sum', add: 'D2:D9' };
const COUNT = { kind: 'total', total: 'count' };
const AVERAGE = { ...SUM, total: 'average' };
const NUMBERS = 'Total number B2:B9';
const DATES = 'Sold_on date A2:A9';
const TEXTS = 'Region text C2:C9';
const steps = (count, make = (nr) => `under^${nr * 10} => A${nr}x`) =>
  Array.from({ length: count }, (_, at) => make(at + 1));
const REST = { otherwise: 'Rest' };

const CASES = {
  // The status and the callout.
  'nothing yet': ['', []],
  'nothing yet, and a total': ['', [], SUM],
  'only a condition': ['', ['under^100 => Low']],
  'only a condition without a value': ['', ['under => Low']],
  'no name': ['- number B2', ['under^100 => Low']],
  'no cell': ['Total number -', ['under^100 => Low']],
  'no name for the second': [`${NUMBER} | - text C2`, ['any => Low']],
  'no cell for the second': [`${NUMBER} | _Region_ text -`, ['any => Low']],
  'no cells for the third': [
    `${NUMBERS} | ${DATES} | Region text -`,
    ['any'],
    SUM,
  ],
  'a range for a label': ['Total number _B2:B9_', ['under^100 => Low']],
  'a cell for a total': ['Total number _B2_', ['under^100'], SUM],
  'a range without a last row': ['Total number _$B$2:B_', ['under^100'], SUM],
  'no rules': [NUMBER, []],
  'no rules on a text': [TEXT, []],
  'no value': [NUMBER, ['under^100 => Low', 'over => High']],
  'no date': [DATE, ['under => Early']],
  'no text': [TEXT, ['is => Home']],
  'no second value': [NUMBER, ['between^10 => Low']],
  'no first value': [NUMBER, ['between^^10 => Low']],
  'no dates to be between': [DATE, ['between => Early']],
  'a wrong first value of two': [NUMBER, ['between^ten^20 => Low']],
  'a wrong second value of two': [NUMBER, ['between^10^twenty => Low']],
  'a wrong value in the second column': [
    `${NUMBER} | ${DATE}`,
    ['under^5 => A', 'under^9 | between^2027-01-01^soon => B'],
  ],
  'a size for a text': [TEXT, ['is^North => A', 'under^5 => B']],
  'between for a text': [`${NUMBER} | ${TEXT}`, ['any | between^a^b => B']],
  'no answer': [NUMBER, ['least^100 => High', 'under^100']],
  'an answer that is no number': [NUMBER, ['any => # ten ']],
  'an answer that is a rate': [NUMBER, ['any => # 7.5 % ']],
  'an answer that is no cell': [NUMBER, ['any => @ B ']],
  'an answer that is a calculation': [NUMBER, ['any =>  =B2*5% ']],
  'no numbers': [NUMBERS, ['over^5'], { ...SUM, add: ' ' }],
  'no numbers to average': [NUMBERS, ['over^5'], { ...AVERAGE, add: '' }],
  'numbers that are no range': [NUMBERS, ['over^5'], { ...SUM, add: ' D2 ' }],
  'other rows for the numbers': [
    NUMBERS,
    ['over^5'],
    { ...SUM, add: ' D2:D2000 ' },
  ],
  'one row for the numbers': [NUMBERS, ['over^5'], { ...SUM, add: 'D2:D2' }],
  'more columns for a condition': ['Total number B2:C9', ['over^5'], SUM],
  'the first range differs': [
    'Total number B2:B8 | Region text C2:C9',
    ['over^5 | is^North'],
    SUM,
  ],
  'the second range differs': [
    'Total number B2:B9 | Region text C2:C8',
    ['over^5 | is^North'],
    SUM,
  ],
  'the first of three differs': [
    'Total number B2:B8 | Region text C2:C9 | Sold_on date A2:A9',
    ['over^5'],
    COUNT,
  ],
  'the third of three differs': [
    'Total number B2:B9 | Region text C2:C9 | Sold_on date A2:A1001',
    ['over^5'],
    COUNT,
  ],
  'a whole column and rows': ['Total number B:B', ['over^5'], SUM],
  'rows and a whole column': [NUMBERS, ['over^5'], { ...SUM, add: 'D:D' }],
  'a third rule that is never reached': [
    NUMBER,
    ['under^100 => Low', 'least^100 => High', 'is^5 => Five'],
  ],
  'never reached, by two together': [
    NUMBER,
    ['under^100 => Low', 'least^50 => High', 'between^20^200 => Middle'],
  ],
  'never reached, by three together': [
    NUMBER,
    [
      'over^200 => High',
      'between^100^200 => Middle',
      'under^100 => Low',
      'any => Rest',
    ],
  ],
  'never reached, after a rule for anything': [
    NUMBER,
    ['any => All', 'under^5 => Low', 'blank => None'],
  ],
  'between from high to low': [NUMBER, ['between^ 10 ^ 5  => A']],
  'between two dates from late to early': [
    DATE,
    ['between^2027-03-05^2027-03-04 => A'],
  ],
  'a pair that can never be there': [
    TWO,
    ['any | blank => A', 'any | filled => B', 'is^5 | is^North => C'],
  ],
  'between a number and itself': [NUMBER, ['between^5^5 => A'], REST],
  '"Otherwise" is no number': [
    NUMBER,
    ['under^100 => Low'],
    { otherwise: '#none' },
  ],
  '"Otherwise" is a calculation': [
    NUMBER,
    ['under^100 => Low'],
    { otherwise: '=B2*0.05' },
  ],
  '"Otherwise" is not finished, with nothing left': [
    NUMBER,
    ['blank => None', 'filled => Some'],
    { otherwise: '@x' },
  ],
  'an average less one day': [DATES, ['not^2027-03-04'], AVERAGE],
  'an average less one day, in the second column': [
    `${NUMBERS} | ${DATES}`,
    ['not^5 | not^2027-03-04'],
    AVERAGE,
  ],
  'an empty cell gets a rule': [
    NUMBER,
    ['under^100 => Low', 'least^100 => High'],
  ],
  'an empty cell, with 20 rules': [NUMBER, steps(20), REST],
  'an empty cell, and why it is fine': [
    NUMBER,
    ['under^100 => Low', 'least^100 => High'],
    { keep: 'Always filled in' },
  ],
  // A label, by the kind of its columns.
  'what is in the spec': [
    NUMBER,
    [
      'blank => No total yet',
      'under^100 => Small',
      'between^100^500 => Middle',
      'over^500 => Large',
    ],
    { otherwise: 'Check' },
  ],
  'exactly 100 is left': [
    NUMBER,
    ['blank => None', 'under^100 => Low', 'over^100 => High'],
  ],
  'three rules, and more than ten are left': [
    TWO,
    ['is^5 | is^North => A', 'is^7.5 | is^South => B', 'is^9 | is^East => C'],
  ],
  'every condition on a number': [
    NUMBER,
    [
      'blank => A',
      'is^0 => B',
      'under^-10 => C',
      'most^-5.5 => D',
      'between^-5^5 => E',
      'over^1000 => F',
      'least^999.99 => G',
      'not^7 => H',
      'filled => I',
    ],
  ],
  'every condition on a date': [
    DATE,
    [
      'blank => A',
      'is^2027-03-04 => B',
      'under^2027-01-01 => C',
      'most^2027-01-31 => D',
      'between^2027-02-01^2027-02-28 => E',
      'over^2027-12-31 => F',
      'least^2027-12-30 => G',
      'not^2027-06-01 => H',
      'filled => I',
    ],
  ],
  'every condition on a text': [
    TEXT,
    ['blank => A', 'is^North => B', 'not^South => C', 'filled => D'],
  ],
  'only "is not" on a date': [DATE, ['not^2027-03-04 => Other day'], REST],
  'only empty or filled in': [NUMBER, ['blank => None', 'filled => Some']],
  'dates without an answer for empty cells': [
    DATE,
    ['under^2027-03-04 => Early', 'least^2027-03-04 => Late'],
  ],
  'a rule for anything': [NUMBER, ['any => All']],
  'a rule for any date': [DATE, ['any => All']],
  'a rule for any text': [TEXT, ['any => All']],
  'a rule for anything in two columns': [TWO, ['any | any => All']],
  'filled in is left for a text': [TEXT, ['blank => None']],
  'filled in is left for a number': [NUMBER, ['blank => None']],
  'filled in is left for a date': [DATE, ['blank => None']],
  'empty is left for a text': [TEXT, ['filled => Some']],
  'empty is left for a number': [NUMBER, ['filled => Some']],
  '"Otherwise" with nothing left': [
    NUMBER,
    ['blank => None', 'filled => Some'],
    REST,
  ],
  'texts with other capitals': [
    TEXT,
    ['is^North => A', 'is^NORTH => B', 'is^south => C'],
    REST,
  ],
  'a text with spaces around it': [
    TEXT,
    ['is^North  => A', 'not^ South => B'],
    REST,
  ],
  'texts that the examples have too': [
    TEXT,
    [
      'is^something else => A',
      'is^Another one => B',
      'is^Something else 3 => C',
    ],
    REST,
  ],
  'a text that is a number': [TEXT, ['is^ 007 => A'], REST],
  'is not a text that is a number': [TEXT, ['not^5 => A'], REST],
  'a text with quotes and signs': [
    TEXT,
    ['is^6" => 6" pipe', 'is^>5* => ~a|b', 'is^=x => "Q1"'],
    { otherwise: 'He said "no"' },
  ],
  'limits next to each other': [
    NUMBER,
    ['blank => N', 'is^1 => A', 'is^2 => B', 'is^1.5 => C', 'is^1.55 => D'],
  ],
  'limits that are close': [NUMBER, ['is^0.1 => A', 'is^0.10001 => B']],
  'days next to each other': [
    DATE,
    ['is^2027-03-04 => A', 'is^2027-03-05 => B', 'is^2027-03-07 => C'],
  ],
  'the first day and the last day': [
    DATE,
    ['is^1900-01-01 => A', 'most^9999-12-31 => B'],
  ],
  'after the last day': [
    DATE,
    ['over^9999-12-31 => A', 'not^9999-12-31 => B'],
    REST,
  ],
  'answers that are numbers': [
    NUMBER,
    ['under^10 => # 4.50 ', 'under^20 => #-3', 'under^30 => #007'],
    { otherwise: '# 0.10 ' },
  ],
  'answers that are cells': [
    NUMBER,
    ['under^10 => @ d2 ', 'under^20 => @$e$1', "under^30 => @'MY PRICES'!b3"],
    { otherwise: '@ f2 ' },
  ],
  'answers that are cells, in Google Sheets': [
    NUMBER,
    ['under^10 => @d2'],
    { otherwise: '#1', program: 'sheets' },
  ],
  'answers that stay the same cell': [
    NUMBER,
    [
      'under^10 => @d2',
      "under^30 => @'MY PRICES'!b3",
      'under^40 => @PRICES!$c4',
    ],
    { otherwise: '@$f2', sameCell: 'yes' },
  ],
  'only "Otherwise" is a cell': [
    NUMBER,
    ['under^10 => A'],
    { otherwise: '@g7' },
  ],
  'answers that look like something else': [
    NUMBER,
    ['under^10 => Q1', 'under^20 => 12', 'under^30 => 007', 'under^40 => "x"'],
    { otherwise: ' spaces ' },
  ],
  'an answer that starts with =': [
    NUMBER,
    ['under^10 => =B2+1', 'under^20 => 2 * A4'],
    REST,
  ],
  'an answer that looks like a calculation': [
    NUMBER,
    ['under^10 => a = b', 'under^20 =>  2 * A4 '],
    REST,
  ],
  'an answer that is a rate as a text': [
    NUMBER,
    ['under^10 => Low', 'under^20 =>  -7.25 % '],
    { otherwise: '10%' },
  ],
  'only "Otherwise" is a rate as a text': [
    NUMBER,
    ['under^10 => up to 5%', 'under^20 => 5% off'],
    { otherwise: '12.5%' },
  ],
  'two rules with the same answer': [
    NUMBER,
    ['under^100 => Low', 'under^200 => Low', 'under^300 => #5', 'any => 5'],
  ],
  'two rules that fit, with a cell and a number': [
    NUMBER,
    ['is^5 => @b7', 'under^10 => # 3 ', 'under^20 => Low'],
    REST,
  ],
  'a semicolon and a decimal comma': [
    NUMBER,
    ['blank => 1.5', 'between^1.5^2.25 => #0.75', 'under^1.5 => a, b'],
    { otherwise: '#-1.5', semicolon: 'yes' },
  ],
  'dates with a semicolon': [
    DATE,
    ['not^2027-03-04 => A', 'is^2027-03-04 => B'],
    { semicolon: 'yes' },
  ],
  'cells with a $ and another sheet': [
    "Total number _'my_list'!b$2_ | Region text $c2",
    ['under^5 | is^North => A'],
    REST,
  ],
  'two cells with a $': [
    'Total number b$2 | Region text $C$2',
    ['under^5 | is^North => A'],
    REST,
  ],
  'one cell for every row': ['Total number _$b$12_', ['under^ 5  => A'], REST],
  'a column that stays': ['Total number $B2', ['under^5 => A'], REST],
  'seven rules': [NUMBER, steps(7), REST],
  'eight rules': [NUMBER, steps(8), REST],
  'eight rules on a date': [
    DATE,
    steps(8, (nr) => `under^2027-0${nr}-01 => A${nr}x`),
    REST,
  ],
  'eight rules on two columns': [
    TWO,
    steps(8, (nr) => `under^${nr} => A${nr}x`),
    REST,
  ],
  "one rule isn't finished": [
    NUMBER,
    ['under^10 => A', 'under => B', 'under^5 => C', 'over^20 => D'],
  ],
  'only a text gets "Otherwise"': [
    DATE,
    ['blank => None', 'most^9999-12-31 => Dated'],
    REST,
  ],
  'a name with a capital further on': [
    'left_in_Stock number B2',
    ['under^5 => 5%', 'over^5 => B'],
  ],
  // More columns.
  'a number and a text': [
    TWO,
    [
      'blank => No weight',
      'under^2 | is^North => #4.50',
      'least^2 | is^North => #9.75',
      'any | is^South => #12',
    ],
  ],
  '"is not" in the second column': [
    TWO,
    ['under^2 | not^North => A', 'any | is^North => B'],
    REST,
  ],
  'a text in front of a number': [
    `${TEXT} | ${NUMBER}`,
    ['not^North => A', 'is^North | under^5 => B'],
    REST,
  ],
  'three columns': [
    THREE,
    [
      'over^500 | least^2027-01-01 | is^North => A',
      'over^500 | under^2027-01-01 | not^North => B',
      'any | blank | filled => C',
    ],
  ],
  'three columns, with one that is anything': [
    THREE,
    ['over^5 | any | is^North => A', 'most^5 | any | not^North => B'],
  ],
  'a rule that only the last rows show': [
    TWO,
    ['is^1 | is^North => A', 'is^1 | is^South => B', 'is^2 | is^South => C'],
    REST,
  ],
  'names that start in other ways': [
    'ID number B2 | Übergabe text C2 | amount date D2',
    ['is^1 | is^x | is^2027-03-04 => A'],
  ],
  'a column without a name': ['- number B2 | - text C2', ['is^1 | is^x => A']],
  'a pair that fits in two columns': [
    TWO,
    ['least^5 | is^North => A', 'most^5 | is^North => B', 'under^9 => C'],
    REST,
  ],
  'conditions in a column that is gone': [
    NUMBER,
    ['under^5 | is^North => A'],
    REST,
  ],
  // Totals.
  'a sum': [NUMBERS, ['least^100'], SUM],
  'a sum of zero and more': [NUMBERS, ['least^0'], SUM],
  'a count under 100': [NUMBERS, ['under^100'], COUNT],
  'an average over 0': [NUMBERS, ['over^0'], AVERAGE],
  'a total in Google Sheets': [
    NUMBERS,
    ['between^-1.5^20'],
    { ...SUM, program: 'sheets', semicolon: 'yes' },
  ],
  'a total with $': [
    "Total number 'my_list'!b2:b9 | Region text $c2:c$9",
    ['is^5 | blank'],
    { ...SUM, add: ' Other!d2:d9 ', copies: 'yes' },
  ],
  'a total without $': [
    "Total number _'my_list'!b2:b9_",
    ['is^5'],
    { ...SUM, add: ' other!$d$2:d9 ' },
  ],
  'whole columns with $': [
    'Total number b:b',
    ['over^5'],
    { ...SUM, add: 'my.list!$d:d', copies: 'yes' },
  ],
  'a count of everything': [NUMBERS, ['any'], COUNT],
  'a count of everything in two columns': [
    "Total number 'A'!$b2:C$9",
    ['any'],
    COUNT,
  ],
  'a sum of everything': [NUMBERS, ['any'], SUM],
  'an average of everything': [NUMBERS, ['any'], AVERAGE],
  'a count of what is not 5': [NUMBERS, ['not^ 5 '], COUNT],
  'a count of what is empty': [TEXTS, ['blank'], COUNT],
  'a sum of what is filled in': [TEXTS, ['filled'], SUM],
  'a count on a date': [DATES, ['is^2027-03-04'], COUNT],
  'a sum in a month': [DATES, ['between^2027-03-01^2027-03-31'], SUM],
  'a sum before a date': [DATES, ['under^2027-03-01'], SUM],
  'a sum up to and including a date': [DATES, ['most^2027-12-31'], SUM],
  'a sum after a date': [DATES, ['over^2027-03-04'], SUM],
  'a sum from a date': [DATES, ['least^2027-03-01'], SUM],
  'a sum less one day': [DATES, ['not^2027-03-04'], SUM],
  'a count less one day': [DATES, ['not^2027-03-04'], COUNT],
  'a count less one day, in the second column': [
    `${NUMBERS} | ${DATES}`,
    ['over^5 | not^2027-03-04'],
    COUNT,
  ],
  'a total on three columns': [
    `${NUMBERS} | ${DATES} | ${TEXTS}`,
    ['over^5 | least^2027-01-01 | is^North'],
    SUM,
  ],
  'a second rule in a total': [NUMBERS, ['over^5', 'under'], SUM],
  'an answer in a total': [NUMBERS, ['over^5 => Many'], COUNT],
  'a whole column, and is not': ['Total number B:B', ['not^5'], COUNT],
  'a whole column, and is empty': ['Region text C:C', ['blank'], COUNT],
  'a whole column, and is filled in': ['Region text _C:C_', ['filled'], COUNT],
  'a whole column, and anything': ['Region text C:C', ['any'], COUNT],
  'a whole column, and is North': ['Region text C:C', ['is^North'], COUNT],
  'a whole column that is added up': [
    'Region text C:C',
    ['not^North'],
    { ...SUM, add: 'D:D' },
  ],
  'ranges that start in other rows': [
    NUMBERS,
    ['over^5'],
    { ...SUM, add: ' D3:D10 ' },
  ],
  'columns that start in other rows': [
    'Total number B2:B9 | Region text C2:C9 | Sold_on date A1:A8',
    ['over^5'],
    { ...COUNT, add: 'D5:D7' },
  ],
  'a range from the bottom up': [NUMBERS, ['over^5'], { ...SUM, add: 'D9:D2' }],
  'a total on a text': [TEXTS, ['is^North'], SUM],
  'a total of what is not North': [TEXTS, ['not^North'], COUNT],
  ...Object.fromEntries(
    [
      'a*b',
      'a~b',
      '~*?',
      '=x',
      '<5',
      '>5',
      '6"',
      '90',
      ' 1.50 ',
      '0012',
      '1234567890123456',
      '123456789012345',
      '1e3',
      'true',
      'FALSE',
      'untrue',
      'true north',
      '#N/A',
      '#ref!',
      '3/4/2027',
      '13/12/2027',
      '9:30',
      '10%',
      '$5',
    ].flatMap((text) => [
      [`a count of ${text}`, [TEXTS, [`is^${text}`], COUNT]],
      [`a count of what is not ${text}`, [TEXTS, [`not^${text}`], COUNT]],
    ]),
  ),
  'a formula that is too long': [
    'Total number B2 | Region text C2 | Country text D2',
    steps(
      20,
      (nr) =>
        `under^${nr} | is^${'"'.repeat(80)} | is^${'"'.repeat(80)} => A${'"'.repeat(119)}`,
    ),
    REST,
  ],
};

// What import makes of a file.
const sayRule = (rule) =>
  `${[1, 2, 3]
    .map((nr) =>
      [rule[`op${nr}`], rule[`a${nr}`], rule[`b${nr}`]]
        .filter(Boolean)
        .join('^'),
    )
    .join(' | ')} => ${rule.answerKind} "${rule.answer}"`;
function sayItem({ title, value, problem }) {
  if (!value) return `${title}: ${problem}`;
  const { columns, rules, ...fields } = value;
  const start = createItem(sheet, '', '');
  const own = Object.entries(fields)
    .filter(([part, one]) => part !== 'title' && one !== start[part])
    .map(([part, one]) => `${part} "${one}"`);
  return [
    `${title}: ${sheet.status(value)}`,
    ...own,
    ...columns.map(
      ({ name, kind, cell }) => `column "${name}" ${kind} "${cell}"`,
    ),
    ...rules.map(sayRule),
  ].join('\n  ');
}
const sayFile = ({ problem, found }) =>
  problem ?? found.map(sayItem).join('\n');

const long = (count) => 'y'.repeat(count);
const markdown = (names, rules, fields = [], columns = names) =>
  [
    '## Mine',
    ...fields.map((one) => `- **${one.replace(':', ':**')}`),
    ...(columns.length > 0
      ? [
          '| Column | Kind | Cell |',
          '| --- | --- | --- |',
          ...columns.map((name, at) => `| ${name} | Number | ${'ABC'[at]}2 |`),
        ]
      : []),
    '',
    `| ${[...names, 'Answer'].join(' | ')} |`,
    `| ${[...names, 'Answer'].map(() => '---').join(' | ')} |`,
    ...rules.map((cells) => `| ${cells.join(' | ')} |`),
  ].join('\n');
const TEXT_FILES = {
  'names in another order': markdown(
    ['Price', 'Total'],
    [['under 5', 'over 6', 'A']],
    [],
    ['Total', 'Price'],
  ),
  'columns without their names': markdown(
    ['Column 2', 'column 1'],
    [['under 5', 'over 6', 'A']],
    [],
    ['Total', 'Price'],
  ),
  'two columns with one name': markdown(
    ['Total', 'Total'],
    [['under 5', 'over 6', 'A']],
  ),
  'no columns': markdown(['Column 1'], [['under 5', 'A']], [], []),
  'a name that is no column': markdown(
    [`${long(41)}`],
    [['under 5', 'A']],
    [],
    ['Total'],
  ),
  'one name more than there are columns': markdown(
    ['Total', 'Column 2'],
    [['under 5', 'under 5', 'A']],
    [],
    ['Total'],
  ),
  'the answer first': [
    '## Mine',
    '| Answer | Total |',
    '| --- | --- |',
    '| A | under 5 |',
  ].join('\n'),
  'only answers': ['## Mine', '| Answer |', '| --- |', '| A |'].join('\n'),
  'words that are no condition': markdown(
    ['Total'],
    [
      ['under 5', 'A'],
      [`more than ${long(40)}`, 'B'],
    ],
  ),
  'a value of 80 characters': markdown(['Total'], [[`is ${long(80)}`, 'A']]),
  'a value of 81 characters': markdown(['Total'], [[`is ${long(81)}`, 'A']]),
  'a second value of 81 characters': markdown(
    ['Total'],
    [[`between 5 and ${long(81)}`, 'A']],
  ),
  'an answer of 120 characters': markdown(
    ['Total'],
    [['under 5', `"${long(120)}"`]],
    [`Otherwise: "${long(120)}"`],
  ),
  'an answer of 121 characters': markdown(
    ['Total'],
    [
      ['under 5', 'A'],
      ['under 6', long(121)],
    ],
  ),
  '"Otherwise" of 121 characters': markdown(
    ['Total'],
    [['under 5', 'A']],
    [`Otherwise: ${long(121)}`],
  ),
  'how answers are read': markdown(
    ['Total'],
    ['Q1', '"Q1"', '4.50', '"4.50"', '007', '""', '"', 'He said "no"'].map(
      (answer) => ['anything', answer],
    ),
    ['Otherwise: B2', 'For: Google Sheets', "That's fine because: yes"],
  ),
  'a total': markdown(
    ['Total'],
    [['over 5', 'Counts']],
    [
      'What: Add up or count the rows that fit',
      'Total: Average',
      'Add up: C2:C9',
    ],
  ),
  'counts in a label': markdown(['Total'], [['over 5', 'counts']]),
  '20 rules': markdown(
    ['Total'],
    Array.from({ length: 20 }, () => ['', 'A']),
  ),
  '21 rules': markdown(
    ['Total'],
    Array.from({ length: 21 }, () => ['', 'A']),
  ),
};
const csv = (heading, ...lines) => [heading, ...lines].join('\n');
const CSV_FILES = {
  'three columns': csv(
    'name,column 1,kind 1,cell 1,column 2,kind 2,cell 2,column 3,kind 3,cell 3,condition 1,condition 2,condition 3,answer,otherwise',
    'Mine,Total,Number,B2,Region,Text,C2,Sold on,Date,A2,under 5,is North,before 2027-03-04,A,B',
  ),
  'no kind': csv(
    'name,column 1,cell 1,condition 1,answer',
    'Mine,Total,B2,under 5,A',
  ),
  'only a cell': csv('name,cell 1,condition 1,answer', 'Mine,B2,under 5,A'),
  'no columns': csv('name,condition 1,answer', 'Mine,under 5,A'),
  'a second column without a first': csv(
    'name,column 2,condition 1,answer',
    'Mine,Region,under 5,A',
  ),
  'a third column without a second': csv(
    'name,column 1,column 3,condition 1,answer',
    'Mine,Total,Region,under 5,A',
  ),
  'a condition for a column that is not there': csv(
    'name,column 1,condition 1,condition 2,answer',
    'Mine,Total,under 5,anything,A',
    'Mine,Total,under 5,is North,A',
  ),
  'no answers': csv('name,condition 1', 'Mine,under 5'),
  'words that are no condition': csv(
    'name,column 1,condition 1,answer',
    'Mine,Total, about 5 ,A',
  ),
  'every setting': csv(
    "name,for,what,total,add up,column 1,cell 1,condition 1,answer,copied,same cell,uses ;,that's fine because",
    'Mine,Google Sheets,Add up or count the rows that fit,Count,C2:C9,Total,B2:B9,over 5,counts,Yes,Yes,Yes,ok',
  ),
};

// What a function says about each of these.
const said = (values, say) =>
  values.map((value) => {
    const all = [value].flat();
    return `${all.map((one) => json(one)).join(' ')} > ${say(...all)}`;
  });
const NUMBERS_TYPED = [
  '1200.50',
  ' -5 ',
  '1.',
  '.5',
  '5 ',
  '000000000000000012',
  '0.00000000000000012',
  '123456789012345',
  '1234567890123456',
  '-1234567890.123456',
  ' 10% ',
  '10 %',
  '%10',
  '5%5',
  '1,200',
  '$1,200.50',
  '€ 1 200',
  '£5',
  '¥500',
  '1,234,567',
  '1,5',
  '1,2000',
  'abc,123',
  'ten',
  ` ${'n'.repeat(40)} `,
  'n'.repeat(41),
  `${'n'.repeat(38)} ${'n'.repeat(9)}`,
];
const DATES_TYPED = [
  '2027-03-04',
  ' 2027-03-04 ',
  '1900-01-01',
  '1900-02-29',
  '1899-12-31',
  ' 1899-12-31 ',
  '2027-02-30',
  '2027-13-01',
  '2028-02-29',
  '2027-3-4',
  '27-03-04',
  '12027-03-04',
  '1027-03-041',
  '3/4/2027',
  '1899-12-3',
  '1750',
  ' Marhc 3 ',
  '10000-01-01',
];
const ANSWERS_TYPED = [
  'Q1',
  'TAX2027',
  '4.50',
  '-3',
  '0.5',
  '-0.5',
  '007',
  ' 007 ',
  '-07',
  '0',
  '00',
  'North',
  'B2:B9',
  '$B$2',
  "'My list'!B2",
  "'It''s'!B2",
  "'a/b'!B2",
  'Größe!B2',
  '2027!B2',
  'My list!B2',
  'XFD1048576',
  'XFE1',
  'ABCD1',
  'A1048577',
  'A0',
  ' b2 ',
  '=B2',
  'B2+1',
];
const CONDITIONS_TYPED = [
  '',
  '  ',
  'Anything',
  ' IS EMPTY ',
  'is filled in',
  'is',
  'is not',
  'is North',
  'IS not North',
  'is notable',
  'island',
  'is "empty"',
  'is " North "',
  'is "',
  '  under 5',
  'under',
  'under 100',
  'under  100 ',
  'underneath 5',
  'before 2027-03-04',
  'at most 100',
  'up to and including 2027-03-04',
  'over 100',
  'after 2027-03-04',
  'at least 100',
  'from 2027-03-04',
  'between',
  'between 10',
  'between 10 and',
  'between and 20',
  'Between  10  AND  20 ',
  'between 10 and 20 and 30',
  'between 10 to 20',
  'betweens 10 and 20',
  'more than 5',
];
// Asked in the test itself, because the mutation test only looks at what runs there.
const lists = () => ({
  'a number': said(NUMBERS_TYPED, numberProblem),
  'a date': said(DATES_TYPED, dateProblem),
  'the day before and after a date': said(
    ['1900-01-01', '1900-02-28', '1900-03-01', '1900-03-02', ' 2027-12-31 '],
    (text) =>
      `${daysOf(text)} ${dateOf(daysOf(text))} ${shiftDate(text, -1)} ${shiftDate(text, 1)}`,
  ),
  'a condition: the kind, the condition and the values': said(
    [
      ['number', 'between', '1', ''],
      ['date', 'between', '', '2027-03-04'],
      ['number', 'between', '1', '2'],
      ['number', 'is', ' ', ''],
      ['date', 'most', '', ''],
      ['date', 'is', '5', ''],
      ['number', 'between', '1', 'x'],
      ['text', 'is', 'x', ''],
      ['text', 'over', '5', ''],
      ['number', 'like', '5', ''],
      ['number', 'blank', '', ''],
    ],
    (kind, op, a, b) => conditionProblem({ kind }, op, a, b),
  ),
  'the kind of an answer': said(ANSWERS_TYPED, readAnswer),
  'an answer in a file': said(
    ['Q1', ' "Q1" ', '"', '""', '4', ' North '],
    (text) => json(readAnswerWords(text)),
  ),
  'what is wrong with an answer': said(
    [
      ['number', ' ten '],
      ['number', '4.50'],
      ['number', '1,200'],
      ['number', ' 12.5 % '],
      ['number', '5%'],
      ['number', '-0.1%'],
      ['number', '5% off'],
      ['number', 'x5%'],
      ['number', '= B2*2'],
      ['cell', ' B '],
      ['cell', 'B2'],
      ['cell', 'B2 * 5'],
      ['cell', '5*$B$2'],
      ['cell', 'XFE1'],
      ['text', 'B2*5%'],
      ['text', 'B2 * 5 %'],
      ['text', '=B2*C2'],
      ['text', ' = B2*C2 '],
      ['text', '$B$2*2'],
      ['text', 'B2*0.05'],
      ['text', '2 * A4'],
      ['text', 'Q1*'],
      ['text', '1.5 = B2*C2'],
      ['text', 'Q1/2027'],
      ['text', 'Q1-Q2'],
      ['text', '=B2+1'],
    ],
    (kind, text) => answerProblem(text, kind),
  ),
  'what is wrong with "Otherwise"': said(
    [
      ['number', 'x'],
      ['number', ' '],
      ['empty', 'B2*5%'],
      ['cell', 'x'],
      ['text', 'x'],
    ],
    (otherwiseKind, otherwise) =>
      otherwiseProblem({ otherwise, otherwiseKind }),
  ),
  'the kind after another text: before, the kind and the text': said(
    [
      ['', 'text', '5'],
      [' ', 'cell', 'x'],
      ['x', 'text', 'B2'],
      ['5', 'text', '6'],
      ['5', 'number', 'x'],
      ['B2', 'text', 'B22'],
      ['x', 'empty', '7'],
    ],
    kindAfter,
  ),
  'the cell of a label': said(
    ['', ' ', 'B2', ' B2:B9 ', 'B', 'B:B', "'x y'!B2", 'A1048577'],
    (cell) => cellProblem({ kind: 'label' }, cell),
  ),
  'the cells of a total': said(
    [
      '',
      'B2:B9',
      'B:B',
      '$B:$B',
      "'x y'!$B$2:B9",
      'x!B:C',
      ' B2 ',
      'B2:B',
      ' $B$25:$BC ',
      "'x y'!B2:B",
      'B:B9',
      'B2:9',
      'B2-B9',
      'A1:XFD1048576',
      'A1:XFE2',
      'XFE1:A2',
      'A1:A1048577',
      'A1048577:A2',
      'B0:B9',
      'see B2:B now',
    ],
    (cell) => cellProblem({ kind: 'total' }, cell),
  ),
  'a condition in a file': said(CONDITIONS_TYPED, (text) =>
    json(readCondition(text)),
  ),
  'what SUMIFS reads a text as, and with the day first': said(
    [
      'North',
      ' 90 ',
      '-5',
      '+.5',
      '5.',
      '1e3',
      '1E+12',
      '1e999',
      '1e',
      '1,200',
      '1,20',
      '$5',
      '-$5',
      '$-5',
      '(5)',
      '($5)',
      '5%',
      '5 %',
      '1 1/2',
      '1 1/0',
      '12-B',
      'TRUE',
      ' false ',
      'untrue',
      'true north',
      '#N/A',
      '#DIV/0!',
      '#N/A yet',
      '9:30',
      '9:30:15.25',
      '9:30:15.x',
      '9 am',
      '9:30  p',
      '13 am',
      '12 pm',
      '9 amp',
      '3/4/2027',
      '3 / 4 / 2027',
      '13/12/2027',
      '31/12/2027',
      '12/31/2027',
      '2/29/2027',
      '2/29/2028',
      '2/29/2000',
      '2/29/2100',
      '2/29/1900',
      '4/31/2027',
      '3/4/27',
      '3/4/1899',
      '3/4/202',
      '2027-03-04',
      '2027/3/4',
      '1899-03-04',
      '2027-13-04',
      '2027-02-30',
      '2027-003-04',
      '2027-03-004',
      '3-4',
      '13-4',
      '45-67',
      '3/2027',
      '3-1899',
      '13/2027',
      '0/5',
      'March',
      'March 2027',
      'Mar 5',
      'Mar 1899',
      'March 202',
      '4 March',
      '4-Mar-27',
      '4 March 2027',
      '4 March 1899',
      '31 April',
      '29 Feb',
      '30 Feb',
      '29 Feb 2027',
      '29 Feb 2028',
      '4 Marchs',
      '4 Ma',
      'March 4, 2027',
      'Mar 14,  2027',
      'March 32, 2027',
      'March 4, 1899',
      'Marsh 4, 2027',
      'by March 4, 2027',
      '3/4/2027 9:30',
      '3/4/2027  9:30:15',
      '9:30 3/4/2027',
      '9:30  3/4/2027',
      '3/4/2027 soon',
      'x 9:30',
      '13/12/2027 9:30',
      '9:30 13/12/2027',
      '9:30 x',
      'x9:30 3/4/2027',
      '99/9/2027 9:30',
    ],
    (text) => `${readsAs(text)}, ${readsAs(text, { isDayFirst: true })}`,
  ),
});

function everything() {
  const parts = Object.entries(CASES).map(
    ([name, given]) => `# ${name}\n${saysOf(build(...given)).join('\n')}`,
  );
  const all = [
    ...parts,
    ...samples.sets.map(
      (item) => `# sample: ${item.title}\n${saysOf(item).join('\n')}`,
    ),
    ...Object.entries(TEXT_FILES).map(
      ([name, file]) =>
        `# from text: ${name}\n${sayFile(fromText(sheet, file))}`,
    ),
    ...Object.entries(CSV_FILES).map(
      ([name, file]) => `# from CSV: ${name}\n${sayFile(fromCsv(sheet, file))}`,
    ),
    `# to CSV\n${csvOf(...samples.sets)
      .replaceAll('\r\n', '\n')
      .slice(1)}`,
    ...Object.entries(lists()).map(
      ([name, lines]) => `# ${name}\n${lines.join('\n')}`,
    ),
  ];
  return `${all.join('\n\n')}\n`.replace(
    /([xyn"])\1{29,}/g,
    (same, one) => `(${same.length} ${one})`,
  );
}

test('every sentence is as it was approved', () => {
  const now = everything();
  if (process.env.UPDATE) writeFileSync(APPROVED, now);
  expect(now).toBe(readFileSync(APPROVED, 'utf8').replaceAll('\r\n', '\n'));
});

test('a deleted column takes its conditions along', () => {
  const item = build(THREE, [
    'under^1 | between^2027-01-01^2027-01-02 | is^x => A',
    'any | blank | not^y => B',
  ]);
  const left = (id) => {
    const { columns, rules } = withoutColumn(item, id);
    return [columns.map(({ name }) => name).join(), ...rules.map(sayRule)];
  };
  const [A, B] = [' => text "A"', ' => text "B"'];
  expect(left('c1')).toEqual([
    'Sold on,Region',
    `between^2027-01-01^2027-01-02 | is^x | any${A}`,
    `blank | not^y | any${B}`,
  ]);
  expect(left('c2')).toEqual([
    'Total,Region',
    `under^1 | is^x | any${A}`,
    `any | not^y | any${B}`,
  ]);
  expect(left('c3')).toEqual([
    'Total,Sold on',
    `under^1 | between^2027-01-01^2027-01-02 | any${A}`,
    `any | blank | any${B}`,
  ]);
  expect(withoutColumn(item, 'c1').rules[0].id).toBe('r1');
});
test('a count less three days takes off and adds each group of days once', () => {
  const day = 'not^2027-03-04';
  const item = build(
    'X date A2:A9 | Y date B2:B9 | Z date C2:C9',
    [[day, day, day].join(' | ')],
    COUNT,
  );
  const [{ formula }] = formulasFor(item);
  expect(formula.startsWith('=ROWS(A2:A9)-COUNTIFS(')).toBe(true);
  const terms = [...formula.matchAll(/([-+])COUNTIFS\((.*?)\)(?=[-+]|$)/g)].map(
    ([, sign, own]) =>
      sign +
      [...own.matchAll(/([A-C])2:[A-C]9,">="/g)].map(([, one]) => one).join(''),
  );
  expect(terms.toSorted()).toEqual(
    ['-A', '-B', '-C', '+AB', '+AC', '+BC', '-ABC'].toSorted(),
  );
});
test('a new rule starts with what its column can have', () => {
  expect(newRule(build('', []))).toEqual({ op1: 'under' });
  expect(newRule(build(DATE, []))).toEqual({ op1: 'under' });
  expect(newRule(build(TEXT, []))).toEqual({ op1: 'is' });
});

const NA = { error: '#N/A' };
test('what an answer is when the cell is known, and an error in a cell', () => {
  const item = build(TWO, ['under^5 | is^North => @ b7 ', 'over^9 => #3']);
  expect(answerFor(item, [1, 'north'], { b7: 12 }).gives).toBe(12);
  expect(answerFor(item, [1, 'north'], { b7: null }).gives).toBe(0);
  expect(answerFor(item, [1, 'north']).gives).toEqual({ cell: 'B7' });
  // AND looks at both columns, also when the first one is false.
  expect(answerFor(item, [7, NA])).toEqual({ rule: null, gives: NA });
  expect(answerFor(item, [NA, 'north'])).toEqual({ rule: null, gives: NA });
  expect(sayGives({ error: '#REF!' })).toBe('#REF!');
});
// Tried in Excel, as the header of result.js says: [kind, condition, cell, counts].
test.each([
  ['text', 'is^#n/a', NA, true],
  ['text', 'is^#N/A', { error: '#REF!' }, false],
  ['text', 'is^#N/A', '#N/A', false],
  ['text', 'not^ #N/A ', NA, false],
  ['text', 'not^#N/A', 'x', true],
  ['text', 'not^North', NA, true],
  ['text', 'is^North', NA, false],
  ['number', 'is^5', NA, false],
  ['number', 'not^5', NA, true],
  ['number', 'blank', NA, false],
  ['number', 'filled', NA, true],
  ['number', 'any', NA, true],
  ['text', 'is^true', true, true],
  ['text', 'is^TRUE', false, false],
  ['text', 'is^false', false, true],
  ['text', 'is^true', 'true', false],
  ['text', 'not^true', true, false],
  ['text', 'not^true', 'true', true],
  ['text', 'is^untrue', 'Untrue', true],
  ['text', 'is^true north', 'true north', true],
  ['number', 'is^90', '90', true],
  ['number', 'most^90', '90', false],
  ['number', 'not^90', '90', true],
  ['date', 'is^2027-03-04', { date: 46450.75 }, true],
  ['date', 'is^2027-03-04', '46450', false],
])('a total on a %s, with %s: whether %j counts', (kind, rule, cell, is) => {
  const item = build(`X ${kind} A2:A9`, [rule], COUNT);
  expect(isIn(item, [cell])).toBe(is);
});
test('an error in the numbers, and rows without a number', () => {
  const row = (cell, add) => ({ cells: [cell], add });
  const over = (parts) => build(NUMBERS, ['over^5'], parts);
  expect(totalOf(over(SUM), [row(6, 1), row(1, NA)])).toBe(1);
  expect(totalOf(over(SUM), [row(6, 1), row(9, NA)])).toEqual(NA);
  expect(totalOf(over(AVERAGE), [row(6, 'x'), row(9, null)])).toEqual({
    error: '#DIV/0!',
  });
  expect(totalOf(over(AVERAGE), [row(6, 1), row(7, 'x'), row(9, 2)])).toBe(1.5);
  // The sum of all days is made first, so an error on the day itself shows too.
  const less = build(DATES, ['not^2027-03-04'], SUM);
  const day = { date: daysOf('2027-03-04') };
  expect(totalOf(less, [row(day, NA), row({ date: 5 }, 1)])).toEqual(NA);
  expect(totalOf(less, [row(day, 7), row({ date: 5 }, 1)])).toBe(1);
});
