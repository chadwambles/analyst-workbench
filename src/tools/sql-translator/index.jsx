import SheetTool from '../../components/SheetTool.jsx';
import FromSql from './FromSql.jsx';
import {
  counts,
  explanationOf,
  explanationText,
  nextStep,
  sheet,
} from './logic.js';
import skill from './SKILL.md?raw';

const VIEW = {
  name: 'SQL translator',
  titleLabel: 'Name of the translation',
  csvName: 'sql-translations.csv',
  pasteHint:
    'Import is for translations you saved from this tool. To translate other SQL, make a new translation and paste it there. Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'What does this query really ask?',
    text: "Paste SQL and read it in plain words. The tool shows which line each part came from, and says so when it can't read a part. It works from written rules, and it isn't AI.",
  },
  skill: {
    text: skill,
    task: 'translate SQL',
    item: 'a translation with its query',
  },
  nextStep,
  counts,
  starts: [{ words: 'I have SQL', hint: 'Read what it does in plain words' }],
  exports: [
    {
      words: 'Copy explanation',
      what: 'explanation',
      text: (item) =>
        explanationOf(item).statements.length > 0
          ? explanationText(item)
          : null,
    },
  ],
  parts: {},
  layout: [{ Show: FromSql }],
};

export default function SqlTranslator(props) {
  return (
    <SheetTool toolId="sql-translator" sheet={sheet} view={VIEW} {...props} />
  );
}
