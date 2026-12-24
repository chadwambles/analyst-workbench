import { expect, test } from 'vitest';
import {
  CHOICES,
  choiceWords,
  groupOf,
  isChoice,
  readChoice,
} from './values.js';

test.each([
  ['high', 'high', 'Manage closely'],
  ['high', 'low', 'Keep satisfied'],
  ['low', 'high', 'Keep informed'],
  ['low', 'low', 'Monitor'],
])('R4. Influence %s and interest %s is "%s"', (influence, interest, words) => {
  expect(groupOf({ influence, interest }).words).toBe(words);
});

test('R4. Someone with only one of the two is in no group', () => {
  expect(groupOf({ influence: 'high', interest: '' })).toBeUndefined();
  expect(groupOf({ influence: '', interest: 'low' })).toBeUndefined();
});

test.each([
  ['influence', 'High', 'high'],
  ['interest', ' LOW ', 'low'],
  ['influence', '', ''],
  ['result', '', ''],
  ['result', 'not tested yet', ''],
  ['result', 'Held up', 'held'],
  ['result', 'was  wrong', 'wrong'],
  ['result', "Can't tell yet", 'unclear'],
  ['result', 'Can\u2019t tell yet', 'unclear'],
])('R11. Reads the %s "%s"', (part, text, value) => {
  expect(readChoice(part, text)).toEqual({ value });
});

test('R11. Says which words it can be', () => {
  expect(readChoice('interest', ' Medium ').problem).toBe(
    '"Medium" is not an interest. It can be High or Low.',
  );
  expect(readChoice('result', 'Yes').problem).toBe(
    '"Yes" is not a result. It can be Not tested yet, Held up, Was wrong or Can\'t tell yet.',
  );
});

test('every choice is read back from its own words', () => {
  for (const [part, choices] of Object.entries(CHOICES)) {
    for (const [value] of choices) {
      expect(isChoice(part, value)).toBe(true);
      expect(readChoice(part, choiceWords(part, value))).toEqual({ value });
    }
    expect(isChoice(part, 'medium')).toBe(false);
  }
});

test('R11. What is not a choice is shown as typed, and cut when long', () => {
  const start = (text) =>
    readChoice('result', text).problem.split(' is not')[0];
  expect(start('Heldup')).toBe('"Heldup"');
  expect(start('x'.repeat(60))).toBe(`"${'x'.repeat(60)}"`);
  expect(start('x'.repeat(61))).toBe(`"${'x'.repeat(60)}..."`);
});
