import SheetTool from '../../components/SheetTool.jsx';
import Columns from './Columns.jsx';
import { counts, nextStep, sheet } from './logic.js';
import OpenFile from './OpenFile.jsx';
import skill from './SKILL.md?raw';
import ToAsk from './ToAsk.jsx';

const VIEW = {
  name: 'CSV inspector',
  titleLabel: 'Name of the inspection',
  csvName: 'inspections.csv',
  pasteHint:
    'This is for inspections, not for the file you want to check. Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'What looks odd in this file?',
    text: 'Open a CSV and see blanks, duplicates, mixed types, odd dates and numbers that stand out. The tool turns each one into a question for the owner of the data. The file never leaves your browser.',
  },
  skill: {
    text: skill,
    task: 'inspect CSV files',
    item: 'a file to check',
  },
  nextStep,
  counts,
  parts: {
    one: {
      label: 'One row is',
      prompt: 'such as one order',
      hint: 'Without it, nobody can tell if a row is a duplicate.',
    },
  },
  layout: [
    { Show: OpenFile },
    { heading: 'About the file', rows: [['one']] },
    {
      table: 'questions',
      heading: 'Questions',
      hints: ['What the tool flagged, and anything else you want to know.'],
      wide: 'less',
      pasteHint:
        'What it is about, what you found, the question and the answer, each in its own column. Only the question is needed.',
      columns: {
        about: { label: 'About', prompt: 'which column?' },
        found: { label: 'Found', prompt: 'optional' },
        ask: { label: 'Question', prompt: 'what do you want to know?' },
        answer: { label: 'Answer', prompt: 'what did they say?', below: true },
      },
    },
    { Show: ToAsk },
    { Show: Columns },
  ],
};

export default function CsvInspector(props) {
  return (
    <SheetTool toolId="csv-inspector" sheet={sheet} view={VIEW} {...props} />
  );
}
