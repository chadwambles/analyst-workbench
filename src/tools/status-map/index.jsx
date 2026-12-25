import SheetTool from '../../components/SheetTool.jsx';
import Diagram from './Diagram.jsx';
import skill from './SKILL.md?raw';
import { counts, nextStep, sheet } from './logic.js';
import Refusals from './Refusals.jsx';

const VIEW = {
  name: 'Status map',
  titleLabel: 'What you are mapping',
  csvName: 'status-maps.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'Which moves must be refused?',
    text: 'List the statuses of an order, a request or anything else, and the moves between them. The tool draws them, and finds the dead ends and the statuses nothing leads to.',
  },
  skill: { text: skill, task: 'map statuses', item: 'a status map' },
  nextStep,
  counts,
  layout: [
    {
      table: 'statuses',
      heading: 'Statuses',
      wide: 'few',
      hints: ['Where does it start, and where does it end?'],
      pasteHint: 'The status first, then Start, In between or End.',
      columns: {
        name: { label: 'Status', prompt: 'such as Sent' },
        kind: { label: 'Kind' },
      },
    },
    {
      table: 'moves',
      heading: 'Moves',
      hints: ["Every move that isn't listed here must be refused."],
      wide: 'less',
      pasteHint:
        'From, to, who can do it and when. A status by its name or its number.',
      columns: {
        from: { label: 'From' },
        to: { label: 'To' },
        who: { label: 'Who can do it', prompt: 'which role?' },
        when: { label: 'When', prompt: 'optional' },
      },
    },
    { Show: Diagram },
    { Show: Refusals },
  ],
};

export default function StatusMap(props) {
  return <SheetTool toolId="status-map" sheet={sheet} view={VIEW} {...props} />;
}
