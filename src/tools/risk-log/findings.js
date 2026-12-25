// What the tool finds in the words of a risk. Rules R9 and R10 in
// specs/risk-log.md.

const HAPPENED =
  /(?<![\p{L}\p{N}])(?:already|happened|(?:has|have) (?:failed|stopped|left|broken)|(?:was|were) late|yesterday|last (?:week|month|year))(?![\p{L}\p{N}])/iu;
// "May" inside a text is the month, and at the start it is not.
const isCould = ({ 0: word, index }) => word !== 'May' || index === 0;
const COULD =
  /(?<![\p{L}\p{N}])(?:could|may|might|would|if)(?![\p{L}\p{N}])/giu;

const WORRY =
  /^(?:(?:problem|issue|trouble|delay|complication|challenge|resistance|failure|communication|budget|scope|time|wrong|bad)s?|(?:difficult|uncertaint|qualit|capacit)(?:y|ies))$/i;
const FILLERS = new Set(
  (
    'a an and any are be bad big can could delayed few get go goes have in is it lack late ' +
    'many may might more no not of on or our out poor project run serious some something team ' +
    'technical the there things too unexpected we will with'
  ).split(' '),
);
const MOST_WORDS = 6;

const wordsIn = (text) => text.match(/[\p{L}\p{N}'\u2019]+/gu) ?? [];

function happenedWord(event) {
  const text = event.trim().replace(/\s+/g, ' ');
  const found = HAPPENED.exec(text);
  if (!found) return null;
  const before = [...text.slice(0, found.index).matchAll(COULD)];
  return before.some(isCould) ? null : found[0];
}

function vagueWord(event) {
  const words = wordsIn(event);
  const worry = words.find((word) => WORRY.test(word));
  const isVague =
    words.length <= MOST_WORDS &&
    words.every((word) => WORRY.test(word) || FILLERS.has(word.toLowerCase()));
  return isVague && worry ? worry : null;
}

// What is wrong with what could happen, or null: { kind, word }.
export function findingOf(event) {
  const happened = happenedWord(event);
  if (happened) return { kind: 'happened', word: happened };
  const worry = vagueWord(event);
  return worry && { kind: 'vague', word: worry };
}

const LINES = {
  happened: (word) =>
    `Sounds like it already happened: "${word}". If so, it's an issue, not a risk.`,
  vague: (word) => `Too vague: "${word}". What exactly would go wrong?`,
};
const SHORT = { happened: 'Already happened', vague: 'Too vague' };

// R12.
export const lineOf = ({ kind, word }) => LINES[kind](word);

// For the exports.
export function foundWords(event) {
  const finding = findingOf(event);
  return finding ? `${SHORT[finding.kind]}: "${finding.word}"` : '';
}
