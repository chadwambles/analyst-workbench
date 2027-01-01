// What a cell or a word with something private in it looks like. The CSV masker and "Safe to
// paste" read these. R14 in specs/safe-to-paste.md. A change here changes the masker, and
// src/tools/csv-masker/same.test.js shows it.
import { readValue } from '../readValue.js';

// Only from the start of a word, because a long cell would take seconds otherwise.
export const EMAIL =
  /(?<![^\s@<>"',;:()])[^\s@<>"',;:()]+@[^\s@<>"',;:()]+\.[^\s@<>"',;:()]{2,}/;
export const SOCIAL = /(?<!\d)\d{3}-\d{2}-\d{4}(?!\d)/;
export const IP =
  /(?<![\d.])(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?![\d.])/;
// Also with an extension stuck to it: 212-555-0142x204.
const PHONE =
  /(?<![\p{L}\d])(?:\+|\(\+?)?\d(?:[\s().\-/\u2010-\u2013]{0,3}\d){8,14}(?=[xX]\.?\s?\d|[eE][xX][tT]\.?\s?\d|[^\p{L}\d]|$)/gu;
// "GB29 NWBK 6016 1331 9268 19".
export const IBAN =
  /(?<![A-Z\d])[A-Z]{2}\d{2}(?: ?[A-Z\d]{4}){2,7}(?: ?[A-Z\d]{1,4})?(?![A-Z\d])/g;
export const STREET =
  /^\d+[a-z]?,? .*\b(?:st|street|ave|avenue|rd|road|blvd|boulevard|ln|lane|dr|drive|ct|court|pl|place|way|sq|square|hwy|highway|pkwy|parkway|ter|terrace|cir|circle)\b/i;

// The check digit that all cards have.
export function isCard(text) {
  const digits = text.replace(/[ -]/g, '');
  if (!/^\d{13,19}$/.test(digits)) return false;
  let sum = 0;
  for (const [index, digit] of [...digits].reverse().entries()) {
    const value = Number(digit) * (index % 2 === 0 ? 1 : 2);
    sum += value > 9 ? value - 9 : value;
  }
  return sum % 10 === 0;
}

export const isDate = (text) => readValue(text).kind === 'date';

export const hasPhone = (text) =>
  (text.replace(IBAN, ' ').match(PHONE) ?? []).some((found) => {
    const number = found.trim();
    return (
      /[^\d]/.test(number) &&
      !isDate(number) &&
      !SOCIAL.test(number) &&
      !IP.test(number) &&
      !isCard(number) &&
      // 1234567.8901 is a number.
      !/^\d+\.\d+$/.test(number) &&
      // 2027-05-03 10:15 is a date, and so is 5/3/2027 10:15.
      !/^\d{4}-\d{1,2}-\d{1,2}\b/.test(number) &&
      !/^(?:\d{4}([/.])\d{1,2}\1\d{1,2}|\d{1,2}([/.])\d{1,2}\2\d{4})\s\d{1,2}$/.test(
        number,
      )
    );
  });
