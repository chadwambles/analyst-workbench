import SheetTool from '../../components/SheetTool.jsx';
import Explainer from './Explainer.jsx';
import { copiedNote, counts, nextStep, sheet } from './logic.js';
import skill from './SKILL.md?raw';

const VIEW = {
  name: 'Formula explainer',
  titleLabel: 'Name of the formula',
  csvName: 'formulas.csv',
  pasteHint:
    'Import is for formulas you saved from this tool. To read one formula, make a new one and paste it there. Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'What does this formula do?',
    text: "Paste a formula from Excel or Google Sheets. The tool explains it step by step in plain words, and points to traps such as a lookup that takes a near match. It never calculates the formula, it can't see your cells, and it isn't AI.",
  },
  skill: {
    text: skill,
    task: 'explain a formula',
    item: 'the meaning of a formula',
  },
  nextStep,
  copiedNote,
  counts,
  parts: {},
  layout: [{ Show: Explainer }],
};

export default function FormulaExplainer(props) {
  return (
    <SheetTool
      toolId="formula-explainer"
      sheet={sheet}
      view={VIEW}
      {...props}
    />
  );
}
