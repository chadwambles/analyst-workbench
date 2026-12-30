// What the page says about a column. No React.
import { couldStartWithYear, fromDays, readDate } from './dates.js';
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
  text.length > 40 ? `${text.slice(0, 40)}...` : text;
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
    .filter(({ reason }) => reason === 'unclear')
    .map(({ value }) => tidy(value));
  const find = {
    serial: (text) => /^\d{5}$/.test(text),
    order(text) {
      const date = readDate(text);
      return date?.way === 'dm' && date.a <= 12 && date.b <= 12;
    },
    mark: (text) => Boolean(readNumber(text)?.digits?.either),
    // Up to 29, both answers are the same.
    years(text) {
      const year = readDate(text)?.year;
      return year?.length === 2 && Number(year) > 29;
    },
  }[id];
  return all.find(find) ?? (rows && id === 'years' ? null : EXAMPLES[id]);
}

const NO_PROOF = 'Nothing in the column proves it.';
const MAC =
  'A file made on an old Mac can count from 1904, and is then 4 years and a day apart.';
// The one question: { words, about, answers: [[value, words]] }.
export const questionFor = (id, rows) => ({ id, ...ask(id, rows) });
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
  const { year } = readDate(value);
  return {
    words: `Is ${value} in 19${year} or in 20${year}?`,
    about: `With 19${year}, up to 29 is in the 2000s and the rest in the 1900s, as Excel usually does. With 20${year}, all are in the 2000s.`,
    answers: [
      ['1900', `In 19${year}`],
      ['2000', `In 20${year}`],
    ],
  };
}
// While a question is open: which rows wait for it, and what each of them becomes with
// each answer. withAnswers(answers) gives the rows of the column for these answers.
export function eitherWay(rows, question, withAnswers, kind) {
  const every =
    kind === 'date'
      ? ['dmy', 'mdy'].flatMap((order) =>
          ['1900', '2000'].map((years) => ({ order, years, serial: 'yes' })),
        )
      : [{ mark: 'period' }, { mark: 'comma' }];
  const ends = every.map(withAnswers);
  const could = question.answers.map(([answer]) =>
    withAnswers({ [question.id]: answer }),
  );
  const waits = new Map();
  rows.forEach(({ reason, line }, at) => {
    if (reason !== 'unclear') return;
    if (ends.every((end) => end[at].reason === 'unclear')) return;
    const [one, two] = could.map((all) => all[at].becomes);
    const words =
      one && two
        ? one === two
          ? one
          : `${one} or ${two}`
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
export function howRead(item, found, waits, isOpen) {
  const isDate = item.kind === 'date';
  const comes = `the ${item.order === 'mdy' ? 'month' : 'day'} comes first`;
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
      words: found.finds.includes('year-first')
        ? `shows that ${says}, if the year is last.`
        : `proves that ${says}.`,
    };
  if (waits)
    return {
      words:
        waits === 1
          ? '1 value waits for your answer.'
          : `${count(waits)} values wait for your answer.`,
    };
  if (isOpen) return { words: 'There is one question first.' };
  if (used && used !== 'ymd') {
    const from = isDate ? item.orderFrom : item.markFrom;
    return {
      words:
        `${upper}. ${{ answer: 'You said so.', proof: 'A value in the column proved it.' }[from] ?? ''}`.trim(),
    };
  }
  if (!found) return { words: 'Paste the column again to see each value.' };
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
  const all = rows.map((row) => ({ ...row, date: readDate(tidy(row.value)) }));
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
// What is worth a line: [{ id, words, isQuiet }].
export function findsFor({ finds, rows, asks }) {
  const first = finds.includes('year-first')
    ? rows
        .map(({ value }) => tidy(value))
        .find((text) => couldStartWithYear(text))
    : '';
  const words = {
    'year-first': `In ${first}, the year could also be in front, as in 20${first.slice(0, 8)}. This page reads it as last. Compare a few with the source.`,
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
    words[id] ? [{ id, words: words[id], isQuiet: id === 'serial-1904' }] : [],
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
