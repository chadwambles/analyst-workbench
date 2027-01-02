// What is wrong with an answer: R8 in specs/ai-requirements.md. Written rules that look for
// words. When in doubt they say nothing.
import { isFilled } from '../../lib/sheet/work.js';
import { onlyWords, tidy, whole } from '../../lib/words.js';

const NOT = whole("not|no|never|nobody|nothing|cannot|\\p{L}+n't");
const sentencesOf = (text) =>
  tidy(text)
    .split(/(?<=[.!?;])\s+/)
    .filter(isFilled);

const SMALL = 'one|two|three|four|five|six|seven|eight|nine';
const A_NUMBER = `(?:\\p{N}[\\p{N}.,]*|(?:(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[- ]?)?(?:${SMALL})|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|(?:a )?hundred)`;
const PERCENT = `${A_NUMBER} ?(?:%|percent(?!\\p{L})|per cent(?!\\p{L}))`;
const X_OF_Y = `${A_NUMBER} (?:out )?(?:of|in)(?: the| every)? ${A_NUMBER}(?![\\p{L}\\p{N}])`;
const BEFORE_NUMBER = '(?<![\\p{L}\\p{N}])';

// 1
const FIT = 'accurate|correct|reliable|good|high[- ]quality|fast';
const LOUD = '(?:always |very |highly |really |fully |completely |as )?';
// "Good enough" and "good customer service" promise nothing that can be counted.
const ENDS =
  '(?!(?<=good) enough)(?!(?<=good) (?!and|or|for|in|on|at|every|all)\\p{L})';
const MUST = whole(
  `(?:must be|has to be|have to be|needs? to be|should be|will be) ${LOUD}(${FIT})${ENDS}`,
);
const IS = whole(`(?:is|are) ${LOUD}(${FIT})${ENDS}`);
// "The correct answer" is the one that somebody knows.
const GIVES = whole(`(?<!the )(${FIT}) (?:answers?|results?)`);
const ACCURACY = whole(
  '(?:accuracy|quality) (?:must|should|has to|needs to|will) be high|high accuracy',
);
const QUICK = whole(
  '(?:answers?|responds?|repl(?:y|ies)|reacts?) (?:very |really )?(?:quickly|fast)',
);
// Under the topic that asks for a number, these are none.
const VAGUE = {
  slow: [
    whole('quickly|fast|soon|in time|as quick(?:ly)? as possible'),
    'fast',
  ],
  good: [
    whole(
      '(?:almost|nearly) always|mostly|usually|most of the time|as often as possible',
    ),
    'accurate',
  ],
};
// What says how often, or how fast.
const MEASURE = new RegExp(
  `${BEFORE_NUMBER}(?:${PERCENT}|${X_OF_Y}|${A_NUMBER} ?(?:seconds?|minutes?|milliseconds?|ms|s|hours?|stars?|points?|mistakes?|errors?)(?!\\p{L}))`,
  'iu',
);
const MAYBE = whole(
  'if|when|unless|whether|which|as long as|(?:confirms?|checks?|sees?|decides?|judges?) that',
  'giu',
);
// Without what is only said for a case. What comes behind the comma is said for real.
const withoutIf = (sentence) => {
  const [first, part = ''] = sentence.replace(MAYBE, '\n$&').split('\n');
  return first + (/^[^\n]*?,(.*)$/s.exec(part)?.[1] ?? '');
};
const ABOUT_AI = whole(
  'ai|it|answers?|replies|reply|chat ?bot|bot|assistant|model|feature|tool|outputs?|texts?|translations?|suggestions?|summar(?:y|ies)|results?',
);
function promiseIn({ topic, what, measure }) {
  if (MEASURE.test(tidy(what)) || MEASURE.test(tidy(measure))) return null;
  for (const sentence of sentencesOf(what)) {
    if (NOT.test(sentence)) continue;
    const said = withoutIf(sentence);
    const is = IS.exec(said);
    const isAboutAi =
      is && (topic === 'good' || ABOUT_AI.test(said.slice(0, is.index)));
    const [, fit] =
      MUST.exec(said) ?? (isAboutAi ? is : null) ?? GIVES.exec(said) ?? [];
    if (fit) return fit.toLowerCase();
    if (QUICK.test(said)) return 'fast';
    const [vague, about] = VAGUE[topic] ?? [];
    if (vague?.test(said)) return about;
    if (ACCURACY.test(said)) return 'accurate';
  }
  return null;
}

