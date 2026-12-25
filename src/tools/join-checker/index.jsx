import SheetTool from '../../components/SheetTool.jsx';
import Found from './Found.jsx';
import { counts, nextStep, sheet } from './logic.js';
import Rows from './Rows.jsx';
import skill from './SKILL.md?raw';
import Sql from './Sql.jsx';

const TWICE = 'Can two rows have the same link?';

const VIEW = {
  name: 'Join checker',
  titleLabel: 'Name of the join',
  csvName: 'joins.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'What does this join do to your rows?',
    text: 'Name two tables and what links them. The tool says which rows repeat, which disappear and which stay the same, and gives you the SQL to prove it.',
  },
  skill: {
    text: skill,
    task: 'check a join',
    item: 'a check of your join',
  },
  nextStep,
  counts,
  parts: {
    database: { label: 'Database' },
    left: { label: 'First table', prompt: 'such as orders' },
    leftRow: { label: 'One row is', prompt: 'such as One order' },
    leftTwice: { label: TWICE, canEmpty: true },
    right: { label: 'Second table', prompt: 'such as payments' },
    rightRow: { label: 'One row is', prompt: 'such as One payment' },
    rightTwice: { label: TWICE, canEmpty: true },
    kind: {
      label: 'Kind of join',
      choices: {
        left: 'Left join: keep every row of the first table',
        inner: 'Inner join: keep only rows with a match',
      },
    },
    sum: {
      label: 'Column to add up',
      prompt: 'optional, such as a.total',
      hint: 'Put a. in front of a column of the first table, and b. in front of one of the second.',
    },
    filter: { label: 'Filter', prompt: "optional, such as b.status = 'paid'" },
    place: {
      label: 'Where it goes',
      choices: {
        where: 'In WHERE, after the join',
        on: 'In ON, as part of the join',
      },
    },
    keep: { label: 'Keep it because', prompt: 'optional' },
  },
  layout: [
    {
      heading: 'The tables',
      rows: [
        ['database'],
        ['left', 'leftRow'],
        ['leftTwice'],
        ['right', 'rightRow'],
        ['rightTwice'],
        ['kind'],
      ],
    },
    {
      table: 'links',
      heading: 'The links',
      hints: [
        'A link is a pair of columns, one in each table, that hold the same thing, such as the order number. Most joins need only one.',
        'Empty means NULL. Blank text is something else: it does match other blank text.',
      ],
      pasteHint:
        'A list of columns, or cells copied from a spreadsheet, with the columns in this order: column in the first table, column in the second table, empty in the first, empty in the second.',
      columns: {
        a: { label: 'Column in the first table', prompt: 'such as id' },
        b: { label: 'Column in the second table', prompt: 'such as order_id' },
        aEmpty: { label: 'Empty in the first?', canEmpty: true },
        bEmpty: { label: 'Empty in the second?', canEmpty: true },
      },
    },
    {
      heading: 'The sum and the filter',
      rows: [['sum'], ['filter', 'place']],
    },
    { Show: Rows },
    { Show: Found },
    {
      heading: 'A reason to keep it',
      hint: 'If something was found and it is fine for this join, say why.',
      rows: [['keep']],
    },
    { Show: Sql },
  ],
};

export default function JoinChecker(props) {
  return (
    <SheetTool toolId="join-checker" sheet={sheet} view={VIEW} {...props} />
  );
}
