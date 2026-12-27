// R11 in specs/csv-masker.md: a date or a number with less in it.
import { readValue } from '../../lib/readValue.js';

const STEPS = { tens: 10, hundreds: 100, thousands: 1000 };
const MOST_DIGITS = 15;
const SHOWN = 3;

function datesIn(values) {
  const dates = values.map((text) => {
    const read = readValue(text);
    // Of "5/3/27" nobody knows the century.
    return read.kind === 'date' && /(?<!\d)\d{4}(?!\d)/.test(text)
      ? read
      : null;
  });
  const has = (order) => dates.some((date) => date?.order === order);
  // Which of the two comes first in 3/4/2027, when the column shows only one way.
  const isMonthFirst = has('month') && !has('day');
  const isDayFirst = has('day') && !has('month');
  return { dates, isMonthFirst, isDayFirst };
}

function monthsOf(values) {
  const { dates, isMonthFirst, isDayFirst } = datesIn(values);
  return dates.map((date) => {
    if (!date) return null;
    let { month } = date;
    if (date.order === 'unclear') {
      if (!isMonthFirst && !isDayFirst) return null;
      // An unclear one is read with the month first.
      if (isDayFirst) month = date.day;
    }
    return `${String(date.year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;
  });
}

function roundedDown(values, step) {
  const read = values.map(readValue);
  // 12.000 is twelve thousand in a column with 1,5 in it.
  const hasComma =
    read.some((one) => one.comma) && !read.some((one) => one.period);
  return read.map((one, index) => {
    if (one.kind !== 'number') return null;
    if (values[index].replace(/\D/g, '').length > MOST_DIGITS) return null;
    const number = hasComma ? (one.other ?? one.number) : one.number;
    // Plus zero, or -0 would be "-0".
    return String(Math.floor(number / step) * step + 0);
  });
}

const starts = (values) =>
  values.map((text) => {
    const letters = [...text.trim()];
    // With three or fewer, nothing would be left out.
    return letters.length > SHOWN ? letters.slice(0, SHOWN).join('') : null;
  });

function readAll(use, values) {
  if (use === 'year') {
    return datesIn(values).dates.map((date) => date && String(date.year));
  }
  if (use === 'month') return monthsOf(values);
  if (use === 'start') return starts(values);
  return roundedDown(values, STEPS[use]);
}

// A text for each value: '' for an empty one, and null for one that can't be read.
export function lessExact(use, values) {
  const texts = readAll(use, values);
  return values.map((text, index) => (text.trim() === '' ? '' : texts[index]));
}
