// What is odd in one column of a file: rules R8 and R9 in
// specs/csv-inspector.md. A column takes one cell at a time, and keeps no rows.
import { readValue } from './values.js';

const EXAMPLE = 40;
const NAME = 80;
// Of everything the file may hold, only this many are looked at twice.
const MOST_ALIKE = 1000;
const FEWEST = 20;

const cut = (text, limit) => {
  const letters = Array.from(text);
  return letters.length > limit
    ? `${letters.slice(0, limit - 1).join('')}…`
    : text;
};
const oneLine = (text) => text.trim().replace(/\s+/g, ' ');
// With its own spaces, since two of them can be what is odd.
export const example = (text) =>
  cut(text.trim().replace(/[\n\t]/g, ' '), EXAMPLE);
export const count = (number) => number.toLocaleString('en-US');

const twoDigits = (number) => String(number).padStart(2, '0');
const dateWords = ({ year, month, day }) =>
  `${String(year).padStart(4, '0')}-${twoDigits(month)}-${twoDigits(day)}`;
const dayOf = ({ year, month, day }) => year * 10000 + month * 100 + day;

const MONTHS =
  'January February March April May June July August September October November December'.split(
    ' ',
  );

export const headingOf = (text, index) =>
  cut(oneLine(text), NAME) || `Column ${index + 1}`;

// What is known of a column so far. first: the row and text of the first of each.
export const newColumn = () => ({
  empty: 0,
  counts: { none: 0, number: 0, date: 0, yesno: 0, text: 0 },
  first: {},
  // Each different value, with how often it is there, and its first two rows.
  values: new Map(),
  numbers: [],
  digits: 0,
  zeros: 0,
  dates: { all: [], odd: 0, firstOdd: null, first: {} },
});

function addDate(dates, date, row, text) {
  const { year, order } = date;
  const words = dateWords(date);
  dates.all.push(date);
  dates.first[order] ??= { row, text, date };
  if (
    year < 1900 ||
    year > 2100 ||
    words === '1900-01-01' ||
    words === '1970-01-01'
  ) {
    dates.odd += 1;
    dates.firstOdd ??= { row, text };
  }
}

export function addCell(column, cell, row) {
  const value = readValue(cell);
  const { kind } = value;
  if (kind === 'empty') {
    column.empty += 1;
    column.first.empty ??= { row };
    return;
  }
  const text = cell.trim();
  column.counts[kind] += 1;
  column.first[kind] ??= { row, text };
  const known = column.values.get(text);
  if (known) {
    known.times += 1;
    known.second ??= row;
  } else column.values.set(text, { times: 1, row, kind });
  if (kind === 'number') {
    column.numbers.push({ number: value.number, text, row });
    if (value.isDigits) column.digits += 1;
    if (value.hasZero) column.zeros += 1;
  }
  if (kind === 'date') addDate(column.dates, value, row, text);
}

const KINDS = ['number', 'date', 'yesno', 'text'];

function kindOf({ counts, digits, zeros }) {
  const all = KINDS.reduce((total, kind) => total + counts[kind], 0);
  if (all === 0) return 'none';
  if (digits === all && zeros > 0) return 'code';
  return KINDS.find((kind) => counts[kind] * 100 >= all * 80) ?? 'mixed';
}

// Whether the days and months of the dates can be told apart.
const isUnclear = ({ first }) => first.unclear && !first.day && !first.month;
const isBoth = ({ first }) => Boolean(first.day && first.month);

// The first and the last day. 3/4 is read as the other dates in the column are.
function endsOf({ all, first }) {
  const read = all.map((date) =>
    date.order === 'unclear' && first.day
      ? { ...date, month: date.day, day: date.month }
      : date,
  );
  return [
    read.reduce((a, b) => (dayOf(b) < dayOf(a) ? b : a)),
    read.reduce((a, b) => (dayOf(b) > dayOf(a) ? b : a)),
  ].map(dateWords);
}

// Tukey's fences, with 3 times the middle half.
function farNumbers(numbers) {
  if (numbers.length < FEWEST) return [];
  const sorted = numbers.map(({ number }) => number).sort((a, b) => a - b);
  const last = sorted.length - 1;
  const [low, high] = [
    sorted[Math.floor(last * 0.25)],
    sorted[Math.ceil(last * 0.75)],
  ];
  const reach = 3 * (high - low);
  if (reach === 0) return [];
  return numbers.filter(
    ({ number }) => number < low - reach || number > high + reach,
  );
}

// The first two texts that differ only in letter case or spaces.
function alikeTexts(values) {
  if (values.size > MOST_ALIKE) return null;
  const known = new Map();
  for (const [text, { kind }] of values) {
    if (kind !== 'text') continue;
    const plain = text.normalize('NFC').toLowerCase().replace(/\s+/g, ' ');
    if (known.has(plain)) return [known.get(plain), text];
    known.set(plain, text);
  }
  return null;
}

// The values that come back in a column where nearly every one is there once.
function comeBack(values, all) {
  if (all < FEWEST) return [];
  const own = [...values].filter(([, { kind }]) => kind !== 'none');
  if (own.some(([text]) => /[\s.,]/.test(text))) return [];
  const back = own.filter(([, { times }]) => times > 1);
  return (own.length - back.length) * 100 >= all * 95 ? back : [];
}

