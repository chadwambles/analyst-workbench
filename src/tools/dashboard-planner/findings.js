// What the tool finds in the words of a chart. Rules R8, R9 and R12 in
// specs/dashboard-planner.md.
import { isFilled } from '../../lib/sheet/work.js';
import { onlyWords, tidy, wordFinder } from '../../lib/words.js';

const isNothing = onlyWords([
  'nothing',
  'none',
  'n/a',
  'na',
  'no action',
  'not sure',
  "don't know",
  'unknown',
  'tbd',
  'does nothing',
  'nothing yet',
  'not sure yet',
  'no idea',
  '?',
  '-',
]);
const onlyLooks = wordFinder([
  'keep an eye',
  'keeps an eye',
  'keeping an eye',
  'monitor',
  'monitors',
  'monitoring',
  'monitor it',
  'be aware',
  'is aware',
  'stay informed',
  'stays informed',
  'for information',
  'FYI',
  'just looks',
  'look at it',
  'looks at it',
  'take a look',
  'nice to know',
  'good to know',
  'good to have',
  'know how we are doing',
  'knows how we are doing',
  'see how we are doing',
  'sees how we are doing',
  'track it',
  'tracks it',
  'review it',
  'reviews it',
  'have insight',
  'gain insight',
  'insights',
]);
// Such as "and calls" or ". Calls". In "monitors the calls" it is not something they do.
const ACTS =
  /(?<![\p{L}\p{N}])then(?![\p{L}\p{N}])|(?:^|[,.;:!] ?|(?<![\p{L}\p{N}])(?:and|or|to) )(?:adds?|asks?|books?|buys?|calls?|cancels?|changes?|closes?|cuts?|emails?|fix(?:es)?|gives?|hires?|invites?|lowers?|moves?|offers?|opens?|orders?|pays?|picks?|plans?|raises?|removes?|repairs?|replaces?|schedules?|sends?|sets?|starts?|stops?|switch(?:es)?|talks?|tells?|turns?|visits?|writes?)(?![\p{L}\p{N}])/iu;

export function noActionWords(text) {
  const words = tidy(text);
  if (isNothing(words)) return words;
  return ACTS.test(words) ? '' : onlyLooks(words);
}

const LEFT_OUT = new Set(
  'how many much what is are was were do does did the a an of our we have has there in on for to right now currently number count'.split(
    ' ',
  ),
);
// The words that matter, in one order, for comparing two questions.
function keyOf(text) {
  const words =
    text
      .normalize('NFD')
      .replace(/['\u2018\u2019]s\b/g, ' ')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu) ?? [];
  const kept = words.filter((word) => !LEFT_OUT.has(word));
  return kept.length > 0 ? kept.sort().join(' ') : `all ${words.join(' ')}`;
}

export function sameAs(charts, index) {
  const { question } = charts[index];
  if (!isFilled(question)) return 0;
  const key = keyOf(question);
  return (
    charts
      .slice(0, index)
      .findIndex(
        (chart) => isFilled(chart.question) && keyOf(chart.question) === key,
      ) + 1
  );
}

export function linesOf({ charts }, index) {
  const none = noActionWords(charts[index].act);
  const twin = sameAs(charts, index);
  return [
    none && `Nobody acts on it: "${none}". What does someone do differently?`,
    twin > 0 && `Asks the same question as chart ${twin}.`,
  ].filter(Boolean);
}

// For the exports.
export function foundWords({ charts }, chart) {
  const none = noActionWords(chart.act);
  const twin = sameAs(charts, charts.indexOf(chart));
  return [
    none && `Nobody acts on it: "${none}"`,
    twin > 0 && `Same question as chart ${twin}`,
  ]
    .filter(Boolean)
    .join('; ');
}
