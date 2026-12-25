// Questions that get a polite answer and not a true one: R9 to R13 in
// specs/interview-planner.md. Found with lists of words.
import { isFilled, plain } from '../../lib/sheet/work.js';

const AUXILIARY =
  'do|does|did|is|are|was|were|will|would|can|could|should|have|has';
// As in "don't you" and "isn't it", also without the apostrophe.
const TURNED =
  "(?:(?:do|does|did|is|are|was|were|would|wo|ca|could|should|have|has)n'?t)";
const PEOPLE = '(?:i|you|he|she|it|we|they|this|that|there)';

// With the letters of every language, so that "café" is one word.
const LETTER = '[\\p{L}\\p{N}_]';
const find = (pattern) => new RegExp(pattern, 'u');
const anyOf = (words) =>
  find(`(?<!${LETTER})(?:${words.join('|')})(?!${LETTER})`);

// The start of a sentence, also in quotes and after "So,".
const START = '(?:^|[.!?]\\s*)["\u201c(]*(?:(?:and|but|so|well),? )?';

const LEADING = [
  // "Don't worry about names." is kind, and asks nothing.
  find(
    `${START}(${TURNED} (?!(?:worry|forget|hesitate|mind|be)(?!${LETTER}))(?:${LETTER}|')+)`,
  ),
  find(
    `,\\s*(right|correct|yes|no|ok|agreed|(?:${TURNED}|${AUXILIARY}) ${PEOPLE})(?:\\s*[?!.]|\\s*$)`,
  ),
  find('[.!] (right|correct) ?\\?'),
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

// Not at the start, as in "And who fixes it?". A word such as "is" only starts a
// second question when somebody or something comes after it.
const TWO = find(
  `(?:${LETTER}|[^\\s.!?]) (?:and|or|but|&),? (?:if so,? )?(?:what|why|how|when|where|who|which|(?:${AUXILIARY}) (?:${PEOPLE}|the|a|an|your|their|his|her|our|my|people|somebody|someone|anybody|anyone))(?!${LETTER})`,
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
  /^if you (?:could|had) .*(?:what|which|which \w+) would you (?:ask|change|choose|do|fix|keep|pick|remove|start|take)/;
// "If you could change one thing, what would you change?" is a way to hear a wish.
export const wouldWords = (text) =>
  WISH.test(toRead(text)) ? '' : firstWords(WOULD, text);

// What looks like two questions and is one.
const ONE = [
  // "Between the call and when somebody comes."
  find(`(?<=between [^.!?]*) and when(?!${LETTER})`),
  // "When it is busy or when it rains", but not "When does it start or when...".
  find(`(?<=(?:${LETTER}|,) when [^.!?]*) or when(?!${LETTER})`),
  // "When to stop and when to go on."
  find('(?<=(what|how|when|where|who|which) to [^.!?]*) (?:and|or) \\1 to '),
  // "Who gets it and who doesn't."
  find(`(?<=who [^.!?]*) (?:and|or) who (?:${AUXILIARY})(?:n't| not)`),
  // "Tell me about the last one, and what happened then."
  find(`(?<=(?:tell|walk) (?:me|us) [^.!?]*) and what happened(?!${LETTER})`),
];

export const asksTwo = (text) => {
  const left = ONE.reduce((rest, one) => rest.replace(one, ''), toRead(text));
  return /\?.*[\p{L}\p{N}].*\?/u.test(left) || TWO.test(left);
};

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
