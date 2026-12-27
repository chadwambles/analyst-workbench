// R11 in specs/test-data-maker.md: the rows that people forget.
import { cutText } from '../../lib/cutText.js';
import {
  amountText,
  DAY_SECONDS,
  dateText,
  timeText,
  ZIP,
  zipText,
} from './kinds.js';
import { DAY, longestOf, rangeOf, WITH_TEXT } from './limits.js';

// Exactly this long. It ends in END, so that anyone can see whether it was
// cut. Under 10 characters there is no room for that.
function longText(kind, length) {
  const words =
    kind === 'text'
      ? 'A very long sentence goes on and on '
      : 'Annabellamaria ';
  const all = words.repeat(Math.ceil(length / words.length)).slice(0, length);
  return length < 10
    ? all.replace(/ /g, 'a')
    : `${all.slice(0, -4).replace(/ $/, 'a')} END`;
}

// Before the @ 64 characters fit. The rest goes in front of example.com, which is
// reserved too.
function longEmail(length) {
  const end = '@example.com';
  if (length - end.length <= 64) return 'a'.repeat(length - end.length) + end;
  const name = 'a'.repeat(60);
  const rest = length - name.length - end.length - 1;
  // A part between two periods has 63 at most.
  const parts = Array.from({ length: Math.ceil(rest / 60) }, (_, index) =>
    'b'.repeat(Math.min(60, rest - index * 60)),
  );
  // The periods between the parts take the place of a letter.
  const host = parts.join('').replace(/(b{59})b(?=b)/g, '$1.');
  return `${name}@${host}.example.com`;
}

const ACCENTS = {
  first: 'Zoë',
  last: 'Muñoz-Sørensen',
  full: 'Zoë Muñoz-Sørensen',
  company: 'Café Søn & Façade',
  street: '7 Allée Ångström',
  city: 'Århävn',
  country: "Côte d'Ivoire",
  text: 'Zoë had crème brûlée at the café.',
};
const QUOTES = {
  first: 'D\'Arcy "Al", Jr.',
  last: 'O\'Dell, "Al"',
  full: 'Anne "Al" O\'Dell, Jr.',
  company: 'O\'Dell, "Al" & Sons',
  street: '5 O\'Dell Lane, "Rear"',
  city: 'St. Al\'s, "Old Town"',
  email: "al.o'dell@example.com",
  text: 'She said, "It\'s 50% off; isn\'t it?" -- then \\ left.',
};
const ALPHABET = {
  first: 'Юлия',
  last: 'Снегоцвет',
  full: 'Юлия Снегоцвет',
  company: 'さくら喫茶',
  city: '北の森',
  text: 'Привет 🙂 こんにちは',
};
const isCutFine = (mark) => (text) => mark.test(text);

// One that still shows what it is for when it is cut.
function fitting(text, column, isFine) {
  if (text === undefined) return null;
  if (!WITH_TEXT.includes(column.kind)) return text;
  const most = longestOf(column);
  if (text.length <= most) return text;
  if (column.kind === 'email') return null;
  const short = cutText(text, most).trim();
  return isFine(short) ? short : null;
}

function leapDay(column) {
  const { low, high } = rangeOf(column);
  let year = new Date(low * DAY).getUTCFullYear();
  for (; ; year += 1) {
    const day = Date.UTC(year, 1, 29) / DAY;
    if (day > high) return null;
    const isLeap = new Date(day * DAY).getUTCMonth() === 1;
    if (isLeap && day >= low) return day;
  }
}

const EDGES = {
  whole: ({ low, high }) => [low, high].map(String),
  amount: ({ low, high }) => [low, high].map(amountText),
  date: ({ low, high }) => [low, high].map(dateText),
  time: ({ low, high }) => [
    timeText(low * DAY_SECONDS),
    timeText((high + 1) * DAY_SECONDS - 1),
  ],
  zip: () => [ZIP.low, ZIP.high].map(zipText),
};
const edge = (index) => (column) =>
  EDGES[column.kind]?.(column.kind === 'zip' ? {} : rangeOf(column))[index] ??
  null;

// value(column): what it has in this row, or null.
export const ROWS = [
  {
    id: 'empty',
    words: 'empty',
    watch: 'Does it show something odd, such as "null"?',
    value: ({ kind, rule }) =>
      rule === 'empty' && kind !== 'count' ? '' : null,
  },
  {
    id: 'longest',
    words: 'longest',
    watch: 'Is it cut off, or does it push other things off the screen?',
    value: (column) => {
      if (!WITH_TEXT.includes(column.kind)) return null;
      const most = longestOf(column);
      return column.kind === 'email'
        ? longEmail(most)
        : longText(column.kind, most);
    },
  },
  {
    id: 'shortest',
    words: 'shortest',
    watch: 'Is it refused?',
    value: ({ kind }) => {
      if (!WITH_TEXT.includes(kind)) return null;
      return kind === 'email' ? 'al10@example.com' : 'A';
    },
  },
  {
    id: 'accents',
    words: 'accents',
    watch: 'Do the letters still look right after you save them?',
    value: (column) =>
      fitting(ACCENTS[column.kind], column, isCutFine(/[\u0080-\uFFFF]/)),
  },
  {
    id: 'quotes',
    words: 'quotes and commas',
    watch: 'Does it break a file, a search or a page?',
    value: (column) => fitting(QUOTES[column.kind], column, isCutFine(/['",]/)),
  },
  {
    id: 'alphabet',
    words: 'another alphabet',
    watch: 'Do you see question marks or boxes instead of letters?',
    value: (column) =>
      fitting(ALPHABET[column.kind], column, isCutFine(/[\u0370-\uFFFF]/)),
  },
  {
    id: 'line',
    words: 'line break',
    watch: 'Does one row become two?',
    value: (column) =>
      fitting(
        column.kind === 'text' ? 'One line.\nAnd another one.' : undefined,
        column,
        isCutFine(/\n./),
      ),
  },
  {
    id: 'lowest',
    words: 'lowest',
    watch: 'Is it refused?',
    watchZip: 'Is it refused? Did the zero at the start disappear?',
    value: edge(0),
  },
  {
    id: 'highest',
    words: 'highest',
    watch: 'Is it refused, or too wide to fit?',
    value: edge(1),
  },
  {
    id: 'leap',
    words: 'leap day',
    watch: 'Is it refused, or does it become March 1?',
    value: (column) => {
      if (column.kind !== 'date' && column.kind !== 'time') return null;
      const day = leapDay(column);
      if (day === null) return null;
      return column.kind === 'date'
        ? dateText(day)
        : timeText(day * DAY_SECONDS + DAY_SECONDS / 2);
    },
  },
];

// The awkward rows that these columns have: [{ id, words, watch, values: Map }], with
// the value by the place of the column. A column that is never the same twice has each
// value in the first of these rows only.
export function awkwardOf(columns) {
  const seen = columns.map(({ rule }) =>
    rule === 'unique' ? new Set() : null,
  );
  const isFirst = ([place, text]) => {
    if (text === null) return false;
    const key = text.toLowerCase();
    if (seen[place]?.has(key)) return false;
    seen[place]?.add(key);
    return true;
  };
  return ROWS.map(({ value, watchZip, ...row }) => ({
    ...row,
    ...(watchZip && columns.some(({ kind }) => kind === 'zip')
      ? { watch: watchZip }
      : {}),
    values: new Map(
      columns.map((column, place) => [place, value(column)]).filter(isFirst),
    ),
  })).filter(({ values }) => values.size > 0);
}
