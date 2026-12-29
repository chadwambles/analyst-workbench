import SheetTool from '../../components/SheetTool.jsx';
import FromSql from './FromSql.jsx';
import {
  counts,
  explanationOf,
  explanationText,
  nextStep,
  sheet,
} from './logic.js';
import { isWords } from './rules.previews.js';
import skill from './SKILL.md?raw';
import { ABOUT, MORE_EXPORTS, MORE_LAYOUT, STARTS } from './view.previews.jsx';

const VIEW = {
  name: 'SQL translator',
  titleLabel: 'Name of the translation',
  csvName: 'sql-translations.csv',
  pasteHint:
    'Import is for translations you saved from this tool. To translate other SQL, make a new translation and paste it there. Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'What does this query really ask?',
    text: ABOUT,
  },
  skill: {
    text: skill,
    task: 'translate SQL',
    item: 'a translation with its query',
  },
  nextStep,
  counts,
  starts: STARTS,
  exports: [
    {
      words: 'Copy explanation',
      what: 'explanation',
      text: (item) =>
        !isWords(item) && explanationOf(item).statements.length > 0
          ? explanationText(item)
          : null,
    },
    ...MORE_EXPORTS,
  ],
  parts: {},
  layout: [
    { Show: FromSql, isShown: (item) => !isWords(item) },
    ...MORE_LAYOUT,
  ],
};

export default function SqlTranslator(props) {
  return (
    <SheetTool toolId="sql-translator" sheet={sheet} view={VIEW} {...props} />
  );
}
