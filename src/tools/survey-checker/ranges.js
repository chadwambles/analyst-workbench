// Answers that are numbers or ranges of numbers: R11 in specs/survey-checker.md.

const NUMBER = '((?<!\\d)-?(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?)';
// The word behind a number: "%", "years" or "K".
const N = `[$\u20ac\u00a3]?${NUMBER} ?(%|\\p{L}+)?`;
// "18 to 25 years old" and "2 times a week" go on for a few words.
const MORE = '(?: \\p{L}+){0,3}';
const LESS_THAN = 'under|less than|below|fewer than|younger than|before';
const MORE_THAN = 'over|more than|above|older than|after';
const form = (words) => new RegExp(`^(?:${words.replaceAll('N', N)})$`, 'u');

// How each form reads: the numbers in it to the lowest and the highest one, where
// step is the smallest difference between two numbers.
const from = (low) => [low, Infinity];
const upTo = (high) => [-Infinity, high];
const between = (a, b) => [Math.min(a, b), Math.max(a, b)];
const FORMS = [
  [form(`(?:from )?N ?(?:-|to|through|or) ?N${MORE}`), between],
  [form(`between N and N${MORE}`), between],
  [form(`(?:${LESS_THAN}|<) ?N${MORE}`), (a, _, step) => upTo(a - step)],
  [form(`(?:${MORE_THAN}|>) ?N${MORE}`), (a, _, step) => from(a + step)],
  [form(`(?:up to|at most|\u2264|<=) ?N${MORE}`), upTo],
  [form(`(?:at least|since|\u2265|>=) ?N${MORE}`), from],
  [
    form(
      `N (?:or|and) (?:less|fewer|younger|under|below|earlier|before) ?(\\p{L}+)?${MORE}`,
    ),
    upTo,
  ],
  [
    form(
      `N ?(?:\\+|(?:or|and) (?:older|more|over|above|up|later|newer|after)) ?(\\p{L}+)?${MORE}`,
    ),
    from,
  ],
  [form('N'), (a) => [a, a]],
];

const toRead = (answer) =>
  answer
    .toLowerCase()
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/ - /g, '-')
    .replace(/^(?:ages?|aged) /, '');

// "$500k" is a number too, and "$1-$5m" says it only once.
const TIMES = { k: 1e3, m: 1e6, million: 1e6, b: 1e9, billion: 1e9 };
function sizesOf(numbers, words) {
  const sizes = words.map((word) => TIMES[word] ?? 1);
  const last = sizes.at(-1);
  if (numbers.length > 1 && sizes[0] === 1 && last > 1) {
    const [low, high] = numbers.map(toNumber);
    if (low < high && low > 0) return [last, last];
  }
  return sizes;
}
const toNumber = (text) => Number(text.replaceAll(',', ''));

const decimalsIn = (number) => number.split('.')[1]?.length ?? 0;

// { answer, numbers, sizes, units, isOne, read } for an answer that is a number or a
// range, or null.
function readRange(answer) {
  for (const [place, [pattern, read]] of FORMS.entries()) {
    const found = pattern.exec(toRead(answer));
    if (!found) continue;
    const parts = found.slice(1).filter((part) => part !== undefined);
    const isNumber = (part) => /\d/.test(part);
    const numbers = parts.filter(isNumber);
    const words = numbers.map(
      (_, index) => found.slice(1)[index * 2 + 1]?.replace(/s$/, '') ?? '',
    );
    const all = parts.filter((part) => !isNumber(part));
    return {
      answer,
      numbers,
      sizes: sizesOf(numbers, words),
      units: all
        .map((word) => word.replace(/s$/, ''))
        .filter((word) => !TIMES[word]),
      isOne: place === FORMS.length - 1,
      read,
    };
  }
  return null;
}

export const isRange = (answer) => readRange(answer) !== null;

// What is wrong between the ranges, from the lowest to the highest:
// { overlaps: [{ number, one, other }], gaps: [{ from, to, middle }] }, with the
// numbers as text.
export function betweenRanges(answers) {
  const found = answers.map(readRange).filter(Boolean);
  // 30 minutes and 1 hour can't be compared by their numbers. Hours of the day
  // can't either.
  const units = new Set(found.flatMap((one) => one.units));
  if (units.size > 1 || units.has('am') || units.has('pm'))
    return { overlaps: [], gaps: [] };
  const all = found.flatMap(({ numbers }) => numbers);
  // Whole numbers don't get lost in the decimals of a computer: 1.5 is 15 tenths.
  const size = 10 ** Math.max(0, ...all.map(decimalsIn));
  const hasCommas = all.some((number) => number.includes(','));
  const show = (number) =>
    (number / size).toLocaleString('en-US', {
      maximumFractionDigits: 10,
      useGrouping: hasCommas,
    });
  const ranges = found
    .map(({ answer, numbers, sizes, read }) => {
      const [low, high] = read(
        ...[0, 1].map((place) =>
          numbers[place] === undefined
            ? undefined
            : Math.round(toNumber(numbers[place]) * sizes[place] * size),
        ),
        1,
      );
      return { answer, low, high };
    })
    .sort((a, b) => (a.low === b.low ? 0 : a.low - b.low));

  // "5, 10, 15" is a list to choose from, and leaves out the rest on purpose.
  const hasRange = found.some(({ isOne }) => !isOne);
  const overlaps = [];
  const gaps = [];
  // The one that goes the furthest so far.
  let last = ranges[0];
  for (const range of ranges.slice(1)) {
    if (range.low <= last.high) {
      const number = Number.isFinite(range.low)
        ? range.low
        : Math.min(range.high, last.high);
      overlaps.push({
        number: show(number),
        one: last.answer,
        other: range.answer,
      });
    } else if (hasRange && range.low > last.high + 1) {
      gaps.push({
        from: show(last.high),
        to: show(range.low),
        middle: show(Math.floor((last.high + range.low) / 2)),
      });
    }
    if (range.high > last.high) last = range;
  }
  return { overlaps, gaps };
}
