// Cuts a question into parts that each mean one thing, such as "how many", "orders"
// or "since March". Rules R13 and R15 in specs/sql-translator.md.
import { arranged } from './forms.js';
import { phraseOf } from './links.js';
import { timeAt, UNITS } from './time.js';
import { distance, nearest, stem, tokensOf } from './tokens.js';

// The words that change nothing in the answer. The guide shows them.
export const NOT_NEEDED =
  'please show send give get find see display tell me us i we you want need would like could can the a an hi hello hey thanks thank what which who are is was were be been do did does our my your all any every there here list know ever also pull dollars dollar euros euro pounds usd eur'.split(
    ' ',
  );
// Words that only tie the others together.
export const GLUE =
  'in on at from of for with that who whose where have has had having to it they them those these their its belong belongs belonging live lives living based located come comes came go going used use using took take happen happened happening sold sell sells bought buy buys made making placed got gets as so then under yet been something anything by one ones kind charged charge earned earn worked works working done within appear appears appearing stay stays staying teach teaches teaching taught through via went'.split(
    ' ',
  );

const list = (kind, words, more) =>
  words.split(',').map((phrase) => [phrase.trim(), { kind, ...more }]);
const cmp = (op, words) => list('cmp', words, { op });

const PHRASES = new Map([
  // The later ones count, so these are first.
  ...list('noise', NOT_NEEDED.join(',')),
  ...list('glue', GLUE.join(',')),
  ...list(
    'glue',
    'at all, took place, take place, takes place, taken place, run by, caused by, performed by, carried out by, handled by, in them',
  ),
  ...list(
    'count',
    'how many, number of, count of, count, total number of, quantity of',
  ),
  ...list('howmuch', 'how much'),
  ...list('fn', 'total, sum of, sum, total of', { fn: 'sum' }),
  ...list('fn', 'average, mean, average of', { fn: 'avg' }),
  ...list(
    'sup',
    'highest, maximum, largest, biggest, greatest, maximum of, longest',
    { fn: 'max', dir: 'desc' },
  ),
  ...list('sup', 'lowest, minimum, smallest, minimum of, shortest', {
    fn: 'min',
    dir: 'asc',
  }),
  ...list('most', 'most, the most', { dir: 'desc' }),
  ...list('most', 'fewest, least', { dir: 'asc' }),
  ...list('best', 'top, best, leading', { dir: 'desc' }),
  ...list('best', 'worst, bottom', { dir: 'asc' }),
  ...list(
    'recent',
    'newest, latest, most recent, most recently, the most recent, the most recently',
    {
      dir: 'desc',
    },
  ),
  ...list('recent', 'oldest, earliest, least recent, least recently', {
    dir: 'asc',
  }),
  ...list('dear', 'most expensive, the most expensive, priciest', {
    dir: 'desc',
    of: /\b(?:price|cost)\b/,
  }),
  ...list('dear', 'cheapest, least expensive, the least expensive', {
    dir: 'asc',
    of: /\b(?:price|cost)\b/,
  }),
  ...list('dear', 'heaviest', { dir: 'desc', of: /\bweight\b/ }),
  ...list('dear', 'lightest', { dir: 'asc', of: /\bweight\b/ }),
  ...list('dear', 'tallest', { dir: 'desc', of: /\bheight\b/ }),

  ...list('dear', 'youngest', { dir: 'desc', of: /\b(?:born|birth)\b/ }),
  ...cmp(
    '>',
    'over, above, more than, greater than, higher than, bigger than, larger than, longer than, exceeding, exceeds, >',
  ),
  ...cmp(
    '<',
    'under, below, less than, fewer than, lower than, smaller than, shorter than, <',
  ),
  ...cmp(
    '>=',
    'at least, no less than, not less than, no fewer than, not fewer than, minimum of, >=',
  ),
  ...cmp('<=', 'at most, no more than, not more than, up to, maximum of, <='),
  ...cmp('=', 'exactly, equal to, equals, ='),
  ...list('times', 'more than once', { op: '>', a: 1 }),
  ...list('times', 'at least twice', { op: '>=', a: 2 }),
  ...list('times', 'more than twice', { op: '>', a: 2 }),
  ...list('times', 'only once, just once, exactly once', { op: '=', a: 1 }),
  ...list('times', 'exactly twice', { op: '=', a: 2 }),
  ...list('times', 'at least once', { op: '>=', a: 1 }),
  ...list('times', 'twice or more', { op: '>=', a: 2 }),
  ...list(
    'neg',
    'not, no, without, never, excluding, except, except for, other than, besides, apart from, outside, outside of, but not, neither, anything but, leaving out, not counting, not including, nobody, no one, not a single, not one, no single, not any',
  ),
  ...list(
    'neg',
    'leave out, ignore, ignoring, skip, skipping, without counting, excl',
    { says: 'excluding' },
  ),
  ...list('leave', 'leave, leaving'),
  ...list(
    'excluded',
    'excluded, not included, not counted, do not count, does not count, left out',
  ),
  ...list('only', 'nothing but, exclusively, solely'),
  ...list(
    'else',
    'nowhere else, nothing else, nobody else, no one else, no other',
  ),
  ...list('only', 'only, just'),
  ...list('distinct', 'different, unique, distinct'),
  ...list(
    'per',
    'per, each, for each, for every, in each, in every, by each, broken down by, grouped by, group by, split by, of each, from each, to each, on each, on every, at every, from every, to every, at each',
  ),
  ...list('by', 'by'),
  ...list(
    'order',
    'sorted by, ordered by, order by, sort by, sorted, sort, in order of, ranked by, sort them by, arranged by',
  ),
  ...list(
    'dir',
    'a to z, a-z, ascending, low to high, least to most, lowest to highest, smallest to biggest, smallest to largest, least first, fewest first, lowest first, smallest first, oldest first, earliest first, cheapest first, asc',
    { dir: 'asc' },
  ),
  ...list(
    'dir',
    'z to a, z-a, descending, high to low, most to least, highest to lowest, biggest to smallest, largest to smallest, most first, highest first, biggest first, largest first, newest first, latest first, most recent first, desc',
    { dir: 'desc' },
  ),
  ...list('first', 'first'),
  ...list('alphabet', 'alphabetically, in alphabetical order, alphabetical'),
  ...list('empty', 'empty, blank, missing, null'),
  ...list('filled', 'not empty, filled in, not blank, not missing, not null'),
  ...list(
    'skip',
    'skip the empty ones, skip empty ones, without the empty ones, without empty ones, skip blanks, skip the blanks, ignore the empty ones, no empty ones, leave out the empty ones, not the empty ones',
  ),
  ...list(
    'like',
    'contains, contain, containing, with the word, with the words, mentions, mentioning, that mention',
    { how: 'in' },
  ),
  ...list('like', 'starts with, start with, starting with, beginning with', {
    how: 'start',
  }),
  ...list('like', 'ends with, end with, ending with, ending in, ends in', {
    how: 'end',
  }),
  ...list('and', 'and, ","'),
  ...list('or', 'or, nor'),
  ...list('and', 'but'),
  ...list(
    'intotal',
    'in total, altogether, combined, all together, overall, summed up, summed, added up',
  ),
  ...list('including', 'including, incl, even'),
  ...list('still', 'still'),
  ...list(
    'zero',
    '0 if none, zero if none, 0 if it has none, 0 if they have none, 0 if there are none, 0 when there are none, zero if there are none',
  ),
  ...list(
    'cant',
    'percent, %, percentage, percentages, share, shares, ratio, proportion',
    { why: 'share' },
  ),
  ...list(
    'cant',
    'cumulative, running, running total, moving average, rolling',
    { why: 'running' },
  ),
  ...list('sofar', 'so far, to date, up to now, until now'),
  ...list(
    'cant',
    'compared, compare, comparison, versus, vs, growth, grew, trend, difference, increase, increased, decrease, decreased, than last, year over year, month over month, change from',
    { why: 'compare' },
  ),
  ...list('cant', 'rank, ranking, median, percentile, second, third, nth', {
    why: 'rank',
  }),
  ...list(
    'write',
    'delete, remove, add, insert, update, set, change, make, create, drop, rename, mark, truncate, edit, cancel, move, assign, replace, fix, reset',
  ),
  ...['daily', 'weekly', 'monthly', 'quarterly', 'yearly'].map(
    (word, index) => [word, { kind: 'each', unit: UNITS[index] }],
  ),
]);
PHRASES.set(',', { kind: 'and', isComma: true });
const LONGEST = 5;
const WEAK = ['noise', 'glue'];
const KNOWN = new Set([...PHRASES.keys()].flatMap((one) => one.split(' ')));
// "Once" is nearly "one", and a word that isn't known never becomes one that is left out.
const SAID = [
  ...new Set(
    [...PHRASES]
      .filter(([, { kind }]) => !WEAK.includes(kind))
      .flatMap(([phrase]) => phrase.split(' ')),
  ),
].filter((word) => !WEAK.includes(PHRASES.get(word)?.kind));
const MORE = {
  more: '>=',
  higher: '>=',
  above: '>=',
  over: '>=',
  up: '>=',
  greater: '>=',
  less: '<=',
  fewer: '<=',
  lower: '<=',
  below: '<=',
  under: '<=',
};

