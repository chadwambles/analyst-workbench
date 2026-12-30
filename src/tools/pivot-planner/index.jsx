import SheetTool from '../../components/SheetTool.jsx';
import { counts, nextStep, sheet } from './logic.js';
import PivotPlanner from './PivotPlanner.jsx';
import skill from './SKILL.md?raw';

const VIEW = {
  name: 'Pivot planner',
  titleLabel: 'Name of the pivot',
  csvName: 'pivots.csv',
  pasteHint:
    'Import is for pivots you saved from this tool. To open your rows, make a new pivot and open them there. Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'What do you want to know?',
    text: 'Open a CSV or paste your rows, and choose a question. You get what goes in rows, columns, values and filters, the result, and the steps for Excel or Google Sheets. The tool warns you when a total means nothing. Your rows are never saved.',
  },
  skill: {
    text: skill,
    task: 'plan a pivot table',
    item: 'a pivot table',
  },
  nextStep,
  counts,
  parts: {},
  layout: [{ Show: PivotPlanner }],
};

export default function Pivots(props) {
  return (
    <SheetTool toolId="pivot-planner" sheet={sheet} view={VIEW} {...props} />
  );
}
