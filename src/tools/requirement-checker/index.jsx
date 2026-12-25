import SheetTool from '../../components/SheetTool.jsx';
import Found from './Found.jsx';
import skill from './SKILL.md?raw';
import { counts, nextStep, sheet } from './logic.js';

const VIEW = {
  name: 'Requirement checker',
  titleLabel: 'Name of the list',
  csvName: 'requirements.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'Find the requirements nobody can test',
    text: 'Paste your requirements and see the words that two people would read differently. It flags and asks. You decide.',
  },
  skill: {
    text: skill,
    task: 'check requirements',
    item: 'a check of your requirements',
  },
  nextStep,
  counts,
  layout: [
    {
      table: 'requirements',
      heading: 'Requirements',
      hints: ['One need per requirement. Say who does what, and how much.'],
      wide: 'less',
      pasteHint:
        'A list, or cells copied from a spreadsheet: the requirement, its reference and why it can stay.',
      columns: {
        text: { label: 'Requirement', prompt: 'the store must...' },
        ref: { label: 'Reference', prompt: 'optional', narrow: true },
        keep: { label: 'Why it can stay', prompt: 'optional' },
      },
    },
    { Show: Found },
  ],
};

export default function RequirementChecker(props) {
  return (
    <SheetTool
      toolId="requirement-checker"
      sheet={sheet}
      view={VIEW}
      {...props}
    />
  );
}