const NOT_ONE = {
  number: 'no number',
  date: 'no date',
  yesno: 'no yes or no',
};
const NAMES = {
  number: ['number', 'numbers'],
  date: ['date', 'dates'],
  yesno: ['yes or no', 'yes or no'],
  text: ['text', 'texts'],
};

const listWords = (words) =>
  words.length < 2
    ? words.join('')
    : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;

const are = (number) => (number === 1 ? 'is' : 'are');
const quoted = (text) => `"${example(text)}"`;

function kindFindings(column, kind, all) {
  const { counts, first } = column;
  if (kind === 'mixed') {
    const parts = KINDS.filter((one) => counts[one] > 0).map(
      (one) => `${count(counts[one])} ${NAMES[one][counts[one] === 1 ? 0 : 1]}`,
    );
    return [
      [
        `Different kinds are mixed: ${listWords(parts)}.`,
        'Which kind should it be?',
      ],
    ];
  }
  const others = all - counts[kind];
  if (!NOT_ONE[kind] || others === 0) return [];
  const other = KINDS.filter((one) => one !== kind && first[one])
    .map((one) => first[one])
    .reduce((a, b) => (b.row < a.row ? b : a));
  return [
    [
      `${count(others)} of ${count(all)} values ${are(others)} ${NOT_ONE[kind]}, such as ${quoted(other.text)} in row ${count(other.row)}.`,
      'What should they be?',
    ],
  ];
}

function dateFindings({ dates }) {
  const found = [];
  const { first, odd, firstOdd } = dates;
  if (isBoth(dates)) {
    found.push([
      `Some dates have the day first and some the month, such as ${example(first.day.text)} in row ${count(first.day.row)} and ${example(first.month.text)} in row ${count(first.month.row)}.`,
      'Which one is right?',
    ]);
  }
  if (isUnclear(dates)) {
    const { row, text, date } = first.unclear;
    found.push([
      `${example(text)} in row ${count(row)} can be ${MONTHS[date.month - 1]} ${date.day} or ${MONTHS[date.day - 1]} ${date.month}.`,
      'Does the day or the month come first?',
    ]);
  }
  if (odd > 0) {
    found.push([
      `${count(odd)} ${odd === 1 ? 'date looks' : 'dates look'} made up, such as ${example(firstOdd.text)} in row ${count(firstOdd.row)}.`,
      'What do they mean?',
    ]);
  }
  return found;
}

function numberFindings({ numbers }) {
  const far = farNumbers(numbers);
  return far.length === 0
    ? []
    : [
        [
          `${count(far.length)} of ${count(numbers.length)} numbers ${are(far.length)} far from the others, such as ${example(far[0].text)} in row ${count(far[0].row)}.`,
          'Is that right?',
        ],
      ];
}

function emptyFindings({ empty, counts, first }, all, rows) {
  if (all === 0 && counts.none === 0) {
    return [['Every row is empty.', 'Is it still used?']];
  }
  const found = [];
  if (empty > 0) {
    found.push([
      `${count(empty)} of ${count(rows)} rows ${are(empty)} empty, such as row ${count(first.empty.row)}.`,
      'What does empty mean here: unknown, none or forgotten?',
    ]);
  }
  if (counts.none > 0) {
    found.push([
      `${count(counts.none)} of ${count(rows)} rows ${counts.none === 1 ? 'says' : 'say'} ${quoted(first.none.text)} or something like it, such as row ${count(first.none.row)}.`,
      'Is that the same as empty?',
    ]);
  }
  return found;
}

function textFindings({ values }) {
  const alike = alikeTexts(values);
  return alike
    ? [
        [
          `Some texts differ only in capitals or spaces, such as ${quoted(alike[0])} and ${quoted(alike[1])}.`,
          'Are they the same?',
        ],
      ]
    : [];
}

function onceFindings({ values }, all) {
  const back = comeBack(values, all);
  if (back.length === 0) return [];
  const [[text, { row, second }]] = back;
  return [
    [
      `Nearly every value is there once, but ${count(back.length)} ${back.length === 1 ? 'comes' : 'come'} back, such as ${quoted(text)} in rows ${count(row)} and ${count(second)}.`,
      'Should each one be there only once?',
    ],
  ];
}

// The column in words, and what is odd in it as [found, ask]. rows: how many the
// file has.
export function closeColumn(column, rows) {
  const { counts, dates, empty, numbers, values } = column;
  const kind = kindOf(column);
  const all = KINDS.reduce((total, one) => total + counts[one], 0);
  let [lowest, highest] = ['', ''];
  if (kind === 'number') {
    const by = (isBetter) =>
      example(numbers.reduce((a, b) => (isBetter(b, a) ? b : a)).text);
    lowest = by((a, b) => a.number < b.number);
    highest = by((a, b) => a.number > b.number);
  }
  if (kind === 'date' && !isUnclear(dates) && !isBoth(dates)) {
    [lowest, highest] = endsOf(dates);
  }
  return {
    about: {
      kind,
      empty: String(empty),
      different: String(values.size),
      lowest,
      highest,
    },
    found: [
      ...emptyFindings(column, all, rows),
      ...kindFindings(column, kind, all),
      ...(kind === 'date' ? dateFindings(column) : []),
      ...(kind === 'number' ? numberFindings(column) : []),
      ...(kind === 'text' ? textFindings(column) : []),
      ...(['number', 'code', 'text'].includes(kind)
        ? onceFindings(column, all)
        : []),
    ],
  };
}
