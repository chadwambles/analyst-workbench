import Button from '../../components/Button.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import ResultTable from '../../components/ResultTable.jsx';
import SheetTool from '../../components/SheetTool.jsx';
import TextResult from '../../components/TextResult.jsx';
import { cutText } from '../../lib/cutText.js';
import styles from './FileComparer.module.css';
import Files from './Files.jsx';
import { counts, isMissing, nextStep, sheet, WHY_NOT } from './logic.js';
import { linesOf, memory } from './opened.js';
import skill from './SKILL.md?raw';
import { changesCsv, summaryOf, summaryPlain, summaryText } from './summary.js';

// R12.
function WhatChanged({ item, copy }) {
  const result = summaryOf(item);
  if (!result) return null;
  return (
    <div data-field-id={`${item.id}-summary`}>
      <TextResult
        heading="What changed"
        result={result}
        text={summaryText(item)}
        what="summary"
        copy={copy}
      >
        <Button
          variant="quiet"
          onClick={() => copy(summaryPlain(item), 'summary')}
        >
          Copy as plain text
        </Button>
      </TextResult>
    </div>
  );
}

const MOST_SHOWN = 100;
// A cell of a file can hold a whole page.
const MOST_LETTERS = 200;
const short = (text) =>
  text.length > MOST_LETTERS ? `${cutText(text, MOST_LETTERS)}...` : text;

function cellsOf({ what, key, column, old, new: after }) {
  const isChanged = column !== '';
  const valueOf = (text) => (isChanged ? short(text) || '(empty)' : '');
  return [
    what,
    short(key.join(', ').replace(/^[, ]*$/, '')) || '(no value)',
    column,
    valueOf(old),
    valueOf(after),
  ];
}

// R13.
function Changes({ item, download }) {
  const lines = linesOf(item, memory.useKept(item.id));
  if (!lines) return null;
  if (lines.length === 0) {
    return (
      <ResultBox heading="The changes">
        <p>Nothing changed.</p>
      </ResultBox>
    );
  }
  const more = lines.length - MOST_SHOWN;
  return (
    <ResultBox
      heading="The changes"
      actions={
        <Button
          variant="quiet"
          onClick={() =>
            download('changes.csv', changesCsv(item, lines), 'text/csv')
          }
        >
          Download the changes
        </Button>
      }
      hint="This file has values from your files in it. Check who you send it to."
    >
      <ResultTable
        name="The changes"
        columns={['Change', 'Row', 'Column', 'Old', 'New']}
        rows={lines
          .slice(0, MOST_SHOWN)
          .map((line, index) => ({ id: index, cells: cellsOf(line) }))}
      />
      {more > 0 && (
        <p className={styles.more}>
          And {more.toLocaleString('en-US')} more. Download the changes to see
          them all.
        </p>
      )}
    </ResultBox>
  );
}

const VIEW = {
  name: 'File comparer',
  titleLabel: 'Name of the comparison',
  csvName: 'comparisons.csv',
  pasteHint:
    'This is for comparisons from this tool. For the files to compare, use "Open the old file" and "Open the new file". Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'What changed since last month?',
    text: 'Open an old and a new CSV file, and say which column makes each row unique, such as an order number. The tool shows which rows were added, removed and changed, column by column. Your files stay on this device, and their rows are never saved.',
  },
  skill: {
    text: skill,
    task: 'compare two files',
    item: 'a comparison',
  },
  nextStep,
  counts,
  parts: {
    letters: { label: '"Paid" and "paid"' },
    numbers: { label: '"1.0" and "1"' },
    whyNot: {
      label: WHY_NOT,
      prompt: 'optional',
      hint: "For rows that can't be compared, because the value that makes them unique is missing or used more than once.",
    },
  },
  layout: [
    { Show: Files },
    {
      table: 'columns',
      heading: 'The columns',
      hints: [
        'Opening the files fills this in. Choose "Makes a row unique" for the column that tells one row from another, such as an order number.',
      ],
      pasteHint:
        "A list, or cells copied from a spreadsheet, with the columns in this order: column, what to do with it, why it's fine.",
      columns: {
        name: { label: 'Column', prompt: 'such as order_id' },
        use: { label: 'What to do with it', size: 'line' },
        why: {
          label: "Why it's fine",
          prompt: 'such as It has a new name',
          applies: (row) => isMissing(row) || row.use === 'skip',
        },
      },
    },
    {
      heading: 'What counts as a change',
      hint: 'Spaces at the start or the end of a value never count.',
      rows: [['letters', 'numbers'], ['whyNot']],
    },
    { Show: WhatChanged },
    { Show: Changes },
  ],
};

export default function FileComparer(props) {
  return (
    <SheetTool toolId="file-comparer" sheet={sheet} view={VIEW} {...props} />
  );
}
