// What real Excel gave for =COUNTIFS(A1,"<>...") on a cell with the same text, on 30
// December 2026. It counts a cell when the condition was read as something else.
import { expect, test } from 'vitest';
import { readsAs } from './readsAs.js';

const ELSE =
  '12/13|12-67|1/32|2/30|2-30|4/31|5/0|1-2027|DEC50|DEC5|DEC32|DEC 5|5DEC|MAR1|MAR-1|MAR 2027|MAR2027|MAR9999|March4|MARCH 4, 2027|4 MAR 2027|FEB30|FEB29|1/2/3|2027-2-3|3/14/2027|MAY/5|5/MAY|5-MAY-27|1,234|12:75|25:00|9999:59|12:30:75|5:30 PM|1e5|$5|5%|(5)|-$5|1 1/2|+5|- 5|5 pm|5 AM|5 p|5:30 P|12:5|1:100|0:30 AM|MAR0|1/2/0|1,2345|12,345|1234,567|1,234.5|$1,234|5 %|($5)|$(5)|+$5|.5|5.|1 1/22|0 1/2|1 100/3|-1 1/2|2027/2/3|2027/2-3|3-14-27|SEPT 5|SEPT5|JANU5|1/1/1900|2/29/1900|2/29|JUN5|JULY 45|05/06|MAR 05|1 MAR 5|10:30 1/2/3|1/2/3 10:30|(5%)|(1,234)|5E+3|1.|00|-0|1 / 2|1- 2|3/ 4/2027';
const ONLY_TEXT =
  '45-67|1234-56|13/13|13/12|30/2|31/4|0/5|2027-1|2027-13|2027/13|13-2027|1899-1|DEC500|32DEC|MAR1899|MAR10000|32 MAR 2027|30 FEB 2027|13/14/15|2027-02-30|14/3/2027|1/2/345|1/2/12345|MAY|MAY-|5 6|10000:00|5pm|13pm|0am|5:30p|1E400|1 3/0|1,23|12,34|0x10|5-|5:30PM|13:00 PM|30FEB|31FEB|30-FEB|0MAR|1/100|0/0/1|1,234,5|5%%|-(5)|1.5.2|2027/1|2027-1-32|3 14 2027|3.14.2027|5 1/2/3|12/31/1899|2/29/2027|MAR 1899|JUL-045|005/06|MAR 005|1-MAR-1899|MAR 5 27|MAR 5,2027|2027 MAR 5|MAR,5|5%-|5E|E5|.';

test.each(ELSE.split('|'))('R11: %s is read as something else', (text) => {
  expect(readsAs(text)).not.toBeNull();
});
test.each(ONLY_TEXT.split('|'))('R11: %s is only a text', (text) => {
  expect(readsAs(text)).toBeNull();
});
test('R11: in a sheet with the day first, 13/12 is a date', () => {
  expect(readsAs('13/12', { isDayFirst: true })).toBe('a date');
  expect(readsAs('14/3/2027', { isDayFirst: true })).toBe('a date');
  expect(readsAs('45-67', { isDayFirst: true })).toBeNull();
});
