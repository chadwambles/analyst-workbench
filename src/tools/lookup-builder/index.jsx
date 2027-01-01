import SheetTool from '../../components/SheetTool.jsx';
import { counts, nextStep, sheet } from './logic.js';
import LookupBuilder from './LookupBuilder.jsx';
import skill from './SKILL.md?raw';

const VIEW = {
  name: 'Lookup builder',
  titleLabel: 'Name of the lookup',
  csvName: 'lookups.csv',
  pasteHint:
    'Import is for lookups you saved from this tool. To paste the rows of your tables, make a new lookup and paste them there. Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'Find it in the other table',
    text: 'Paste two tables, and say which column is in both and what to bring back. You get the formula, and you see which values have no match or are there twice, before you trust the result. Your rows are never saved.',
  },
  skill: {
    text: skill,
    task: 'make a lookup formula',
    item: 'a lookup between two tables',
  },
  nextStep,
  counts,
  parts: {},
  layout: [{ Show: LookupBuilder }],
};

export default function Lookups(props) {
  return (
    <SheetTool toolId="lookup-builder" sheet={sheet} view={VIEW} {...props} />
  );
}
