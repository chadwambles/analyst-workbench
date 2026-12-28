import SheetTool from '../../components/SheetTool.jsx';
import { hasTables, isWrong } from './asking.js';
import FromSql from './FromSql.jsx';
import FromWords from './FromWords.jsx';
import KeyNotes from './KeyNotes.jsx';
import {
  askedOf,
  counts,
  explanationOf,
  explanationText,
  isWords,
  nextStep,
  sheet,
} from './logic.js';
import { promptText } from './prompt.js';
import skill from './SKILL.md?raw';
import { addPasted } from './tables.js';

const list = (item) =>
  item.tables
    .map(({ name }) => name.trim())
    .filter(Boolean)
    .join(', ');

const VIEW = {
  name: 'SQL translator',
  titleLabel: 'Name of the translation',
  csvName: 'sql-translations.csv',
  pasteHint:
    'Import is for translations you saved from this tool. To translate other SQL, make a new translation and paste it there. Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'What does this query really ask?',
    text: "Paste SQL and read it in plain words, or type a question and get the SQL. The tool shows how it read each part, and asks when it isn't sure. It works from written rules, and it isn't AI.",
  },
  skill: {
    text: skill,
    task: 'translate SQL',
    item: 'a translation with its query',
  },
  nextStep,
  counts,
  starts: [
    { words: 'I have SQL', hint: 'Read what it does in plain words' },
    {
      words: 'I have a question',
      hint: 'Get the SQL',
      parts: { direction: 'words' },
    },
  ],
  exports: [
    {
      words: 'Copy explanation',
      what: 'explanation',
      text: (item) =>
        !isWords(item) && explanationOf(item).statements.length > 0
          ? explanationText(item)
          : null,
    },
    {
      words: 'Copy SQL',
      what: 'SQL',
      text: (item) => (isWords(item) ? askedOf(item).sql : null),
    },
    {
      words: 'Copy a prompt for your own AI',
      what: 'prompt',
      text: (item) => (isWords(item) ? promptText(item, askedOf(item)) : null),
      // Everything in it is seen before it is copied.
      goTo: { place: 'prompt' },
    },
  ],
  parts: {},
  layout: [
    { Show: FromSql, isShown: (item) => !isWords(item) },
    { Show: FromWords, isShown: isWords },
    {
      fold: 'Your tables',
      place: 'tables',
      isShown: isWords,
      summary: list,
      startsOpen: (item) => !hasTables(item) || isWrong(item),
      parts: [
        {
          table: 'tables',
          heading: 'Tables',
          main: 'name',
          hints: [
            'List the tables that the answer is in, or paste CREATE TABLE under "Add several at once". A few words are enough. Don\'t paste rows of data.',
          ],
          pasteHint:
            'CREATE TABLE statements, or a list of names. A table can have its columns behind it: orders (order_id, total).',
          addPasted,
          columns: {
            name: { label: 'Table', prompt: 'such as orders', exact: true },
            row: { label: 'One row is', prompt: 'such as an order' },
            also: { label: 'Also called', prompt: 'optional' },
          },
        },
        {
          table: 'columns',
          heading: 'Columns',
          main: 'name',
          isShown: ({ tables }) => tables.length > 0,
          pasteHint:
            'CREATE TABLE statements, or a list of names for the last table. Rows copied from a spreadsheet work too: the table, the column and its type.',
          addPasted,
          newRow: ({ tables, columns }) => ({
            table: columns.at(-1)?.table || (tables.at(-1)?.id ?? ''),
          }),
          columns: {
            table: { label: 'Table' },
            name: { label: 'Column', prompt: 'such as total', exact: true },
            type: { label: 'Type' },
            key: { label: 'Key' },
            to: {
              label: 'Links to',
              prompt: 'such as customers',
              exact: true,
              applies: ({ type }) => !['date', 'time', 'yesno'].includes(type),
            },
            also: { label: 'Also called', prompt: 'optional', below: true },
            values: {
              label: 'Values it can have',
              prompt: 'such as paid, open',
              below: true,
              applies: ({ type }) => ['text', 'other'].includes(type),
            },
          },
        },
        { Show: KeyNotes },
      ],
    },
  ],
};

export default function SqlTranslator(props) {
  return (
    <SheetTool toolId="sql-translator" sheet={sheet} view={VIEW} {...props} />
  );
}
