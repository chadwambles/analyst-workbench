import SheetTool from '../../components/SheetTool.jsx';
import Found from './Found.jsx';
import { counts, nextStep, sheet } from './logic.js';
import skill from './SKILL.md?raw';
import WholeChart from './WholeChart.jsx';

const VIEW = {
  name: 'RACI checker',
  titleLabel: 'Name of the chart',
  csvName: 'raci.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'Who answers for it?',
    text: 'Make a RACI chart: list the roles and the tasks, then say who does each task and who answers for it. The tool finds tasks with nobody in charge or two people in charge, and roles with too much or nothing to do.',
  },
  skill: {
    text: skill,
    task: 'check who does what',
    item: 'a RACI chart',
  },
  nextStep,
  counts,
  layout: [
    {
      table: 'roles',
      heading: 'Roles',
      hints: [
        'Use roles, not names. If a role is flagged and it is fine as it is, say why under "Keep it because".',
      ],
      pasteHint:
        'A list of roles, or cells copied from a spreadsheet, with the columns in this order: role, keep it because.',
      columns: {
        name: { label: 'Role', prompt: 'such as Editor' },
        keep: { label: 'Keep it because', prompt: 'optional' },
      },
    },
    {
      table: 'tasks',
      heading: 'Tasks',
      hints: [
        'Write each role the way it is in the list above. Put commas between roles.',
      ],
      wide: 'more',
      pasteHint:
        'A list of tasks, or cells copied from a spreadsheet, with the columns in this order: task, does it, answers for it, asked first, told after, keep it because.',
      columns: {
        text: { label: 'Task', prompt: 'what has to get done?' },
        does: { label: 'Does it', prompt: 'who does the work?' },
        answers: { label: 'Answers for it', prompt: 'who has the final say?' },
        asked: {
          label: 'Asked first',
          prompt: 'who is asked before it happens?',
          below: true,
        },
        told: {
          label: 'Told after',
          prompt: "who needs to know it's done?",
          below: true,
        },
        keep: { label: 'Keep it because', prompt: 'optional', below: true },
      },
    },
    { Show: WholeChart },
    { Show: Found },
  ],
};

export default function RaciChecker(props) {
  return (
    <SheetTool toolId="raci-checker" sheet={sheet} view={VIEW} {...props} />
  );
}
