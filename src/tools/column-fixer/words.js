// What the page says about a column. No React.
import { cutText } from '../../lib/cutText.js';
import { fromDays, isLeapSlip, readDate, readingsOf } from './dates.js';
import { CURRENCIES, readNumber } from './numbers.js';
import { tidy } from './read.js';

const MONTHS =
  'January February March April May June July August September October November December'.split(
    ' ',
  );
export const count = (number) => number.toLocaleString('en-US');
export const many = (number, one) =>
  `${count(number)} ${one}${number === 1 ? '' : 's'}`;
export const cut = (text) =>
  text.length > 40 ? `${cutText(text, 40)}...` : text;
const dayWords = (month, day) => `${MONTHS[month - 1]} ${day}`;

const EXAMPLES = {
  order: '3/4/2027',
  mark: '1,234',
  years: '3/4/31',
  serial: '45000',
};
// The value to ask with: the first one that waits for this answer.
function exampleFor(id, rows) {
  const all = (rows ?? [])
    .filter(
      ({ reason, isYearFirst, isYearUnclear }) =>
        reason === 'unclear' &&
        !isYearUnclear &&
        !(id === 'order' && isYearFirst),
    )
    .map(({ value }) => tidy(value));
  const yearOf = (text) => {
    const row = rows.find(({ value }) => tidy(value) === text);
    return row.isYearFirst ? text.slice(0, 2) : readDate(text)?.year;
  };
  const find = {
    serial: (text) => /^\d{5}$/.test(text),
    order(text) {
      const date = readDate(text);
      return (
        date?.way === 'dm' &&
        date.a <= 12 &&
        date.b <= 12 &&
        // 03-03-03 is March 3 both ways.
        date.a !== date.b
      );
    },
    mark: (text) => Boolean(readNumber(text)?.digits?.either),
    // Up to 29, both answers are the same.
    years(text) {
      const year = yearOf(text);
      return year?.length === 2 && Number(year) > 29;
    },
  }[id];
  return all.find(find) ?? (rows && id === 'years' ? null : EXAMPLES[id]);
}

const ORDERS = ['ymd', 'dmy', 'mdy'];
const fullWords = ({ year, month, day }, isNew = Number(year) <= 29) =>
  `${dayWords(month, day)}, ${isNew ? `20${year}` : `'${year}`}`;
// The question where the year is in dates such as 27-03-14, or null when it is another one.
function askYear(rows, answers) {
  const all = (rows ?? []).flatMap(({ value, reason, isYearUnclear }) => {
    const text = tidy(value);
    const date = readDate(text);
    return reason === 'unclear' && date?.way === 'dm' && !date.isWrongTime
      ? [
          {
            text,
            date,
            isYearUnclear,
            reads: date.year.length === 2 && readingsOf(text, date),
          },
        ]
      : [];
  });
  const isSlip = ({ text, date }) => isLeapSlip(text, date);
  const slips = all.filter((one) => isSlip(one) && one.isYearUnclear);
  const others = all.filter((one) => !isSlip(one));
  if (
    rows &&
    !(
      others.length + slips.length > 0 &&
      others.every(({ reads }) => reads?.ymd)
    )
  )
    return null;
  if (!rows && answers === 0) return null;
  const isMonthFine = rows
    ? (others.length > 0 ? others : slips).every(({ reads }) => reads.mdy)
    : answers === 3;
  const orders = ORDERS.filter((order) => order !== 'mdy' || isMonthFine);
  const datesOf = ({ reads }) =>
    orders.flatMap((order) => (reads[order] ? [reads[order]] : []));
  const isClear = (one) =>
    new Set(datesOf(one).map((date) => fullWords(date))).size === orders.length;
  const isNew = (one) => datesOf(one).every(({ year }) => Number(year) <= 29);
  const text = isMonthFine ? '05-03-04' : '27-03-14';
  const { text: value, reads } = others.find(
    (one) => isClear(one) && isNew(one),
  ) ??
    others.find(isClear) ?? { text, reads: readingsOf(text, readDate(text)) };
  // One way of writing the years, for all answers of one question.
  const isAllNew = isNew({ reads });
  const words = orders.map((order) => fullWords(reads[order], isAllNew));
  return {
    words: isMonthFine
      ? `Which date is ${value}?`
      : `Is ${value} ${words.join(' or ')}?`,
    about:
      slips.length > 0
        ? `${slips[0].text} only fits when the year is last, but one such date can be a mistake.`
        : NO_PROOF,
    answers: orders.map((order, at) => [order, words[at]]),
  };
}

