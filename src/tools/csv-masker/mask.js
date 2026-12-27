// R11 and R12 in specs/csv-masker.md: the masked copy, and what it still gives away.
import { cutText } from '../../lib/cutText.js';
import { STEP } from '../../lib/readCsv.js';
import { isFilled } from '../../lib/sheet/work.js';
import { shortCode } from '../../lib/shortCode.js';
import { typedNumber } from '../../lib/typedNumber.js';
import { inQuotes } from '../../lib/words.js';
import { valuesOf, withFound } from './file.js';
import { lessExact } from './lessExact.js';
import { isTyped, kindOf } from './look.js';
import { addGroups, hasWhole, matchesIn, openRows, wordIn } from './matches.js';
import { spaced } from './plain.js';
import { hiddenIn, showsOne } from './search.js';
import { isLessExact } from './sheet.js';

export const HIDDEN = '(hidden)';

const WORDS = {
  name: 'Person',
  email: 'Email',
  phone: 'Phone',
  address: 'Address',
  id: 'ID',
  card: 'Card',
  birth: 'Date',
  text: 'Text',
};
// The word in front of the number of a made-up value.
export const wordOf = ({ word, found, name }) =>
  word.trim() || WORDS[found] || cutText(name.trim(), 40).trim();

// Without letters that nobody can see.
const plain = (text) =>
  text
    .normalize('NFC')
    .replace(/\p{Cf}/gu, '')
    .toLowerCase();
const sameKey = (text) => plain(text).trim().replace(/\s+/g, ' ');

// Gives made-up values. They only depend on which one comes first, never on what the
// real one is.
function createMasks() {
  const byWord = new Map();
  const links = [];
  return {
    links,
    mask(word, value) {
      if (!isFilled(value)) return '';
      const group = sameKey(word);
      if (!byWord.has(group)) byWord.set(group, new Map());
      const known = byWord.get(group);
      const key = sameKey(value);
      if (!known.has(key)) {
        const madeUp = `${word} ${known.size + 1}`;
        known.set(key, madeUp);
        links.push({ madeUp, real: value.trim() });
      }
      return known.get(key);
    },
  };
}

// Whether the note can name a column that is removed.
export const hidesNothingIn = (heading, hiddenValues) =>
  [heading, spaced(heading)].every(
    (text) =>
      !showsOne(text, hiddenValues) && wordIn(text, hiddenValues, true) === '',
  );

// The title and the reasons go into the note, and can be typed after the check. Says
// which one has something of a hidden value in it, or ''. Only for the page.
export function noteProblem({ title, columns, whyUnique }, hiddenValues) {
  const isPart = 'That is something you hide, or part of it.';
  const inTitle = wordIn(title, hiddenValues);
  if (inTitle) {
    return `The name of this plan has ${inQuotes(inTitle)} in it. ${isPart} Give the plan another name.`;
  }
  const reasons = [
    ...columns
      .filter(({ use }) => use !== 'mask' && use !== 'remove')
      .map(({ name, why }) => [`The reason for ${inQuotes(name)}`, why]),
    ['The reason for the rows that stand out', whyUnique],
  ];
  for (const [which, why] of reasons) {
    const word = wordIn(why, hiddenValues);
    if (word) {
      return `${which} has ${inQuotes(word)} in it. ${isPart} Write it without that word.`;
    }
  }
  return '';
}

const onlyOnce = (texts) => {
  const times = new Map();
  for (const text of texts) times.set(text, (times.get(text) ?? 0) + 1);
  return texts.filter((text) => times.get(text) === 1).length;
};

export const CHOOSE_FIRST = 'Choose what to do with every column first.';

