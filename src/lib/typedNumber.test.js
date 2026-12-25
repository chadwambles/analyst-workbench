import { expect, test } from 'vitest';
import { typedNumber } from './typedNumber.js';

test.each([
  ['1', 1],
  [' 60 ', 60],
  ['007', 7],
  ['0', null],
  ['61', null],
  ['2.5', null],
  ['ten', null],
  ['', null],
  ['-3', null],
  ['3 days', null],
])('a whole number from 1 to 60: "%s"', (text, number) => {
  expect(typedNumber(text, { min: 1, max: 60 })).toBe(number);
});

test.each([
  ['0.5', 0.5],
  ['12', 12],
  ['2.25', null],
  ['12.1', null],
  ['.5', null],
  ['2.', null],
  ['2,5', null],
])('one digit after the point, from 0.5 to 12: "%s"', (text, number) => {
  expect(typedNumber(text, { min: 0.5, max: 12, decimals: 1 })).toBe(number);
});

test.each([
  ['1,250', 1250],
  ['1,250,000.75', 1250000.75],
  ['12,50', null],
  ['1250,000', null],
])('commas only between groups of three: "%s"', (text, number) => {
  expect(typedNumber(text, { min: 0, max: 1e9, decimals: 2 })).toBe(number);
});