const NO_PROOF = 'Nothing in the column proves it.';
const MAC =
  'A file made on an old Mac can count from 1904, and is then 4 years and a day apart.';
// The one question: { words, about, answers: [[value, words]] }.
// yearAnswers: how many answers it has when it is about a date such as 27-03-14, once the
// values are gone.
export const questionFor = (id, rows, yearAnswers = 0) => ({
  id,
  ...((id === 'order' && askYear(rows, yearAnswers)) || ask(id, rows)),
});
function ask(id, rows) {
  const value = exampleFor(id, rows);
  if (id === 'serial') {
    const [year, month, day] = fromDays(Number(value)).split('-').map(Number);
    return {
      words: `${value} is ${dayWords(month, day)}, ${year} in most files. Are these numbers dates?`,
      about: MAC,
      answers: [
        ['yes', 'Yes, dates'],
        ['no', 'No, leave them'],
      ],
    };
  }
  if (id === 'order') {
    const { a, b } = readDate(value);
    const [month, day] = [dayWords(a, b), dayWords(b, a)];
    return {
      words: `Is ${value} ${month} or ${day}?`,
      about: NO_PROOF,
      answers: [
        ['mdy', month],
        ['dmy', day],
      ],
    };
  }
  // After a refresh nothing shows which sign the column has.
  if (id === 'mark' && !rows)
    return {
      words: 'Which sign is for decimals in this column?',
      about: 'With a period, 1.5 is one and a half. With a comma, 1,5 is.',
      answers: [
        ['period', 'The period'],
        ['comma', 'The comma'],
      ],
    };
  if (id === 'mark') {
    const { either, front } = readNumber(value).digits;
    // The sign in it is for thousands, or for decimals.
    const thousands = either === 'comma' ? 'period' : 'comma';
    const isOne = front === '1';
    return {
      words:
        value === EXAMPLES.mark
          ? 'Is 1,234 one thousand two hundred thirty-four, or a little more than one?'
          : `Is ${cut(value)} more than ${front} thousand, or a little more than ${front}?`,
      about: NO_PROOF,
      answers: [
        [thousands, isOne ? 'Over a thousand' : `More than ${front} thousand`],
        [either, `A little more than ${isOne ? 'one' : front}`],
      ],
    };
  }
  if (value === null)
    return {
      words: 'The years have two digits. In which century are they?',
      about: 'Up to 29, both answers are the same.',
      answers: [
        ['1900', 'Up to 29 in the 2000s, the rest in the 1900s'],
        ['2000', 'All in the 2000s'],
      ],
    };
  const isFirst = rows?.some(
    (row) => row.isYearFirst && tidy(row.value) === value,
  );
  const year = isFirst ? value.slice(0, 2) : readDate(value).year;
  return {
    words: `Is ${value} in 19${year} or in 20${year}?`,
    about: `With 19${year}, up to 29 is in the 2000s and the rest in the 1900s, as Excel usually does. With 20${year}, all are in the 2000s.`,
    answers: [
      ['1900', `In 19${year}`],
      ['2000', `In 20${year}`],
    ],
  };
}
const orWords = (words) =>
  [words.slice(0, -1).join(', '), words.at(-1)].filter(Boolean).join(' or ');
