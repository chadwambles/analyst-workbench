// What a sheet reads a text as, when it is a condition of SUMIFS, COUNTIFS or AVERAGEIFS.
// R11 in specs/conditional-formula.md. Each form was tried in an English Excel on 30 December
// 2026. In "45-67" there is no date, so there it is only a text.

// A sheet keeps 15 digits, and makes zeros of the others.
function cut(text) {
  const [digits, power = ''] = text.split(/(?=e)/i);
  let count = 0;
  const own = [...digits].map((sign) => {
    if (!/\d/.test(sign)) return sign;
    if (count > 0 || sign !== '0') count += 1;
    return count > 15 ? '0' : sign;
  });
  return own.join('') + power;
}
export const asNumber = (text) =>
  /^\s*[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?\s*$/i.test(text)
    ? Number(cut(text))
    : null;

export const ERROR = /^#(N\/A|REF!|VALUE!|DIV\/0!|NAME\?|NUM!|NULL!)$/i;

const NUMBER = String.raw`(?:\d+(?:,\d{3,})*(?:\.\d*)?|\.\d+)\s?%?`;
const MONEY = new RegExp(
  String.raw`^(?:[-+]?\s?\$?|\$[-+]?)${NUMBER}$|^\$?\(\$?${NUMBER}\)$`,
);
const FRACTION = /^[-+]?\d+ \d{1,3}\/[1-9]\d{0,3}$/;
const isNumber = (text) =>
  Number.isFinite(asNumber(text) ?? Infinity) ||
  MONEY.test(text) ||
  FRACTION.test(text);

const MONTHS =
  'january february march april may june july august september october november december'.split(
    ' ',
  );
const LENGTHS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const monthOf = (word) =>
  word.length < 3
    ? 0
    : MONTHS.findIndex((name) => name.startsWith(word.toLowerCase())) + 1;
const isMonth = (text) => Number(text) >= 1 && Number(text) <= 12;
const isYear = (text) =>
  text.length <= 2 || (text.length === 4 && Number(text) >= 1900);
// Without a year, February has 29 days. A sheet also has a February 29 in 1900.
function isDay(day, month, year = '0') {
  const number = Number(year);
  const isLeap =
    number % 4 === 0 &&
    (number % 100 !== 0 || number % 400 === 0 || number === 1900);
  const last = LENGTHS[month - 1] + (Number(month) === 2 && isLeap ? 1 : 0);
  return Number(day) >= 1 && Number(day) <= last;
}
// isDayFirst: how the sheet of another country reads 13/12.
function isDate(text, isDayFirst) {
  const own = text.replace(/\s*([/-])\s*/g, '$1');
  const [, a, b, c] =
    /^(\d{1,4})[/-](\d{1,4})(?:[/-](\d{1,4}))?$/.exec(own) ?? [];
  if (c !== undefined) {
    if (a.length === 4)
      return (
        isYear(a) &&
        b.length <= 2 &&
        c.length <= 2 &&
        isMonth(b) &&
        isDay(c, b, a)
      );
    const [month, day] = isDayFirst ? [b, a] : [a, b];
    return (
      a.length <= 2 &&
      b.length <= 2 &&
      isYear(c) &&
      isMonth(month) &&
      isDay(day, month, c)
    );
  }
  if (a !== undefined) {
    const isDayAndMonth =
      isDayFirst && b.length <= 2 && isMonth(b) && isDay(a, b);
    return a.length <= 2 && ((isMonth(a) && isYear(b)) || isDayAndMonth);
  }
  const [, front = '', word, behind = ''] =
    /^(\d{0,2})[\s/-]*([a-z]{3,9})[\s/-]*(\d{0,4})$/i.exec(own) ?? [];
  const month = word ? monthOf(word) : 0;
  if (month && (front || behind))
    return front
      ? (behind === '' || isYear(behind)) && isDay(front, month, behind || '0')
      : isYear(behind);
  const [, name, day, year] =
    /^([a-z]{3,9})\s*(\d{1,2}),\s+(\d{4})$/i.exec(own) ?? [];
  return Boolean(
    name && monthOf(name) && isYear(year) && isDay(day, monthOf(name), year),
  );
}
const isTime = (text) =>
  /^\d{1,4}:\d{1,4}(:\d{1,4}(\.\d+)?)?$/.test(text) ||
  /^(0?\d|1[0-2])(:\d{1,2}){0,2}\s+[ap]m?$/i.test(text);
function isDateWithTime(text, isDayFirst) {
  const [, date, after] = /^(\S+)\s+(\d.*:.*)$/.exec(text) ?? [];
  const [, time, behind] = /^(\d\S*:\S*)\s+(\S+)$/.exec(text) ?? [];
  return (
    (date && isDate(date, isDayFirst) && isTime(after)) ||
    (time && isTime(time) && isDate(behind, isDayFirst))
  );
}

// In words, or null when it is only a text.
export function readsAs(text, { isDayFirst = false } = {}) {
  const own = text.trim();
  if (ERROR.test(own)) return 'an error';
  if (/^(true|false)$/i.test(own)) return 'TRUE or FALSE';
  if (isTime(own)) return 'a time';
  if (isDate(own, isDayFirst) || isDateWithTime(own, isDayFirst))
    return 'a date';
  return isNumber(own) ? 'a number' : null;
}
