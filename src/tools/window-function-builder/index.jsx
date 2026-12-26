import CodeBox from '../../components/CodeBox.jsx';
import FoundList from '../../components/FoundList.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import ResultTable from '../../components/ResultTable.jsx';
import SheetTool from '../../components/SheetTool.jsx';
import { isFilled } from '../../lib/sheet/work.js';
import { exampleOf } from './example.js';
import { findingsOf } from './found.js';
import { counts, LABELS, nextStep, sheet } from './logic.js';
import { hasOrder } from './plan.js';
import skill from './SKILL.md?raw';
import { sqlOf } from './sql.js';
import { goodToKnow, inWords } from './words.js';
import styles from './WindowFunctionBuilder.module.css';

// R11.
function Found({ item: query }) {
  const lines = findingsOf(query).map(({ line }) => line);
  if (lines.length === 0) return null;
  return (
    <ResultBox heading="What was found">
      <FoundList
        name="Things found in the query"
        rows={[
          {
            id: 'order',
            above: 'The order',
            words: query.order.map(({ name }) => name.trim()).join(', '),
            lines,
            keep: query.why,
          },
        ]}
      />
    </ResultBox>
  );
}

// R12 to R15.
function Results({ item: query, copy }) {
  const sql = sqlOf(query);
  if (sql === '') return null;
  const { columns, rows, note } = exampleOf(query);
  return (
    <>
      <ResultBox heading="What it does">
        <p>{inWords(query)}</p>
      </ResultBox>
      <CodeBox
        heading="The SQL"
        about="It only reads. Run it on your own database."
        action="Copy SQL"
        text={sql}
        onCopy={() => copy(sql, 'SQL')}
      />
      <ResultBox heading="Good to know">
        <ul className={styles.list}>
          {goodToKnow(query).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </ResultBox>
      <ResultBox
        heading="An example"
        hint="These rows are made up."
        note={note || undefined}
      >
        <ResultTable
          name="An example"
          isData
          columns={columns}
          rows={rows.map((cells, id) => ({
            id,
            cells: cells.map((text) => text || '(empty)'),
          }))}
        />
      </ResultBox>
    </>
  );
}

const isFor =
  (...wants) =>
  ({ want }) =>
    wants.includes(want);

const orUsual = (part) => (text) =>
  isFilled(text) ? text : sheet.fields[part].start;

const VIEW = {
  name: 'Window function builder',
  titleLabel: 'What the query is for',
  csvName: 'window-queries.csv',
  pasteHint:
    'This is for queries from this tool, not for SQL. Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'Need a running total, a rank, or the change since last month?',
    text: 'Say what you want in plain words. You get the SQL, a sentence that says what it does, and a small example of what it returns. The tool also asks what people forget: what order the rows go in, when it starts again, and what to do with ties.',
  },
  skill: {
    text: skill,
    task: 'plan a window function',
    item: 'a query with a window function',
  },
  nextStep,
  counts,
  parts: {
    want: { label: LABELS.want, empty: 'Choose', canEmpty: true },
    table: { label: LABELS.table, prompt: 'such as sales' },
    value: {
      label: LABELS.value,
      prompt: 'such as amount',
      isShown: ({ want }) => want !== 'rank',
    },
    // An import reads an empty number as the usual one, so it is that here too.
    back: {
      label: LABELS.back,
      settle: orUsual('back'),
      isShown: isFor('before'),
    },
    show: { label: 'What to show', isShown: isFor('before') },
    size: {
      label: LABELS.size,
      hint: 'This row and the ones before it.',
      settle: orUsual('size'),
      isShown: isFor('average'),
    },
    short: {
      label: "When there aren't enough rows yet",
      isShown: isFor('average'),
    },
    top: {
      label: LABELS.top,
      prompt: 'optional, such as 3',
      isShown: isFor('rank'),
    },
    again: { label: LABELS.again, empty: 'Choose', canEmpty: true },
    restart: {
      label: LABELS.restart,
      prompt: 'such as region, or: region, year',
      isShown: ({ again }) => again === 'yes',
    },
    ties: {
      label: LABELS.ties,
      hint: 'Two rows are alike when they have the same values in all the columns under "The order".',
      empty: 'Choose',
      canEmpty: true,
      isShown: hasOrder,
    },
    after: {
      label: 'After two in first place comes',
      isShown: ({ want, ties }) => want === 'rank' && ties === 'same',
    },
    why: {
      label: LABELS.why,
      prompt: 'such as: any recent address will do',
      isShown: (query) => findingsOf(query).length > 0 || isFilled(query.why),
    },
    database: { label: 'Database' },
  },
  layout: [
    {
      heading: 'What you want',
      rows: [
        ['want'],
        ['table', 'value'],
        ['back', 'show'],
        ['size', 'short'],
        ['top'],
      ],
    },
    {
      table: 'order',
      heading: 'The order',
      hints: [
        'The first column decides. The next one decides between rows that are alike in the first.',
      ],
      isShown: hasOrder,
      wide: 'few',
      pasteHint:
        'The column first, then Lowest or oldest first, or Highest or newest first.',
      columns: {
        name: { label: 'Column', prompt: 'such as ordered_on' },
        way: { label: 'Which comes first', size: 'line' },
      },
    },
    {
      heading: 'Groups and ties',
      rows: [['again'], ['restart'], ['ties'], ['after'], ['why']],
    },
    { heading: 'The database', rows: [['database']] },
    { Show: Found },
    { Show: Results },
  ],
};

export default function WindowFunctionBuilder(props) {
  return (
    <SheetTool
      toolId="window-function-builder"
      sheet={sheet}
      view={VIEW}
      {...props}
    />
  );
}
