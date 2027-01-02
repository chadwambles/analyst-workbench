// What the answers speak for, a smaller first step, and who has to check it. Rules R8 to R12
// in specs/ai-fit.md. There is no score here, and nothing says what to choose.
import { isFilled, plain } from '../../lib/sheet/work.js';
import { QUESTIONS } from './questions.js';

export const NOTHING = {
  forAi: 'Nothing in your answers speaks for AI.',
  forOther: 'Nothing in your answers speaks for a rule or a person.',
  unknown: "There is nothing that you said you don't know.",
};

const LAWS =
  "Laws can apply to a decision about a person, also when a written rule makes it or an AI only helps. This tool doesn't check laws and gives no legal advice. Before you start, and before a try with real people, ask somebody who knows the laws where you work.";
const isAboutPeople = ({ people }) => ['yes', 'unknown'].includes(people);

// A rule has the same going for it as an AI, but it gives one answer.
const alsoOf = ({ rule, same }) => {
  if (rule === 'partly')
    return same === 'no'
      ? 'A rule can do a part of this. Most of what is below also holds for that part.'
      : 'A rule can do a part of this. What is below also holds for that part.';
  if (rule !== 'yes') return undefined;
  return same === 'no'
    ? 'You can write the rule down, so most of this list also holds for a rule.'
    : 'You can write the rule down, so everything in this list is just as true for a rule.';
};

const paid = ({ cost, pays }) => {
  const who = pays.trim().replace(/[.!?\s]+$/, '');
  return ['money', 'harm'].includes(cost) && who !== ''
    ? ` Who pays for it: ${who}.`
    : '';
};

// { above: [text], forAi, forOther, unknown }, with lines as { question, text }.
export function listsOf(item) {
  // See questions.js.
  const sayOf = (line) => (typeof line === 'function' ? line(item) : line);
  const lines = (get) =>
    QUESTIONS.map((one) => ({
      question: one.number,
      text: get(one, item[one.part]) ?? '',
    })).filter(({ text }) => text !== '');
  const forAi = lines((one, answer) => sayOf(one.forAi[answer]));
  const also = alsoOf(item);
  return {
    above: isAboutPeople(item) ? [LAWS] : [],
    forAi:
      // That more than one answer can be right is no reason for a rule. Without another line
      // there is nothing that a rule has too.
      also && forAi.some(({ question }) => question !== 2)
        ? [{ question: 1, text: also }, ...forAi]
        : forAi,
    forOther: lines(
      (one, answer) =>
        one.forOther[answer] &&
        `${sayOf(one.forOther[answer])}${one.part === 'cost' ? paid(item) : ''}`,
    ),
    unknown: lines((one, answer) => answer === 'unknown' && one.find).filter(
      ({ text }) => text,
    ),
  };
}
export const askOf = (number) => QUESTIONS[number - 1].ask;

const isOneOf =
  (part, ...answers) =>
  (item) =>
    answers.includes(item[part]);
const mayNot = isOneOf('data', 'no', 'unknown');
const canGoUnseen = isOneOf('noticed', 'no', 'partly', 'unknown');
const isCheap = isOneOf('cost', 'small', 'work');
const needsPerson = isOneOf('cost', 'money', 'harm', 'unknown');
const hasRule = isOneOf('rule', 'yes');