// While a question is open: which rows wait for it, and what each of them becomes with
// each answer. withAnswers(answers) gives the rows of the column for these answers.
export function eitherWay(rows, question, withAnswers, kind) {
  const every =
    kind === 'date'
      ? ORDERS.flatMap((order) =>
          ['1900', '2000'].map((years) => ({ order, years, serial: 'yes' })),
        )
      : [{ mark: 'period' }, { mark: 'comma' }];
  const ends = every.map(withAnswers);
  // Up to 29, a short year is clear before its century is asked.
  const could = question.answers.map(([answer]) => {
    const own = withAnswers({ [question.id]: answer });
    if (question.id !== 'order') return own;
    const [old, late] = ['1900', '2000'].map((years) =>
      withAnswers({ order: answer, years }),
    );
    return own.map((row, at) =>
      old[at].becomes === late[at].becomes ? old[at] : row,
    );
  });
  const waits = new Map();
  rows.forEach(({ reason, line }, at) => {
    if (reason !== 'unclear') return;
    if (ends.every((end) => end[at].reason === 'unclear')) return;
    const each = could.map((all) => all[at].becomes);
    const [one] = each;
    const words = each.every(Boolean)
      ? orWords([...new Set(each)])
      : question.id === 'serial' && one
        ? `${one}, or left`
        : 'waits for your answer';
    waits.set(line, words);
  });
  return waits;
}

// Whether the sign that was asked about is a comma or a period.
export function signIn(rows) {
  const found = (rows ?? [])
    .map(({ value }) => readNumber(tidy(value))?.digits?.either)
    .find(Boolean);
  return found ?? 'comma';
}

// How the column was read: { value, line, words } with the value that proves it, or
// { words }. found is null when the values are gone.
export const PASTE_AGAIN = 'Paste the column again to see each value.';
export function howRead(item, found, waits, isOpen) {
  const isDate = item.kind === 'date';
  const comes = `the ${{ mdy: 'month', ymd: 'year' }[item.order] ?? 'day'} comes first`;
  const is = `the ${item.mark} is for decimals`;
  const used = isDate ? item.order : item.mark;
  const says = isDate ? comes : is;
  const upper = says[0].toUpperCase() + says.slice(1);
  if (found?.isMixed || item.forms.includes('?mixed'))
    return {
      words:
        'This column has both orders. No formula can fix this, because 3/4/2027 could be either.',
    };
  if (found?.isMixedMark)
    return {
      words:
        'This column has two ways of writing. In some, the comma is for decimals, and in others the period.',
    };
  const proof = found?.orderProof ?? found?.markProof;
  if (proof)
    return {
      ...proof,
      words: `proves that ${says}${proof.last ? `, because the year is last in ${cut(proof.last)}` : ''}.`,
    };
  if (waits)
    return {
      words:
        waits === 1
          ? '1 value waits for your answer.'
          : `${count(waits)} values wait for your answer.`,
    };
  if (isOpen) return { words: 'There is one question first.' };
  // A file can say "Year" of dates such as 2027-03-04, which nobody was asked about.
  if (used && (used !== 'ymd' || item.forms.includes('yf.'))) {
    const from = isDate ? item.orderFrom : item.markFrom;
    return {
      words:
        `${upper}. ${{ answer: 'You said so.', proof: 'A value in the column proved it.' }[from] ?? ''}`.trim(),
    };
  }
  if (!found) return { words: PASTE_AGAIN };
  return found.counts.clean === 0
    ? { words: `No ${isDate ? 'date' : 'number'} could be read.` }
    : {
        words: `Every ${isDate ? 'date' : 'number'}${found.counts.left > 0 ? ' that could be read' : ''} is clear by itself.`,
      };
}
// One value of each way, with where it is, in words. first and second: { value, line }.
const bothWays = (first, second, one, other) =>
  first && second
    ? `${cut(first.value.trim())} on line ${count(first.line)} ${one}, and ${cut(second.value.trim())} on line ${count(second.line)} ${other}.`
    : '';
