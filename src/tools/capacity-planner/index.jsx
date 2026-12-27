import Button from '../../components/Button.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import ResultTable from '../../components/ResultTable.jsx';
import SheetTool from '../../components/SheetTool.jsx';
import TextResult from '../../components/TextResult.jsx';
import {
  ASKS_WHY,
  ANYONE,
  counts,
  dependsLine,
  nextStep,
  sheet,
} from './logic.js';
import { planOf, planPlain, planText } from './plan.js';
import skill from './SKILL.md?raw';
import { dependsOn, tableOf } from './sum.js';

const PLANNED = 6;
const cellsOf = ({ who, days, off, lost, room, left, planned, isTooMuch }) =>
  [
    who,
    days,
    off,
    lost,
    room,
    left,
    isTooMuch ? `${planned}, too much` : planned,
  ].map((cell) => `${cell ?? ''}`);

// R11.
function Days({ item }) {
  const rows = tableOf(item);
  if (rows.length === 0) return null;
  const depends = dependsOn(item);
  return (
    <ResultBox
      heading="Where the days go"
      note="Each number is rounded to one decimal place before the next step, so you can check the math. Days off come first, then meetings and duties, then room for surprises."
    >
      <ResultTable
        name="Where the days go"
        columns={[
          'Who',
          'Workdays',
          'Days off',
          'Meetings and duties',
          'Room for surprises',
          'Left for work',
          'Planned',
        ]}
        rows={rows.map((row) => ({
          id: row.id,
          cells: cellsOf(row),
          warnAt: row.isTooMuch ? PLANNED : null,
        }))}
      />
      {depends && <p>{dependsLine(depends)}</p>}
    </ResultBox>
  );
}

// R12.
function Plan({ item, copy }) {
  const plan = planOf(item);
  if (!plan) return null;
  return (
    <TextResult
      heading="The plan"
      result={plan}
      text={planText(item)}
      what="plan"
      copy={copy}
    >
      <Button variant="quiet" onClick={() => copy(planPlain(item), 'plan')}>
        Copy as plain text
      </Button>
    </TextResult>
  );
}

const VIEW = {
  name: 'Capacity planner',
  titleLabel: 'Name of the capacity plan',
  csvName: 'capacity-plans.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'How much can the team really take on?',
    text: 'Plan the next two weeks, a month or a quarter. List who is on the team, with days off, meetings and other duties. The tool shows how many days are left for work, step by step. Then list the tasks. It flags a plan that is too full, too little room for surprises, and work that only one person can do.',
  },
  skill: {
    text: skill,
    task: 'plan capacity',
    item: 'a capacity plan',
  },
  nextStep,
  counts,
  parts: {
    days: { label: 'Workdays', prompt: 'such as 10 for two weeks' },
    hours: { label: 'Hours in a workday', prompt: 'such as 8' },
    spare: {
      label: 'Room for surprises',
      prompt: 'such as 20',
      hint: 'The percentage of time you keep free for sick days, bugs and questions.',
    },
    low: {
      label: 'Why so little room',
      prompt: 'what happens when someone is sick?',
      applies: ASKS_WHY.low,
    },
    idle: {
      label: 'Why someone has no time',
      prompt: 'such as They are away for all of it',
      applies: ASKS_WHY.idle,
    },
    tight: {
      label: 'Why it still fits',
      prompt: 'what makes you sure?',
      applies: ASKS_WHY.tight,
    },
    alone: {
      label: 'Why one person is fine',
      prompt: 'what if they are out?',
      applies: ASKS_WHY.alone,
    },
  },
  layout: [
    {
      heading: 'About this capacity plan',
      rows: [
        ['days', 'hours'],
        ['spare'],
        ['low'],
        ['idle'],
        ['tight'],
        ['alone'],
      ],
    },
    {
      table: 'people',
      heading: 'The team',
      hints: [
        "Use roles, not names. Days off are for the whole period, and include the days a part-time person doesn't work. Enter meetings and other duties in hours a week.",
      ],
      pasteHint:
        'A list of roles, or cells copied from a spreadsheet, with the columns in this order: who, days off, meetings, other duties.',
      columns: {
        who: { label: 'Who', prompt: 'such as Tester' },
        off: { label: 'Days off', prompt: 'such as 2', narrow: true },
        meetings: { label: 'Meetings', prompt: 'such as 5', narrow: true },
        duties: { label: 'Other duties', prompt: 'optional', narrow: true },
      },
    },
    {
      table: 'tasks',
      heading: 'The work',
      hints: [
        'Start with the most important task. The size is days of work, and a guess is fine. If two people share a task, make it two tasks. Skip the last question for a task that anyone can do.',
      ],
      pasteHint:
        'A list of tasks, or cells copied from a spreadsheet, with the columns in this order: task, size in days, who does it, can someone else do it. For "who does it", you can use the person\'s number in the team list.',
      columns: {
        task: { label: 'Task', prompt: 'such as Refund screen' },
        size: { label: 'Size in days', prompt: 'such as 3', narrow: true },
        person: {
          label: 'Who does it',
          empty: ANYONE,
          size: 'line',
          below: true,
        },
        backup: {
          // Anyone can do a task without a person.
          applies: ({ person }) => person !== '',
          label: 'Can someone else do it',
          canEmpty: true,
          size: 'longer',
          below: true,
        },
      },
    },
    { Show: Days },
    { Show: Plan },
  ],
};

export default function CapacityPlanner(props) {
  return (
    <SheetTool toolId="capacity-planner" sheet={sheet} view={VIEW} {...props} />
  );
}
