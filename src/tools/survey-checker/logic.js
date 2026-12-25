// The rules from specs/survey-checker.md. findings.js has what is found in a
// question, and survey.js the survey as people will see it. src/lib/sheet/ holds,
// saves, exports and imports the surveys.
import { isFilled, isSameText, plain } from '../../lib/sheet/work.js';
import { answersOf } from './answers.js';
import { findingsOf, foundWords, linesOf, sidesOf } from './findings.js';

const KINDS = {
  one: 'Choose one',
  several: 'Choose all that apply',
  scale: 'Scale',
  words: 'In their own words',
};

export const STATUS = {
  noQuestions: 'Add a question',
  noText: 'Write every question',
  noAnswers: 'Add the answers',
  twice: 'Remove the duplicate',
  leads: "Don't give the answer away",
  two: 'Split the question',
  ranges: 'Fix the ranges',
  scale: 'Even out the scale',
  noWayOut: 'Add a way out',
  ready: 'Ready',
};

const isKept = ({ keep }) => isFilled(keep);

const firstPlace = (questions, { text }) =>
  questions.findIndex((one) => isSameText(one.text, text));
const isTwin = (question, index, questions) =>
  isFilled(question.text) && firstPlace(questions, question) < index;

const isBare = (question) =>
  question.kind !== 'words' && answersOf(question).length < 2;

// The first answer that a question has twice, or undefined.
function answerTwice(question) {
  if (question.kind === 'words') return undefined;
  const answers = answersOf(question);
  const all = answers.map(plain);
  return answers.find((_, index) => all.lastIndexOf(all[index]) !== index);
}

// What nothing but a reason or a change closes. part: where to fix it.
const PROBLEMS = [
  {
    status: 'leads',
    part: 'text',
    ask: ({ leads }, number) =>
      leads &&
      `Question ${number} gives the answer away with "${leads}". How would you ask it if you didn't know?`,
  },
  {
    status: 'two',
    part: 'text',
    ask: ({ isTwo }, number) =>
      isTwo &&
      `Question ${number} asks two things. What does someone say if their answer is different for each one?`,
  },
  {
    status: 'ranges',
    part: 'answers',
    ask: ({ overlaps: [overlap], gaps: [gap] }, number) => {
      if (overlap)
        return `In question ${number}, ${overlap.number} fits in both "${overlap.one}" and "${overlap.other}". Which one should it go in?`;
      return (
        gap &&
        `In question ${number}, nothing fits between ${gap.from} and ${gap.to}. What would someone choose if their answer is ${gap.middle}?`
      );
    },
  },
  {
    status: 'scale',
    part: 'answers',
    ask: ({ scale }, number) =>
      scale &&
      `Question ${number} has ${sidesOf(scale)}. Can you give both sides the same number?`,
  },
  {
    status: 'noWayOut',
    part: 'answers',
    ask: ({ hasNoWayOut }, number) =>
      hasNoWayOut &&
      `What does someone choose in question ${number} when none of the answers fit?`,
  },
];

// R1. The most important thing that is missing, or null: { status, message,
// action, goTo }.
function firstGap({ questions }) {
  if (questions.length === 0) {
    return {
      status: 'noQuestions',
      message: 'What do you want to know?',
      action: 'Add a question',
      goTo: 'questions',
    };
  }
  const gapAt = (index, status, part, message) => ({
    status,
    message,
    action: `Go to question ${index + 1}`,
    goTo: { row: questions[index].id, part },
  });

  const empty = questions.findIndex(({ text }) => !isFilled(text));
  if (empty !== -1)
    return gapAt(
      empty,
      'noText',
      'text',
      `Question ${empty + 1} has no text. What do you want to ask?`,
    );
  const bare = questions.findIndex(isBare);
  if (bare !== -1)
    return gapAt(
      bare,
      'noAnswers',
      'answers',
      `What answers can people choose from in question ${bare + 1}? It needs at least two.`,
    );
  const twin = questions.findIndex(
    (...one) => !isKept(one[0]) && isTwin(...one),
  );
  if (twin !== -1)
    return gapAt(
      twin,
      'twice',
      'text',
      `Questions ${firstPlace(questions, questions[twin]) + 1} and ${twin + 1} are the same. Which one stays?`,
    );
  const double = questions.findIndex(answerTwice);
  if (double !== -1)
    return gapAt(
      double,
      'twice',
      'answers',
      `Question ${double + 1} has the answer "${answerTwice(questions[double])}" twice. Which one stays?`,
    );

  const found = questions.map((one) => (isKept(one) ? null : findingsOf(one)));
  for (const { status, part, ask } of PROBLEMS) {
    for (const [index, findings] of found.entries()) {
      const message = findings && ask(findings, index + 1);
      if (message) return gapAt(index, status, part, message);
    }
  }
  return null;
}

// R3. What to do next: { message, action, goTo }, or null when it is Ready.
export function nextStep(survey) {
  const gap = firstGap(survey);
  return gap && { message: gap.message, action: gap.action, goTo: gap.goTo };
}

// R4.
export function counts({ questions }) {
  const flagged = questions.filter(
    (...one) => linesOf(one[0]).length > 0 || isTwin(...one),
  );
  const kept = flagged.filter(isKept);
  const toChange = questions.filter(
    (one) =>
      !isFilled(one.text) ||
      isBare(one) ||
      answerTwice(one) !== undefined ||
      (flagged.includes(one) && !isKept(one)),
  );
  return [
    {
      id: 'questions',
      count: questions.length,
      words: questions.length === 1 ? 'question' : 'questions',
    },
    { id: 'toChange', count: toChange.length, words: 'to change' },
    { id: 'kept', count: kept.length, words: 'kept' },
  ];
}

export const sheet = {
  key: 'surveys',
  item: 'survey',
  items: 'surveys',
  untitled: 'Untitled survey',
  column: 'survey',
  example: 'After a visit to the museum',
  fields: {},
  tables: {
    questions: {
      item: 'question',
      items: 'questions',
      limit: 60,
      parts: {
        text: { name: 'question', limit: 300 },
        kind: {
          name: 'kind',
          choices: KINDS,
          start: 'one',
          also: {
            one: 'one',
            several: 'several',
            'choose all that fit': 'several',
            open: 'words',
          },
        },
        answers: { name: 'answers', limit: 1000 },
        keep: { name: 'keep it because', limit: 200 },
      },
    },
  },
  worked: {
    rows: { questions: { found: (_, question) => foundWords(question) } },
  },
  ready: STATUS.ready,
  status: (survey) => STATUS[firstGap(survey)?.status ?? 'ready'],
};