// Makes the copy a bit at a time. Yields now and then, and returns { problem } or
// { headings, rows, links, found, check, matches }. Nothing of it may be saved but the
// counts. numbers: the row numbers that a spreadsheet shows.
export function* maskInSteps(
  plan,
  { names, rows, numbers = rows.map((_, index) => index + 2) },
) {
  const table = { names, rows };
  const byName = new Map(plan.columns.map((own) => [own.name.trim(), own]));
  const unknown = names.find((name) => !byName.has(name));
  if (unknown !== undefined) {
    return {
      problem: `${inQuotes(unknown)} is in the file and not in this plan. Open the file again to add it.`,
    };
  }
  if (plan.columns.some(({ use }) => use === '')) {
    return { problem: CHOOSE_FIRST };
  }
  const found = {};
  const all = [];
  for (const [place, name] of names.entries()) {
    yield;
    const column = byName.get(name);
    // Looked at again, for a column that was deleted and typed in once more.
    const values = valuesOf(table, place);
    found[name] = column.found || kindOf(name, values);
    const typed =
      ['email', 'phone', 'id'].includes(found[name]) && isTyped(name, values);
    all.push({ ...column, name, place, found: found[name], typed });
  }
  const columns = all.filter(({ use }) => use !== 'remove');
  if (columns.length === 0) {
    return { problem: 'Every column is removed, so there is nothing to copy.' };
  }

  const masks = createMasks();
  const unread = {};
  const readable = new Map();
  for (const { name, place, use } of columns.filter((own) =>
    isLessExact(own.use),
  )) {
    yield;
    const texts = lessExact(use, valuesOf(table, place));
    unread[name] = texts.filter((text) => text === null).length;
    readable.set(
      name,
      texts.map((text) => text ?? HIDDEN),
    );
  }

  const hiddenValues = yield* hiddenIn(
    all,
    ({ place }) => valuesOf(table, place),
    (text, { name }) => sameKey(text) === sameKey(name),
  );
  yield* addGroups(hiddenValues, all, rows);
  // Headings and made-up names go into the copy.
  for (const { name, word, use } of columns) {
    if (hasWhole(name, hiddenValues)) {
      return {
        problem: `The heading ${inQuotes(name)} has a value in it that you hide. Remove that column, or change its heading in the file and open it again.`,
      };
    }
    if (use === 'mask' && !hidesNothingIn(word, hiddenValues)) {
      return {
        problem: `The made-up name for ${inQuotes(name)} is also a value that you hide. Choose another word.`,
      };
    }
  }
  // Also those that are less exact: "Ann" is the start of "Anna", and 45120 stays the
  // same when it is rounded down to 10s.
  const shown = columns.filter(({ use }) => use !== 'mask');
  const mixes = [];
  const copy = [];
  let work = 0;
  for (const [index, cells] of rows.entries()) {
    work += columns.length;
    if (work >= STEP) {
      work = 0;
      yield;
    }
    const cellOf = (column) => {
      const value = cells[column.place];
      if (column.use === 'keep') return value;
      if (column.use === 'mask') return masks.mask(wordOf(column), value);
      return readable.get(column.name)[index];
    };
    const row = new Map(columns.map((column) => [column.name, cellOf(column)]));
    copy.push([...row.values()]);
    mixes.push(JSON.stringify(shown.map(({ name }) => row.get(name))));
  }

  const placeOf = new Map(columns.map(({ name }, place) => [name, place]));
  // In the order of the plan, which can be another one than in the file.
  const order = [...byName.keys()];
  const inPlan = all.toSorted(
    (a, b) => order.indexOf(a.name) - order.indexOf(b.name),
  );
  const matches = yield* matchesIn({
    columns: inPlan,
    rows,
    numbers,
    hidden: hiddenValues,
    textsOf: ({ name }) => copy.map((cells) => cells[placeOf.get(name)]),
  });
  // Of a column that is less exact there is only a count when it isn't 0.
  const hidden = Object.fromEntries([
    ...shown.filter(({ use }) => use === 'keep').map(({ name }) => [name, 0]),
    ...openRows(matches),
  ]);

  const alone = {};
  for (const { name } of shown) {
    yield;
    const place = columns.findIndex((column) => column.name === name);
    alone[name] = onlyOnce(copy.map((cells) => cells[place]));
  }
  return {
    headings: columns.map(({ name }) => name),
    rows: copy,
    links: masks.links,
    found,
    hiddenValues,
    matches,
    check: {
      unique: shown.length === 0 ? 0 : onlyOnce(mixes),
      alone,
      hidden,
      unread,
      notInFile: [...byName.keys()].filter((name) => !names.includes(name)),
    },
  };
}

// Text of a visitor, so an imported one can be anything. null: no number.
export const numberOf = (text) =>
  typedNumber(text, { min: 0, max: 999_999_999 });

const codeOf = ({ unique, columns }) =>
  shortCode([
    unique,
    columns
      .map(({ name, use, word, found, alone, hidden, unread }) =>
        JSON.stringify([
          name.trim(),
          use,
          word.trim(),
          found,
          alone,
          hidden,
          unread,
        ]),
      )
      .sort(),
  ]);
export const withCode = (plan) =>
  plan.settings === '' && numberOf(plan.unique) !== null
    ? { ...plan, settings: codeOf(plan) }
    : plan;

export const isOutOfDate = (plan) =>
  numberOf(plan.unique) === null ||
  (plan.settings !== '' && plan.settings !== codeOf(plan));

// What the check depends on, apart from the file.
export const choicesOf = ({ columns }) =>
  JSON.stringify(
    columns.map(({ name, use, word }) => [name.trim(), use, word.trim()]),
  );

// answers: the ids of the matches that were called a coincidence. They are never saved.
export function withCheck(plan, { found, check, matches = [] }, answers) {
  const open = answers ? openRows(matches, answers) : null;
  const countIn = (counts, name) =>
    Object.hasOwn(counts, name) ? String(counts[name]) : '';
  return withCode({
    ...plan,
    unique: String(check.unique),
    settings: '',
    columns: plan.columns.map((column) => {
      const name = column.name.trim();
      return {
        ...withFound(column, found?.[name] ?? column.found),
        alone: countIn(check.alone, name),
        hidden:
          open && countIn(check.hidden, name) !== ''
            ? String(open.get(name) ?? 0)
            : countIn(check.hidden, name),
        unread: countIn(check.unread, name),
      };
    }),
  });
}
