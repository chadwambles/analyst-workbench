import SheetTool from '../../components/SheetTool.jsx';
import { counts, nextStep, problemOf, sheet } from './logic.js';
import skill from './SKILL.md?raw';
import Takes from './Takes.jsx';

const typed = (part, looks) => [
  part,
  { ...looks, problem: (plan) => problemOf(plan, part) },
];

const VIEW = {
  name: 'Experiment planner',
  titleLabel: 'Name of the plan',
  csvName: 'test-plans.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'Is this test worth it?',
    text: 'Say what you want to try, and the smallest change you would act on. The tool works out how many people and days it takes, and says so when it would never finish.',
  },
  skill: {
    text: skill,
    task: 'plan a test with two groups',
    item: 'a test plan',
  },
  nextStep,
  counts,
  parts: Object.fromEntries([
    [
      'idea',
      {
        label: 'What you try',
        prompt: 'such as an order form without the phone number',
        hint: 'One group sees it, and the other sees what is there now.',
      },
    ],
    [
      'count',
      {
        label: 'What you count',
        prompt: 'such as visitors who finish their order',
        hint: 'How many people do one thing. Choose it now, and not after the test.',
      },
    ],
    typed('now', {
      label: 'Now',
      prompt: 'such as 10',
      hint: 'How many of 100 people do it now.',
    }),
    ['way', { label: 'It should go' }],
    typed('change', {
      label: 'Smallest change worth acting on',
      prompt: 'such as 2',
      hint: 'In points. From 10 to 12 percent is 2.',
    }),
    [
      'power',
      {
        label: 'How sure to see it',
        hint: 'The chance that the test finds a change that is really there.',
      },
    ],
    typed('people', {
      label: 'People a day',
      prompt: 'such as 500',
      hint: 'New people, both groups together. Who comes back counts once.',
    }),
    typed('days', { label: 'Most days you can wait', prompt: 'such as 28' }),
    [
      'better',
      { label: 'If it is better', prompt: 'such as everybody gets it' },
    ],
    [
      'same',
      {
        label: 'If there is no clear difference',
        prompt: 'the result that most tests have',
      },
    ],
    [
      'worse',
      { label: 'If it is worse', prompt: 'such as we stop and ask why' },
    ],
  ]),
  layout: [
    { heading: 'The test', rows: [['idea'], ['count']] },
    {
      heading: 'The numbers',
      rows: [
        ['now', 'way'],
        ['change', 'power'],
        ['people', 'days'],
      ],
    },
    { Show: Takes },
    {
      heading: 'What you will do',
      hint: 'Write it down now. After the result, everybody finds a reason for what they wanted.',
      rows: [['better'], ['same'], ['worse']],
    },
    {
      table: 'watches',
      heading: 'Numbers to watch',
      hints: ['What could get worse while the other number gets better?'],
      wide: 'few',
      pasteHint: 'The number first, then when you stop.',
      columns: {
        name: { label: 'Number to watch', prompt: 'such as returns' },
        stop: { label: 'Stop when', prompt: 'such as more than 8 of 100' },
      },
    },
  ],
};

export default function ExperimentPlanner(props) {
  return (
    <SheetTool
      toolId="experiment-planner"
      sheet={sheet}
      view={VIEW}
      {...props}
    />
  );
}
