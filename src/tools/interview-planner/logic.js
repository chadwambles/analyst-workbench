// The rules from specs/interview-planner.md. ask.js looks at the questions.
// src/lib/sheet/ holds, saves, exports and imports the interviews.
import { isFilled, isSameText } from '../../lib/sheet/work.js';
import { leadingWords, wouldWords, problemOf } from './ask.js';

export const STATUS = {
  noWho: 'Say who you will talk to',
  noGoals: 'Say what you need to learn',
  emptyGoal: 'Name every goal',
  noQuestions: 'Add a question',
  emptyQuestion: 'Write every question',
  twice: 'Say it once',
  leading: "Don't give the answer away",
  two: 'Split the question',
  would: 'Ask what they did',
  noGoal: 'Say what it is for',
  notAsked: 'Ask about every goal',
  ready: 'Ready',
};

const TABLES = [
  ['goals', 'goal', 'Goals'],
  ['questions', 'question', 'Questions'],
];

const WORDS = {
  leading: (number, { text }) =>
    `Question ${number} gives the answer away with "${leadingWords(text)}". How would you ask it if you didn't know?`,
  two: (number) =>
    `Question ${number} asks two things. People answer only one of them. Which one comes first?`,
  would: (number, { text }) =>
    `Question ${number} uses "${wouldWords(text)}" to ask what someone would do. They don't know either. When did it last happen, and what did they do?`,
};

const inRow = (status, rows, index, word, message, part = 'text') => ({
  status,
  message,
  action: `Go to ${word} ${index + 1}`,
  goTo: { row: rows[index].id, part },
});

function sayTwice(interview) {
  for (const [table, word, Words] of TABLES) {
    const rows = interview[table];
    const firstOf = ({ text }) =>
      rows.findIndex((other) => isSameText(other.text, text));
    const index = rows.findIndex((row, place) => firstOf(row) < place);
    if (index !== -1) {
      return inRow(
        STATUS.twice,
        rows,
        index,
        word,
        `${Words} ${firstOf(rows[index]) + 1} and ${index + 1} are the same. What is the difference?`,
      );
    }
  }
  return null;
}

function toLookAt({ questions }) {
  for (const kind of ['leading', 'two', 'would']) {
    const index = questions.findIndex((one) => problemOf(one) === kind);
    if (index !== -1) {
      const message = WORDS[kind](index + 1, questions[index]);
      return inRow(STATUS[kind], questions, index, 'question', message);
    }
  }
  return null;
}

function notLinked({ goals, questions }) {
  const index = questions.findIndex(({ goal }) => !goal);
  if (index !== -1) {
    return inRow(
      STATUS.noGoal,
      questions,
      index,
      'question',
      `What will you learn from question ${index + 1}? Choose a goal, or leave it out.`,
      'goal',
    );
  }
  const open = goals.find(
    ({ id }) => !questions.some(({ goal }) => goal === id),
  );
  return open
    ? {
        status: STATUS.notAsked,
        message: `No question is for "${open.text.trim()}". How will you find out?`,
        action: 'Add a question',
        goTo: { add: 'questions', parts: { goal: open.id } },
      }
    : null;
}

function firstGap(interview) {
  const { who, goals, questions } = interview;
  if (!isFilled(who)) {
    return {
      status: STATUS.noWho,
      message: 'Who will you talk to, and what do they do all day?',
      action: 'Go to who',
      goTo: { part: 'who' },
    };
  }
  if (goals.length === 0) {
    return {
      status: STATUS.noGoals,
      message: 'What do you want to know when you walk out of the room?',
      action: 'Add a goal',
      goTo: 'goals',
    };
  }
  const isEmpty = ({ text }) => !isFilled(text);
  const goal = goals.findIndex(isEmpty);
  if (goal !== -1) {
    return inRow(
      STATUS.emptyGoal,
      goals,
      goal,
      'goal',
      `Goal ${goal + 1} has no text. What do you need to learn?`,
    );
  }
  if (questions.length === 0) {
    return {
      status: STATUS.noQuestions,
      message:
        'What will you ask first? Something they did last week is a good start.',
      action: 'Add a question',
      goTo: 'questions',
    };
  }
  const question = questions.findIndex(isEmpty);
  if (question !== -1) {
    return inRow(
      STATUS.emptyQuestion,
      questions,
      question,
      'question',
      `Question ${question + 1} has no text. What do you want to ask?`,
    );
  }
  return sayTwice(interview) ?? toLookAt(interview) ?? notLinked(interview);
}

// R1.
export const interviewStatus = (interview) =>
  firstGap(interview)?.status ?? STATUS.ready;

// R3. What to do next: { message, action, goTo }, or null when it is Ready.
export function nextStep(interview) {
  const gap = firstGap(interview);
  if (!gap) return null;
  const { message, action, goTo } = gap;
  return { message, action, goTo };
}

// R4.
export const counts = ({ goals, questions }) => [
  {
    id: 'goals',
    count: goals.length,
    words: goals.length === 1 ? 'goal' : 'goals',
  },
  {
    id: 'questions',
    count: questions.length,
    words: questions.length === 1 ? 'question' : 'questions',
  },
  {
    id: 'look',
    count: questions.filter((question) => problemOf(question)).length,
    words: 'to look at',
  },
];

export const sheet = {
  key: 'interviews',
  item: 'interview',
  items: 'interviews',
  untitled: 'Untitled interview',
  column: 'interview',
  example: 'Front desk of the clinic',
  main: 'questions',
  fields: { who: { name: 'who you will talk to', limit: 200 } },
  tables: {
    goals: {
      item: 'goal',
      items: 'goals',
      limit: 20,
      parts: { text: { name: 'goal', limit: 200 } },
    },
    questions: {
      item: 'question',
      items: 'questions',
      limit: 50,
      parts: {
        text: { name: 'question', limit: 300 },
        goal: { name: 'for', rowOf: 'goals' },
        why: { name: 'keep it because', limit: 200 },
      },
    },
  },
  ready: STATUS.ready,
  status: interviewStatus,
};
