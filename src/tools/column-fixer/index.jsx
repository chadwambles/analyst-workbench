import SheetTool from '../../components/SheetTool.jsx';
import ColumnFixer from './ColumnFixer.jsx';
import { counts, nextStep, sheet } from './logic.js';
import skill from './SKILL.md?raw';

const VIEW = {
  name: 'Date and number fixer',
  titleLabel: 'Name of the column',
  csvName: 'columns.csv',
  pasteHint:
    'Import is for columns you saved from this tool. To paste the values of your column, make a new column and paste them there. Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'Is 3/4/2027 March or April?',
    text: 'Paste a column of dates or numbers. The tool looks for a value that proves how they are written, and asks when there is none. You get clean values, and a formula that does the same in your sheet. Your values are never saved.',
  },
  skill: {
    text: skill,
    task: 'clean a column of dates or numbers',
    item: 'clean dates or numbers',
  },
  nextStep,
  counts,
  parts: {},
  layout: [{ Show: ColumnFixer }],
};

export default function Columns(props) {
  return (
    <SheetTool toolId="column-fixer" sheet={sheet} view={VIEW} {...props} />
  );
}
