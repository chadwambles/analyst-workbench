// What the checkers of the finished tool found. Rules R4 to R13 in specs/answer-checker.md.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { linesFor } from './lines.js';
import {
  copyNote,
  counts,
  findingsOf,
  isChecked,
  sheet,
  changeClaim,
} from './logic.js';
import { claimsIn, isQuotedIn, sayWhy, strongWordIn } from './split.js';
import { wrongSum, wrongTotals } from './sums.js';

const answerOf = (claims, text = '') => ({
  ...createItem(sheet, 'a1', 'Answer'),
  text,
  claims: claims.map((claim, at) =>
    newRow(sheet, 'claims', `c${at + 1}`, claim),
  ),
});
const SURE = {
  claim: 'The hall has 12 doors.',
  matters: 'work',
  how: 'other',
  where: 'The plan',
  result: 'right',
};
const wordsIn = (answer) => claimsIn(answer).claims.map(({ text }) => text);

// Each of these is right, or can't be known. "\n" is a new line.
const QUIET = readFileSync(new URL('./quiet.sums.txt', import.meta.url), 'utf8')
  .trim()
  .split(/\r?\n/);

describe('sums', () => {
  test('there are enough lines to try', () => {
    expect(QUIET.length).toBeGreaterThan(200);
  });
  test.each(QUIET)('nothing is said about: %s', (line) => {
    expect(wrongSum(line.replaceAll('\\n', '\n'))).toBeNull();
  });

  test.each([
    'Travel: $412\nFood: $153\nTotal: $655',
    '- Travel: $412\n- Food: $153\n- Stay: $210\n- Total: $975',
    '| Item | Cost |\n|---|---|\n| Travel | $412 |\n| Food | $153 |\n| Total | $655 |',
    '- Travel: $412\n- Food: $153\n\n**Total: $655**',
    '| Item | Count | Cost |\n|-|-|-|\n| Pen | 4 | $412 |\n| Cup | 5 | $153 |\n| Total | 9 | $655 |',
  ])('a list with a wrong total is named: %s', (text) => {
    const [found] = wrongTotals(`Here it is.\n\n${text}\n\nThat is all.`);
    expect(found.words).toMatch(
      /make \$(?:565|775), and it says \$(?:655|975)/,
    );
  });

  test('the finding stands at the claim of the line Total', () => {
    const text =
      'Costs in short.\n\n| Item | Cost |\n| - | - |\n| Travel | $412 |\n| Food | $153 |\n| Total | $655 |';
    const claims = claimsIn(text).claims.map(({ text: claim }) => ({ claim }));
    const found = findingsOf(answerOf(claims, text));
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ nr: 5, row: `c${claims.length}` });
    expect(claims.at(-1).claim).toBe('Item: Total. Cost: $655.');
  });

  test('a sum that was corrected or taken out is not asked about again', () => {
    const claim = '40 adults and 35 children make 80 visitors in total.';
    const at = (more) => findingsOf(answerOf([{ ...SURE, claim, ...more }]));
    expect(at({ result: 'wrong', done: 'corrected' })).toEqual([]);
    expect(at({ result: 'wrong', done: 'out' })).toEqual([]);
    expect(at({ result: 'wrong', done: 'left' })).toHaveLength(1);
    expect(at({ result: 'wrong' })).toHaveLength(1);
  });
});

