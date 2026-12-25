// What the tool finds in a question and its answers: R8 to R15 in
// specs/survey-checker.md.
import { asksTwo, leadingWords, toRead } from '../../lib/questionWords.js';
import { isFilled } from '../../lib/sheet/work.js';
import { answersOf } from './answers.js';
import { betweenRanges, isRange } from './ranges.js';

const wordsOf = (words) => words.split(',').join('|');

// R10. Two of these with "and" between them are two things to rate.
const THING = `(?:${wordsOf(
  'fast,quick,easy,clear,clean,friendly,helpful,useful,cheap,safe,reliable,simple,' +
    'accurate,polite,professional,fresh,tasty,good,nice,comfortable,price,prices,quality,' +
    'service,staff,food,delivery,speed,support,website,app,store',
)})`;
const TWO_THINGS = new RegExp(
  `(?<![\\p{L}\\p{N}])(?:${THING} and ${THING}|and/or)(?![\\p{L}\\p{N}])`,
  'u',
);

// R12.
const GOOD = new Set(
  (
    'excellent,outstanding,perfect,amazing,very good,good,great,very satisfied,satisfied,' +
    'somewhat satisfied,very happy,happy,very easy,easy,somewhat easy,strongly agree,agree,' +
    'somewhat agree,very likely,likely,somewhat likely,definitely,probably,much better,better,' +
    'very useful,useful,very important,important,always,often,very often,safe,friendly,' +
    'helpful,clear'
  ).split(','),
);
const MIDDLE = new Set(
  (
    'neutral,neither,neither agree nor disagree,neither satisfied nor dissatisfied,average,ok,' +
    'okay,fair,same,about the same,sometimes,no opinion'
  ).split(','),
);
const BAD = new Set(
  (
    'terrible,awful,very poor,poor,very bad,bad,very dissatisfied,dissatisfied,' +
    'somewhat dissatisfied,very unhappy,unhappy,very hard,hard,very difficult,difficult,' +
    'somewhat difficult,strongly disagree,disagree,somewhat disagree,very unlikely,unlikely,' +
    'somewhat unlikely,definitely not,probably not,much worse,worse,not useful,not very useful,' +
    'not at all useful,not important,not very important,never,rarely,seldom,not satisfied,' +
    'not at all satisfied,not likely,unsatisfied,unsafe,unfriendly,unhelpful,unclear'
  ).split(','),
);
// "Extremely easy" is as good as "easy", and "not very easy" is not.
const HOW =
  /^(?:very|extremely|somewhat|quite|fairly|really|pretty|completely|totally|slightly|mostly|rather) /;
const NOT = /^not (?:at all |very |so |too |that )?/;
const isIn = (words, answer) =>
  words.has(answer) || words.has(answer.replace(HOW, ''));
function sideOf(answer) {
  const text = toRead(answer);
  if (MIDDLE.has(text)) return 'middle';
  if (isIn(BAD, text)) return 'bad';
  if (isIn(GOOD, text)) return 'good';
  if (NOT.test(text) && GOOD.has(text.replace(NOT, ''))) return 'bad';
  return '';
}

// R13.
const WAY_OUT = new RegExp(
  `(?<![\\p{L}\\p{N}])(?:${wordsOf(
    "other,none,neither,doesn't apply,does not apply,not applicable,n/a,don't know,do not know," +
      'not sure,prefer not,no opinion,something else,never,nothing,no one,nobody,all of them,both',
  )})(?![\\p{L}\\p{N}])`,
  'u',
);
const isWayOut = (answer) => WAY_OUT.test(toRead(answer));
const isYesOrNo = (answers) => {
  const all = answers.map(toRead);
  return all.length <= 3 && all.includes('yes') && all.includes('no');
};

// R9. With answers from both sides, these words push nobody.
const AGREE = /^\s*do you agree/i;
const HOW_EASY =
  /^\s*how (?:easy|difficult|hard|useful|helpful|important)(?!\p{L})/iu;
function leadsIn(text, hasAnswers, hasBothSides) {
  const rest = hasAnswers ? text.replace(AGREE, '...') : text;
  return leadingWords(hasBothSides ? rest.replace(HOW_EASY, '...') : rest);
}

// Everything found in a question, in the order of the statuses:
// { leads, isTwo, overlaps, gaps, scale: { good, bad } or null, hasNoWayOut }.
function findingsIn(question) {
  const { text, kind } = question;
  const isOpen = kind === 'words';
  const answers = isOpen ? [] : answersOf(question);
  const hasAnswers = answers.length > 1;
  const isList = hasAnswers && kind !== 'scale';

  const others = answers.filter((answer) => !isRange(answer));
  const isRanges =
    isList &&
    answers.length - others.length > 1 &&
    others.filter((answer) => !isWayOut(answer)).length < 2;
  const sides = answers.map(sideOf);
  const [good, bad] = ['good', 'bad'].map(
    (side) => sides.filter((one) => one === side).length,
  );
  const known = sides.filter(Boolean).length;
  const isScale = known > 2;
  const leans =
    good !== bad &&
    hasAnswers &&
    known * 2 >= answers.length &&
    (kind === 'scale' || (kind === 'one' && isScale));

  return {
    leads: leadsIn(text, hasAnswers, good > 0 && bad > 0),
    isTwo: asksTwo(text) || (!isOpen && TWO_THINGS.test(toRead(text))),
    ...(isRanges ? betweenRanges(answers) : { overlaps: [], gaps: [] }),
    scale: leans ? { good, bad } : null,
    hasNoWayOut:
      isList &&
      !isRanges &&
      !isScale &&
      !isYesOrNo(answers) &&
      !answers.some(isWayOut),
  };
}

const NOTHING = {
  leads: '',
  isTwo: false,
  overlaps: [],
  gaps: [],
  scale: null,
  hasNoWayOut: false,
};
export const findingsOf = (question) =>
  isFilled(question.text) ? findingsIn(question) : NOTHING;

const some = (count, one, more) => `${count} ${count === 1 ? one : more}`;
export const sidesOf = ({ good, bad }) =>
  `${some(good, 'positive answer', 'positive answers')} and ${some(bad, 'negative one', 'negative ones')}`;

// R15. A line for each finding.
export function linesOf(question) {
  const { leads, isTwo, overlaps, gaps, scale, hasNoWayOut } =
    findingsOf(question);
  return [
    leads &&
      `Gives the answer away: "${leads}". How would you ask it if you didn't know?`,
    isTwo &&
      'Asks two things. What does someone say if their answer is different for each one?',
    ...overlaps.map(
      ({ number, one, other }) =>
        `${number} fits in two answers: "${one}" and "${other}".`,
    ),
    ...gaps.map(({ from, to }) => `Nothing fits between ${from} and ${to}.`),
    scale && `The scale is uneven: ${sidesOf(scale)}.`,
    hasNoWayOut &&
      'No way out. What does someone choose when none of the answers fit?',
  ].filter(Boolean);
}

// The same in a few words, for the exports.
export function foundWords(question) {
  const { leads, isTwo, overlaps, gaps, scale, hasNoWayOut } =
    findingsOf(question);
  return [
    leads && `Gives the answer away: "${leads}"`,
    isTwo && 'Two things',
    overlaps.length > 0 && 'Ranges overlap',
    gaps.length > 0 && 'Gap in the ranges',
    scale && 'Uneven scale',
    hasNoWayOut && 'No way out',
  ]
    .filter(Boolean)
    .join('; ');
}
