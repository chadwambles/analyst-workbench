import { describe, expect, test } from 'vitest';
import { newRow } from '../../lib/sheet/work.js';
import { cantFail, factWord, findingsOf } from './findings.js';
import { sheet } from './logic.js';

const FACT =
  '"of course" makes this guess sound like a fact. How would you say it if you weren\'t sure?';
const POLITE =
  'This test can\'t fail, because it says "ask if they like". What could you watch people do instead?';
const LONG =
  'This test takes longer than a week. What could you find out in a day?';

describe('R8: a guess that is written as a fact', () => {
  test.each([
    'obviously',
    'clearly',
    'of course',
    'certainly',
    'definitely',
    'surely',
    'without a doubt',
    'no doubt',
    'undoubtedly',
    'we know',
    'as we all know',
    "it's a fact",
    'proven',
    'guaranteed',
    'always',
    'never',
    'everyone',
    'everybody',
    'nobody',
    'no one',
    'no-one',
  ])('"%s" is found, in any letter case, as it was typed', (words) => {
    expect(factWord(`Drivers ${words} want this`)).toBe(words);
    const loud = words.toUpperCase();
    expect(factWord(`Drivers ${loud}, want this.`)).toBe(loud);
  });

  // Both are on the list, and start in the same place. The spec does not say
  // which of the two is named.
  test.each([
    ['Here everyone knows the app', /^everyone( knows)?$/],
    ['Here everybody knows the app', /^everybody( knows)?$/],
  ])('%s', (text, words) => {
    expect(factWord(text)).toMatch(words);
  });

  test.each([
    ['Drivers never call and always pay', 'never'],
    ['Drivers always pay and never call', 'always'],
    ['The app is proven, of course', 'proven'],
  ])('the first one in the text counts: %s', (text, words) => {
    expect(factWord(text)).toBe(words);
  });

  // The spec quotes "of course" where the text has "Of course", so letter case
  // is left open here.
  test('it can be at the start, at the end, or all there is', () => {
    for (const text of [
      'Of course drivers want this',
      'Drivers want this, of course.',
      'of course',
      '=of course',
      '\u{1F680} of course',
    ]) {
      expect(factWord(text).toLowerCase()).toBe('of course');
    }
  });

  test.each([
    '',
    '   ',
    'Most people check the app',
    'Many drivers check the app',
    'Drivers check the app before a shift',
    'A clear and obvious button helps',
    'Drivers nevertheless call',
    'The unproven app works',
    'They leisurely read it',
    'Drivers pick a course',
    'We knew the drivers',
    'Someone calls',
    'never\u00e9',
    'x'.repeat(200),
  ])('nothing is found in %j', (text) => {
    expect(factWord(text)).toBe('');
  });
});

describe("R10: a test that can't fail", () => {
  const STOP = 'Fewer than 8 of 15 open it';

  test.each([
    'ask if they like',
    'ask if they want',
    'ask if they would',
    'ask whether they like',
    'ask whether they want',
    'ask whether they would',
    'ask 20 drivers if they like',
    'ask our best customers whether they would',
    'ask parents if they want',
    "ask drivers if they'd",
    'ask customers what they think',
    'ask people if',
    'ask customers if',
    'ask users if',
    'ask them if',
    'ask what they think',
    'would they use',
    'would you use',
    'would they buy',
    'would you buy',
    'would they pay',
    'would you pay',
    'get feedback',
    'gather feedback',
    'collect feedback',
    'see if people like',
    'see if they like',
    'see what people think',
    'see what they think',
    'see how it goes',
    'see how people react',
    'show them the idea',
    'show people the idea',
    'present the idea',
    'pitch the idea',
  ])('"%s" is found, in any letter case, as it was typed', (words) => {
    expect(cantFail({ test: `First ${words} on Monday`, stop: STOP })).toEqual({
      part: 'test',
      words,
    });
    const loud = words.toUpperCase();
    expect(cantFail({ test: `${loud}.`, stop: '' }).words).toBe(loud);
  });

  test.each([
    '',
    'Ask 20 drivers to sign up',
    'Send a fake schedule change at 6 a.m., and count who opens it',
    'Ask if they will pay $5 today',
    'Task people if needed',
    'Ask customers if they can show their last bill',
    'Ask people if they will pay today',
    'Ask one, two, three, four, five, six people if they like it',
    'See how drivers react',
    'Forget feedback',
    'Collect feedbacks',
    'Show 5 drivers a price, and count who pays',
    'x'.repeat(200),
  ])('%j can fail', (text) => {
    expect(cantFail({ test: text, stop: STOP })).toBeNull();
  });

  test.each([
    'nothing',
    'never',
    'none',
    'no',
    "we don't stop",
    "we won't stop",
    "it can't fail",
    'not applicable',
    'n/a',
    'Nothing',
    'N/A',
  ])('"%s" and nothing more under "Stop if" can\'t fail', (stop) => {
    const plan = { test: 'Ask 20 drivers to sign up' };
    expect(cantFail({ ...plan, stop })).toEqual({ part: 'stop', words: stop });
    expect(cantFail({ ...plan, stop: `${stop}.` }).words).toBe(stop);
    expect(cantFail({ ...plan, stop: `"${stop}"!` }).words).toBe(stop);
  });

  test.each([
    '',
    '   ',
    'Nobody signs up',
    'Nothing happens in a week',
    'None of them open it',
    'No driver opens it',
    'Never more than 3 of 20 open it',
    'nothings',
    '0',
  ])('"Stop if" can be %j', (stop) => {
    expect(cantFail({ test: 'Ask 20 drivers to sign up', stop })).toBeNull();
  });

  test.each(['seen', 'wrong'])('is over once it is "%s"', (basis) => {
    expect(
      cantFail({ test: 'Get feedback', stop: 'Nothing', basis }),
    ).toBeNull();
  });
});

describe('R12: the lines of an assumption', () => {
  const linesOf = (parts) =>
    findingsOf(
      newRow(sheet, 'assumptions', 'a1', {
        assumption: 'Drivers want this',
        basis: 'guess',
        harm: 'stop',
        test: 'Ask 20 drivers to sign up',
        stop: 'Fewer than 5 sign up',
        length: 'day',
        ...parts,
      }),
    );
  const fact = { assumption: 'Drivers of course want this' };
  const polite = { test: 'Then ask if they like it' };
  const long = { length: 'longer' };

  test.each([
    ['nothing', {}, []],
    ['a fact', fact, [FACT]],
    ["a test that can't fail", polite, [POLITE]],
    [
      'nothing to stop for',
      { stop: 'Nothing' },
      [
        'This test can\'t fail, because "Nothing" makes you stop. What result would?',
      ],
    ],
    ['a long test', long, [LONG]],
    ['a week', { length: 'week' }, []],
    ['AC-25: two', { ...fact, ...long }, [FACT, LONG]],
    ['all three', { ...fact, ...polite, ...long }, [FACT, POLITE, LONG]],
  ])('%s', (_, parts, lines) => {
    expect(linesOf(parts)).toEqual(lines);
  });

  test.each(['seen', 'told', ''])(
    'AC-13: the same words are fine when "How you know" is "%s"',
    (basis) => {
      expect(linesOf({ ...fact, basis })).toEqual([]);
    },
  );

  test.each(['seen', 'wrong'])(
    'AC-24: a test is over once it is "%s"',
    (basis) => {
      expect(linesOf({ ...polite, ...long, basis })).toEqual([]);
    },
  );

  test('AC-14: with a reason the line stays', () => {
    expect(linesOf({ ...fact, keep: 'The law says so' })).toEqual([FACT]);
  });
});