// The words of the tables, columns and values, for typing mistakes.
const wordsIn = (find, isIt = () => true) =>
  new Set(
    [...find.entries()]
      .filter(([, meanings]) => meanings.some(isIt))
      .flatMap(([phrase]) => phrase.split(' ')),
  );

// Returns { chunks, problems }. A chunk is { kind, from, to, text, at }, where from and
// to are its tokens, with more for its kind. problems: [{ words, twoWords }].
export function chunksOf(question, { find }, { today, answers = [] }) {
  const own = wordsIn(find);
  // "Unpaid" is "not paid", where "paid" is a column with yes and no.
  const unpaid = (token) => {
    const rest = /^un(\p{L}{3,})$/u.exec(token.word)?.[1];
    const isIt =
      rest &&
      !own.has(token.word) &&
      find.get(rest)?.every(({ column }) => column?.type === 'yesno');
    return isIt
      ? [
          { ...token, word: 'not', stem: 'not' },
          { ...token, word: rest, stem: stem(rest), isSame: true },
        ]
      : [token];
  };
  const names = wordsIn(find, ({ kind }) => kind !== 'value');
  const problems = [];
  // What was chosen for a word with two readings.
  const chosen = ({ text }) =>
    answers.find((one) => one.words.toLowerCase() === text.toLowerCase())
      ?.means;
  const doubt = (token, twoWords) => {
    const means = chosen(token);
    if (twoWords.includes(means)) {
      return { ...token, word: means, stem: stem(means), wrote: means };
    }
    problems.push({ words: token.text, twoWords });
    return token;
  };
  const tokens = tokensOf(question)
    .flatMap(unpaid)
    .map((token) => {
      const { word, number, isDate, isQuoted, isName } = token;
      const isKnown =
        number !== undefined ||
        isDate ||
        isQuoted ||
        KNOWN.has(word) ||
        own.has(token.stem) ||
        own.has(word) ||
        phraseOf(token.text)
          .split(' ')
          .every((one) => own.has(one)) ||
        !/^[\p{L}]/u.test(word) ||
        timeAt([{ ...token, word }], 0, today) ||
        UNITS.includes(token.stem) ||
        TIMES.has(word) ||
        Object.hasOwn(MORE, word);
      if (isKnown) {
        // "Cardia" is a value here, and may be short for another one.
        const all = find.get(token.stem) ?? [];
        const longer = [...own].filter(
          (one) =>
            one.length > word.length + 2 && one.startsWith(word.slice(0, 5)),
        );
        const isValue =
          all.length > 0 && all.every(({ kind }) => kind === 'value');
        if (isValue && word.length > 4 && !isQuoted && longer.length > 0) {
          return doubt(token, [word, ...longer]);
        }
        return token;
      }
      // "Cust" and "custs" are short for "customers", and no mistake for "costs".
      const long = [...own].filter(
        (one) => word.length > 3 && !isName && one.startsWith(token.stem),
      );
      if (long.length === 1 && names.has(long[0])) {
        return { ...token, word: long[0], stem: long[0], wrote: long[0] };
      }
      // "Costing" is "cost", and "sponsored" is about sponsorships.
      const same = isName
        ? []
        : [...names].filter((one) => rootOf(one) === rootOf(word));
      if (same.length === 1) {
        return { ...token, word: same[0], stem: same[0], wrote: same[0] };
      }
      // "Cardia" can be short for "cardiology", or a name.
      if (long.length > 0) {
        return doubt(token, long);
      }
      const isLater = isName && token.at > 0;
      const near = nearest(word, [
        ...own,
        // "Teach" is no mistake for "each".
        ...(isLater
          ? []
          : [...SAID, ...TIMES, ...UNITS].filter((one) => one[0] === word[0])),
      ]);
      const nearStem = nearest(token.stem, own);
      // The closest ones of both: "translatrs" is "translator", and not "translated".
      const farOf = (one) =>
        Math.min(distance(word, one), distance(token.stem, one));
      const least = Math.min(...[...near, ...nearStem].map(farOf));
      const all = [
        ...new Set(
          [...near, ...nearStem]
            .filter((one) => farOf(one) === least)
            .map(stem),
        ),
      ];
      if (all.length === 1) {
        const right = [...near, ...nearStem].find(
          (one) => stem(one) === all[0],
        );
        // One letter in a short word makes another word, such as "custs" and "costs".
        if (isAnother(word, right)) return doubt(token, [right]);
        return { ...token, word: right, stem: stem(right), wrote: right };
      }
      return all.length > 1 ? doubt(token, all) : token;
    });

  const chunks = [];
  let index = 0;
  const textOf = (from, to) =>
    question.slice(tokens[from].at, tokens[to - 1].end);
  const add = (kind, to, more) => {
    chunks.push({
      kind,
      from: index,
      to,
      text: textOf(index, to),
      at: tokens[index].at,
      ...more,
    });
    index = to;
  };
  while (index < tokens.length) {
    const token = tokens[index];
    const time = timeAt(tokens, index, today);
    if (time) {
      add('time', index + time.length, { time });
      continue;
    }
    if (token.isQuoted) {
      add('unknown', index + 1, { value: token.text });
      continue;
    }
    // "3 times or more", "at least 3 times"
    const lead = PHRASES.get([token.word, tokens[index + 1]?.word].join(' '));
    const many = lead?.kind === 'cmp' ? tokens[index + 2] : token;
    const isTimes =
      many?.number > 0 &&
      tokens[many === token ? index + 1 : index + 3]?.stem === 'time';
    if (isTimes) {
      const [link, more] = [tokens[index + 2]?.word, tokens[index + 3]?.word];
      const isMore =
        many === token && link === 'or' && Object.hasOwn(MORE, more ?? '');
      if (many !== token) {
        add('times', index + 4, { op: lead.op, a: many.number });
        continue;
      }
      if (isMore) {
        add('times', index + 4, { op: MORE[more], a: token.number });
        continue;
      }
    }
    // "Zero goals"
    const isNone =
      token.number === 0 &&
      find.get(tokens[index + 1]?.stem)?.some(({ kind }) => kind === 'table');
    if (isNone) {
      add('neg', index + 1, { says: 'no' });
      continue;
    }
    // "30 minutes or less"
    const then = tokens[index + 1]?.word;
    if (
      token.word === 'or' &&
      Object.hasOwn(MORE, then ?? '') &&
      tokens[index + 2]?.word !== 'than' &&
      tokens[index + 2]?.number === undefined
    ) {
      add('more', index + 2, { op: MORE[then] });
      continue;
    }
    // "0 if none"
    const zero = [7, 6, 5, 4, 3].find(
      (length) =>
        index + length <= tokens.length &&
        PHRASES.get(
          tokens
            .slice(index, index + length)
            .map(({ text }) => text.toLowerCase())
            .join(' '),
        )?.kind === 'zero',
    );
    if (zero) {
      add('zero', index + zero);
      continue;
    }
    // "2 or less"
    if (token.number !== undefined && !token.isPlace) {
      const [link, more] = [tokens[index + 1]?.word, tokens[index + 2]?.word];
      if (['or', 'and'].includes(link) && Object.hasOwn(MORE, more ?? '')) {
        add('cmp', index + 3, { op: MORE[more], a: token.number });
      } else add('number', index + 1, { number: token.number });
      continue;
    }
    if (token.word === 'between') {
      const [a, link, b] = tokens.slice(index + 1, index + 4);
      if (
        a?.number !== undefined &&
        link?.word === 'and' &&
        b?.number !== undefined
      ) {
        add('cmp', index + 4, {
          op: 'between',
          a: Math.min(a.number, b.number),
          b: Math.max(a.number, b.number),
        });
        continue;
      }
    }
    // "All of them are closed", "in all regions", "tried every class"
    const before = tokens[index - 1]?.word;
    const isEvery =
      (token.word === 'all' &&
        (/^(?:is|are|was|were|have|has|had|they|in|with|on)$/.test(before) ||
          (tokens[index + 1]?.word === 'of' &&
            /^(?:them|their|its|his|her|these|those)$/.test(
              tokens[index + 2]?.word,
            )))) ||
      (['every', 'always'].includes(token.word) &&
        ['thing', 'unknown'].includes(chunks.at(-1)?.kind)) ||
      token.word === 'always';
    if (isEvery) {
      add('cant', index + 1, { why: 'every' });
      continue;
    }
    let found = null;
    for (let length = LONGEST; length > 0 && !found; length -= 1) {
      const part = tokens.slice(index, index + length);
      if (part.length < length || part.some(({ isDate }) => isDate)) continue;
      // "Booked at least" has "at least" in it, and not "booked at".
      const isAtLeast =
        part.at(-1).word === 'at' &&
        ['least', 'most'].includes(tokens[index + length]?.word);
      if (isAtLeast) continue;
      const phrase = PHRASES.get(part.map(({ word }) => word).join(' '));
      const isWhole = part.every(({ number }) => number === undefined);
      const meanings =
        isWhole && part[0].word !== ','
          ? ((length === 1 ? find.get(phraseOf(part[0].text)) : undefined) ??
            find.get(part.map((one) => one.stem).join(' ')) ??
            find.get(part.map((one) => one.word).join(' ')))
          : undefined;
      if (phrase || meanings) found = { length, phrase, meanings };
    }
    const isThan = ['after', 'before'].includes(token.word);
    if (!found && isThan) {
      add('than', index + 1, {
        op: token.word === 'after' ? '>' : '<',
        isTime: true,
      });
      continue;
    }
    if (!found) {
      if (UNITS.includes(token.stem)) {
        add('unit', index + 1, { unit: token.stem });
        continue;
      }
      // Names of more words, such as "New York", are one value.
      let to = index + 1;
      while (
        token.isName &&
        /\p{Lu}/u.test(tokens[to]?.text ?? '') &&
        !find.has(tokens[to].stem) &&
        !PHRASES.has(tokens[to].word)
      ) {
        to += 1;
      }
      add('unknown', to, { value: textOf(index, to) });
      continue;
    }
    // "A total of 100", where "total" is a column.
    const isTotalOf =
      found.length === 2 &&
      found.phrase?.fn === 'sum' &&
      token.word === 'total' &&
      find.has('total') &&
      tokens[index + 2]?.number !== undefined;
    if (isTotalOf) {
      found = {
        length: 1,
        phrase: PHRASES.get('total'),
        meanings: find.get('total'),
      };
    }
    const { length, phrase, meanings } = found;
    // "Running" can be a status, and then nobody asks for a running total.
    const isValue =
      phrase?.kind === 'cant' &&
      length === 1 &&
      meanings?.some(({ kind }) => kind === 'value');
    // "A" can be a hall, and is nearly always just a word.
    const isLetter =
      phrase?.kind === 'noise' &&
      token.word.length === 1 &&
      (index === 0 || token.text !== token.text.toUpperCase()) &&
      !(chunks.at(-1)?.meanings ?? []).some(
        ({ column }) =>
          column && meanings?.some((one) => one.column === column),
      );
    const isThing =
      !isLetter &&
      meanings &&
      (!phrase || WEAK.includes(phrase.kind) || isValue);
    if (isThing) {
      // Forms that were made from a word count only when nothing else fits.
      const sure = meanings.filter(({ isMade }) => !isMade);
      add('thing', index + length, {
        meanings: sure.length > 0 ? sure : meanings,
        others: sure.length > 0 ? meanings.filter(({ isMade }) => isMade) : [],
        isPlural:
          tokens[index + length - 1].word !== tokens[index + length - 1].stem,
      });
      continue;
    }
    if (phrase.kind === 'cmp') {
      const value = tokens[index + length];
      const isColumn = (one) =>
        one &&
        ['the', 'its', 'their'].includes(value?.word) &&
        ['>', '<'].includes(phrase.op);
      if (value?.number === undefined && isColumn(tokens[index + length + 1])) {
        add('than', index + length, { op: phrase.op });
        continue;
      }
      if (value?.number === undefined) {
        // "under" without a number says nothing yet.
        add('unknown', index + length, {
          value: textOf(index, index + length),
        });
        continue;
      }
      add('cmp', index + length + 1, { op: phrase.op, a: value.number });
      continue;
    }
    if (phrase.kind === 'sofar') {
      // Beside "per month" it can be a running total.
      const isEach = tokens.some(
        ({ word, stem: own }) => UNITS.includes(own) || /ly$/.test(word),
      );
      if (isEach) add('cant', index + length, { why: 'running' });
      else add('noise', index + length);
      continue;
    }
    add(phrase.kind, index + length, { ...phrase, meanings });
  }
  const fixed = tokens
    .filter(({ wrote }) => wrote)
    .map(({ text, wrote }) => ({ text, wrote }));
  return { chunks: arranged(chunks), problems, fixed };
}
// Whether a word may well be another one: as long, and with one other letter in it.
function isAnother(word, right) {
  if (word.length > 5 || word.length !== right.length) return false;
  const other = [...word].filter((letter, at) => letter !== right[at]);
  return other.length === 1;
}
// What is left of "sponsored" and "sponsorship".
function rootOf(word) {
  const root = word.replace(/(?:ship|ment|ing|ed|s)$/, '');
  return root.length > 2 ? root.replace(/(.)\1$/, '$1') : word;
}
const TIMES = new Set(
  'tomorrow january february march april may june july august september october november december today yesterday this last previous past current prior since after before until till through during starting between q1 q2 q3 q4 from to'.split(
    ' ',
  ),
);