// 2. Only where it is about a wrong answer.
const ABOUT_WRONG = ['wrong', 'good', 'own'];
const NOTICES = whole(
  '(?:users?|customers?|visitors?|people|they|staff|employees?|colleagues?) (?:(?:will|would) (?:probably |surely |always |soon |quickly |easily )?(?:notice|spot|see (?:it|that|errors?|mistakes?)|report it|tell us)|can (?:always |easily )?check(?! (?:their|what|who|when|where)(?!\\p{L})))',
);
const HELPS = whole(
  'sources?|links?|buttons?|forms?|flags?|icons?|marks?|marked|labels?|labell?ed|dates?|colou?rs?|warnings?|before (?:it|they|an answer|the answer) (?:is|are) sent|colleagues?|employees?|managers?|supervisors?|experts?|specialists?|moderators?|reviewers?|editors?|support|staff|nurses?|doctors?|lawyers?|teams?',
);
const countsOnUser = (what) => {
  const words = tidy(what);
  return (
    sentencesOf(what).some((one) => NOTICES.test(withoutIf(one))) &&
    !HELPS.test(words.replace(NOTICES, ' '))
  );
};

// 3
const RIGHT = '(?:right|correct|accurate)';
const NEVER_WRONG = new RegExp(
  [
    `always (?:be )?${RIGHT}`,
    `always (?:gives?|has|have) (?:an? |the )?${RIGHT} answers?`,
    'never (?:be )?(?:wrong|incorrect|inaccurate)',
    "(?:never|does(?: not|n't)|do(?: not|n't)|will not|won't|cannot|can't) makes? (?:a |any )?(?:mistakes?|errors?)",
    `100 ?(?:%|percent) (?:${RIGHT}|reliable)`,
    'error[- ]free',
    'free of errors',
    '(?:zero|no) (?:errors?|mistakes?) (?:is |are )?allowed',
    `guaranteed (?:to be )?${RIGHT}`,
  ]
    .map((one) => `(?<![\\p{L}\\p{N}])${one}(?![\\p{L}\\p{N}])`)
    .join('|'),
  'giu',
);
// "Almost always right" and "always right in 95% of cases" promise less than that.
const SOFTER = /(?<!\p{L})(?:almost|nearly|less than|under|below) $/iu;
const IN_MOST = new RegExp(`^ (?:in|for) (?!100)${PERCENT}`, 'iu');
const OF_AI = whole(
  'ai|answers?|replies|reply|chat ?bot|bot|assistant|model|feature|tool|outputs?|summar(?:y|ies)|results?',
);
const isPerfect = ({ topic, what }) =>
  sentencesOf(what).some((sentence) => {
    const found = [...sentence.matchAll(NEVER_WRONG)].find(
      ({ index, 0: words }) =>
        !SOFTER.test(sentence.slice(0, index)) &&
        !IN_MOST.test(sentence.slice(index + words.length)),
    );
    if (!found) return false;
    const before = sentence.slice(0, found.index);
    return (
      !NOT.test(before) &&
      (topic === 'good' ||
        before === '' ||
        OF_AI.test(before) ||
        /^it(?: \p{L}+){0,2} $/iu.test(before))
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
  'to be confirmed',
  'us',
  'we',
  'everyone',
  'everybody',
  'user',
  'the user',
  'users',
  'the users',
  'chatbot',
  'the chatbot',
  'bot',
  'the bot',
  'assistant',
  'the assistant',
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

// 5. Some of these words are things too: "the order", "a change". They count only behind what
// stands in front of something that is done.
const DOES =
  '(?:^|[,.;:] ?|(?:it|ai|assistant|bot|feature|tool|can|may|will|must|could|to|then|also|automatically) )';
const ALWAYS_DONE =
  '(?:send|publish(?:es)?|approve|cancel|delete|remove)s?|sending|publishing|approving|cancell?ing|deleting|removing';
const SOMETIMES_DONE =
  '(?:refund|order|book|change|update|pay|transfer|block|close|create)s?';
const TEXT_ONLY =
  '(?! (?:an? |the |its )?(?:short |new |first )?(?:drafts?|summar(?:y|ies)|lists?|texts?|repl(?:y|ies)|answers?|overviews?|reports?|tone|wording|order of)(?!\\p{L}))';
const ACTION = new RegExp(
  `(?<!\\p{L})(?:${ALWAYS_DONE})(?!\\p{L})|${DOES}(?:${SOMETIMES_DONE})(?!\\p{L})${TEXT_ONLY}|(?<!\\p{L})(?:and|or) ${SOMETIMES_DONE} (?!and |or |from |of |in |with |by |that )(?=\\p{L})${TEXT_ONLY.replace('(?! ', '(?!')}|(?<!\\p{L})(?:gives?|makes?|places?|issues?|grants?) (?:an? |the |new )?(?:refund|order|change|booking|update|payment|purchase|credit|discount)s?(?!\\p{L})|(?<!\\p{L})(?:is|are) (?:sent|paid|deleted|cancell?ed|published|approved|changed|updated|refunded|removed|booked|ordered) (?:automatically|without|by the ai|by itself|right away|at once)`,
  'giu',
);
const SOMEBODY =
  '(?:colleagues?|agents?|editors?|clerks?|persons?|people|sellers?|managers?|supervisors?|employees?|somebody|someone|staff|humans?|support|customers?|users?|callers?|writers?|authors?|owners?|planners?|nurses?|doctors?|they)';
// Somebody has to say yes first.
const ASKS_FIRST = whole(
  `(?:it|ai|assistant|bot|and|must|has to|then|first|always) (?:first |always )?asks?|(?:after|with|needs?|waits for) (?:\\p{L}+ ){0,3}(?:approval|permission|confirmation)|after asking|${SOMEBODY},? (?:who |that )?(?:still |then |first |always |has to |have to |must |has |have )*(?:decides?|approves?|approved|clicks?|releases?|released|saves?|presses|press|confirms?|confirmed|agrees?|agreed)`,
);
// How much, or how many.
const AMOUNT = new RegExp(
  `${BEFORE_NUMBER}(?:(?:up to|at most|no more than|not more than|max(?:imum)?(?: of)?|under|below) (?:[$€£] ?)?${A_NUMBER}|[$€£] ?\\p{N}|${A_NUMBER} ?(?:euros?|dollars?|pounds?|[$€£]|%|percent)|${A_NUMBER} (?!hours?|days?|minutes?)(?:\\p{L}+ ){0,2}(?:a|an|per|each|every) (?:hour|day|week|month|customer|person|order))`,
  'iu',
);
// "It can't change or send anything": what comes behind it in the same part isn't done.
const NEW_PART =
  /[;:]|,? but |,(?: and)? (?=(?:it|this|that|the|an?|they|we|which|who) )/iu;
const isNotDone = (sentence, at) => {
  const part = sentence.slice(0, at).split(NEW_PART).at(-1);
  return NOT.test(part) || /(?:^|\s)only(?: \p{L}+)?\s*$/iu.test(part);
};
const actsWithoutLimit = (what) => {
  const words = tidy(what);
  if (ASKS_FIRST.test(words) || AMOUNT.test(words)) return false;
  return sentencesOf(what).some((sentence) =>
    [...sentence.matchAll(ACTION)].some(
      ({ 0: found, index }) =>
        !isNotDone(sentence, index) &&
        !/^ only(?!\p{L})/iu.test(sentence.slice(index + found.length)),
    ),
  );
};

// 6
const COUNTED = new RegExp(`${BEFORE_NUMBER}${X_OF_Y}`, 'iu');
const SHARE = new RegExp(`${BEFORE_NUMBER}${PERCENT}`, 'iu');
const OF_ANSWERS = whole(
  'right|wrong|correct|accurate|good|errors?|mistakes|answers?|test questions',
);
const HAS_TEST = whole('judged by|test questions|test set');
const isNoTest = onlyWords([
  '',
  'later',
  'we will see',
  "we'll see",
  'tbd',
  'to be decided',
  'not decided yet',
  'unknown',
  "i don't know",
  'n/a',
  '-',
  '?',
]);

export const WORDS = {
  1: 'How often, and how do you measure it?',
  fast: 'Within how many seconds?',
  2: 'People often trust an answer that sounds sure, also when it is wrong. What does the feature do to help them see it?',
  3: 'Every AI is wrong sometimes. Say how often it may be, and what happens then.',
  4: 'Which team or role?',
  5: 'Up to which amount, and how many a day? Or must it ask somebody first?',
  6: 'How will you find out if it gets there? Say on which questions, and who judges them. The AI test set builder can help.',
};
export const hasShare = (what) =>
  sentencesOf(what).some(
    (sentence) =>
      COUNTED.test(sentence) ||
      (SHARE.test(sentence) && OF_ANSWERS.test(sentence)),
  );
const hasTest = ({ what, measure, test }) =>
  !isNoTest(test) || HAS_TEST.test(`${what} ${measure}`);
const NEEDS_NAME = ['person', 'after'];

// [{ nr, row, words, isKept }], in the order of the page.
export function findingsIn({ topics }) {
  return topics.flatMap((row) => {
    if (row.needed !== 'yes') return [];
    const { id, topic, what, who, why } = row;
    const found = [];
    const add = (nr, words = WORDS[nr]) =>
      found.push({
        nr,
        row: id,
        words,
        // Somebody always has to take over.
        isKept: isFilled(why) && !(nr === 4 && topic === 'person'),
      });
    const isNever = isPerfect(row);
    // "Always correct" is a promise without a number too. One line is enough.
    const promise = isNever ? null : promiseIn(row);
    if (promise) add(1, promise === 'fast' ? WORDS.fast : WORDS[1]);
    if (ABOUT_WRONG.includes(topic) && countsOnUser(what)) add(2);
    if (isNever) add(3);
    if (NEEDS_NAME.includes(topic) && namesNobody(who)) add(4);
    if (topic === 'alone' && actsWithoutLimit(what)) add(5);
    if (topic === 'good' && !isNever && hasShare(what) && !hasTest(row)) add(6);
    return found;
  });
}
