import SheetTool from '../../components/SheetTool.jsx';
import Links from './Links.jsx';
import { counts, nextStep, sheet } from './logic.js';
import skill from './SKILL.md?raw';
import TakeAlong from './TakeAlong.jsx';

const VIEW = {
  name: 'Interview planner',
  titleLabel: 'Name of the interview',
  csvName: 'interviews.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'What do you need to learn?',
    text: 'Write that first, and then the questions. The tool finds questions that give the answer away, that ask two things, and that ask what someone would do.',
  },
  skill: { text: skill, task: 'plan interviews', item: 'interview questions' },
  nextStep,
  counts,
  parts: {
    who: {
      label: 'Who you will talk to',
      prompt: 'such as the person at the front desk, on a busy Monday',
    },
  },
  layout: [
    { heading: 'The interview', rows: [['who']] },
    {
      table: 'goals',
      heading: 'What you need to learn',
      hints: ['What do you want to know when you walk out of the room?'],
      wide: 'one',
      pasteHint: 'One goal per line.',
      columns: {
        text: { label: 'Goal', prompt: 'such as what goes wrong' },
      },
    },
    {
      table: 'questions',
      heading: 'Questions',
      hints: [
        'The tool flags questions with a list of words, not with AI. It can miss one or be wrong. If it is wrong, say why you are keeping the question.',
      ],
      inOrder: true,
      wide: 'less',
      pasteHint:
        'The question, the number of the goal it is for, and why you keep it. Only the first one is needed.',
      columns: {
        text: {
          label: 'Question',
          prompt: 'such as when did it last happen?',
        },
        goal: { label: 'For', size: 'line' },
        why: {
          label: 'Keep it because',
          prompt: 'only when you ask it that way on purpose',
          below: true,
        },
      },
    },
    { Show: Links },
    { Show: TakeAlong },
  ],
};

export default function InterviewPlanner(props) {
  return (
    <SheetTool
      toolId="interview-planner"
      sheet={sheet}
      view={VIEW}
      {...props}
    />
  );
}