// R10. realData: it puts real data in an AI.
const STEPS = [
  {
    when: mayNot,
    text: 'Ask whoever looks after data first. Until then, try it only with made-up cases. That shows how it works, and not how good it is on your real work.',
  },
  {
    when: isOneOf('data', 'partly'),
    text: 'Use only the part of the data that may go there. Ask which part that is.',
  },
  {
    when: isAboutPeople,
    text: 'Ask somebody who knows the laws where you work, before you try it with real people.',
  },
  {
    when: hasRule,
    text: 'Write the rule down and try it on 20 finished cases, with a few odd ones. If it gets them right, try more before you look at an AI.',
  },
  // Until somebody can tell, no test and no check says anything.
  {
    when: isOneOf('tell', 'no', 'partly', 'unknown'),
    text: 'Agree first on what a good answer must have. Let two people judge the same five answers.',
  },
  // The odd cases are where a mistake is likeliest.
  {
    when: (item) => item.rule === 'partly' && item.cost === 'harm',
    text: 'A rule does the clear cases, and a person does the rest.',
    realData: true,
  },
  {
    when: (item) => item.rule === 'partly' && item.cost !== 'harm',
    text: 'A rule does the clear cases. A person does the rest, or checks what an AI suggests for it.',
    realData: true,
  },
  {
    when: (item) => needsPerson(item) && !hasRule(item),
    text: 'The AI only suggests, and a person decides each time.',
    realData: true,
  },
  {
    when: (item) => isCheap(item) && canGoUnseen(item) && !hasRule(item),
    text: 'Let a person check a part of the answers, picked at random, and count the mistakes.',
    realData: true,
  },
  {
    when: (item) =>
      isOneOf('examples', 'no', 'partly', 'unknown')(item) &&
      item.tell !== 'no',
    text: 'Collect 20 finished cases first, with the right answer and a few odd ones.',
  },
];
const BESIDE =
  'Let it run next to the way you work now, until you have compared at least 20 cases. Nobody uses its answers yet.';

export const isNew = (item) => QUESTIONS.every(({ part }) => item[part] === '');
export const isAllAnswered = (item) =>
  QUESTIONS.every(({ part }) => item[part] !== '');
export function firstSteps(item) {
  const steps = STEPS.filter(
    ({ when, realData }) => when(item) && !(realData && mayNot(item)),
  );
  if (steps.length > 0) return steps.slice(0, 3).map(({ text }) => text);
  return item.data === 'yes' && isAllAnswered(item) ? [BESIDE] : [];
}

// R12
export const needsChecker = (item) =>
  (item.cost === 'harm' || isAboutPeople(item)) &&
  !['person', 'later'].includes(item.decision);
const NO_PERSON =
  /^(?:(?:the |an? )?(?:ai|ai (?:itself|tool|model|assistant)|chatgpt|chat ?bot|bot|model|computer|system|tool|users?|customers?|clients?)(?: itself)?|(?:nobody|no one|no-one)(?: yet)?|none|nothing|n\/?a|i don'?t know|not known(?: yet)?|unknown|tbd|to be decided|)$/;
export const isPerson = (text) =>
  isFilled(text) &&
  !NO_PERSON.test(
    plain(text)
      .replace(/\u2019/g, "'")
      .replace(/^[-?.\s]+$/, '')
      .replace(/^["'\u201c]+|["'\u201d.!]+$/g, '')
      .replace(/\ba\.i\b/g, 'ai')
      .trim(),
  );

// R11
const ABOUT_DATA = {
  no: 'You answered that this data may not go to an AI service. That also holds for a small try.',
  partly:
    'Only a part of the data may go to an AI service. That also holds for a small try.',
  unknown:
    "You don't know yet if this data may go to an AI service. Ask before you use real data.",
};
export const dataLine = ({ decision, data }) =>
  ['ai', 'try'].includes(decision) ? (ABOUT_DATA[data] ?? '') : '';
const SAID_UNSEEN = ', and that it can go unseen.';
const UNSEEN = {
  no: SAID_UNSEEN,
  partly: SAID_UNSEEN,
  unknown: ". You don't know yet if somebody sees it in time.",
};
// What the visitor said that matters most for a choice for AI, in their own answers.
export function decisionLine(item) {
  if (!['ai', 'try'].includes(item.decision)) return '';
  return [
    dataLine(item),
    item.cost === 'harm' &&
      `You answered that a mistake can hurt somebody${UNSEEN[item.noticed] ?? '.'}`,
    isAboutPeople(item) &&
      'Laws can apply, because this is about a person or nobody knows if it is. Ask before you start.',
  ]
    .filter(Boolean)
    .join(' ');
}
