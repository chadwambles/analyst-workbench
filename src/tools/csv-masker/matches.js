// R12a in specs/csv-masker.md: every place where a column that stays shows, or may
// show, what the copy hides. Nothing of it may be saved.
import { STEP } from '../../lib/readCsv.js';
import { shortCode } from '../../lib/shortCode.js';
import { EVERYDAY } from './everyday.js';
import { nameGroups, STARTS } from './names.js';
import {
  isJoined,
  plain,
  placesIn,
  spaced,
  withoutPoint,
  wordsIn,
} from './plain.js';
import {
  addTogether,
  addValue,
  createHidden,
  datesIn,
  endOf,
  isHidden,
  isSure,
  isTail,
  partsOf,
  runsIn,
  showsOne,
  valueOf,
  withoutZeros,
} from './search.js';

// When the same text fits more of these, the first counts.
const KINDS = [
  'whole',
  'birth',
  'common',
  'part',
  'username',
  'last4',
  'tail',
  'number',
  'end',
];
const LEAST = 4;
const LESS_EXACT = new Set(['year', 'tens', 'hundreds', 'thousands']);
const isShortWord = (word) => word.length < LEAST || EVERYDAY.has(word);
const kindOfWord = (word) => (isShortWord(word) ? 'common' : 'part');
const isDigit = (letter) => letter >= '0' && letter <= '9';
// "mokonkwo2" and "25mokonkwo".
const withoutNumber = (word) =>
  isDigit(word.at(-1))
    ? word.replace(/(\p{L})\d+$/u, '$1')
    : isDigit(word[0])
      ? word.replace(/^\d+(?=\p{L})/u, '')
      : word;

