// The scale of a drawing where time runs across, and the marks on its line.
import { dateOfDay, dateWords, dayOf } from '../dates.js';

export const WIDEST_DAY = 40;
// Firefox stops at almost 17.9 million pixels.
const WIDEST = 16_000_000;

// From the smallest to the largest: how many, and of what.
const STEPS = [
  [1, 'day'],
  [7, 'day'],
  [1, 'month'],
  [3, 'month'],
  ...[1, 2, 5, 10, 25, 50, 100, 250, 500, 1000].map((years) => [years, 'year']),
];
const DAYS = { day: 1, month: 30, year: 365 }; // As few as there can be, or almost.
const ROOM = { day: 88, month: 72, year: 72 }; // For the words, in pixels.

// The least and most pixels for a day.
export function zoomRange(days, room) {
  const least = Math.min(WIDEST_DAY, room / days);
  return { least, most: Math.max(least, Math.min(WIDEST_DAY, WIDEST / days)) };
}

const shortMonth = (day) => dateWords(dateOfDay(day)).slice(0, 3);

// The marks between two days: [{ day, words }]. from and to are of the whole drawing,
// and first and last of the part to give.
export function marksOf({ from, to, zoom }, first = from, last = to) {
  const [many, unit] =
    STEPS.find(([number, one]) => number * DAYS[one] * zoom >= ROOM[one]) ??
    STEPS.at(-1);
  const marks = [];
  if (unit === 'day') {
    const start = from + Math.ceil(Math.max(0, first - from) / many) * many;
    for (let day = start; day <= last; day += many) {
      const { year, day: number } = dateOfDay(day);
      const isFirst = day === from;
      marks.push({
        day,
        words: `${shortMonth(day)} ${number}${isFirst ? `, ${year}` : ''}`,
      });
    }
    return marks;
  }
  const begin = dateOfDay(Math.max(from, first));
  if (unit === 'month') {
    let { year } = begin;
    let month = begin.month - ((begin.month - 1) % many);
    for (;;) {
      const day = dayOf(year, month, 1);
      if (day > last) return marks;
      if (day >= from && day >= first) {
        const isNamed = month === 1 || day - from < 31 * many;
        marks.push({
          day,
          words: `${shortMonth(day)}${isNamed ? ` ${year}` : ''}`,
        });
      }
      month += many;
      if (month > 12) {
        month -= 12;
        year += 1;
      }
    }
  }
  let year = Math.max(1, Math.floor(begin.year / many) * many);
  for (;;) {
    const day = dayOf(year, 1, 1);
    if (day > last) return marks;
    if (day >= from && day >= first) marks.push({ day, words: String(year) });
    // After the year 1 come 100 and 200, not 101.
    year = year === 1 && many > 1 ? many : year + many;
  }
}
