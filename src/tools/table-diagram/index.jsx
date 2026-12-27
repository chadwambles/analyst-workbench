import SheetTool from '../../components/SheetTool.jsx';
import Diagram from './Diagram.jsx';
import LinkWords from './LinkWords.jsx';
import { counts, nextStep, sheet } from './logic.js';
import skill from './SKILL.md?raw';

// Only where a link is likely, because a list of 300 columns is long.
const askForLink = ({ name, key }) =>
  key === 'no' && /(?:[_ ](?:id|key)|[a-z]I[dD]|[a-z]Key)$/.test(name.trim())
    ? 'which table?'
    : '';

const VIEW = {
  name: 'Table diagram',
  titleLabel: 'What the diagram is of',
  csvName: 'table-diagrams.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'Which tables belong together?',
    text: 'List the columns of your tables, and say which are keys and which link to another table. The tool draws the diagram, and finds tables without a key, links that go nowhere and tables that link to nothing.',
  },
  skill: { text: skill, task: 'map tables', item: 'a table diagram' },
  nextStep,
  counts,
  layout: [
    {
      table: 'columns',
      heading: 'The columns',
      hints: [
        'Add one row for each column of each table. The key is the column that is different in every row of that table. "Kind of link" only counts when "Links to" is filled in.',
      ],
      pasteHint:
        "The table first, then the column, Key or No, the table it links to, the kind of link, and why it's fine.",
      main: 'name',
      newRow: ({ columns }) => ({ table: columns.at(-1)?.table ?? '' }),
      columns: {
        table: { label: 'Table', prompt: 'such as orders', inShort: true },
        name: { label: 'Column', prompt: 'such as customer_id' },
        key: { label: 'Key', size: 'number' },
        to: { label: 'Links to', prompt: askForLink },
        link: {
          label: 'Kind of link',
          size: 'long',
          applies: ({ to }) => to.trim() !== '',
          below: true,
        },
        why: { label: "Why it's fine", waits: true },
      },
    },
    { Show: Diagram },
    { Show: LinkWords },
  ],
};

export default function TableDiagram(props) {
  return (
    <SheetTool toolId="table-diagram" sheet={sheet} view={VIEW} {...props} />
  );
}