const BETWEEN = {
  // "O'Brien" is one word.
  word: /^['\u2019\u02BC`\u00B4]?$/,
  start: /^['\u2019\u02BC`\u00B4\s-]?$/,
  // "m.okonkwo" is one, and "for M Okonkwo" isn't.
  // "so'brien" is Siobhán O'Brien.
  username: /^[._'\u2019-]?$/,
};

// "****6789", "x6789", "ending in 6789", "last 4 of the card: 6789" and "last4".
const ENDING =
  /(?:\bend(?:s|ing)?(?: in| with)?|(?<!\p{L})last[\s_-]?(?:4|four)(?!\d)|\*{2,}|x{2,}|\u2022{2,}|\.{3}|\u2026)[^\d]{0,20}(\d{4})(?!\d)/giu;
// "CARD 6789", "VISA6789", "Card no 6789" and "Visa Debit *6789".
const CARDS =
  'card|carte|karte|tarjeta|visa|mastercard|maestro|discover|amex|debit|credit|mc|cb|digits';
const ON_CARD = new RegExp(
  `(?<!\\p{L})(?:${CARDS})(?:[\\s#:.,*(-]|x|no|nr|number|debit|credit|purchase){0,6}(\\d{4})(?!\\d)`,
  'giu',
);
const BEFORE_CARD = new RegExp(
  `(?<![\\p{L}\\d])(\\d{4})\\s(?:${CARDS})(?!\\p{L})`,
  'giu',
);
// "x6789" and "*6789".
const MARKED = /(?<![\p{L}\d*])[x*](\d{4})(?!\d)/giu;
const TAGGED =
  /(?<![^\s<>()[\]:;,"'/=?&])([^\s<>()[\]:;,"'/=?&+@%]+)(?:\+|%2b)[^\s<>()[\]:;,"'/=?&@%]*(?:@|%40)([^\s<>()[\]:;,"'/=?&@%]+)/gi;
// "6789", "****6789", "x6789" and "ending in 6789". "LAMP-0412" is a product.
const FOUR =
  /^[\s('"\u2019[]*(?:(?:[*x\u2022#]+|\.{3}|\u2026)[\s-]*|(?:end(?:s|ing)?(?: in| with)?|last[\s_-]?(?:4|four)|ssn|acct|account)[\s:#]*)?\d{4}[\s)'"\u201d\]]*$/iu;
// "1117 (Discover)" and "8210 / Visa".
const WITH_CARD = new RegExp(
  `^(?=.*(?<!\\p{L})(?:${CARDS})(?!\\p{L}))\\D{0,20}\\d{4}\\D{0,20}$`,
  'iu',
);
const UP_TO_FOUR =
  /^(?:\D{0,20}(\d{4})\D{0,20}|[\s*x\u2022#.\u2026([-]*(\d{1,3})[\s.)\]]*)$/iu;

// Whether at least half of the filled cells are 4 digits.
export function hasFourDigits(texts) {
  const filled = texts.filter((text) => text.trim() !== '');
  return (
    filled.length > 0 &&
    filled
      .map(withoutPoint)
      .filter((text) => FOUR.test(text) || WITH_CARD.test(text)).length >=
      filled.length / 2
  );
}

const joinedBy = (pattern, places, text, from, to) => {
  for (let at = from; at < to; at += 1) {
    const between = text.slice(places[at].to, places[at + 1].from);
    if (!pattern.test(between)) return false;
  }
  return true;
};

// Whether two words are digits of one longer number, such as "305 555". One digit
// is more often a room or a count.
const isAfterDigits = (one, next, text) =>
  one !== undefined &&
  next !== undefined &&
  /\d\d$/.test(one.word) &&
  /^\d/.test(next.word) &&
  /^[\s().\-/\u2010-\u2013]{0,3}$/.test(text.slice(one.to, next.from));

const WRITTEN_DAY = /^\d{1,4}([-/.])\d{1,2}\1\d{1,4}$/;
const DIGITS = /^\d{5,}$/;
// A number that is stuck to letters: id123456789, 123456789x.
function numberIn(key) {
  const digits = key.replace(/^\p{L}+/u, '').replace(/\p{L}+$/u, '');
  return digits !== key && DIGITS.test(digits) ? digits : null;
}

function valueOfNumber(digits, { keys, ends }) {
  return keys.get(withoutZeros(digits)) ?? ends.get(endOf(digits));
}

// All that a text shows: [{ kind, key, value, from, to }], without what is inside a
// longer one. isFour: the column has mostly 4-digit values.
export function findIn(text, hidden, isFour = false) {
  const places = placesIn(text);
  const found = [];
  const add = (kind, key, from, to, value = '') =>
    found.push({ kind, key, value, from, to });
  const { keys, ends, words, usernames, joined, dates, lasts } = hidden;
  // "2027-05-03" has the same digits as "+45 20 27 05 03". Without its country code
  // is asked about, further down.
  const isDayOfTail = (own, key) =>
    WRITTEN_DAY.test(own) && hidden.tails.has(key);

  const search = (some) => {
    const all = some.map(({ word }) => word);
    const hasDigit = all.map((word) => /\d/.test(word));
    for (const { key, own, from, to } of runsIn(all, hidden)) {
      const at = [some[from].from, some[to].to];
      const value = keys.get(own) ?? ends.get(endOf(key));
      if (value === 'word') add(kindOfWord(own), own, ...at);
      else if (value !== undefined && !isDayOfTail(text.slice(...at), key)) {
        // "212-555-0142" is a phone number, whatever the hidden column looks like.
        const seen = isSure(value) ? value : valueOf(text.slice(...at), value);
        add('whole', keys.has(own) ? own : endOf(key), ...at, seen);
      }
      if (joined.has(key)) add(kindOfWord(key), key, ...at);
      const isOne = from === to;
      const real = isOne ? some[from].word : key;
      if (
        words.has(real) &&
        joinedBy(
          STARTS.has(some[from].word) ? BETWEEN.start : BETWEEN.word,
          some,
          text,
          from,
          to,
        ) &&
        !isJoined(real)
      ) {
        add(kindOfWord(real), real, ...at);
      }
      if (!isOne && hidden.oneWord.has(real)) add('part', real, ...at);
      const name = withoutNumber(real);
      // "okonkwo_4823917" has a whole ID in it, which is no part of a username.
      const number = name === real ? '' : real.replace(name, '');
      const isOther =
        valueOfNumber(number, hidden) !== undefined ||
        (dates.size > 0 && datesIn(number).some((date) => dates.has(date)));
      if (
        !isOther &&
        (usernames.has(name) ||
          usernames.has(real) ||
          (name !== real &&
            name.length >= LEAST &&
            (words.has(name) || keys.get(name) === 'name'))) &&
        joinedBy(BETWEEN.username, some, text, from, to)
      ) {
        add('username', real, ...at);
      }
      if (
        isTail(key, hidden) &&
        !isAfterDigits(some[from - 1], some[from], text) &&
        !isAfterDigits(some[to], some[to + 1], text)
      ) {
        add('tail', key, ...at);
      }
      if (hidden.numberEnds.has(key)) add('end', key, ...at);
      const isStuck = hasDigit[from] && hasDigit[to];
      const digits = isStuck ? numberIn(key) : null;
      const one = digits && valueOfNumber(digits, hidden);
      if (one !== null && one !== undefined && one !== 'word') {
        add('number', withoutZeros(digits), ...at, one);
      } else if (digits && hidden.numberEnds.has(digits)) {
        add('end', digits, ...at);
      }
    }
  };
  search(places);
  const long = places.filter(({ word }) => !/^[a-z]$/.test(word));
  if (long.length > 1 && long.length < places.length) search(long);

  // "mary.okonkwo+shop@example.com" is the mailbox of mary.okonkwo@example.com.
  // In a link, "%2B" is a "+" and "%40" is an "@".
  const tagged = /\+|%2b/i.test(text) ? text.matchAll(TAGGED) : [];
  for (const { 0: all, 1: front, 2: back, index } of tagged) {
    const key = withoutZeros(partsOf(`${front}@${back}`).join(''));
    if (keys.get(key) === 'email') {
      add('whole', key, index, index + all.length, 'email');
    }
  }

  // ab123456789cd12
  for (const { word, from, to } of places) {
    if (!/\p{L}/u.test(word)) continue;
    for (const [digits] of word.matchAll(/\d{5,}/g)) {
      const value = valueOfNumber(digits, hidden);
      if (value !== undefined && value !== 'word') {
        add('number', withoutZeros(digits), from, to, value);
      }
    }
  }

  if (dates.size > 0) {
    const shown = new Set(datesIn(text).filter((date) => dates.has(date)));
    for (const date of shown) {
      const [from, to] = placeOfDate(text, date);
      // "160889" can be a coincidence, and "16 Aug 1989" not.
      const written = wordsIn(text.slice(from, to)).join(' ');
      add('birth', `${date} ${written}`, from, to);
    }
  }
  if (lasts.size > 0) {
    const [, all, some] =
      (isFour && plain(withoutPoint(text)).match(UP_TO_FOUR)) || [];
    const small = all ?? some;
    const four = small?.padStart(LEAST, '0');
    if (four && lasts.has(four)) {
      const [from, to] = placeOfEnd(withoutPoint(text));
      add('last4', four, from, to);
    }
    for (const one of [ENDING, ON_CARD, BEFORE_CARD, MARKED].flatMap((some) => [
      ...text.matchAll(some),
    ])) {
      const start = one.index + one[0].indexOf(one[1]);
      if (lasts.has(one[1])) add('last4', one[1], start, start + LEAST);
    }
  }
  const cell = withoutPoint(text).trim();
  // "jwu", "wei97" and "bo91". In a text these are in too many other words.
  if (places.length === 1 && cell !== '') {
    const [{ word, from, to }] = places;
    const name = withoutNumber(word);
    if (
      hidden.shortNames.has(name) ||
      (name !== word && name.length < LEAST && words.has(name))
    ) {
      add('username', word, from, to);
    }
  }
  if (isFour && hidden.shorts.has(cell)) {
    const from = text.indexOf(cell);
    add('last4', cell, from, from + cell.length);
  }
  // Nothing that is there as a whole value may be lost. The same words give the same.
  if (
    places.map(({ word }) => word).join(' ') !== wordsIn(text).join(' ') &&
    !found.some(({ kind }) => kind !== 'last4' && kind !== 'username') &&
    showsOne(text, hidden)
  ) {
    add('whole', plain(text).trim(), 0, text.length);
  }
  return longestOf(found);
}

// Of the last digits, without the words and marks around them.
function placeOfEnd(text) {
  const { from, to } = placesIn(text).findLast(({ word }) => /\d/.test(word));
  const at = text.slice(from, to).search(/\d+$/);
  return [from + Math.max(0, at), to];
}

function placeOfDate(text, date) {
  const pieces = placesIn(text);
  // The shortest run of words that still has the date in it.
  for (let size = 1; size <= Math.min(pieces.length, 6); size += 1) {
    for (let at = 0; at + size <= pieces.length; at += 1) {
      const [from, to] = [pieces[at].from, pieces[at + size - 1].to];
      if (datesIn(text.slice(from, to)).includes(date)) {
        return [from, to];
      }
    }
  }
  return [0, text.length];
}

const rankOf = ({ kind }) => KINDS.indexOf(kind);
function longestOf(found) {
  const sorted = found.toSorted(
    (a, b) =>
      // One that can't be called a coincidence is never lost in one that can.
      Number(isSure(b.value)) - Number(isSure(a.value)) ||
      b.to - b.from - (a.to - a.from) ||
      rankOf(a) - rankOf(b) ||
      a.from - b.from,
  );
  const kept = [];
  for (const one of sorted) {
    if (kept.every((other) => one.to <= other.from || one.from >= other.to)) {
      kept.push(one);
    }
  }
  return kept.sort((a, b) => a.from - b.from);
}

const MOST_AROUND = 120;
const DOTS = '...';
// The text around a match, with at most 120 characters.
export function aroundIn(text, from, to) {
  const letters = text.replace(/\s/g, ' ');
  if (letters.length <= MOST_AROUND) return letters.trim();
  const room = MOST_AROUND - 2 * DOTS.length;
  const before = Math.max(0, Math.floor((room - (to - from)) / 2));
  const start = Math.max(0, Math.min(from - before, letters.length - room));
  const end = Math.min(letters.length, start + room);
  // Never half of an emoji.
  const cut = letters.slice(start, end).replace(/^[\uDC00-\uDFFF]/, '');
  const whole = cut.replace(/[\uD800-\uDBFF]$/, '');
  return `${start > 0 ? DOTS : ''}${whole.trim()}${end < letters.length ? DOTS : ''}`;
}

// "(212) 555-0188" with its first bracket.
function textOf(text, { from, to }) {
  const own = text.slice(from, to).trim();
  const isOpen = own.includes(')') && !own.includes('(');
  return isOpen && text[from - 1] === '(' ? `(${own}` : own;
}

const isInName = (kind) => ['common', 'part', 'username'].includes(kind);
const isInHeading = (kind) => isInName(kind) || kind === 'last4';
const inNames = (text, hidden) =>
  findIn(text, hidden).filter(({ kind }) => isInHeading(kind));
const keyOf = ({ kind, key }) => `${kind} ${key}`;

// Adds what is only known with the other columns of the row.
function* withNames(hidden, groups, rows) {
  let work = 0;
  for (const cells of rows) {
    work += groups.length;
    if (work >= STEP) {
      work = 0;
      yield;
    }
    for (const group of groups) {
      addTogether(
        hidden,
        group.map(({ place }) => cells[place]),
      );
    }
  }
}
const groupsIn = (columns) =>
  nameGroups(
    columns.map((column) => ({ ...column, isHidden: isHidden(column) })),
  );
export const addGroups = (hidden, columns, rows) =>
  withNames(hidden, groupsIn(columns), rows);

// The matches, a bit at a time. columns: all, with place, use and found.
// textsOf(column): what the copy shows of it, row by row. numbers: of the rows.
export function* matchesIn({ columns, rows, numbers, hidden, textsOf }) {
  const groups = groupsIn(columns);
  // What the row itself hides.
  let last = -1;
  let own = null;
  const hiddenOf = (index) => {
    if (index !== last) {
      last = index;
      own = createHidden();
      work += columns.length;
      for (const column of columns.filter(isHidden)) {
        addValue(own, rows[index][column.place], column);
      }
      for (const group of groups) {
        addTogether(
          own,
          group.map(({ place }) => rows[index][place]),
        );
      }
    }
    return own;
  };
  const matches = [];
  let work = 0;
  for (const column of columns.filter(({ use }) => use !== 'remove')) {
    const all = new Map();
    const keep = (one, text) => {
      const id = keyOf(one);
      if (!all.has(id)) {
        all.set(id, {
          column: column.name,
          kind: one.kind,
          key: one.key,
          value: one.value,
          text: textOf(text, one),
          around: aroundIn(text, one.from, one.to),
          rows: [],
          sameRows: [],
          inHeading: false,
          canAnswer: !isSure(one.value),
        });
      }
      const match = all.get(id);
      // The same number can be written as a phone number in one row, and not in another.
      if (match.canAnswer && isSure(one.value)) {
        Object.assign(match, {
          value: one.value,
          text: textOf(text, one),
          around: aroundIn(text, one.from, one.to),
          canAnswer: false,
        });
      }
      return match;
    };
    // "okonkwoScore" is also two words.
    const headings = [column.name, spaced(column.name)];
    for (const heading of new Set(headings)) {
      for (const one of inNames(heading, hidden)) {
        keep(one, heading).inHeading = true;
      }
    }
    if (column.use !== 'mask') {
      const texts = textsOf(column);
      // A year or a rounded amount has 4 digits by chance.
      const canEnd = !LESS_EXACT.has(column.use);
      const isFour = canEnd && hasFourDigits(texts);
      const known = new Map();
      for (const [index, text] of texts.entries()) {
        work += Math.max(1, text.length / 10);
        if (work >= STEP / 5) {
          work = 0;
          yield;
        }
        if (!known.has(text)) {
          // A column can hold a different text in every row.
          if (known.size > 20000) known.clear();
          known.set(text, findIn(text, hidden, isFour));
        }
        const found = known
          .get(text)
          .filter(({ kind }) => canEnd || kind !== 'last4');
        if (found.length === 0) continue;
        // By its place: a row can hide only a part of what is found.
        const inRow = findIn(text, hiddenOf(index), isFour);
        for (const one of found) {
          const match = keep(one, text);
          const number = numbers[index];
          if (match.rows.at(-1) !== number) {
            match.rows.push(number);
            if (inRow.some(({ from, to }) => from < one.to && one.from < to)) {
              match.sameRows.push(number);
            }
          }
        }
      }
    }
    const sorted = [...all.values()].sort(
      (a, b) =>
        Number(b.sameRows.length > 0) - Number(a.sameRows.length > 0) ||
        (a.rows[0] ?? 0) - (b.rows[0] ?? 0),
    );
    // One by one, because there can be more than a browser takes at once.
    for (const { key, ...match } of sorted) {
      work += 1 + match.rows.length / 50;
      if (work >= STEP / 5) {
        work = 0;
        yield;
      }
      const id = shortCode([
        match.kind,
        match.value,
        key,
        match.column,
        match.inHeading,
        match.rows,
        match.sameRows,
      ]);
      matches.push({ id, ...match });
    }
  }
  return matches;
}

// How many rows of each column have a match that isn't answered, by its name.
export function openRows(matches, answers = new Set()) {
  const rows = new Map();
  for (const { id, column, rows: own, inHeading, canAnswer } of matches) {
    if (canAnswer && answers.has(id)) continue;
    if (!rows.has(column)) rows.set(column, new Set());
    const all = rows.get(column);
    own.forEach((row) => all.add(row));
    if (inHeading) all.add('heading');
  }
  return new Map([...rows].map(([name, all]) => [name, all.size]));
}

// Whether a whole hidden value is in a heading. One word of a name isn't one.
export const hasWhole = (heading, hidden) =>
  [heading, spaced(heading)].some((text) =>
    findIn(text, hidden).some(({ kind }) => !isInHeading(kind)),
  );

// The first thing that a title, a reason or a made-up name may not have in it, or ''.
// hasCommon: also a short or common word.
export function wordIn(text, hidden, hasCommon = false) {
  const one = findIn(text, hidden).find(
    ({ kind }) => hasCommon || kind !== 'common',
  );
  return one ? text.slice(one.from, one.to).trim() : '';
}
