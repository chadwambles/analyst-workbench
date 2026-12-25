// Questions that give the answer away and two questions in one, found with lists of
// words. For the interview planner and the survey checker: R9 and R10 in
// specs/interview-planner.md.
import { plain } from './sheet/work.js';

const AUXILIARY =
  'do|does|did|is|are|was|were|will|would|can|could|should|have|has';
// As in "don't you" and "isn't it", also without the apostrophe.
const TURNED =
  "(?:(?:do|does|did|is|are|was|were|would|wo|ca|could|should|have|has)n'?t)";
const PEOPLE = '(?:i|you|he|she|it|we|they|this|that|there)';

// With the letters of every language, so that "café" is one word.
export const LETTER = '[\\p{L}\\p{N}_]';
export const find = (pattern) => new RegExp(pattern, 'u');
export const anyOf = (words) =>
  find(`(?<!${LETTER})(?:${words.join('|')})(?!${LETTER})`);

// The start of a sentence, also in quotes and after "So,".
export const START = '(?:^|[.!?]\\s*)["\u201c(]*(?:(?:and|but|so|well),? )?';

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

// Not at the start, as in "And who fixes it?". A word such as "is" only starts a
// second question when somebody or something comes after it.
const TWO = find(
  `(?:${LETTER}|[^\\s.!?]) (?:and|or|but|&),? (?:if so,? )?(?:what|why|how|when|where|who|which|(?:${AUXILIARY}) (?:${PEOPLE}|the|a|an|your|their|his|her|our|my|people|somebody|someone|anybody|anyone))(?!${LETTER})`,
);

export const toRead = (text) => plain(text).replace(/[\u2018\u2019]/g, "'");

// The words that the first of these patterns finds, or ''.
export function firstWords(patterns, text) {
  for (const pattern of patterns) {
    const found = pattern.exec(toRead(text));
    if (found) return found[1] ?? found[0];
  }
  return '';
}

export const leadingWords = (text) => firstWords(LEADING, text);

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
