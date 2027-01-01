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

// A rule has the same going for it as an AI.
const ALSO = {
  yes: 'You can write the rule down, so everything in this list is just as true for a rule.',
  partly:
    'A rule can do a part of this. What is below also holds for that part.',
};

const paid = ({ cost, pays }) => {
  const who = pays.trim().replace(/[.!?\s]+$/, '');
  return ['money', 'harm'].includes(cost) && who !== ''
    ? ` ${who[0].toUpperCase()}${who.slice(1)} pays for it.`
    : '';
};

// { above: [text], forAi, forOther, unknown }, with lines as { question, text }.
export function listsOf(item) {
  const lines = (get) =>
    QUESTIONS.map((one) => ({
      question: one.number,
      text: get(one, item[one.part]) ?? '',
    })).filter(({ text }) => text !== '');
  const forAi = lines((one, answer) => one.forAi[answer]);
  const also = ALSO[item.rule];
  return {
    above: isAboutPeople(item) ? [LAWS] : [],
    forAi:
      // With nothing under it, there is nothing that a rule has too.
      also && forAi.length > 0
        ? [{ question: 1, text: also }, ...forAi]
        : forAi,
    forOther: lines(
      (one, answer) =>
        one.forOther[answer] &&
        `${one.forOther[answer]}${one.part === 'cost' ? paid(item) : ''}`,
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
const needsPerson = (item) =>
  isOneOf('cost', 'money', 'harm')(item) ||
  isOneOf('noticed', 'no', 'partly', 'unknown')(item);

// R10. realData: it puts real data in an AI.
const STEPS = [
  {
    when: mayNot,
    text: 'Ask whoever looks after data first. Until then, try it only with made-up cases. That shows how it works, and not how good it is on your real work.',
  },
  {
    when: isOneOf('rule', 'yes'),
    text: 'Write the rule down and try it on 20 finished cases. If it gets them right, you may not need an AI.',
  },
  {
    when: isOneOf('rule', 'partly'),
    text: 'A rule does the clear cases, and the AI only looks at the rest.',
    realData: true,
  },
  {
    when: needsPerson,
    text: 'The AI only suggests, and a person decides each time.',
    realData: true,
  },
  {
    when: isOneOf('examples', 'no', 'partly', 'unknown'),
    text: 'Collect 20 finished cases first, with the right answer and a few odd ones.',
  },
];
const BESIDE =
  'Let it run next to the way you work now, until you have compared at least 20 cases. Nobody uses its answers yet.';

export function firstSteps(item) {
  const steps = STEPS.filter(
    ({ when, realData }) => when(item) && !(realData && mayNot(item)),
  );
  if (steps.length > 0) return steps.slice(0, 3).map(({ text }) => text);
  return item.data === 'yes' ? [BESIDE] : [];
}

// R12
export const needsChecker = (item) =>
  (item.cost === 'harm' || isAboutPeople(item)) &&
  !['person', 'later'].includes(item.decision);
const NO_PERSON =
  /^(?:(?:the |an? )?(?:ai|a\.i\.|ai (?:itself|tool|model|assistant)|chat ?bot|bot|model|computer|system|tool|users?|customers?|clients?)(?: itself)?|nobody|no one|no-one|none|nothing|n\/?a|-+|\?+)$/;
export const isPerson = (text) =>
  isFilled(text) && !NO_PERSON.test(plain(text).replace(/[.!]+$/, ''));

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
