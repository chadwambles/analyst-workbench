import { describe, expect, test } from 'vitest';
import { findingOf, lineOf } from './findings.js';

const happened = (word) => ({ kind: 'happened', word });
const vague = (word) => ({ kind: 'vague', word });

const HAPPENED =
  'already,happened,has failed,have failed,has stopped,have stopped,has left,have left,has broken,have broken,was late,were late,yesterday,last week,last month,last year'.split(
    ',',
  );
const WORRIES =
  'problem issue trouble delay difficulty complication challenge uncertainty resistance failure quality communication capacity budget scope time wrong bad'.split(
    ' ',
  );
// Without "bad", which is on both lists.
const FILLERS =
  'a an and any are be big can could delayed few get go goes have in is it lack late many may might more no not of on or our out poor project run serious some something team technical the there things too unexpected we will with'.split(
    ' ',
  );

test.each(['', '   ', '\n\t', "They leave before we've switched over"])(
  '%j has no finding',
  (event) => {
    expect(findingOf(event)).toBeNull();
  },
);

describe('R9: something that has already happened', () => {
  test.each(HAPPENED)('"%s" is found, in any letter case', (words) => {
    expect(findingOf(`The key ${words} here`)).toEqual(happened(words));
    const loud = words.toUpperCase();
    expect(findingOf(`The key ${loud} here`)).toEqual(happened(loud));
  });

  test.each([
    ['AC-18', 'The supplier has already stopped', 'already'],
    ['AC-19', 'The key was stolen last week', 'last week'],
    ['R9', 'Someone finds it already sold', 'already'],
    ['R9', 'It happened.', 'happened'],
  ])('%s: %j is an issue', (_, event, word) => {
    expect(findingOf(event)).toEqual(happened(word));
  });

  test.each(['could', 'may', 'might', 'would', 'if', 'IF'])(
    'not with "%s" somewhere before it',
    (word) => {
      expect(
        findingOf(`The shop ${word} find that the key has already gone`),
      ).toBeNull();
    },
  );

  test('AC-19: "The key could already be gone" is not an issue', () => {
    expect(findingOf('The key could already be gone')).toBeNull();
  });

  test('"could" after it changes nothing', () => {
    expect(findingOf('The key has left and could be sold')).toEqual(
      happened('has left'),
    );
  });

  test.each([
    ['The gift has already gone', 'already'],
    ['Since May the key has left', 'has left'],
    ['The mayor has left', 'has left'],
  ])('"if" and "may" inside another word do not count: %s', (event, word) => {
    expect(findingOf(event)).toEqual(happened(word));
  });

  test.each([
    'The file is downloaded twice',
    'The shop closes last weekend',
    'The key was missing',
    'The delivery is late',
    'May be sold already',
    'The same thing happens again',
  ])('only whole words of the list count: %s', (event) => {
    expect(findingOf(event)).toBeNull();
  });
});

describe('R10: a worry nobody can act on', () => {
  test.each(WORRIES)('"%s" alone is too vague', (word) => {
    expect(findingOf(word)).toEqual(vague(word));
  });

  test.each([
    'problems',
    'issues',
    'troubles',
    'delays',
    'complications',
    'challenges',
    'failures',
    'budgets',
    'difficulties',
    'uncertainties',
    'capacities',
  ])('so is the longer form "%s"', (word) => {
    expect(findingOf(word)).toEqual(vague(word));
  });

  test.each(FILLERS)('"%s" beside it makes it no clearer', (word) => {
    expect(findingOf(`${word} budget`)).toEqual(vague('budget'));
  });

  test.each([
    ['AC-20', 'There could be problems', 'problems'],
    ['AC-21', 'Budget', 'Budget'],
    ['R10', 'Lack of capacity', 'capacity'],
    ['R10', '  There could be PROBLEMS.  ', 'PROBLEMS'],
  ])('%s: %j is too vague', (_, event, word) => {
    expect(findingOf(event)).toEqual(vague(word));
  });

  test('six words can be too vague, and seven cannot', () => {
    expect(findingOf('There could be some serious problems')).toEqual(
      vague('problems'),
    );
    expect(findingOf('There could be a few serious problems')).toBeNull();
  });

  test.each([
    ['AC-21', 'The payment provider changes its prices'],
    ['R10', 'Supplier problems'],
    ['R10', 'There could be payment problems'],
    ['R10', 'Budgeting'],
    ['R10', 'The project will be late'],
    ['R10', 'The project could be delayed'],
    ['R10', 'x'.repeat(200)],
  ])('%s: %j is not too vague', (_, event) => {
    expect(findingOf(event)).toBeNull();
  });
});

test('a text that fits both has happened', () => {
  expect(findingOf('The project was late, big problems')).toEqual(
    happened('was late'),
  );
});

test.each([
  [
    happened('already'),
    'Sounds like it already happened: "already". If so, it\'s an issue, not a risk.',
  ],
  [vague('problems'), 'Too vague: "problems". What exactly would go wrong?'],
])('R12: the line of %j', (finding, line) => {
  expect(lineOf(finding)).toBe(line);
});
