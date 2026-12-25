import SheetTool from '../../components/SheetTool.jsx';
import skill from './SKILL.md?raw';
import { counts, nextStep, sheet } from './logic.js';
import { ACTIONS } from './matrix.js';
import WholeMatrix from './WholeMatrix.jsx';

const VIEW = {
  name: 'Access matrix',
  titleLabel: 'Name of the matrix',
  csvName: 'access-matrices.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'Who may do what?',
    text: 'List each role and each thing, and say who can see, create, change, approve and delete it. The tool finds what nobody decided, and who approves their own work.',
  },
  skill: {
    text: skill,
    task: 'build access matrices',
    item: 'an access matrix',
  },
  nextStep,
  counts,
  layout: [
    {
      table: 'rows',
      heading: 'Rows',
      hints: [
        'One row for each role and each thing. "N/A" means that nobody ever does it, such as approving a log.',
      ],
      wide: true,
      pasteHint:
        'The role, the thing, then Yes, No or N/A for see, create, change, approve and delete, and why. Only the first two are needed.',
      columns: {
        role: { label: 'Role', prompt: 'such as Clerk' },
        thing: { label: 'Thing', prompt: 'such as Invoice' },
        ...Object.fromEntries(
          ACTIONS.map((action) => [
            action,
            {
              label: action[0].toUpperCase() + action.slice(1),
              empty: '?',
              canEmpty: true,
              size: 'number',
            },
          ]),
        ),
        why: { label: 'Why', prompt: 'optional', below: true },
      },
    },
    { Show: WholeMatrix },
  ],
};

export default function AccessMatrix(props) {
  return (
    <SheetTool toolId="access-matrix" sheet={sheet} view={VIEW} {...props} />
  );
}
