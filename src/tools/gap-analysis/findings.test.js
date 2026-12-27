import { describe, expect, test } from 'vitest';
import { newRow } from '../../lib/sheet/work.js';
import { findingsOf, sameText, solutionWords } from './findings.js';
import { sheet } from './logic.js';

describe('R8: now and should say the same', () => {
  test.each([
    ['Visitors sign a book', 'The visitors should sign a book.'],
    ['Visitors sign a book', 'Visitors sign a book'],
    ['Visitors sign a book', 'VISITORS sign, a book!'],
    ['Visitors sign a book', ' Visitors  sign   a book '],
    ['The caf\u00e9 opens at 9', 'The cafe opens at 9'],
    ['The cafe\u0301 opens at 9', 'The caf\u00e9 opens at 9'],
    // Nothing is left of these, so the whole text counts.
    ['Always', 'Always'],
  ])('AC-14: %j and %j are the same', (now, wanted) => {
    expect(sameText(now, wanted)).toBe(true);
    expect(sameText(wanted, now)).toBe(true);
  });

  test.each(
    'a an the is are be will should must now today still then'.split(' '),
  )('"%s" is left out, in any letter case', (word) => {
    expect(sameText('Visitors sign books', `Visitors ${word} sign books`)).toBe(
      true,
    );
    expect(
      sameText(
        `${word.toUpperCase()} visitors sign books`,
        'Visitors sign books',
      ),
    ).toBe(true);
  });

  test.each(
    'always can not never was have this yesterday them island'.split(' '),
  )('"%s" counts', (word) => {
    expect(sameText('Visitors sign books', `Visitors ${word} sign books`)).toBe(
      false,
    );
  });

  test.each([
    ['Visitors sign a book', 'Visitors sign a list'],
    ['The guard calls the visitor', 'The visitor calls the guard'],
    ['An answer takes 10 days', 'An answer takes 5 days'],
    ['Always', 'Now'],
    ['Always', 'Visitors sign a book'],
    ['\u{1F44D}', '\u{1F44E}'],
  ])('%j and %j are different', (now, wanted) => {
    expect(sameText(now, wanted)).toBe(false);
  });
});

describe('R9: a gap that is only a solution', () => {
  test.each([
    'buy',
    'build',
    'install',
    'implement',
    'introduce',
    'develop',
    'create',
    'add',
    'hire',
    'replace',
    'automate',
    'set up',
    'roll out',
    'switch to',
    'move to',
    'upgrade',
    'migrate',
  ])('"%s" at the start is found, as it was typed', (word) => {
    for (const typed of [word, word.toUpperCase()]) {
      expect(solutionWords(`${typed} tablets for the desk`)).toBe(typed);
    }
    expect(solutionWords(`The guards ${word} tablets for the desk`)).toBe('');
  });

  // The spec does not say whether the word in front is named too.
  test.each(['We', 'They', 'To', 'Please', 'Need to'])(
    'also after "%s"',
    (word) => {
      expect(solutionWords(`${word} install tablets`)).toMatch(/install$/);
    },
  );

  test.each([
    'need to buy',
    'needs to buy',
    'need to build',
    'needs to build',
    'should buy',
    'should build',
  ])('"%s" is found anywhere', (words) => {
    expect(solutionWords(`The guards ${words} list`)).toBe(words);
    const loud = words.toUpperCase();
    expect(solutionWords(`The guards ${loud} list`)).toBe(loud);
  });

  // The spec calls "no booking app" the whole of it, so "there is" may be left out.
  test.each([
    'no',
    'without',
    'without a',
    'without an',
    'there is no',
    'have no',
    'has no',
    "don't have a",
    "don't have an",
    "doesn't have a",
    "doesn't have an",
    'lack a',
    'lacks a',
    'lack of a',
    'lack of an',
    'missing',
    'need',
    'need a',
    'need an',
    'need new',
    'need more',
    'needs',
    'needs a',
    'needs an',
    'needs new',
    'needs more',
    'should have a',
    'should have an',
  ])('"%s" with a product behind it is found', (words) => {
    expect(solutionWords(`At the desk ${words} booking app`)).toMatch(
      new RegExp(`^(${words}|no) booking app$`),
    );
  });

  test.each([
    'app',
    'application',
    'system',
    'tool',
    'software',
    'platform',
    'dashboard',
    'database',
    'portal',
    'chatbot',
    'AI',
    'CRM',
    'ERP',
    'module',
    'integration',
    'API',
  ])('AC-17: a missing "%s" is found', (product) => {
    for (const typed of [product.toLowerCase(), product.toUpperCase()]) {
      expect(solutionWords(`There is no ${typed}`)).toMatch(
        new RegExp(`^(There is )?no ${typed}$`),
      );
    }
  });

  test('one or two words fit between, and three do not', () => {
    expect(solutionWords('Missing booking app')).toBe('Missing booking app');
    expect(solutionWords('Missing new booking app')).toBe(
      'Missing new booking app',
    );
    expect(solutionWords('Missing quick new booking app')).toBe('');
  });

  test.each([
    '',
    '   ',
    'Two people book the same room',
    'In a fire, nobody knows who is inside',
    "Staff can't tell visitors from new people",
    'Buyers wait for an answer',
    'Building work blocks the door',
    'We set the date twice',
    'We move boxes all day',
    'The desk needs time',
    'Customers need a second visit to finish',
    'Guards need more than ten minutes to find a name',
    'Six orders a day are missing from the system',
    'Orders are missing in the system',
    'No record in CRM',
    'Staff have no access to system',
    'Visitors need a day to get a badge',
    'They needed a list last year',
    'The desk should have the list',
    'Visitors have no badge',
    'No toolbox at the desk',
    'The app is missing',
    'The system is down every Monday',
    'Guards know the system',
    'Nobody can open the database',
    'x'.repeat(200),
    '=1+1',
    '\u{1F525}',
  ])('AC-18: %j is a gap', (gap) => {
    expect(solutionWords(gap)).toBe('');
  });
});

