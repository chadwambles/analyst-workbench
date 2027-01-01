import SheetTool from '../../components/SheetTool.jsx';
import Converter from './Converter.jsx';
import { counts, nextStep, sheet } from './logic.js';
import skill from './SKILL.md?raw';

const VIEW = {
  name: 'Formula converter',
  titleLabel: 'Name of the conversion',
  csvName: 'conversions.csv',
  pasteHint:
    'Import is for conversions you saved from this tool. To convert one formula, make a new conversion and paste it there. Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'Take a formula somewhere else',
    text: 'Paste a formula from Excel or Google Sheets, and choose the other one, PostgreSQL, SQL Server, MySQL or DAX. You get the result and what will behave differently. When there is no equal, the tool says so.',
  },
  skill: {
    text: skill,
    task: 'convert a formula',
    item: 'a formula in another program, SQL or DAX',
  },
  nextStep,
  counts,
  parts: {},
  layout: [{ Show: Converter }],
};

export default function FormulaConverter(props) {
  return (
    <SheetTool
      toolId="formula-converter"
      sheet={sheet}
      view={VIEW}
      {...props}
    />
  );
}
