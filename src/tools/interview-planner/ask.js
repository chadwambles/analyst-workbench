// Questions that get a polite answer and not a true one: R9 to R13 in
// specs/interview-planner.md. Found with lists of words.
import {
  anyOf,
  asksTwo,
  find,
  firstWords,
  leadingWords,
  LETTER,
  START,
  toRead,
} from '../../lib/questionWords.js';
import { isFilled } from '../../lib/sheet/work.js';

export { asksTwo, leadingWords };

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
    `(?<!(?:did (?:you|they|he|she|it|the \\p{L}+) (?:think|expect|hope|say)|thought|expected|hoped|said|told you) )(?:would you|you would|you'd(?! ${DONE}(?!${LETTER})))(?! (?:please )?${POLITE}(?!${LETTER}))`,
  ]),
  anyOf([
    "(?:will you|you will|you'll) (?:use|buy|pay|need|want|like|try|switch)",
  ]),
  anyOf([
    'would (?:people|they|customers|users|your)',
    'would (?:a|an|the) \\p{L}+ help',
    'could you see yourself',
  ]),
  anyOf([
    'would (?:this|that|it|anyone|anybody|somebody|someone) (?:help|use|buy|pay|want|like|be (?:better|easier|good|great|helpful|nice|useful))',
  ]),
  anyOf([
    `(?<!${ASKED} )if we (?:add|added|build|built|had|made|make|offer|offered)`,
  ]),
  // "Which form tells you if there was a mistake?" is about something else.
  find(`(?:${START}|what )(if there (?:was|were))(?!${LETTER})`),
];

const WISH =
  /^if you (?:could|had) .*(?:what|which|which \w+) would you (?:ask|change|choose|do|fix|keep|pick|remove|start|take)/;
// "If you could change one thing, what would you change?" is a way to hear a wish.
export const wouldWords = (text) =>
  WISH.test(toRead(text)) ? '' : firstWords(WOULD, text);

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