describe('R11: the lines of what was found', () => {
  const FINE = {
    area: 'Signing in',
    now: 'Visitors sign a book',
    wanted: 'The guard can see who is inside',
    gap: 'In a fire, nobody knows who is inside',
    plan: 'close',
  };
  const SAME = { wanted: 'The visitors should sign a book.' };
  const BUY = { gap: 'Buy a booking app' };
  const SAME_LINE = '"Now" and "should" say the same. What\'s the difference?';
  const BUY_LINE =
    'Sounds like a solution: "Buy". What goes wrong today without it?';
  const REASON = { reason: 'The fire service asked for it' };

  test.each([
    ['nothing', {}, []],
    ['the same', SAME, [SAME_LINE]],
    ['a solution', BUY, [BUY_LINE]],
    ['both', { ...SAME, ...BUY }, [SAME_LINE, BUY_LINE]],
    ['the same, with a reason', { ...SAME, ...REASON }, [SAME_LINE]],
    [
      'both, with one reason',
      { ...SAME, ...BUY, ...REASON },
      [SAME_LINE, BUY_LINE],
    ],
    ['only spaces as a reason', { ...BUY, reason: '   ' }, [BUY_LINE]],
    ['a reason and nothing found', REASON, []],
    ['"There is no gap"', { ...SAME, ...BUY, plan: 'none' }, []],
  ])('AC-23: %s', (_, parts, lines) => {
    expect(
      findingsOf(newRow(sheet, 'parts', 'p1', { ...FINE, ...parts })),
    ).toEqual(lines);
  });

  test('an empty part has nothing that is the same', () => {
    expect(findingsOf(newRow(sheet, 'parts', 'p1'))).toEqual([]);
  });
});

test.each([
  ['No one has software for it', ''],
  ['There are no tools for it', 'no tools'],
  ['Build-up of boxes in the hall', ''],
  ['Train times are unknown', ''],
  ['Buy: a new phone', 'Buy'],
  ['"Buy a booking app"', 'Buy'],
  ['- Buy a tool', 'Buy'],
  ['We do not have a booking app', 'do not have a booking app'],
  ["There isn't a booking app", "There isn't a booking app"],
])('R9: "%s" gives "%s"', (gap, words) => {
  expect(solutionWords(gap)).toBe(words);
});

test.each([
  ['Answers take > 5 days', 'Answers take < 5 days', false],
  ['Growth is 5%', 'Growth is -5%', false],
  ['It takes 1.5 days', 'It takes 1 5 days', false],
  ['It takes 1.5 days.', 'It takes 1.5 days', true],
  ['Sign-in is quick', 'Sign in is quick', true],
])('R8: "%s" and "%s"', (now, wanted, isSame) => {
  expect(sameText(now, wanted)).toBe(isSame);
});
