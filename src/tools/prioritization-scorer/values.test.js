import { describe, expect, test } from 'vitest';
import { choiceList, readChoice, readMethod, readNumber } from './values.js';

describe('R4. Numbers that are typed', () => {
  test.each([
    ['0', 0],
    ['1200', 120000],
    [' 1.25 ', 125],
    ['1.5', 150],
    ['.5', 50],
    ['007', 700],
    ['1000000000', 100000000000],
  ])('reach %s can be used', (text, hundredths) => {
    expect(readNumber('reach', text)).toEqual({ hundredths });
  });

  test.each([
    ['1,000', 'Type numbers without commas, such as 1000 or 1.5.'],
    ['1,5', 'Type numbers without commas, such as 1000 or 1.5.'],
    ['lots', '"lots" is not a number.'],
    ['1/2', '"1/2" is not a number.'],
    ['.', '"." is not a number.'],
    ['-', '"-" is not a number.'],
    ['1.234', 'Use two decimals at most.'],
    ['1000000000.01', 'Numbers can go up to 1000000000.'],
    ['1000000001', 'Numbers can go up to 1000000000.'],
    ['-1', "Reach can't be less than 0."],
  ])('reach %s can not', (text, problem) => {
    expect(readNumber('reach', text)).toEqual({ problem });
  });

  test('an effort has to be more than 0, in both methods', () => {
    for (const part of ['effort', 'work']) {
      for (const text of ['0', '0.00', '-1']) {
        expect(readNumber(part, text).problem).toBe(
          'Effort has to be more than 0.',
        );
      }
      expect(readNumber(part, '0.01')).toEqual({ hundredths: 1 });
    }
  });

  test('empty is not a problem of its own', () => {
    expect(readNumber('reach', '  ')).toBeNull();
  });
});

describe('R15. Scores from their words', () => {
  test.each([
    ['impact', '2', '2'],
    ['impact', 'high', '2'],
    ['impact', '2 High', '2'],
    ['impact', '0,5', '0.5'],
    ['impact', '0,25', '0.25'],
    ['impact', '.5', '0.5'],
    ['impact', ' MASSIVE ', '3'],
    ['confidence', '80', '80'],
    ['confidence', '80%', '80'],
    ['confidence', '80 %', '80'],
    ['confidence', '0.8', '80'],
    ['confidence', '0,8', '80'],
    ['confidence', '1', '100'],
    ['confidence', '0.5', '50'],
    ['confidence', 'Medium', '80'],
    ['confidence', '80% medium', '80'],
    ['value', '13', '13'],
    ['size', '3.0', '3'],
    ['group', 'MUST', 'must'],
    ['group', "won't", 'wont'],
    ['group', 'won\u2019t this time', 'wont'],
    ['group', 'Wont', 'wont'],
    ['group', '', ''],
  ])('%s "%s" is %s', (part, text, value) => {
    expect(readChoice(part, text)).toBe(value);
  });

  test.each([
    ['impact', 'Huge'],
    ['impact', '4'],
    ['impact', '2 Low'],
    ['confidence', '1%'],
    ['confidence', '70%'],
    ['confidence', '8'],
    ['size', '4'],
    ['size', '0'],
    ['group', 'maybe'],
  ])('%s "%s" is none of them', (part, text) => {
    expect(readChoice(part, text)).toBeNull();
  });

  test('a method, in any letter case, and RICE when it is empty', () => {
    expect(['Rice', 'WSJF', 'moscow', ''].map(readMethod)).toEqual([
      'rice',
      'wsjf',
      'moscow',
      'rice',
    ]);
    expect(readMethod('ICE')).toBeNull();
    expect(readMethod('constructor')).toBeNull();
  });

  test('the choices in words', () => {
    expect(choiceList('impact')).toBe('It can be 3, 2, 1, 0.5 or 0.25.');
    expect(choiceList('confidence')).toBe('It can be 100%, 80% or 50%.');
    expect(choiceList('group')).toBe(
      "It can be Must, Should, Could or Won't this time.",
    );
  });
});
