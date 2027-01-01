// What the cells of a column to match are: numbers, dates or text. R9 in
// specs/lookup-builder.md. A pasted cell doesn't say if 123 is a number or a text.
import { readValue } from '../../lib/readValue.js';
import { isFilled } from '../../lib/sheet/work.js';

// Excel keeps 15 digits, so a longer code can only be a text.
const MOST_DIGITS = 15;

const TIME = /^\d{1,2}:\d{2}(:\d{2})?( ?[ap]m)?$/i;
export const isTime = (text) => TIME.test(text);
export const isError = (text) =>
  /^#(N\/A|REF!|VALUE!|NAME\?|DIV\/0!|NUM!|NULL!)$/i.test(text.trim());
// 1.234,5 as 1,234.5.
const turned = (text) =>
  text.replace(/[.,]/g, (sign) => (sign === '.' ? ',' : '.'));
// 1 000 000, with a space between thousands, without its spaces.
const withoutSpaces = (text) =>
  /^-?[1-9]\d{0,2}([ \u00a0\u202f]\d{3})+([.,]\d+)?$/.test(text)
    ? text.replace(/\s/g, '')
    : text;

// 1.23457E+11, as Excel shows and copies a long number. The other digits are gone.
const SHORTENED = /^(-?\d(?:[.,]\d+)?)E([+-]?\d{1,3})$/i;
export const isShortened = (text) => SHORTENED.test(text);
// .5 as 0.5.
const withZero = (text) => text.replace(/^(-?)([.,]\d+%?)$/, '$10$2');

// hasComma: whether a comma starts the decimals.
function numberOf(typed, hasComma) {
  if (typed !== typed.trim()) return null;
  if (isTime(typed)) return timeIn(typed);
  const short = SHORTENED.exec(typed);
  if (short) {
    const number = Number(`${short[1].replace(',', '.')}e${short[2]}`);
    return Number.isFinite(number) ? number : null;
  }
  const text = withZero(withoutSpaces(typed));
  const read = readValue(hasComma ? turned(text) : text);
  if (read.kind !== 'number') return null;
  if (text.replace(/\D/g, '').length > MOST_DIGITS) return null;
  // 1.1% is 0.011, and not 0.011000000000000001.
  return text.endsWith('%')
    ? Number((read.number / 100).toPrecision(MOST_DIGITS))
    : read.number;
}

// Which numbers show a comma or a point before the decimals, and which can be two things:
// { comma, point, unclear }, where the last one is a value such as 1.000, or undefined.
export function signsIn(values) {
  const read = values
    .filter((text) => text === text.trim())
    .map((text) => ({ text, ...readValue(withoutSpaces(text)) }))
    .filter(({ kind }) => kind === 'number');
  return {
    comma: read.some(({ comma }) => comma),
    point: read.some(({ period }) => period),
    unclear: read.find(({ other }) => other !== undefined)?.text,
  };
}

const dateIn = (text, program) => {
  if (text !== text.trim()) return null;
  const read = readValue(text);
  // Excel has no dates before 1900. There it is a text.
  const isNone = program === 'excel' && read.year < 1900;
  return read.kind === 'date' && !isNone ? read : null;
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

// What a column looks like: 'number', 'date', 'text', or 'empty'. One number or date between
// words is enough to ask, because 101 beside A3 can be a number or a text.
function shapeOf(values, hasComma, program) {
  if (values.length === 0) return 'empty';
  const dates = values.filter((text) => dateIn(text, program)).length;
  const numbers = values.filter(
    (text) => numberOf(text, hasComma) !== null,
  ).length;
  if (dates > numbers) return 'date';
  return numbers > 0 ? 'number' : 'text';
}
// What comes first in dates such as 3/4/2027, when another one of the column shows it.
// A sheet reads all of them in one order. With both, nothing shows which one it is.
function orderIn(dates) {
  const [one, other] = ['day', 'month'].filter((order) =>
    dates.some((date) => date.order === order),
  );
  return other ? undefined : one;
}

// A column to match. said: findKind or matchKind. first: what the visitor said that comes
// first in a date. asks: what to ask, ['date', 'order']. isOpen: whether one of those has
// no answer yet. kind: 'number', 'date', 'text' or 'empty', and null without an answer.
// others: how many of a column of numbers or dates are something else. askAt: the place of
// the first cell that the question is about. read(text): { type, key }.
export function columnOf(cells, said, first, hasComma, program) {
  const values = cells.filter((text) => isFilled(text) && !isError(text));
  const shape = shapeOf(values, hasComma, program);
  const isDate = (text) => {
    const order = dateIn(text, program)?.order;
    // 13/04/2027 is only a text where the month comes first.
    const isOther = ['day', 'month'].includes(order) && comesFirst;
    return order !== undefined && (!isOther || order === comesFirst);
  };
  const isIt = (text) =>
    shape === 'date' ? isDate(text) : numberOf(text, hasComma) !== null;
  const canBe = { number: ['number', 'text'], date: ['date', 'text'] }[shape];
  const kind = canBe ? (canBe.includes(said) ? said : null) : shape;
  const dates =
    kind === 'date'
      ? values.map((text) => dateIn(text, program)).filter(Boolean)
      : [];
  const isUnclear =
    dates.some(({ order }) => ['unclear', 'day', 'month'].includes(order)) &&
    !orderIn(dates);
  const comesFirst = isUnclear ? first : orderIn(dates);

  // The type of a cell without anything in it is null.
  const read = (text) => {
    if (!isFilled(text) || isError(text)) return { type: null, key: '' };
    const date = kind === 'date' && isDate(text) ? dateIn(text, program) : null;
    if (date) return { type: 'date', key: dayOf(text, date, comesFirst) };
    const isRead = kind === 'number' || kind === 'date';
    const value = isRead ? numberOf(text, hasComma) : null;
    return value === null
      ? { type: 'text', key: text.toLowerCase() }
      : { type: 'number', key: value };
  };
  return {
    asks: canBe ? [shape, ...(isUnclear ? ['order'] : [])] : [],
    isOpen: kind === null || (isUnclear && !first),
    kind,
    count: values.length,
    askAt: canBe ? cells.findIndex((text) => isFilled(text) && isIt(text)) : 0,
    others:
      kind === 'number' || kind === 'date'
        ? values.filter((text) => !isIt(text)).length
        : 0,
    shortened: kind === 'number' ? values.filter(isShortened) : [],
    read,
  };
}
// Two cells match when this is the same.
export const sameKey = ({ type, key }) => `${type} ${key}`;
