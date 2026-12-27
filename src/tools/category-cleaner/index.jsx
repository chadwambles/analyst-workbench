import Button from '../../components/Button.jsx';
import CodeBox from '../../components/CodeBox.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import ResultTable from '../../components/ResultTable.jsx';
import SheetTool from '../../components/SheetTool.jsx';
import Adding from './Adding.jsx';
import { ByHand, Suggestions } from './Grouping.jsx';
import { groupsOf, lookupCsv, lookupOf } from './groups.js';
import { counts, nextStep, sheet } from './logic.js';
import skill from './SKILL.md?raw';
import { sqlFor, sqlNote } from './sql.js';

// R12.
function Groups({ item, download }) {
  const groups = groupsOf(item);
  if (groups.length === 0) return null;
  return (
    <ResultBox
      heading="The groups"
      actions={
        <Button
          variant="quiet"
          data-field-id={`${item.id}-lookup`}
          onClick={() =>
            download('lookup-table.csv', lookupCsv(item), 'text/csv')
          }
        >
          Download lookup table
        </Button>
      }
      note={
        lookupOf(item).some((row) =>
          [row.spelling, row.group].some((text) => /^[=+@-]/.test(text)),
        ) &&
        "In the file, a cell that starts with =, +, - or @ gets an apostrophe in front, so that a spreadsheet doesn't take it for a formula."
      }
    >
      <ResultTable
        name="The groups"
        columns={['Group', 'Spellings', 'How often']}
        rows={groups.map(({ name, spellings, count }) => ({
          id: name,
          cells: [
            name,
            spellings.join(', '),
            count === null ? '' : count.toLocaleString('en-US'),
          ],
        }))}
      />
    </ResultBox>
  );
}

// R13.
function Sql({ item, copy }) {
  const sql = sqlFor(item);
  if (sql === '') return null;
  return (
    <CodeBox
      heading="The SQL"
      about={sqlNote(item)}
      action="Copy SQL"
      text={sql}
      onCopy={() => copy(sql, 'SQL')}
    />
  );
}

const VIEW = {
  name: 'Category cleaner',
  titleLabel: 'Name of the cleanup',
  csvName: 'cleanups.csv',
  pasteHint:
    'This is for cleanups from this tool. For any other file, use "Open a CSV file". Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'Six ways to write New York',
    text: 'Open a CSV file and pick a column, or paste one. The tool lists every spelling, and suggests which ones might be the same thing. You decide. Then you get a lookup table, with each spelling next to its group, and the SQL to use it. Your file is never saved.',
  },
  skill: {
    text: skill,
    task: 'clean up a column',
    item: 'a cleanup',
  },
  nextStep,
  counts,
  parts: {
    table: { label: 'Table', prompt: 'optional, such as shop.orders' },
    column: { label: 'Column', prompt: 'optional, such as city' },
    database: { label: 'Database' },
    twins: {
      label: 'Why both names can stay',
      prompt: 'optional',
      hint: 'Only if two groups have almost the same name and are different things.',
    },
  },
  layout: [
    { Show: Adding },
    { Show: Suggestions },
    { Show: ByHand },
    {
      table: 'spellings',
      heading: 'The spellings',
      hints: [
        'Spellings with the same name under "Group" are the same thing. You can type or change a group here too.',
      ],
      pasteHint:
        'A list, or cells copied from a spreadsheet, with the columns in this order: spelling, how often, group.',
      columns: {
        spelling: { label: 'Spelling', prompt: 'as it is in the data' },
        count: { label: 'How often', prompt: 'optional', narrow: true },
        group: { label: 'Group', prompt: 'such as New York' },
      },
    },
    {
      heading: 'Names for the SQL',
      rows: [
        ['table', 'column'],
        ['database', 'twins'],
      ],
    },
    { Show: Groups },
    { Show: Sql },
  ],
};

export default function CategoryCleaner(props) {
  return (
    <SheetTool toolId="category-cleaner" sheet={sheet} view={VIEW} {...props} />
  );
}
