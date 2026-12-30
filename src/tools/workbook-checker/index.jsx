import SheetTool from '../../components/SheetTool.jsx';
import { counts, nextStep, sheet } from './logic.js';
import skill from './SKILL.md?raw';
import { tellAll, tellItem } from './told.js';
import WorkbookChecker from './WorkbookChecker.jsx';

const VIEW = {
  name: 'Workbook checker',
  titleLabel: 'Name of the workbook',
  csvName: 'workbooks.csv',
  pasteHint:
    'Import is for workbooks you saved from this tool. To check an Excel file, make a new workbook and open the file there. Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'What is hiding in this workbook?',
    text: 'Open an Excel file. The tool looks for a number typed over a formula, a total that misses a row, hidden sheets, links to other files and eight more things. The file stays on this device, is never changed, and nothing in it is run.',
  },
  skill: {
    text: skill,
    task: 'check a workbook that someone else made',
    item: 'a check of an Excel file',
  },
  nextStep,
  counts,
  tells: { item: tellItem, all: tellAll },
  refuseFile: ({ name }, hasItems) =>
    /\.xl\w+$/i.test(name)
      ? `That is an Excel file. ${hasItems ? 'Open a workbook here' : 'Start a workbook'}, and drop it on "The file". Nothing was added.`
      : null,
  parts: {},
  layout: [{ Show: WorkbookChecker }],
};

export default function Workbooks(props) {
  return (
    <SheetTool toolId="workbook-checker" sheet={sheet} view={VIEW} {...props} />
  );
}
