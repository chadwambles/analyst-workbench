import SheetTool from '../../components/SheetTool.jsx';
import { counts, nextStep, sheet } from './logic.js';
import Moves from './Moves.jsx';
import skill from './SKILL.md?raw';

const VIEW = {
  name: 'Field mapping',
  titleLabel: 'Name of the mapping',
  csvName: 'field-mappings.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'Where does each field go?',
    text: 'List the old and the new fields, and say what comes from what. The tool finds required fields with no source, text that will be cut off, codes with no match, and old fields nobody decided on.',
  },
  skill: { text: skill, task: 'map fields', item: 'a field mapping' },
  nextStep,
  counts,
  layout: [
    {
      table: 'olds',
      heading: 'Old fields',
      hints: [
        'The fields you have now. Length and codes are optional. A length is a whole number of characters, without commas.',
      ],
      pasteHint:
        'The old field, its length, its codes and why it stays behind. Only the name is needed.',
      columns: {
        name: { label: 'Old field', prompt: 'such as Phone' },
        limit: { label: 'Length', prompt: 'optional' },
        codes: { label: 'Codes', prompt: 'optional' },
        why: {
          label: 'Left behind because',
          prompt: 'if it does not move',
          waits: true,
        },
      },
    },
    {
      table: 'news',
      heading: 'New fields',
      hints: ['What the new system needs, and where it comes from.'],
      pasteHint:
        'The new field, Yes or No for required, its length, its codes, the old field it comes from and the rule.',
      columns: {
        name: { label: 'New field', prompt: 'such as Cell phone' },
        required: { label: 'Required' },
        limit: { label: 'Length', prompt: 'optional' },
        codes: { label: 'Codes', prompt: 'optional' },
        from: { label: 'Comes from' },
        rule: {
          label: 'Rule',
          prompt: 'what changes along the way?',
          below: true,
        },
      },
    },
    { Show: Moves },
  ],
};

export default function FieldMapping(props) {
  return (
    <SheetTool toolId="field-mapping" sheet={sheet} view={VIEW} {...props} />
  );
}
