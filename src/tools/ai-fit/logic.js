// The rules from specs/ai-fit.md. questions.js has what is asked, and weigh.js what the
// answers say. src/lib/sheet/ holds, saves, exports and imports the jobs.
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled } from '../../lib/sheet/work.js';
import { QUESTIONS } from './questions.js';
import { askOf, isPerson, listsOf, needsChecker, NOTHING } from './weigh.js';

export const STATUS = {
  describe: 'Describe the job',
  answer: 'Answer the questions',
  checker: 'Name who checks it',
  decide: 'Write down the decision',
  who: 'Say who decided',
  again: 'Say when to look again',
  ready: 'Ready',
};

// A day that exists, as 2027-03-31.
export const isDay = (text) => {
  const day = text.trim();
  const time = /^\d{4}-\d{2}-\d{2}$/.test(day) ? Date.parse(day) : NaN;
  return (
    !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === day
  );
};
export const notADay = (text) =>
  `"${text.trim()}" is not a date. Write it like 2027-06-30.`;
// R11. today: as 2027-01-01.
export const isToLookAgain = ({ again }, today) =>
  isDay(again) && again.trim() < today;

const isAnswered = (item) => (one) => item[one.part] !== '';
const firstOpen = (item) => QUESTIONS.find((one) => !isAnswered(item)(one));

// R1 and R3
const LABELS = {
  goesIn: 'What goes in',
  comesOut: 'What comes out',
  checker: 'Who checks it',
  decision: 'The decision',
  because: 'Because',
  who: 'Who decided',
  again: 'Look at it again on',
};
const goTo = (part) => ({
  action: `Go to "${LABELS[part]}"`,
  goTo: { part },
});
const isEmpty = (part) => (item) => !isFilled(item[part]);
const DECIDE = "What do you do, and why? The tool doesn't decide for you.";
const rules = fromGaps(
  [
    {
      status: STATUS.describe,
      when: isEmpty('goesIn'),
      ask: 'What goes in, and what has to come out? Take one job, not a department.',
      ...goTo('goesIn'),
    },
    {
      status: STATUS.describe,
      when: isEmpty('comesOut'),
      ask: 'What goes in, and what has to come out? Take one job, not a department.',
      ...goTo('comesOut'),
    },
    {
      status: STATUS.answer,
      when: firstOpen,
      ask: (item) => `${firstOpen(item).ask} "I don't know" is an answer too.`,
      action: 'Go to that question',
      goTo: (item) => ({ part: firstOpen(item).part }),
    },
    {
      status: STATUS.checker,
      when: (item) => needsChecker(item) && !isPerson(item.checker),
      ask: ({ cost, people }) => {
        const may = people === 'unknown' ? 'This may be' : 'This is';
        const why =
          cost === 'harm'
            ? 'A mistake here can hurt somebody.'
            : `${may} about a person.`;
        return `${why} Who checks the answer before it is used?`;
      },
      ...goTo('checker'),
    },
    {
      status: STATUS.decide,
      when: ({ decision }) => decision === '',
      ask: DECIDE,
      ...goTo('decision'),
    },
    {
      status: STATUS.decide,
      when: isEmpty('because'),
      ask: DECIDE,
      ...goTo('because'),
    },
    {
      status: STATUS.who,
      when: isEmpty('who'),
      ask: 'Who made this decision?',
      ...goTo('who'),
    },
    {
      status: STATUS.again,
      when: ({ again }) => !isDay(again),
      ask: ({ again }) =>
        isFilled(again)
          ? notADay(again)
          : 'AI and your work both change. When do you look at this again?',
      ...goTo('again'),
    },
  ],
  { ready: STATUS.ready },
);
export const { nextStep } = rules;

// R4. Not how many lines speak for and against, because that would be read as a score.
export function counts(item) {
  const answered = QUESTIONS.filter(isAnswered(item)).length;
  const unknown = QUESTIONS.filter(({ part }) => item[part] === 'unknown');
  const words = `of ${QUESTIONS.length} answered`;
  return [
    countOf('answered', answered, words, words),
    countOf('unknown', unknown.length, 'not known', 'not known'),
  ];
}

const text = (name, limit, more) => ({ name, limit, ...more });
const question = (wanted) => {
  const { part, name, column, choices } = QUESTIONS.find(
    (one) => one.part === wanted,
  );
  return {
    [part]: {
      name: `${name[0].toLowerCase()}${name.slice(1)}`,
      column,
      choices,
      start: '',
    },
  };
};
const fields = {
  goesIn: text('what goes in', 400),
  comesOut: text('what comes out', 400),
  often: text('how often', 120),
  now: text('how it is done now', 400),
  ...question('rule'),
  ...question('same'),
  ...question('noticed'),
  ...question('cost'),
  pays: text('who pays for it?', 200, { column: 'who pays for it' }),
  ...question('data'),
  ...question('tell'),
  ...question('examples'),
  ...question('people'),
  notes: text('notes', 1000),
  checker: text('who checks it', 120),
  first: text('first step', 400),
  decision: {
    name: 'decision',
    choices: {
      ai: 'Use AI',
      try: 'Try it small first',
      rule: 'Use a rule',
      person: 'A person does it',
      later: 'Decide later',
    },
    start: '',
  },
  because: text('because', 400),
  who: text('who decided', 120),
  again: text('look at it again on', 40, { column: 'look again on' }),
};
const hasNothing = (item) =>
  Object.keys(fields).every((part) => !isFilled(item[part]));
// An empty list says so, once one of the others has something in it.
function linesOr(item, id) {
  const { forAi, forOther, unknown } = listsOf(item);
  const lists = { forAi, forOther, unknown };
  const lines = lists[id].map(({ question, text: words }) =>
    id === 'unknown' ? `${askOf(question)} ${words}` : words,
  );
  const isStarted = Object.values(lists).some((all) => all.length > 0);
  return lines.length === 0 && isStarted ? [NOTHING[id]] : lines;
}

export const sheet = {
  key: 'jobs',
  item: 'job',
  items: 'jobs',
  untitled: 'Untitled job',
  ready: STATUS.ready,
  column: 'job',
  hasNoRow: true,
  example: 'Sort incoming support emails',
  fields,
  tables: {},
  status: rules.status,
  nothing: { words: 'Nothing here yet.', when: hasNothing },
  // A day in another form comes in as it is. The preview names it, and nothing is guessed.
  about: (item) =>
    [
      `${counts(item)[0].count} of ${QUESTIONS.length} answered.`,
      isFilled(item.again) && !isDay(item.again) && notADay(item.again),
    ]
      .filter(Boolean)
      .join(' '),
  text: {
    worked: {
      lists: {
        'Before you start': (item) => listsOf(item).above,
        'Speaks for AI': (item) => linesOr(item, 'forAi'),
        'Speaks for a rule or a person': (item) => linesOr(item, 'forOther'),
        'Not known yet': (item) => linesOr(item, 'unknown'),
      },
    },
  },
};
