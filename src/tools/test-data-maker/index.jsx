import { useMemo } from 'react';
import Button from '../../components/Button.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import ResultTable from '../../components/ResultTable.jsx';
import SheetTool from '../../components/SheetTool.jsx';
import { cutText } from '../../lib/cutText.js';
import { WITH_TEXT } from './limits.js';
import { counts, nextStep, sheet, WHY_NONE } from './logic.js';
import { rowsCsv, rowsOf } from './rows.js';
import skill from './SKILL.md?raw';
import { sqlOf } from './sql.js';
import styles from './TestDataMaker.module.css';

const SHOWN = 10;
const MOST_LETTERS = 60;
const short = (text) => {
  if (text === '') return '(empty)';
  return text.length > MOST_LETTERS
    ? `${cutText(text, MOST_LETTERS)}...`
    : text;
};

// R11 and R13.
function TheRows({ item, copy, download }) {
  const made = useMemo(() => rowsOf(item, SHOWN), [item]);
  if (!made) return null;
  return (
    <>
      <ResultBox
        heading="The rows"
        actions={
          <>
            <Button
              variant="quiet"
              onClick={() =>
                download('test-data.csv', rowsCsv(item), 'text/csv')
              }
            >
              Download the rows as CSV
            </Button>
            <Button
              variant="quiet"
              onClick={() =>
                download('test-data.sql', sqlOf(item), 'application/sql')
              }
            >
              Download the rows as SQL
            </Button>
            <Button
              variant="quiet"
              onClick={() => copy(sqlOf(item, SHOWN), 'SQL')}
            >
              Copy the first 10 rows as SQL
            </Button>
          </>
        }
        hint="These are the first 10 rows. The downloads have all of them."
        note="We tested the SQL on PostgreSQL and MySQL 8.0, but not on SQL Server. Try it on a test database first."
      >
        <ResultTable
          name="The first rows"
          isData
          columns={item.columns.map(({ name }) => name.trim())}
          rows={made.rows.map((cells, id) => ({ id, cells: cells.map(short) }))}
        />
      </ResultBox>
      {made.awkward.length > 0 && (
        <ResultBox
          heading="The awkward rows"
          hint="Look at these first. Bugs hide here."
        >
          <ul className={styles.list}>
            {made.awkward.map(({ row, id, words, columns, watch }) => (
              <li key={id}>
                Row {row}, {words}: {columns.join(', ')}. {watch}
              </li>
            ))}
          </ul>
        </ResultBox>
      )}
    </>
  );
}

const VIEW = {
  name: 'Test data maker',
  titleLabel: 'Name of the data set',
  csvName: 'data-sets.csv',
  pasteHint:
    'This is for data sets from this tool, not for rows of data. Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'Test with the rows that people forget',
    text: 'List the columns of a table and get made-up rows, as a CSV file or as SQL. The awkward ones are mixed in: empty values, the longest text, accents, quotes, and the lowest and highest values. None of it is about real people.',
  },
  skill: {
    text: skill,
    task: 'plan test data',
    item: 'a data set',
  },
  nextStep,
  counts,
  parts: {
    rows: { label: 'Rows', hint: 'From 1 to 10,000.' },
    variant: {
      label: 'Version',
      hint: 'Change the number to get different rows. The same number always gives the same rows.',
    },
    awkward: { label: 'Awkward rows' },
    whyNone: {
      label: WHY_NONE,
      prompt: 'such as: only for a picture in the guide',
      isShown: ({ awkward }) => awkward === 'no',
    },
    table: { label: 'Table', prompt: 'test_data' },
    database: { label: 'Database' },
    script: { label: 'Script' },
  },
  layout: [
    {
      table: 'columns',
      heading: 'The columns',
      hints: [
        '"Lowest" and "Highest" are for numbers and dates. "Longest" is the most characters that fit. "Choices" is only for "One from a list".',
      ],
      pasteHint:
        'A list, or cells copied from a spreadsheet, with the columns in this order: column, what is in it, lowest, highest, longest, rule, choices.',
      columns: {
        name: { label: 'Column', prompt: 'such as email' },
        kind: { label: 'What is in it', size: 'longer' },
        low: {
          label: 'Lowest',
          prompt: lowFor,
          applies: (row) => lowFor(row) !== '',
        },
        high: {
          label: 'Highest',
          prompt: highFor,
          applies: (row) => highFor(row) !== '',
        },
        most: {
          label: 'Longest',
          narrow: true,
          applies: ({ kind }) => WITH_TEXT.includes(kind),
          below: true,
        },
        rule: { label: 'Rule', size: 'longer', below: true },
        list: {
          label: 'Choices',
          prompt: 'open, paid, canceled',
          applies: ({ kind }) => kind === 'list',
          waits: true,
        },
      },
    },
    {
      heading: 'How many rows',
      rows: [['rows', 'variant'], ['awkward'], ['whyNone']],
    },
    { heading: 'The SQL', rows: [['table'], ['database', 'script']] },
    { Show: TheRows },
  ],
};

// What to write, only where it counts.
function lowFor({ kind }) {
  return (
    {
      count: '1',
      whole: '0',
      amount: '0.50',
      date: '2027-01-01',
      time: '2027-01-01',
    }[kind] ?? ''
  );
}
function highFor({ kind }) {
  return (
    { whole: '120', amount: '999.99', date: '2027-12-31', time: '2027-12-31' }[
      kind
    ] ?? ''
  );
}

export default function TestDataMaker(props) {
  return (
    <SheetTool toolId="test-data-maker" sheet={sheet} view={VIEW} {...props} />
  );
}
