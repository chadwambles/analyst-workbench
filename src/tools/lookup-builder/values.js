// What the cells of a column to match are: numbers, dates or text. R9 in
// specs/lookup-builder.md. A pasted cell doesn't say if 123 is a number or a text.
import { readValue } from '../../lib/readValue.js';
import { isFilled } from '../../lib/sheet/work.js';

// Excel keeps 15 digits, so a longer code can only be a text.
const MOST_DIGITS = 15;

function numberOf(text) {
  if (text !== text.trim()) return null;
  const read = readValue(text);
  if (read.kind !== 'number') return null;
  if (text.replace(/\D/g, '').length > MOST_DIGITS) return null;
  // 1.1% is 0.011, and not 0.011000000000000001.
  return text.endsWith('%')
    ? Number((read.number / 100).toPrecision(MOST_DIGITS))
    : read.number;
}

const dateIn = (text) => {
  if (text !== text.trim()) return null;
  const read = readValue(text);
  return read.kind === 'date' ? read : null;
};
// The part of a day behind a date, as a number: 0.5 is noon.
function timeIn(text) {
  const [, hours, minutes, seconds = 0, half] =
    /(\d{1,2}):(\d{2})(?::(\d{2}))?[^ ap]*(?: ?([ap])m)?/i.exec(text) ?? [];
  if (!hours) return 0;
  const isLate = half?.toLowerCase() === 'p';
  const hour = half ? (Number(hours) % 12) + (isLate ? 12 : 0) : Number(hours);
  return (hour * 3600 + Number(minutes) * 60 + Number(seconds)) / 86400;
}
const dayOf = (text, { year, month, day, order }, comesFirst) => {
  const isTurned = order === 'unclear' && comesFirst === 'day';
  const [m, d] = isTurned ? [day, month] : [month, day];
  return Date.UTC(year, m - 1, d) / 86400000 + timeIn(text);
};

// What a column looks like: 'number', 'date', 'both', 'text', or 'empty'. A date is only
// one when all of them are.
function shapeOf(values) {
  if (values.length === 0) return 'empty';
  if (values.every(dateIn)) return 'date';
  const numbers = values.filter((text) => numberOf(text) !== null).length;
  if (numbers === values.length) return 'number';
  return numbers > 0 ? 'both' : 'text';
}
// What comes first in dates such as 3/4/2027, when another one of the column shows it.
const orderIn = (dates) =>
  dates.find(({ order }) => order === 'day' || order === 'month')?.order;

// A column to match. said: findKind or matchKind. first: what the visitor said that comes
// first in a date. asks: what to ask, ['date', 'order']. isOpen: whether one of those has
// no answer yet. kind: 'number', 'date', 'text' or 'both'. read(text): { type, key }.
export function columnOf(cells, said, first) {
  const values = cells.filter(isFilled);
  const shape = shapeOf(values);
  const canBe = { number: ['number', 'text'], date: ['date', 'text'] }[shape];
  const kind = canBe ? (canBe.includes(said) ? said : null) : shape;
  const dates = kind === 'date' ? values.map(dateIn) : [];
  const isUnclear =
    dates.some(({ order }) => order === 'unclear') && !orderIn(dates);
  const comesFirst = isUnclear ? first : orderIn(dates);

  // The type of a cell without anything in it is null.
  const read = (text) => {
    if (!isFilled(text)) return { type: null, key: '' };
    if (kind === 'date') {
      const date = dateIn(text);
      return { type: 'date', key: dayOf(text, date, comesFirst) };
    }
    const value = kind === 'number' || kind === 'both' ? numberOf(text) : null;
    return value === null
      ? { type: 'text', key: text.toLowerCase() }
      : { type: 'number', key: value };
  };
  return {
    asks: canBe ? [shape, ...(isUnclear ? ['order'] : [])] : [],
    isOpen: kind === null || (isUnclear && !first),
    kind,
    count: values.length,
    read,
  };
}
// Two cells match when this is the same.
export const sameKey = ({ type, key }) => `${type} ${key}`;
