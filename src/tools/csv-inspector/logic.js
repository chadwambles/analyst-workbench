// The rules from specs/csv-inspector.md. inspect.js reads the file, columns.js
// and values.js say what is in it. src/lib/sheet/ holds, saves, exports and
// imports the inspections.
import { cutText } from '../../lib/cutText.js';
import { toMarkdownText } from '../../lib/export.js';
import { isFilled, newRow } from '../../lib/sheet/work.js';

export const STATUS = {
  noFile: 'Open a file',
  noOne: 'Say what one row is',
  noText: 'Write every question',
  noAnswer: 'Ask the owner',
  ready: 'Ready',
};

export const OPEN = 'Open a CSV file';
export const MOST_QUESTIONS = 200;

const goToQuestion = ({ questions }, index, part) => ({
  action: `Go to question ${index + 1}`,
  goTo: { row: questions[index].id, part },
});

function firstGap(inspection) {
  const { columns, one, questions } = inspection;
  if (columns.length === 0) {
    return {
      status: STATUS.noFile,
      message: 'Which file do you want to look into? It stays on this device.',
      action: OPEN,
      goTo: { press: OPEN },
    };
  }
  if (!isFilled(one)) {
    return {
      status: STATUS.noOne,
      message:
        'What is one row in this file: an order, a line of an order, or something else?',
      action: 'Go to one row',
      goTo: { part: 'one' },
    };
  }
  const noText = questions.findIndex(({ ask }) => !isFilled(ask));
  if (noText !== -1) {
    return {
      status: STATUS.noText,
      message: `Question ${noText + 1} has no text. What do you want to know?`,
      ...goToQuestion(inspection, noText, 'ask'),
    };
  }
  const open = questions.findIndex(({ answer }) => !isFilled(answer));
  if (open !== -1) {
    return {
      status: STATUS.noAnswer,
      message: `Question ${open + 1} has no answer yet. Who knows this data?`,
      ...goToQuestion(inspection, open, 'answer'),
    };
  }
  return null;
}

// R1.
export const inspectionStatus = (inspection) =>
  firstGap(inspection)?.status ?? STATUS.ready;

// R3. What to do next: { message, action, goTo }, or null when it is Ready.
export function nextStep(inspection) {
  const gap = firstGap(inspection);
  if (!gap) return null;
  const { message, action, goTo } = gap;
  return { message, action, goTo };
}

// R4.
export function counts({ columns, questions }) {
  return [
    {
      id: 'columns',
      count: columns.length,
      words: columns.length === 1 ? 'column' : 'columns',
    },
    {
      id: 'questions',
      count: questions.length,
      words: questions.length === 1 ? 'question' : 'questions',
    },
    {
      id: 'open',
      count: questions.filter(({ answer }) => !isFilled(answer)).length,
      words: 'not answered',
    },
  ];
}

const KINDS = {
  number: 'Number',
  date: 'Date',
  yesno: 'Yes or no',
  code: 'Code',
  text: 'Text',
  mixed: 'Mixed',
  none: 'None',
};

export const sheet = {
  key: 'inspections',
  item: 'inspection',
  items: 'inspections',
  untitled: 'Untitled inspection',
  column: 'inspection',
  example: 'Orders of May',
  fields: {
    file: { name: 'file', limit: 100 },
    size: { name: 'rows in it', limit: 10, isNumber: true },
    one: { name: 'one row is', limit: 80 },
  },
  tables: {
    questions: {
      item: 'question',
      items: 'questions',
      limit: MOST_QUESTIONS,
      parts: {
        about: { name: 'about', limit: 80 },
        found: { name: 'found', limit: 200 },
        ask: { name: 'question', limit: 200 },
        answer: { name: 'answer', limit: 200 },
      },
    },
    columns: {
      item: 'column',
      items: 'columns',
      limit: 100,
      parts: {
        name: { name: 'column', limit: 80 },
        kind: { name: 'kind', choices: KINDS },
        empty: { name: 'empty', limit: 10, isNumber: true },
        different: { name: 'different', limit: 10, isNumber: true },
        lowest: { name: 'lowest', limit: 40, isNumber: true },
        highest: { name: 'highest', limit: 40, isNumber: true },
      },
    },
  },
  ready: STATUS.ready,
  status: inspectionStatus,
};

export const kindWords = (kind) => KINDS[kind] ?? '';

// R7. The inspection with what was found in the file. result: from inspect.js.
export function withFindings(inspection, fileName, result, makeId) {
  const room = MOST_QUESTIONS - inspection.questions.length;
  const rowsOf = (table, all) =>
    all.map((parts) => newRow(sheet, table, makeId(), parts));
  const title = fileName.replace(/\.[^.]*$/, '').trim();
  return {
    item: {
      ...inspection,
      title:
        inspection.title === sheet.untitled && title
          ? cutText(title, 80)
          : inspection.title,
      file: cutText(fileName, 100),
      size: String(result.rows),
      questions: [
        ...inspection.questions,
        ...rowsOf('questions', result.questions.slice(0, room)),
      ],
      columns: rowsOf('columns', result.columns),
    },
    message:
      result.questions.length > room
        ? 'Only the first 200 questions were kept.'
        : '',
  };
}

// R11. The questions without an answer, each on a line.
export const toAsk = ({ questions }) =>
  questions
    .filter(({ ask, answer }) => isFilled(ask) && !isFilled(answer))
    .map(({ about, found, ask }) => {
      const words = [found, ask]
        .filter(isFilled)
        .map((text) => text.trim())
        .join(' ');
      return isFilled(about) ? `${about.trim()}: ${words}` : words;
    });

// What "Copy questions" copies.
export const questionList = (inspection) =>
  [
    `Questions about ${toMarkdownText(isFilled(inspection.file) ? inspection.file : inspection.title)}`,
    '',
    ...toAsk(inspection).map(
      (line, index) => `${index + 1}. ${toMarkdownText(line)}`,
    ),
    '',
  ].join('\n');
