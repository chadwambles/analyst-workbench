import SheetTool from '../../components/SheetTool.jsx';
import Found from './Found.jsx';
import { counts, nextStep, sheet } from './logic.js';
import skill from './SKILL.md?raw';

const VIEW = {
  name: 'Data dictionary',
  titleLabel: 'Name of the dictionary',
  csvName: 'data-dictionary.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: "What do your team's words mean?",
    text: 'Write down each term or field your team uses and what it means. The tool flags a term with two meanings, two terms with the same meaning, and a meaning that only repeats the term.',
  },
  skill: {
    text: skill,
    task: 'build a data dictionary',
    item: 'a data dictionary',
  },
  nextStep,
  counts,
  layout: [
    {
      table: 'terms',
      heading: 'Terms',
      hints: [
        'A term is a word or a field that people could understand in different ways. Every term needs a meaning and an owner.',
        'Use codes when a field holds short values that stand for something, such as "A = Active, X = Closed". Put semicolons between them when a meaning has a comma in it.',
      ],
      wide: 'more',
      pasteHint:
        'Copy cells from a spreadsheet, with the columns in this order: term, meaning, owner, example, codes, comes from. A list of terms works too.',
      columns: {
        term: { label: 'Term', prompt: 'such as Active customer' },
        meaning: {
          label: 'Meaning',
          prompt: 'what counts, and what does not?',
        },
        owner: { label: 'Owner', prompt: 'who decides?' },
        example: { label: 'Example', prompt: 'optional', below: true },
        codes: { label: 'Codes', prompt: 'optional', below: true },
        source: { label: 'Comes from', prompt: 'optional', below: true },
        keep: { label: 'Keep it because', prompt: 'optional', below: true },
      },
    },
    { Show: Found },
  ],
};

export default function DataDictionary(props) {
  return (
    <SheetTool toolId="data-dictionary" sheet={sheet} view={VIEW} {...props} />
  );
}
