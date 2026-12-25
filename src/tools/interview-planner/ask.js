// Questions that get a polite answer and not a true one: R9 to R13 in
// specs/interview-planner.md. Found with lists of words.
import { isFilled, plain } from '../../lib/sheet/work.js';

const AUXILIARY =
  'do|does|did|is|are|was|were|will|would|can|could|should|have|has';
// As in "don't you" and "isn't it".
const TURNED =
  "(?:don't|doesn't|didn't|isn't|aren't|wasn't|weren't|wouldn't|won't|can't|couldn't|shouldn't|haven't|hasn't)";
const PEOPLE = '(?:i|you|he|she|it|we|they|this|that|there)';

const anyOf = (words) => new RegExp(`(?<!\\w)(?:${words.join('|')})(?!\\w)`);

const LEADING = [
  new RegExp(`(?:^|[.!?]\\s*)(${TURNED} [\\w']+)`),
  new RegExp(
    `,\\s*(right|correct|yes|no|ok|agreed|(?:${TURNED}|${AUXILIARY}) ${PEOPLE})[?!.\\s]*$`,
  ),
  anyOf([
    'do you agree',
    'would you agree',
    'would you say',
    'of course',
    'obviously',
    'surely',
    'clearly',
    'as you know',
    'everybody knows',
    'everyone knows',
  ]),
  anyOf([
    'how (?:annoying|bad|better|difficult|easy|faster|frustrating|good|great|hard|helpful|important|much better|much easier|much faster|slow|terrible|useful)',
  ]),
];

const POLITE = 'tell|show|describe|explain|walk|give|mind|share|draw|say';
const WOULD = [
  anyOf([`(?:would you|you would|you'd)(?! (?:${POLITE})(?!\\w))`]),
  anyOf([
    "(?:will you|you will|you'll) (?:use|buy|pay|need|want|like|try|switch)",
  ]),
  anyOf(['would (?:people|they|customers|users|your)']),
  anyOf([
    'if we (?:add|added|build|built|had|made|make|offer|offered)',
    'if there (?:was|were)',
  ]),
];

const TWO = anyOf([
  `(?:and|or|but) (?:if so,? )?(?:what|why|how|when|where|who|which|${AUXILIARY})`,
]);

const toRead = (text) => plain(text).replace(/[\u2018\u2019]/g, "'");

// The words that the first of these patterns finds, or ''.
function firstWords(patterns, text) {
  for (const pattern of patterns) {
    const found = pattern.exec(toRead(text));
    if (found) return found[1] ?? found[0];
  }
  return '';
}

export const leadingWords = (text) => firstWords(LEADING, text);
export const wouldWords = (text) => firstWords(WOULD, text);

export const asksTwo = (text) =>
  /\?.*[\p{L}\p{N}].*\?/u.test(toRead(text)) || TWO.test(toRead(text));

// Which kind of question to look at: 'leading', 'two', 'would' or null.
export function problemOf({ text, why }) {
  if (isFilled(why)) return null;
  if (leadingWords(text)) return 'leading';
  if (asksTwo(text)) return 'two';
  return wouldWords(text) ? 'would' : null;
}

// R12. For each goal the numbers of its questions.
export const questionsFor = ({ goals, questions }) =>
  goals
    .filter(({ text }) => isFilled(text))
    .map(({ id, text }) => ({
      id,
      text: text.trim(),
      numbers: questions.flatMap(({ goal }, index) =>
        goal === id ? [index + 1] : [],
      ),
    }));

export const forNothing = ({ questions }) =>
  questions.flatMap(({ text, goal }, index) =>
    isFilled(text) && !goal ? [index + 1] : [],
  );

// R13.
export const toTakeAlong = ({ questions }) =>
  questions.map(({ text }) => text.trim()).filter(Boolean);

// What "Copy questions" copies.
export const questionList = (interview) =>
  [
    `Questions for ${(isFilled(interview.who) ? interview.who : interview.title).trim()}`,
    '',
    ...toTakeAlong(interview).map((text, index) => `${index + 1}. ${text}`),
    '',
  ].join('\n');
