import SheetTool from '../../components/SheetTool.jsx';
import { isFilled } from '../../lib/sheet/work.js';
import Closed from './Closed.jsx';
import { dayInWords, isDay } from './days.js';
import { questionsText } from './files.js';
import ForAi from './ForAi.jsx';
import Found from './Found.jsx';
import {
  counts,
  findingsOf,
  isHidden,
  isInCopy,
  nextStep,
  sheet,
} from './logic.js';
import { resultText } from './says.js';
import skill from './SKILL.md?raw';
import Versions from './Versions.jsx';

const hasQuestions = ({ questions }) => questions.length > 0;
const hasFinding = ({ id }, item) =>
  findingsOf(item).some(({ rows }) => rows.at(-1) === id);

const QUESTIONS = {
  table: 'questions',
  heading: 'The questions',
  hints: [
    "Ordinary, awkward, should refuse, can't know, tries to trick it: a good set has some of each.",
    'A closed question is held back until the end, to see how the AI does on something new.',
  ],
  pasteHint:
    'One question on each line. Or the columns from a sheet: what goes in, a good answer must have, it may never have, kind.',
  columns: {
    ask: {
      label: 'What goes in',
      prompt: 'such as: can I return shoes I wore once?',
    },
    must: {
      label: 'A good answer must have',
      prompt: 'such as: no, and the sentence about worn items',
    },
    never: {
      label: 'It may never have',
      prompt: 'such as: a promise of money',
    },
    kind: { label: 'Kind', below: true },
    closed: {
      label: 'Closed',
      empty: 'No',
      size: 'short',
      canEmpty: true,
      isQuiet: true,
      below: true,
    },
    why: {
      label: 'Why it is here',
      prompt: 'such as: asked every day',
      waits: true,
    },
    keep: {
      label: "That's fine, because",
      prompt: 'such as: the address is made up',
      waits: true,
      applies: hasFinding,
    },
  },
  covered: {
    when: isHidden,
    words: 'Closed until the end',
    shows: ['kind', 'closed'],
  },
};

const VERSIONS = {
  table: 'versions',
  heading: 'Results',
  place: 'results',
  isShown: hasQuestions,
  hints: [
    'How good it must be is for you to decide, before you look. Write it under "What it is for".',
    "An AI can answer differently each time. More tries make it harder to be right every time, so give each question the same number of tries, in every version. Right in every try doesn't mean always right.",
  ],
  pasteHint:
    'One version on each line. Or the columns from a sheet: name, day, what changed.',
  columns: {
    name: { label: 'Name', prompt: 'such as: first prompt' },
    when: {
      label: 'Day',
      prompt: 'such as 2027-03-02',
      narrow: true,
      onLeave: true,
    },
    changed: { label: 'What changed', prompt: 'such as: a shorter prompt' },
  },
  question: ({ when }) =>
    isFilled(when) && !isDay(when)
      ? [
          {
            part: 'when',
            ask: `"${when.trim()}" is not a date. Write it like 2027-03-02.`,
            isWrong: true,
          },
        ]
      : [],
};

const VIEW = {
  name: 'AI test set builder',
  titleLabel: 'Name of the test set',
  csvName: 'test-sets.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'How do you know that your AI is right?',
    text: 'Write questions with what a good answer must have, give them to your own AI, and fill in how often it was right. This tool runs no AI. These are written rules, not AI. Nothing here is sent anywhere.',
  },
  skill: {
    text: skill,
    task: 'build a set of questions to test an AI',
    item: 'test questions for an AI',
  },
  nextStep,
  counts,
  parts: {
    purpose: {
      label: 'What it is for',
      prompt: 'such as: answers questions about returns from our policy',
    },
    decides: {
      label: 'For a decision?',
      empty: 'Choose',
      canEmpty: true,
      hint: 'Will somebody use this result to decide if the AI goes live?',
    },
  },
  exports: [
    {
      words: 'Copy the open questions',
      text: (item) =>
        item.questions.some(isInCopy)
          ? questionsText(item, { withClosed: false })
          : null,
      what: 'text',
    },
    {
      words: 'Copy the result',
      text: (item) => resultText(item, dayInWords),
      what: 'result',
    },
  ],
  copiedNote: (item) =>
    item.questions.some(isHidden) ? 'It has the closed questions too.' : '',
  layout: [
    { heading: 'What you test', rows: [['purpose'], ['decides']] },
    QUESTIONS,
    { Show: Found, isShown: hasQuestions },
    { Show: Closed, isShown: hasQuestions },
    VERSIONS,
    {
      Show: Versions,
      isShown: (item) => hasQuestions(item) && item.versions.length > 0,
    },
    { Show: ForAi, isShown: hasQuestions },
  ],
};

export default function AiTestSetBuilder(props) {
  return (
    <SheetTool toolId="ai-test-set" sheet={sheet} view={VIEW} {...props} />
  );
}
