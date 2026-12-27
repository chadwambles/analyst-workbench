// R8, R10, R11 and R12 in specs/assumption-tester.md: what the words say.
import { isFilled } from '../../lib/sheet/work.js';
import { onlyWords, tidy, whole, wordFinder } from '../../lib/words.js';

const list = (words) => words.split(', ');
export const factWord = wordFinder(
  list(
    "obviously, clearly, of course, certainly, definitely, surely, without a doubt, no doubt, undoubtedly, we know, everyone knows, everybody knows, as we all know, it's a fact, proven, guaranteed, always, never, everyone, everybody, nobody, no one, no-one",
  ),
);
// "Ask 20 drivers if they would", with up to five words for who is asked. Asking
// if they can or will do something is a test, so that is not found.
const ASKS = whole(
  "ask (?:\\S+ ){0,5}?(?:(?:if|whether) they(?: would| like| want|'d)|what they think)|ask (?:people|customers|users|them) if(?! they (?:can|could|will)(?![\\p{L}]))",
);
const politeList = wordFinder(
  list(
    'would they use, would you use, would they buy, would you buy, would they pay, would you pay, get feedback, gather feedback, collect feedback, see if people like, see if they like, see what people think, see what they think, see how it goes, see how people react, show them the idea, show people the idea, present the idea, pitch the idea',
  ),
);
const politeWords = (text) => tidy(text).match(ASKS)?.[0] ?? politeList(text);
const isNoStop = onlyWords(
  list(
    "nothing, never, none, no, we don't stop, we won't stop, it can't fail, not applicable, n/a",
  ),
);

// Whether there is a test that is still to be done.
export const hasTest = ({ test, basis }) =>
  isFilled(test) && !['seen', 'wrong'].includes(basis);

// What makes sure that a test can't fail: { part, words }, or null.
export function cantFail(row) {
  if (!hasTest(row)) return null;
  const polite = politeWords(row.test);
  if (polite) return { part: 'test', words: polite };
  const line = tidy(row.stop).replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
  return isNoStop(line) ? { part: 'stop', words: line } : null;
}

export const isLong = (row) => hasTest(row) && row.length === 'longer';

// Each finding in the order of R12: { kind, words }.
const allOf = (row) => [
  ...(row.basis === 'guess' && factWord(row.assumption)
    ? [{ kind: 'fact', words: factWord(row.assumption) }]
    : []),
  ...(cantFail(row)
    ? [{ kind: cantFail(row).part, words: cantFail(row).words }]
    : []),
  ...(isLong(row) ? [{ kind: 'long' }] : []),
];

const LINES = {
  fact: (words) =>
    `"${words}" makes this guess sound like a fact. How would you say it if you weren't sure?`,
  test: (words) =>
    `This test can't fail, because it says "${words}". What could you watch people do instead?`,
  stop: (words) =>
    `This test can't fail, because "${words}" makes you stop. What result would?`,
  long: () =>
    'This test takes longer than a week. What could you find out in a day?',
};
const SHORT = {
  fact: 'Guess written as a fact',
  test: "Test can't fail",
  stop: "Test can't fail",
  long: 'Long test',
};

export const findingsOf = (row) =>
  allOf(row).map(({ kind, words }) => LINES[kind](words));

// For the exports.
export const foundWords = (row) =>
  allOf(row)
    .map(({ kind }) => SHORT[kind])
    .join('; ');
