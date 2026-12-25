// What the tool finds in the words of a request. Rules R8 to R12 in
// specs/data-request.md.
import { isFilled } from '../../lib/sheet/work.js';
import { asksTwo } from '../../lib/questionWords.js';
import { oneOf, onlyWords, tidy, whole, wordFinder } from '../../lib/words.js';

const HAND_OVER = new RegExp(
  `^(?:(?:please|hi|hello)[,!]? )*(?:can|could|would|will) you (?:please )?${
    whole(
      'send|give|export|pull|get|share|provide|show|run|make|create|build|prepare|extract|download|email',
    ).source
  }`,
  'iu',
);
const ASKING =
  'how|what|which|who|whose|where|when|why|whether|if|do|does|did|is|are|was|were|can|could|will|would|should|has|have|had';
const STARTS_ASKING = new RegExp(
  `^(?:(?:in|on|at|by|for|to|from|of|with|about|since|until|during|under|over) )?(?:${ASKING})(?![\\p{L}\\p{N}])`,
  'iu',
);
const WANTS_TO_KNOW = whole(
  "(?:know|learn|find out|understand|see|tell|check|decide|wonder)(?: [\\p{L}\\p{N}']+){0,2} (?:how|what|which|who|whose|where|when|why|whether|if)",
);

const asksForData = (text) => {
  const words = tidy(text);
  return (
    HAND_OVER.test(words) ||
    !(
      /[?\uff1f\u061f]/.test(words) ||
      STARTS_ASKING.test(words) ||
      WANTS_TO_KNOW.test(words)
    )
  );
};

const everythingIn = wordFinder([
  'all the data',
  'all data',
  'all of the data',
  'all our data',
  'all your data',
  'all the fields',
  'all fields',
  'all the columns',
  'all columns',
  'every column',
  'every field',
  'all the tables',
  'all tables',
  'the whole table',
  'the whole database',
  'the entire table',
  'the entire database',
  'full export',
  'complete export',
  'full dump',
  'data dump',
  'raw data',
  'everything',
  'anything you have',
  'whatever you have',
  'all you have',
  'just in case',
]);

const NO_DECISION = new RegExp(
  `^(?:(?:it is|it's|it would be|that is|that's|just|only|i am|i'm|we are|we're|we|i|out of) )*?(${oneOf(
    [
      'just in case',
      'nice to know',
      'nice to have',
      'good to know',
      'for information',
      'for your information',
      'FYI',
      'curious',
      'curiosity',
      'no decision',
      'nothing yet',
      'not sure yet',
      "don't know yet",
      'to be decided',
      'TBD',
    ],
  )})(?![\\p{L}\\p{N}])`,
  'iu',
);

export const noDecisionWords = (text) =>
  NO_DECISION.exec(tidy(text))?.[1] ?? '';

export const isNoDay = onlyWords([
  'asap',
  'as soon as possible',
  'soon',
  'now',
  'today if possible',
  'urgent',
  'urgently',
  'whenever',
  'whenever you can',
  'when you can',
  'no rush',
  'no hurry',
  'tbd',
  'later',
  'yesterday',
  'right away',
  'immediately',
]);

// In the order of R14: [{ kind, words, part }]. part: where the words are.
export function findingsOf({ text, part }) {
  if (!isFilled(text)) return [];
  const found = [];
  if (asksForData(text)) found.push({ kind: 'data', part: 'text' });
  const inText = everythingIn(text);
  const words = inText || everythingIn(part);
  if (words) {
    found.push({ kind: 'everything', words, part: inText ? 'text' : 'part' });
  }
  if (asksTwo(text)) found.push({ kind: 'two', part: 'text' });
  return found;
}

const LINES = {
  data: () => 'Asks for data. What do you want to know from it?',
  everything: (words) =>
    `Asks for everything: "${words}". What is the least data that would answer it?`,
  two: () => 'Looks like two questions. Ask them one at a time.',
};
const SHORT = {
  data: () => 'Asks for data',
  everything: (words) => `Asks for everything: "${words}"`,
  two: () => 'Two questions',
};

export const linesOf = (question) =>
  findingsOf(question).map(({ kind, words }) => LINES[kind](words));

// For the exports.
export const foundWords = (question) =>
  findingsOf(question)
    .map(({ kind, words }) => SHORT[kind](words))
    .join('; ');
