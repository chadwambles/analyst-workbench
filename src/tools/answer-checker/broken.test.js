// What breaker found.
import { expect, test } from 'vitest';
import { fromText } from '../../lib/sheet/in.js';
import { toMarkdown } from '../../lib/sheet/out.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import {
  copyNote,
  isChecked,
  joinWithNext,
  saidBefore,
  sheet,
  TOO_LONG,
  WHERE_TOO_LONG,
  withWords,
} from './logic.js';
import { allClaims } from './split.js';
import { wrongSum } from './sums.js';

const answerOf = (rows) => ({
  ...createItem(sheet, 'a1', '2027-01-01T00:00:00.000Z'),
  text: 'It opened in 2014.',
  claims: rows.map((parts, at) => newRow(sheet, 'claims', `c${at + 1}`, parts)),
});
const SURE = {
  claim: 'It opened in 2014.',
  matters: 'work',
  how: 'other',
  where: 'p1',
  result: 'right',
};

test('the same words bring back what was said about them, and nothing else', () => {
  const [claim] = answerOf([{ ...SURE, keep: 'Old' }]).claims;
  const typed = withWords(claim, `${SURE.claim}x`);
  expect(typed.claim).toMatchObject({ result: '', keep: '' });
  const more = { ...typed.claim, where: 'Page 9', matters: 'harm' };
  const back = withWords(more, SURE.claim, typed.was);
  expect(back.claim).toEqual({ ...claim, where: 'Page 9', matters: 'harm' });
  expect(back.was).toBeUndefined();
});

test('the same words typed in place of the same words change nothing', () => {
  const [claim] = answerOf([SURE]).claims;
  expect(withWords(claim, SURE.claim)).toEqual({ claim, was: undefined });
});

test('words that changed twice still know the first ones', () => {
  const [claim] = answerOf([SURE]).claims;
  const one = withWords(claim, 'It opened in 19');
  const two = withWords(one.claim, 'It opened in 1999.', one.was);
  expect(saidBefore(two.claim, two.was).said.result).toBe('right');
  expect(withWords(two.claim, SURE.claim, two.was).claim).toEqual(claim);
});

test('what was said is not brought back over something newer', () => {
  const [claim] = answerOf([SURE]).claims;
  const typed = withWords(claim, 'It opened in 1999.');
  // Another tab, or a backup.
  for (const newer of [
    { ...claim, result: 'wrong' },
    { ...typed.claim, result: 'wrong' },
  ]) {
    expect(saidBefore(newer, typed.was)).toBeUndefined();
    const other = withWords(newer, 'Else.', typed.was);
    expect(withWords(other.claim, newer.claim, other.was).claim).toEqual(newer);
  }
});

test('nothing said is nothing to ask about', () => {
  const [claim] = answerOf([{ claim: 'It opened in 2014.' }]).claims;
  expect(withWords(claim, 'Else.').was).toBeUndefined();
});

test('a long list of AIs takes no time', () => {
  const where = `${'ai chatbot '.repeat(26)}x`;
  const start = performance.now();
  expect(isChecked({ ...SURE, where })).toBe(true);
  expect(performance.now() - start).toBeLessThan(200);
});

test('wrong claims without a decision are named in the note', () => {
  const wrong = { ...SURE, result: 'wrong' };
  expect(copyNote(answerOf([wrong, wrong]))).toContain(
    "2 wrong (we haven't said what we did)",
  );
});

test('an answer with an empty claim comes back from its own export', () => {
  const answer = answerOf([SURE, {}]);
  const { found } = fromText(sheet, toMarkdown(sheet, answer));
  expect(found[0].value.claims.map(({ claim }) => claim)).toEqual([
    SURE.claim,
    '',
  ]);
});

test('the whole group is none of its parts', () => {
  const say = (words) => wrongSum(words)?.words ?? '';
  expect(
    say('Of the 80 visitors, 40 came by car and 35 by bus, 90 in total.'),
  ).toBe('');
  expect(say('40 came by car and 35 by bus, 90 in total.')).toContain('75');
});

test.each(['chatbot, AI', 'ChatGPT and Gemini', 'AI / AI chat', 'an AI.'])(
  '"%s" is no place where somebody looked',
  (where) => expect(isChecked({ ...SURE, where })).toBe(false),
);
test.each(['AI report 2024, page 3', 'Aiden', 'and', ',', 'AI Act, article 5'])(
  '"%s" can be a place',
  (where) => expect(isChecked({ ...SURE, where })).toBe(true),
);

test('"5 p.m." ends a sentence only when another one starts', () => {
  const claims = (text) => allClaims(text).map((one) => one.text);
  expect(claims('At 5 p.m. John Smith left the building.')).toEqual([
    'At 5 p.m. John Smith left the building.',
  ]);
  expect(claims('It opens at 5 p.m. The bar has 9 seats.')).toHaveLength(2);
});

test('the headings of a table are no claim', () => {
  const table = '| Month | 2022 | 2023 |\n|---|---|---|\n| May | 12 | 9 |';
  expect(allClaims(table).map(({ text }) => text)).toEqual([
    'Month: May. 2022: 12. 2023: 9.',
  ]);
});

test('what is too long to join is named', () => {
  const long = { where: 'x'.repeat(160) };
  expect(
    joinWithNext(
      answerOf([
        { ...SURE, ...long },
        { ...SURE, where: 'y'.repeat(160) },
      ]),
      'c1',
    ).problem,
  ).toBe(WHERE_TOO_LONG);
  const words = { ...SURE, claim: 'x'.repeat(600) };
  expect(joinWithNext(answerOf([words, words]), 'c1').problem).toBe(TOO_LONG);
});
