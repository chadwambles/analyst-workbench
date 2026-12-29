// The screen for a translation from a question. view.live.js is its twin for the live
// site, where there is none.
import { hasTables, isWrong } from './asking.js';
import FromWords from './FromWords.jsx';
import KeyNotes from './KeyNotes.jsx';
import { promptText } from './prompt.js';
import { askedOf, isWords } from './rules.previews.js';
import { addPasted } from './tables.js';

export const ABOUT =
  "Paste SQL and read it in plain words, or type a question and get the SQL. The tool shows how it read each part, and asks when it isn't sure. It works from written rules, and it isn't AI.";
export const STARTS = [
  { words: 'I have SQL', hint: 'Read what it does in plain words' },
  {
    words: 'I have a question',
    hint: 'Get the SQL',
    parts: { direction: 'words' },
  },
];
export const MORE_EXPORTS = [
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
];

const list = (item) =>
  item.tables
    .map(({ name }) => name.trim())
    .filter(Boolean)
    .join(', ');

export const MORE_LAYOUT = [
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
];
