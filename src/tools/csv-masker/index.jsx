import SheetTool from '../../components/SheetTool.jsx';
import { GivesAway, TheCopy } from './Copy.jsx';
import File from './File.jsx';
import { counts, nextStep, sheet, WHY_UNIQUE } from './logic.js';
import { wordOf } from './mask.js';
import Matches from './Matches.jsx';
import skill from './SKILL.md?raw';

// R7: the word that is used when there is none.
const VIEW = {
  name: 'CSV masker',
  titleLabel: 'Name of the plan',
  csvName: 'masking-plans.csv',
  pasteHint:
    'This is for plans from this tool. For the file to mask, use "Open a CSV file". Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'Share the file, not the people in it',
    text: 'Start a plan, open a CSV file and choose what happens with each column: keep it, mask it, remove it or make it less exact. You get a masked copy, and you see what it still gives away. Your file stays on this device, and its rows are never saved.',
  },
  skill: {
    text: skill,
    task: 'plan how to mask a file',
    item: 'a masking plan',
  },
  nextStep,
  counts,
  parts: {
    whyUnique: {
      label: WHY_UNIQUE,
      prompt: 'optional',
      hint: "Fill this in if rows stand out in the copy. Don't use anyone's name, because this goes in the note.",
    },
  },
  layout: [
    { Show: File },
    {
      table: 'columns',
      heading: 'The columns',
      hints: [
        '"Mask" gives each value a made-up one, such as "Person 1". The same value gets the same one each time.',
      ],
      pasteHint:
        'A list, or cells copied from a spreadsheet, with the columns in this order: column, what to do with it, made-up name, why it can stay.',
      columns: {
        name: { label: 'Column', prompt: 'such as email' },
        use: { label: 'What to do with it', size: 'line' },
        word: {
          label: 'Made-up name',
          prompt: wordOf,
          applies: ({ use }) => use === 'mask',
          below: true,
        },
        why: {
          label: 'Why it can stay',
          prompt: 'if it looks private',
          // Nothing of these stays.
          applies: ({ use }) => use !== 'mask' && use !== 'remove',
          below: true,
        },
      },
    },
    { Show: GivesAway },
    { Show: Matches },
    { heading: 'Before you share it', rows: [['whyUnique']] },
    { Show: TheCopy },
  ],
};

export default function CsvMasker(props) {
  return <SheetTool toolId="csv-masker" sheet={sheet} view={VIEW} {...props} />;
}
