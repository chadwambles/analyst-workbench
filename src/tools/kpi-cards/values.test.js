import { expect, test } from 'vitest';
import {
  CHOICES,
  isChoice,
  isSameText,
  readChoice,
  readNumber,
  showNumber,
} from './values.js';

const problem = (kind, text) => readNumber(kind, text)?.problem;
const value = (kind, text) => readNumber(kind, text)?.hundredths;

test('R4: numbers that can be used', () => {
  expect(value('number', '0')).toBe(0);
  expect(value('number', '-0')).toBe(0);
  expect(value('number', ' 1.5 ')).toBe(150);
  expect(value('number', '.5')).toBe(50);
  expect(value('number', '-250.5')).toBe(-25050);
  expect(value('number', '007')).toBe(700);
  expect(value('number', '1000000000')).toBe(100000000000);
  expect(value('number', '-1000000000')).toBe(-100000000000);
  expect(readNumber('number', '  ')).toBeNull();
});

test('R4: numbers that cannot be used, and why', () => {
  const commas = 'Type numbers without commas, such as 1000 or 1.5.';
  expect(problem('number', '1,200')).toBe(commas);
  expect(problem('number', '0,5')).toBe(commas);
  expect(problem('number', '1.234')).toBe('Use two decimals at most.');
  expect(problem('number', '1000000000.01')).toMatch(/go up to 1000000000\. /);
  expect(problem('number', '-1000000001')).toMatch(/go down to -1000000000\. /);
  const unit = 'Type the number only. The unit has a field of its own.';
  for (const text of [
    '12 orders',
    '12%',
    '$12',
    '-$12',
    '12€',
    '5 min',
    '1,200 orders',
  ])
    expect(problem('number', text), text).toBe(unit);
  for (const text of ['lots', '-', '.', '1/2', '5.', '+5', '1 200', '12-15'])
    expect(problem('number', text), text).toBe(`"${text}" is not a number.`);
});

test.each([
  ['about 1,200', '"about 1,200" is not a number.'],
  [',', '"," is not a number.'],
  [' lots ', '"lots" is not a number.'],
  ['about 12 orders', '"about 12 orders" is not a number.'],
  ['about $12', '"about $12" is not a number.'],
  ['-1,200', 'Type numbers without commas, such as 1000 or 1.5.'],
  ['12,500.75', 'Type numbers without commas, such as 1000 or 1.5.'],
  ['1,200€', 'Type the number only. The unit has a field of its own.'],
  ['$1,200', 'Type the number only. The unit has a field of its own.'],
  ['-12 orders', 'Type the number only. The unit has a field of its own.'],
  ['$ 12', 'Type the number only. The unit has a field of its own.'],
  ['$-12', 'Type the number only. The unit has a field of its own.'],
])('R4: what is wrong with %j', (text, words) => {
  expect(problem('number', text)).toBe(words);
});

test('R4: a % counts only at the end, also with spaces after it', () => {
  expect(value('share', ' 82% ')).toBe(8200);
  expect(problem('share', '8%2')).toBe('"8%2" is not a number.');
});

test('R4: a share goes from 0 to 100, and one % is fine', () => {
  expect(value('share', '0')).toBe(0);
  expect(value('share', '100')).toBe(10000);
  expect(value('share', '82%')).toBe(8200);
  expect(value('share', '82.5 %')).toBe(8250);
  for (const text of ['101', '-1', '100.01', '101%'])
    expect(problem('share', text), text).toBe('A share goes from 0 to 100.');
  for (const text of ['%', '82%%', '82 percent'])
    expect(problem('share', text), text).toBe(`"${text}" is not a number.`);
  // Without a kind, it can still become a share.
  expect(value('', '82%')).toBe(8200);
});

test('R5: numbers are shown without zeros that say nothing', () => {
  expect([0, 100, 1000, 1250, 5, -25050].map(showNumber)).toEqual([
    '0',
    '1',
    '10',
    '12.5',
    '0.05',
    '-250.5',
  ]);
});

test('R3: the same words in other letters or spaces', () => {
  expect(isSameText('All  orders ', 'all orders')).toBe(true);
  expect(isSameText('All orders', 'Allorders')).toBe(false);
});

test('R11: the words that a choice can be', () => {
  for (const [part, choices] of Object.entries(CHOICES))
    for (const [id, { words }] of Object.entries(choices)) {
      expect(readChoice(part, words)).toBe(id);
      expect(isChoice(part, id)).toBe(true);
    }
  expect(readChoice('kind', ' Percentage ')).toBe('share');
  expect(readChoice('kind', '%')).toBe('share');
  expect(readChoice('kind', 'count')).toBe('number');
  expect(readChoice('kind', 'other')).toBe('other');
  expect(readChoice('every', 'Monthly')).toBe('month');
  expect(readChoice('every', 'each  day')).toBe('day');
  expect(readChoice('better', 'UP')).toBe('higher');
  expect(readChoice('better', 'down')).toBe('lower');
  expect(readChoice('kind', '  ')).toBe('');
  expect(readChoice('kind', 'ratio')).toBeNull();
  expect(readChoice('kind', 'constructor')).toBeNull();
  expect(isChoice('kind', 'toString')).toBe(false);
});
