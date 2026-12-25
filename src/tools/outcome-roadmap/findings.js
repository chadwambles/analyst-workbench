// What the tool finds in an item of a roadmap. Rules R8 to R10 and R14 in
// specs/outcome-roadmap.md.
import { isFilled, isSameText } from '../../lib/sheet/work.js';

// The words of a pattern, not inside another word.
const whole = (words, flags = 'iu') =>
  new RegExp(`(?<![\\p{L}\\p{N}])(?:${words})(?![\\p{L}\\p{N}])`, flags);

const MAKING =
  'add|adding|build|building|create|creating|deliver|delivering|deploy|deploying|design|designing|' +
  'develop|developing|finish|finishing|implement|implementing|install|installing|integrate|' +
  'integrating|launch|launching|make|making|migrate|migrating|release|releasing|replace|replacing|' +
  'roll out|rolling out|ship|upgrade|upgrading';
const STARTS = new RegExp(`^(?:to )?(${MAKING})(?![-\\p{L}\\p{N}])`, 'iu');
const ENDS =
  /(?<![\p{L}\p{N}])(?:(?:is|are) live|is (?:done|ready|built|launched|released)|works|goes live|exists)$/iu;

const NUMBER = whole(
  'zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|' +
    'thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|' +
    'seventy|eighty|ninety|' +
    'hundred|thousand|million|half|third|quarter|once|twice|double|none|every|everyone|everybody|all|nobody|never',
);

const MONTHS =
  'January|February|April|June|July|August|September|October|November|December|' +
  'Jan|Feb|Apr|Jun|Jul|Aug|Sept|Sep|Oct|Nov|Dec';
const TIMES =
  '(?:by|by the|this|next) (?:summer|winter|spring|fall|autumn)|' +
  '(?:this|next) (?:year|quarter|month)|end of (?:the )?year';
const DAY = '(?:0?[1-9]|[12]\\d|3[01])';
const MONTH = '(?:0?[1-9]|1[0-2])';
const FRACTION = '(?:1/[234]|2/3|3/4)';
// "24/7" has no month in front, "1/2" is a half, and "9/10 of them" is a part.
const SHORT_DAY = whole(`(?!${FRACTION})${MONTH}/${DAY}(?!/|\\s+of)`);
const DATES = [
  whole(`20[2-9]\\d-${MONTH}-${DAY}`),
  whole(`${MONTH}/${DAY}/(?:20)?\\d{2}`),
  whole(`(?:May|Mar) ${DAY}`),
  whole(`${MONTHS}|Q[1-4]|20[2-9]\\d|${TIMES}`),
  // Only with a capital, and not in front, where every word has one.
  whole('(?<!^)(?:May|March)', 'u'),
];

const tidy = (text) => text.trim().replace(/\s+/g, ' ');
const withoutPeriod = (text) => tidy(text).replace(/\.$/, '').trimEnd();

function featureIn({ text, result }) {
  const words = withoutPeriod(result);
  const start = STARTS.exec(words);
  if (start) return { place: 'start', word: start[1].toLowerCase() };
  if (isFilled(words) && isSameText(words, withoutPeriod(text)))
    return { place: 'again' };
  const end = ENDS.exec(words);
  return end && { place: 'end', word: end[0].toLowerCase() };
}

// The first date in a text, as it was typed, or undefined.
function dateIn(text, patterns) {
  const found = patterns
    .map((pattern) => pattern.exec(tidy(text)))
    .filter(Boolean);
  found.sort((a, b) => a.index - b.index || b[0].length - a[0].length);
  return found[0]?.[0];
}

// R10. The first part with a date: { part, word }, or undefined.
function lateDate(item) {
  if (item.when !== 'later') return undefined;
  return ['text', 'result', 'seen']
    .map((part) => ({
      part,
      // Where people count, "9/10" is no day.
      word: dateIn(item[part], part === 'seen' ? DATES : [SHORT_DAY, ...DATES]),
    }))
    .find(({ word }) => word);
}

const hasNumber = (text) => /\d/.test(text) || NUMBER.test(text);

// What is wrong with an item, by kind, or nothing: { feature: { place, word },
// noNumber, date: { part, word } }.
export const findingsOf = (item) => ({
  feature: featureIn(item),
  noNumber: isFilled(item.seen) && !hasNumber(item.seen),
  date: lateDate(item),
});

// R14. A line for each kind.
export function linesOf(item) {
  const { feature, noNumber, date } = findingsOf(item);
  return [
    feature &&
      (feature.place === 'again'
        ? 'Only a feature. It just repeats the item.'
        : `Only a feature: "${feature.word}". What changes for people?`),
    noNumber && 'No number under "How you will see it". How many, or how much?',
    date && `A date under later: "${date.word}". Can you promise it?`,
  ].filter(Boolean);
}

// For the exports.
export function foundWords(item) {
  const { feature, noNumber, date } = findingsOf(item);
  return [
    feature && 'Only a feature',
    noNumber && 'No number',
    date && `Date under later: "${date.word}"`,
  ]
    .filter(Boolean)
    .join('; ');
}
