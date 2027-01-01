import SheetTool from '../../components/SheetTool.jsx';
import ErrorHelper from './ErrorHelper.jsx';
import { counts, nextStep, sheet } from './logic.js';
import skill from './SKILL.md?raw';

const VIEW = {
  name: 'Formula error helper',
  titleLabel: 'Name of the error',
  csvName: 'formula-errors.csv',
  pasteHint:
    'Import is for errors you saved from this tool. To look into one formula, make a new error and paste it there. Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'What does #N/A want from me?',
    text: "Choose the error you see and paste the formula. You get the likely causes for that formula, with one thing to check for each. Then write down what it was. The tool can't see your cells, and it never hides an error for you.",
  },
  skill: {
    text: skill,
    task: 'find the cause of a formula error',
    item: 'an error in a formula',
  },
  nextStep,
  counts,
  parts: {},
  layout: [{ Show: ErrorHelper }],
};

export default function FormulaErrors(props) {
  return (
    <SheetTool toolId="formula-error" sheet={sheet} view={VIEW} {...props} />
  );
}
