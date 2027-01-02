import SheetTool from '../../components/SheetTool.jsx';
import { isFilled } from '../../lib/sheet/work.js';
import FirstStep from './FirstStep.jsx';
import {
  counts,
  isDay,
  isToLookAgain,
  nextStep,
  notADay,
  sheet,
} from './logic.js';
import { QUESTIONS } from './questions.js';
import skill from './SKILL.md?raw';
import { decisionLine, isPerson, needsChecker } from './weigh.js';
import Weigh from './Weigh.jsx';

const today = () => {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((number) => String(number).padStart(2, '0'))
    .join('-');
};

const PARTS = {
  goesIn: { label: 'What goes in', prompt: 'such as: about 200 emails a day' },
  comesOut: { label: 'What comes out', prompt: 'such as: one of 8 teams' },
  often: { label: 'How often', prompt: 'such as: all day' },
  now: {
    label: 'How it is done now',
    prompt: 'such as: two people read them',
  },
  ...Object.fromEntries(
    QUESTIONS.map(({ part, ask, hint }) => [
      part,
      { label: ask, hint, canEmpty: true },
    ]),
  ),
  pays: {
    label: 'Who pays for it?',
    prompt: 'such as: the team that gets it',
    applies: ({ cost }) => cost !== '',
  },
  notes: { label: 'Notes', prompt: 'optional' },
  decision: {
    label: 'The decision',
    canEmpty: true,
    hint: decisionLine,
  },
  because: { label: 'Because', prompt: 'what made you choose this?' },
  checker: {
    label: 'Who checks it',
    hint: 'Somebody who has the time, knows the work, and may say no.',
    prompt: 'such as: team lead',
    applies: needsChecker,
    problem: (item) =>
      needsChecker(item) && isFilled(item.checker) && !isPerson(item.checker)
        ? 'Name a person or a role who looks before the answer is used, and who may say no.'
        : null,
  },
  who: {
    label: 'Who decided',
    prompt: 'such as: head of support',
    hint: 'Nothing decided yet? Choose "Decide later", and write who has to decide.',
  },
  again: {
    label: 'Look at it again on',
    prompt: 'such as 2027-06-30',
    problem: ({ again }) =>
      isFilled(again) && !isDay(again) ? notADay(again) : null,
    settle: (again) => again.trim(),
  },
};

const VIEW = {
  name: 'AI fit check',
  titleLabel: 'Name of the job',
  csvName: 'ai-fit.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'Is AI right for this job?',
    text: "Describe one job and answer eight questions. You see what speaks for AI, what speaks for a rule or a person, and what you don't know yet. The decision is yours. These are written rules, not AI. Nothing here is sent anywhere.",
  },
  skill: {
    text: skill,
    task: 'find out if AI is right for a job',
    item: 'the choice between AI, a rule and a person',
  },
  nextStep,
  counts,
  mark: (item) => isToLookAgain(item, today()) && 'Look again',
  parts: PARTS,
  layout: [
    {
      heading: 'The job',
      rows: [['goesIn'], ['comesOut'], ['often'], ['now']],
    },
    {
      heading: 'Eight questions',
      rows: [
        ...QUESTIONS.map(({ part }) =>
          part === 'cost' ? ['cost', 'pays'] : [part],
        ),
        ['notes'],
      ],
    },
    { Show: Weigh },
    { Show: FirstStep },
    {
      heading: 'The decision',
      rows: [['decision'], ['because'], ['checker'], ['who', 'again']],
    },
  ],
};

export default function AiFitCheck(props) {
  return <SheetTool toolId="ai-fit" sheet={sheet} view={VIEW} {...props} />;
}
