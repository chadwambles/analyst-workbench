// Numbers, dates and the runs: rules R7, R9 and R10 in specs/release-forecaster.md.

export const RUNS = 10000;
export const MOST = 260;

// "7.5" as a number, or null.
export function readNumber(text) {
  const typed = text.trim();
  return /^\d{1,5}(\.\d{1,2})?$/.test(typed) ? Number(typed) : null;
}

const DAY = 24 * 60 * 60 * 1000;

// "2027-05-03" as whole days since 1970, or null. In UTC, so that no clock
// change comes between.
export function readDate(text) {
  const typed = text.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(typed)) return null;
  const time = Date.parse(`${typed}T00:00:00Z`);
  // Some browsers turn February 30 into March 2.
  if (Number.isNaN(time) || !new Date(time).toISOString().startsWith(typed)) {
    return null;
  }
  return time / DAY;
}

const MONTHS =
  'January February March April May June July August September October November December'.split(
    ' ',
  );

export function dayWords(days) {
  const date = new Date(days * DAY);
  return `${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}, ${date.getUTCFullYear()}`;
}

// The same text always gives the same start (FNV-1a).
function seedFrom(text) {
  let seed = 0x811c9dc5;
  for (const letter of text) {
    seed = Math.imul(seed ^ letter.codePointAt(0), 0x01000193);
  }
  return seed;
}

// Random numbers from 0 up to 1, the same ones for the same seed (mulberry32).
function randomFrom(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}

// R9. How many of the runs took each number of periods: counts[n]. The last one,
// counts[MOST + 1], holds those that were not done by then.
export function runsFor(left, history) {
  // In hundredths, because 0.1 three times is not 0.3 for a computer.
  const whole = (number) => Math.round(number * 100);
  const all = history.map(whole).sort((a, b) => a - b);
  const goal = whole(left);
  const random = randomFrom(seedFrom([goal, ...all].join(' ')));
  const counts = Array(MOST + 2).fill(0);
  for (let run = 0; run < RUNS; run += 1) {
    let open = goal;
    let periods = 0;
    while (open > 0 && periods <= MOST) {
      open -= all[Math.floor(random() * all.length)];
      periods += 1;
    }
    counts[periods] += 1;
  }
  return counts;
}

// How many of the runs were done in so many periods or fewer.
export const doneIn = (counts, periods) =>
  counts.slice(0, Math.max(0, periods + 1)).reduce((a, b) => a + b, 0);

// R10. The smallest number of periods in which at least that percent was done.
export function periodsFor(counts, percent) {
  let done = 0;
  return counts.findIndex((count) => {
    done += count;
    return done * 100 >= percent * RUNS;
  });
}
