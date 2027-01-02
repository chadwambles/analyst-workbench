// What is wrong with an answer: R8 in specs/ai-requirements.md. Written rules that look for
// words. When in doubt they say nothing.
import { isFilled } from '../../lib/sheet/work.js';
import { onlyWords, tidy, whole } from '../../lib/words.js';

const NOT = whole("not|no|never|nobody|nothing|cannot|\\p{L}+n't");
const sentencesOf = (text) =>
  tidy(text)
    .split(/(?<=[.!?;])\s+/)
    .filter(isFilled);

// 1
const FIT = 'accurate|correct|reliable|good|high[- ]quality|fast';
const LOUD = '(?:always |very |highly |really |fully |completely |as )?';
const PROMISE = whole(
  `(?:must be|has to be|have to be|should be|will be|is|are) ${LOUD}(${FIT})|(${FIT}) (?:answers?|results?)`,
);
const NUMBER = whole(
  '\\p{N}[\\p{L}\\p{N}.,]*%?|two|three|four|five|six|seven|eight|nine|ten|twelve|twenty|fifty|hundred|half|every time',
);
const withoutIf = (sentence) =>
  sentence.replace(whole('if|when|unless', 'giu'), '\n$&').split('\n')[0] +
  // What comes behind the comma is said for real.
  (/^[^\n]*?,(.*)$/s.exec(
    sentence.replace(whole('if|when|unless', 'giu'), '\n$&').split('\n')[1] ??
      '',
  )?.[1] ?? '');
function promiseIn({ what, measure }) {
  if (NUMBER.test(what) || NUMBER.test(measure)) return null;
  for (const sentence of sentencesOf(what)) {
    if (NOT.test(sentence)) continue;
    const [, one, other] = PROMISE.exec(withoutIf(sentence)) ?? [];
    if (one ?? other) return (one ?? other).toLowerCase();
  }
  return null;
}

// 2
const NOTICES = whole(
  '(?:users?|customers?|visitors?|people|they) (?:(?:will|would) (?:probably |surely |always )?(?:notice|see it|report it|tell us)|can (?:always |easily )?check)',
);
const HELPS = whole(
  'sources?|links?|buttons?|marks?|marked|labels?|labell?ed|dates?|colou?rs?|warnings?|before (?:it|they|an answer|the answer) (?:is|are) sent|colleagues?|employees?|managers?|supervisors?|experts?|specialists?|moderators?|reviewers?|editors?|support|staff|nurses?|doctors?|lawyers?|teams?',
);

// 3
const ABOUT_AI = whole(
  'ai|answers?|replies|reply|chat ?bot|bot|assistant|model|feature|summar(?:y|ies)|results?',
);
const NEVER_WRONG =
  /\b(?:always (?:right|correct|accurate)|never (?:wrong|incorrect|inaccurate)|never (?:makes?|make) (?:a |any )?(?:mistakes?|errors?)|100 ?(?:%|percent) (?:right|correct|accurate|reliable)|error-free|free of errors|guaranteed (?:to be )?(?:right|correct|accurate))\b/i;
const IN_FRONT = whole("not|no|never|nobody|cannot|\\p{L}+n't");
const isPerfect = (what) =>
  sentencesOf(what).some((sentence) => {
    const found = NEVER_WRONG.exec(sentence);
    if (!found) return false;
    const before = sentence.slice(0, found.index);
    return (
      !IN_FRONT.test(before) &&
      (ABOUT_AI.test(before) || /^it is $/i.test(before))
    );
  });

// 4
export const namesNobody = onlyWords([
  '',
  ...['one', 'body'].flatMap((end) => [`some${end}`, `any${end}`]),
  'team',
  'the team',
  'a team',
  'a person',
  'tbd',
  'to be decided',
  'not decided yet',
  'unknown',
  "i don't know",
  'ai',
  'the ai',
  'system',
  'the system',
  'nobody',
  'no one',
  'nobody yet',
  'n/a',
  'na',
  '-',
  '?',
]);

// 5. "An order" and "the change" are things, unless somebody gives or makes them.
const THING = whole(
  '(?:an?|the|their|your|our|this|that|its|of|each|every|last|open) (?:orders?|changes?|books?|updates?|pay)',
  'giu',
);
const MAKES = whole('gives?|makes?|places?|issues?|grants?|offers?|puts?');
const ACTION = whole(
  '(?:refund|order|book|send|publish|approve|cancel|change|update|delete|pay)(?:s|d|es|ed|ing|led|ling)?|sending|publishing|approving|changing|updating|deleting|paid|sent|booking',
);
const LIMIT = whole(
  "\\p{N}.*|only|own|one|asks?|asked|asking|approval|confirm(?:s|ed|ation)?|not|no|never|nothing|cannot|\\p{L}+n't|up to|at most",
);
const actsWithoutLimit = (what) => {
  const words = MAKES.test(what) ? tidy(what) : tidy(what).replace(THING, ' ');
  return ACTION.test(words) && !LIMIT.test(tidy(what));
};

// 6
const SHARE =
  /\p{N} ?(?:%|percent\b)|\b\p{N}+ (?:out )?(?:of|in)(?: the| every)? \p{N}+\b/iu;

export const WORDS = {
  1: 'How often, and how do you measure it?',
  fast: 'Within how many seconds?',
  2: 'People often trust an answer that sounds sure, also when it is wrong. What does the feature do to help them see it?',
  3: 'Every AI is wrong sometimes. Say how often it may be, and what happens then.',
  4: 'Which team or role?',
  5: 'Up to which amount, and how many a day? Or must it ask somebody first?',
  6: 'How will you find out if it gets there? Say on which questions, and who judges them. The AI test set builder can help.',
};
export const hasShare = (what) => SHARE.test(tidy(what));
const NEEDS_NAME = ['person', 'after'];

// [{ nr, row, words, isKept }], in the order of the page.
export function findingsIn({ topics }) {
  return topics.flatMap((row) => {
    if (row.needed !== 'yes') return [];
    const { id, topic, what, test, who, why } = row;
    const found = [];
    const add = (nr, words = WORDS[nr]) =>
      found.push({
        nr,
        row: id,
        words,
        // Somebody always has to take over.
        isKept: isFilled(why) && !(nr === 4 && topic === 'person'),
      });
    const isNever = isPerfect(what);
    // "Always correct" is a promise without a number too. One line is enough.
    const promise = isNever ? null : promiseIn(row);
    if (promise) add(1, promise === 'fast' ? WORDS.fast : WORDS[1]);
    if (NOTICES.test(tidy(what)) && !HELPS.test(tidy(what))) add(2);
    if (isNever) add(3);
    if (NEEDS_NAME.includes(topic) && namesNobody(who)) add(4);
    if (topic === 'alone' && actsWithoutLimit(what)) add(5);
    if (topic === 'good' && hasShare(what) && !isFilled(test)) add(6);
    return found;
  });
}