export function bothMarks(rows) {
  const proves = (mark) =>
    rows.find(({ value, becomes }) => {
      const digits = readNumber(tidy(value))?.digits;
      return becomes && digits && !digits.either && digits.mark === mark;
    });
  return bothWays(
    proves('comma'),
    proves('period'),
    'has the comma for decimals',
    'has the period',
  );
}
// The two values that prove another order, in words.
export function bothOrders(rows) {
  const all = rows
    .map((row) => ({ ...row, date: readDate(tidy(row.value)) }))
    // 14-03-14 can have its year in front, so it doesn't show that the day is first.
    .filter(
      ({ value, date, isYearFirst, isYearOpen }) =>
        !isYearFirst && !(isYearOpen && readingsOf(tidy(value), date).ymd),
    );
  const dm = all.filter(({ date, becomes }) => date?.way === 'dm' && becomes);
  const day = dm.find(({ date }) => date.a > 12);
  const month = dm.find(({ date }) => date.b > 12);
  return bothWays(day, month, 'has the day first', 'has the month first');
}

// $ and USD are one currency. The first way of writing it is used.
function moneyIn(rows) {
  const names = new Map();
  for (const { value } of rows) {
    const money = readNumber(tidy(value))?.money;
    if (money && !names.has(CURRENCIES[money]))
      names.set(CURRENCIES[money], money);
  }
  return [...names.values()];
}
const listed = (words) =>
  [words.slice(0, -1).join(', '), words.at(-1)].filter(Boolean).join(' and ');
export const CHANGED =
  'Your sheet may already have turned some of these into dates, with day and month the wrong way around. Compare a few with the source.';
const QUIET = ['serial-1904', 'year-front'];
// What is worth a line: [{ id, words, isQuiet }].
export function findsFor({ finds, rows, asks, yearSays: year = {} }) {
  const canStartWithYear = ({ value, reason }) => {
    const date = readDate(tidy(value));
    return (
      reason === 'unclear' &&
      date?.way === 'dm' &&
      date.year.length === 2 &&
      Boolean(
        readingsOf(tidy(value), date).ymd || isLeapSlip(tidy(value), date),
      )
    );
  };
  const open = finds.includes('year-open')
    ? tidy(rows.find(canStartWithYear).value)
    : '';
  const words = {
    'year-open': `${open} could have the year in front, and the other dates don't show it. Paste the short dates by themselves to say which.`,
    'year-both': `${cut(year.front ?? '')} can only have the year in front, and in ${cut(year.last ?? '')} it is last. So nobody can say where it is in the others. Ask where the column comes from.`,
    'year-odd': `${cut(year.odd ?? '')} doesn't fit the other dates, because the month can't come first in it. It may have the year in front. Ask where the column comes from.`,
    'year-front': `${cut(year.proof?.value.trim() ?? '')} on line ${count(year.proof?.line ?? 0)} proves that the year comes first in the short dates.`,
    // While the order is open, the question comes first.
    changed: !asks.includes('order') && CHANGED,
    currencies: `There are different currencies in this column: ${listed(moneyIn(rows))}. The clean values don't say which is which.`,
    percent:
      'In this column, 12% becomes 0.12, and a 12 without the sign stays 12. Are both percentages?',
    science: '1.2E+05 is 120000. If it was an ID, its last digits are lost.',
    exact:
      'Some numbers have more than 15 digits. A sheet keeps 15, so the last ones become 0.',
    'serial-1904': MAC,
  };
  return finds.flatMap((id) =>
    words[id] ? [{ id, words: words[id], isQuiet: QUIET.includes(id) }] : [],
  );
}

// The rows of the table: what is left comes first, then one of each way of writing, then
// the rest in the order of the column.
export function inOrder(rows, formOf) {
  const counted = rows.filter(
    ({ reason }) => !['empty', 'heading'].includes(reason),
  );
  const left = counted.filter(({ becomes }) => !becomes);
  const seen = new Set();
  const examples = [];
  const rest = [];
  for (const row of counted.filter(({ becomes }) => becomes)) {
    const form = formOf(row);
    (seen.has(form) ? rest : examples).push(row);
    seen.add(form);
  }
  return { first: [...left, ...examples], rest };
}