describe('sentences', () => {
  test.each([
    'The U.S. Census Bureau reported 3.4 million moves in Jan. 2023.',
    'They paid $5 million to the U.S. Treasury in 2012.',
    'The fair runs from Sept. 3 to Oct. 5.',
    'It opens on Jan. 12, 2024.',
    'Gen. Ruiz and Capt. Novak met Sen. Hale in 2011.',
    'It has 5 rooms, incl. 2 baths.',
    'Mt. Everest is 8,849 meters high.',
    'See Nos. 4 and 5 in Sec. 3, or call ext. 12.',
  ])('%s is one sentence', (text) => {
    expect(wordsIn(text)).toEqual([text]);
  });
  test('"U.S." can end one', () => {
    expect(wordsIn('She moved to the U.S. The firm has 9 desks.')).toContain(
      'The firm has 9 desks.',
    );
  });

  test.each([
    'The dose is two tablets.',
    'Two out of three patients recovered.',
    'The fine is ten thousand dollars.',
    'Half of the users left.',
    'The deadline is in March.',
    'You must not mix bleach with ammonia.',
    'Ibuprofen is safe during pregnancy.',
    'Smoking causes cancer.',
    'The contract can be cancelled without notice.',
  ])('%s has something to check', (text) => {
    expect(wordsIn(text)).toEqual([text]);
  });
  test.each(['Best regards, The team', 'All the best.', 'You may go in.'])(
    '%s has nothing to check',
    (text) => {
      expect(wordsIn(text)).toEqual([]);
    },
  );
  test('a heading with a number in words is no claim', () => {
    expect(wordsIn('## Two things to know\n\nIt rains.')).toEqual([]);
  });

  test('lines with a name and a value are a claim each', () => {
    expect(wordsIn('Founded: 1998\nStaff: 120\nRooms: 7')).toEqual([
      'Founded: 1998',
      'Staff: 120',
      'Rooms: 7',
    ]);
  });
  test('a source in a list stays whole', () => {
    const lines = [
      '[1] Park, B. (2019). Email onboarding. https://example.org/a',
      '[2] Lee, A. Short forms win.',
    ];
    expect(wordsIn(lines.join('\n'))).toEqual(lines);
  });
  test('a table with short lines and a bar in a cell', () => {
    const text = '| Name | Rooms |\n|-|:-:|\n| A \\| B | 12 |';
    expect(wordsIn(text)).toEqual(['Name: A | B. Rooms: 12.']);
  });

  test('the line says which word it is', () => {
    const claim = 'You can only read them.';
    expect(strongWordIn(claim)).toBe('only');
    expect(sayWhy(['word'], 'only')).toBe('It has the word "only".');
    expect(
      linesFor(newRow(sheet, 'claims', 'c1', { claim }), answerOf([]))[0].ask,
    ).toBe('It has the word "only".');
  });

  test.each([
    [
      'The report "State of the Market in 2024" says that 40 shops closed.',
      false,
    ],
    [
      'According to the manual, press the button "Save and close the window" twice.',
      false,
    ],
    ['Ann Lee said: "We never sell what you write."', true],
  ])('%s: a quote of somebody is %s', (text, is) => {
    expect(isQuotedIn(text)).toBe(is);
  });
});

describe('what counts as checked', () => {
  test.each(['ChatGPT', 'asked Gemini', 'AI chat'])(
    'not with only %s as the place',
    (where) => {
      const row = { ...SURE, where };
      expect(isChecked(row)).toBe(false);
      const note = copyNote(answerOf([row, SURE]));
      expect(note).toContain('We checked 1:');
      expect(note).toContain('1 was only put to an AI, which is no check.');
    },
  );
  test('one that matters and was only put to an AI is still one to check', () => {
    const words = counts(answerOf([{ ...SURE, how: 'ai' }])).map(
      ({ count, words: say }) => `${count} ${say}`,
    );
    expect(words).toEqual(['1 claim', '0 checked', '1 that matters to check']);
  });
  test('not when its words changed since', () => {
    const now = changeClaim(answerOf([SURE, SURE]), 'c2', 'It closed in 1999.');
    expect(counts(now)[1].count).toBe(1);
    expect(copyNote(now)).toContain("1 wasn't checked.");
  });
});

describe('the note', () => {
  test('a link that opens is not called an AI', () => {
    const note = copyNote(answerOf([{ ...SURE, how: 'link' }]));
    expect(note).toContain('1 only had a link that opens, which is no check.');
    expect(note).not.toContain('put to an AI');
  });
  test("what an AI couldn't find was not searched for", () => {
    const note = copyNote(
      answerOf([{ ...SURE, how: 'ai', result: 'unknown' }]),
    );
    expect(note).not.toContain("couldn't be found");
    expect(note).toContain('1 was only put to an AI');
  });
  test('a wrong one without a decision is named', () => {
    const wrong = { ...SURE, result: 'wrong' };
    const note = copyNote(answerOf([{ ...wrong, done: 'out' }, wrong]));
    expect(note).toContain(
      "2 wrong (1 was taken out and for 1 we haven't said what we did)",
    );
  });
  test('who reads it sees that an AI opened the page', () => {
    const note = copyNote(
      answerOf([{ ...SURE, where: 'Agent: https://example.org/a' }, SURE]),
    );
    expect(note).toContain('For 1 of these, an AI opened the page.');
  });
});

describe('the lines under a claim', () => {
  const asksOf = (more) => {
    const item = answerOf([{ ...SURE, ...more }]);
    return linesFor(item.claims[0], item).map(({ ask }) => ask);
  };
  const OWN = "Change it in your own text too. This tool doesn't change it.";
  test('a wrong claim has to be changed in the text itself', () => {
    expect(asksOf({ result: 'wrong', done: 'corrected' })).toContain(OWN);
    expect(asksOf({ result: 'wrong', done: 'out' })).toContain(OWN);
    expect(asksOf({ result: 'wrong', done: 'left' })).not.toContain(OWN);
    expect(asksOf({ result: 'right', done: 'out' })).not.toContain(OWN);
  });
  test('it says before that one reason counts for more', () => {
    const LINK = {
      claim: 'See https://example.org/a.',
      how: 'link',
      where: '',
    };
    expect(asksOf(LINK)).toContain('One reason counts for 2 of these.');
    expect(asksOf({ how: 'link' }).join()).not.toContain('One reason');
  });
});
