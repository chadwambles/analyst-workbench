// The rules from specs/ai-test-set.md. findings.js says what was found, numbers.js counts
// what was right, paste.js reads results and answers, and files.js writes the questions for
// an AI. src/lib/sheet/ holds, saves, exports and imports the sets.
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled, newRow } from '../../lib/sheet/work.js';
import { findingsIn } from './findings.js';
import { KINDS, shape } from './sheet.js';
import { isDay } from './days.js';
import { isHidden, triesOf, verdictOf } from './tries.js';

export { isHidden, verdictOf } from './tries.js';

export const STATUS = {
  add: 'Add a question',
  write: 'Write every question',
  must: 'Say what a good answer has',
  kind: 'Choose a kind',
  look: 'Look at what was found',
  fill: 'Fill in the results',
  closed: 'Closed questions left',
  tested: 'Tested',
};

// The page asks for the same ones many times at each key.
const known = new WeakMap();
// R8: [{ nr, rows, words, isKept }]
export function findingsOf(item) {
  if (!known.has(item)) known.set(item, findingsIn(item));
  return known.get(item);
}

// R9
export const isInCopy = (question) => !isHidden(question);

const withQuestions = (item, change) => ({
  ...item,
  questions: item.questions.map(change),
});
// Every fourth question of each kind.
export function closeSome(item) {
  const seen = {};
  return withQuestions(item, (question) => {
    seen[question.kind] = (seen[question.kind] ?? 0) + 1;
    return seen[question.kind] % 4 === 0 && question.closed !== 'yes'
      ? { ...question, closed: 'yes' }
      : question;
  });
}
export const openClosed = (item, today) =>
  withQuestions(item, (question) =>
    isHidden(question) ? { ...question, opened: today } : question,
  );

// R10. The same item when it has its 20 tries.
export const MOST_TRIES = 20;
export const resultOf = (item, question, version) =>
  item.results.find(
    (one) => one.question === question && one.version === version,
  );
export function addTry(item, { question, version, judgment }, id) {
  const own = resultOf(item, question, version);
  if (!own)
    return {
      ...item,
      results: [
        ...item.results,
        newRow(shape, 'results', id, { question, version, [judgment]: '1' }),
      ],
    };
  if (triesOf(own) >= MOST_TRIES) return item;
  const more = { ...own, [judgment]: String(Number(own[judgment]) + 1) };
  return {
    ...item,
    results: item.results.map((one) => (one === own ? more : one)),
  };
}
export const withoutTries = (item, question, version) => ({
  ...item,
  results: item.results.filter(
    (one) => one !== resultOf(item, question, version),
  ),
});

const isTested = (item) => {
  const open = item.questions.filter(isInCopy);
  // With every question closed there is nothing to judge yet.
  if (open.length === 0) return false;
  return item.versions.some(({ id }) =>
    open.every((question) => {
      const result = resultOf(item, question.id, id);
      return result && verdictOf(result) !== null;
    }),
  );
};
// The first question without a result in the newest version, or the versions.
function placeToJudge(item) {
  const version = item.versions.at(-1);
  const question =
    version &&
    item.questions.filter(isInCopy).find(({ id }) => {
      const result = resultOf(item, id, version.id);
      return !result || verdictOf(result) === null;
    });
  return {
    place: question ? `${version.id}-${question.id}` : 'results',
  };
}
const firstFound = (item) => findingsOf(item).find(({ isKept }) => !isKept);

// R1 and R3
const atQuestion = (status, part, ask) => ({
  status,
  table: 'questions',
  when: (row) => !isFilled(row[part]),
  ask: (_, number) => ask(number),
  part,
});
const rules = fromGaps(
  [
    {
      status: STATUS.add,
      when: ({ questions }) => questions.length === 0,
      ask: 'What would somebody really ask? Start with one from last week, without names.',
      action: 'Add a question',
      goTo: { add: 'questions' },
    },
    atQuestion(
      STATUS.write,
      'ask',
      (number) => `Question ${number} is empty. What goes in?`,
    ),
    atQuestion(
      STATUS.must,
      'must',
      (number) =>
        `What must a good answer to question ${number} have? Write it so that two people would judge it the same way.`,
    ),
    atQuestion(
      STATUS.kind,
      'kind',
      (number) => `What kind of question is number ${number}?`,
    ),
    {
      status: STATUS.look,
      when: firstFound,
      ask: (item) => firstFound(item).words,
      action: 'Go to "What was found"',
      goTo: { place: 'found' },
    },
    {
      status: STATUS.fill,
      when: (item) => !isTested(item),
      ask: 'Give the open questions to your AI, and fill in what came back.',
      action: 'Go to "Results"',
      goTo: placeToJudge,
    },
  ],
  { rowNames: { questions: 'question' }, ready: STATUS.tested },
);
export const { nextStep } = rules;

// R4
export const counts = (item) => [
  countOf('questions', item.questions.length, 'question'),
  countOf(
    'closed',
    item.questions.filter(({ closed }) => closed === 'yes').length,
    'closed',
    'closed',
  ),
  countOf('versions', item.versions.length, 'version'),
];

// Two rows for the same question and version are one result.
function settle(item) {
  if (item.results.some((one) => one.question === '' || one.version === ''))
    return {
      problem: 'A result needs the number of a question and a version.',
    };
  const results = [];
  for (const row of item.results) {
    const own = results.find(
      (one) => one.question === row.question && one.version === row.version,
    );
    if (!own) results.push(row);
    else
      for (const part of ['right', 'partly', 'wrong'])
        own[part] = String(Number(own[part]) + Number(row[part]));
  }
  const many = results.find((one) => triesOf(one) > MOST_TRIES);
  if (!many) return { ...item, results };
  const number = item.questions.findIndex(({ id }) => id === many.question) + 1;
  return {
    problem: `Question ${number} has ${triesOf(many)} tries in one version. The most is ${MOST_TRIES}.`,
  };
}

export const sheet = {
  ...shape,
  status(item) {
    const status = rules.status(item);
    return status === STATUS.tested && item.questions.some(isHidden)
      ? STATUS.closed
      : status;
  },
  alsoReady: [STATUS.closed],
  // As the screen has them. "Opened on" has no column there.
  partsToPaste: (_, table) =>
    Object.keys(shape.tables[table].parts).filter((part) => part !== 'opened'),
  about: ({ questions }) =>
    questions
      .map(({ closed, opened }, index) =>
        closed === 'yes' && isFilled(opened) && !isDay(opened)
          ? `"${opened.trim()}" is no day, so question ${index + 1} stays closed.`
          : '',
      )
      .filter(Boolean)
      .join(' '),
  settle,
  csv: {
    worked: {
      fields: {
        found: (item) =>
          findingsOf(item)
            .filter(({ isKept }) => !isKept)
            .map(({ words }) => words)
            .join(' '),
      },
    },
  },
};
export const kindOf = (kind) => KINDS[kind];
