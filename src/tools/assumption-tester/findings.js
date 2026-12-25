// R8, R10, R11 and R12 in specs/assumption-tester.md: what the words say.
import { isFilled } from '../../lib/sheet/work.js';
import { onlyWords, tidy, wordFinder } from '../../lib/words.js';

const list = (words) => words.split(', ');
export const factWord = wordFinder(
  list(
    "obviously, clearly, of course, certainly, definitely, surely, without a doubt, no doubt, undoubtedly, we know, everyone knows, everybody knows, as we all know, it's a fact, proven, guaranteed, always, never, everyone, everybody, nobody, no one",
  ),
);
const politeWords = wordFinder(
  list(
    'ask if they like, ask if they want, ask if they would, ask whether they like, ask whether they want, ask whether they would, ask people if, ask customers if, ask users if, ask them if, ask what they think, would they use, would you use, would they buy, would you buy, would they pay, would you pay, get feedback, gather feedback, collect feedback, see if people like, see if they like, see what people think, see what they think, see how it goes, see how people react, show them the idea, show people the idea, present the idea, pitch the idea',
  ),
);
const isNoStop = onlyWords(
  list(
    "nothing, never, none, no, we don't stop, we won't stop, it can't fail, not applicable, n/a",
  ),
);

// Only with a test. A line that says when to stop means nothing without one.
export function cantFail({ test, stop }) {
  if (!isFilled(test)) return '';
  const line = tidy(stop).replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
  return politeWords(test) || (isNoStop(line) ? line : '');
}

export const isLong = ({ test, length }) =>
  isFilled(test) && length === 'longer';

// Each finding in the order of R12: { kind, words }.
const allOf = (row) => [
  ...(row.basis === 'guess' && factWord(row.assumption)
    ? [{ kind: 'fact', words: factWord(row.assumption) }]
    : []),
  ...(cantFail(row) ? [{ kind: 'polite', words: cantFail(row) }] : []),
  ...(isLong(row) ? [{ kind: 'long' }] : []),
];

const LINES = {
  fact: (words) =>
    `Written as a fact, but it's a guess: "${words}". How would you say it if you weren't sure?`,
  polite: (words) =>
    `This test can't fail: "${words}". What could you watch people do?`,
  long: () =>
    'This test takes longer than a week. What could you find out in a day?',
};
const SHORT = {
  fact: 'Guess written as a fact',
  polite: "Test can't fail",
  long: 'Long test',
};

export const findingsOf = (row) =>
  allOf(row).map(({ kind, words }) => LINES[kind](words));

// For the exports.
export const foundWords = (row) =>
  allOf(row)
    .map(({ kind }) => SHORT[kind])
    .join('; ');
