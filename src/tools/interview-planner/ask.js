// Questions that get a polite answer and not a true one: R9 to R13 in
// specs/interview-planner.md. Found with lists of words.
import { isFilled, plain } from '../../lib/sheet/work.js';

const AUXILIARY =
  'do|does|did|is|are|was|were|will|would|can|could|should|have|has';
// As in "don't you" and "isn't it".
const TURNED =
  "(?:don't|doesn't|didn't|isn't|aren't|wasn't|weren't|wouldn't|won't|can't|couldn't|shouldn't|haven't|hasn't)";
const PEOPLE = '(?:i|you|he|she|it|we|they|this|that|there)';

// With the letters of every language, so that "café" is one word.
const LETTER = '[\\p{L}\\p{N}_]';
const find = (pattern) => new RegExp(pattern, 'u');
const anyOf = (words) =>
  find(`(?<!${LETTER})(?:${words.join('|')})(?!${LETTER})`);

// The start of a sentence.
const START = '(?:^|[.!?]\\s*)';

const LEADING = [
  // "Don't worry about names." is kind, and asks nothing.
  find(
    `${START}(${TURNED} (?!(?:worry|forget|hesitate|mind|be)(?!${LETTER}))(?:${LETTER}|')+)`,
  ),
  find(
    `,\\s*(right|correct|yes|no|ok|agreed|(?:${TURNED}|${AUXILIARY}) ${PEOPLE})(?:[?!.]|\\s*$)`,
  ),
  find(`${START}(would you say)(?!${LETTER})`),
  anyOf([
    // "How do you agree on a date?" is about their work.
    '(?<!(?:how|when|where|who|what|which|why) )do you agree',
    'would you agree',
    'of course',
    'obviously',
    'surely',
    'as you know',
    'everybody knows',
    'everyone knows',
  ]),
  anyOf([
    'how (?:annoying|bad|better|difficult|easy|faster|frustrating|good|great|hard|helpful|important|much better|much easier|much faster|slow|terrible|useful)(?! or )',
  ]),
];

const POLITE =
  '(?:tell|show|describe|explain|walk|mind|draw|say|(?:give|share) (?:me|us|an example|your screen))';
// "When you saw you'd sent it" is "you had".
const DONE =
  '(?:\\p{L}+ed|been|bought|broken|built|chosen|come|done|forgotten|found|given|gone|got|gotten|had|heard|just|kept|left|lost|made|met|paid|put|read|seen|sent|sold|spent|taken|thought|told|written)';
// "Did you find out if we had it?" is about what happened.
const ASKED = '(?:out|know|knew|check|checked|ask|asked|see|saw|sure)';
const WOULD = [
  // "Did you think you would find it?" is about what happened.
  anyOf([
    `(?<!did you (?:think|expect|hope) )(?:would you|you would|you'd(?! ${DONE}(?!${LETTER})))(?! (?:please )?${POLITE}(?!${LETTER}))`,
  ]),
  anyOf([
    "(?:will you|you will|you'll) (?:use|buy|pay|need|want|like|try|switch)",
  ]),
  anyOf(['would (?:people|they|customers|users|your)']),
  anyOf([
    'would (?:this|that|it|anyone|anybody|somebody|someone) (?:help|use|buy|pay|want|like|be (?:better|easier|good|great|helpful|nice|useful))',
  ]),
  anyOf([
    `(?<!${ASKED} )if we (?:add|added|build|built|had|made|make|offer|offered)`,
  ]),
  // "Which form tells you if there was a mistake?" is about something else.
  find(`(?:${START}|what )(if there (?:was|were))(?!${LETTER})`),
];

// Not at the start, as in "And who fixes it?". A word such as "is" only starts a
// second question when somebody or something comes after it.
const TWO = find(
  `(?:${LETTER}|[^\\s.!?]) (?:and|or|but),? (?:if so,? )?(?:what|why|how|when|where|who|which|(?:${AUXILIARY}) (?:${PEOPLE}|the|a|an|your|their|his|her|our|my|people|somebody|someone|anybody|anyone))(?!${LETTER})`,
);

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
const WISH =
  /^if you could .*(?:what|which|which \w+) would you (?:ask|change|choose|do|fix|keep|pick|remove|start|take)/;
// "If you could change one thing, what would you change?" is a way to hear a wish.
export const wouldWords = (text) =>
  WISH.test(toRead(text)) ? '' : firstWords(WOULD, text);

// "Between the call and when somebody comes", and "when it is busy or when it rains".
const ONE_WHEN = find(
  `(?:(?<=between [^.!?]*) and|(?<=(?:${LETTER}|,) when [^.!?]*) or) when(?!${LETTER})`,
);

export const asksTwo = (text) =>
  /\?.*[\p{L}\p{N}].*\?/u.test(toRead(text)) ||
  TWO.test(toRead(text).replace(ONE_WHEN, ''));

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

export const forWhom = ({ who, title }) =>
  `Questions for ${(isFilled(who) ? who : title).trim()}`;

// What "Copy questions" copies.
export const questionList = (interview) =>
  [
    forWhom(interview),
    '',
    ...toTakeAlong(interview).map((text, index) => `${index + 1}. ${text}`),
    '',
  ].join('\n');
