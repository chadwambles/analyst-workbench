import Button from '../../components/Button.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import ResultTable from '../../components/ResultTable.jsx';
import SheetTool from '../../components/SheetTool.jsx';
import TextResult from '../../components/TextResult.jsx';
import { isFilled } from '../../lib/sheet/work.js';
import { counts, nextStep, sheet } from './logic.js';
import {
  leftOutLine,
  NUMBERS,
  resultOf,
  shownProducts,
  verdictOf,
} from './points.js';
import skill from './SKILL.md?raw';
import { summaryOf, summaryPlain, summaryText } from './summary.js';

function mustWords({ failed, isOpen }, hasMusts) {
  if (!hasMusts) return 'None listed';
  if (failed.length > 0) return `Misses ${failed.length}: ${failed.join(', ')}`;
  return isOpen ? 'Not all scored yet' : 'Has them all';
}

// R11.
function Result({ item }) {
  const result = resultOf(item);
  if (!result) return null;
  const { rows, hasMusts } = result;
  const leftOut = leftOutLine(result);
  return (
    <ResultBox
      heading="The result"
      note={
        'A total is a percentage of the most a product can get. "Must have" and "A lot" count three times, "Some" twice and "A little" once. Totals that are 5 or less apart count as a tie, which is a rule of thumb. If you can live without a must-have, choose "A lot" instead.'
      }
    >
      <ResultTable
        name="Totals"
        columns={['Place', 'Product', 'Total', 'Must-haves']}
        rows={rows.map((row) => ({
          id: row.number,
          cells: [
            row.place ? `${row.place}` : 'Not in the ranking',
            row.name,
            `${row.total}`,
            mustWords(row, hasMusts),
          ],
          warnAt: row.failed.length > 0 ? [0, 3] : null,
        }))}
      />
      <p>{verdictOf(result)}</p>
      {leftOut && <p>{leftOut}</p>}
    </ResultBox>
  );
}

// R12.
function Summary({ item, copy }) {
  const summary = summaryOf(item);
  if (!summary) return null;
  return (
    <TextResult
      heading="The summary"
      result={summary}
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
  );
}

const productField = (number) => [
  `product${number}`,
  {
    label: `Product ${number}`,
    prompt:
      ['such as the one you have now', 'such as the cheapest one'][
        number - 1
      ] ?? 'optional',
    isShown: (card) =>
      number <= 2 ||
      isFilled(card[`product${number}`]) ||
      isFilled(card[`product${number - 1}`]),
  },
];

const needColumns = (card) => ({
  need: { label: 'Need', prompt: 'such as Works without internet for a day' },
  weight: { label: 'How much it matters', canEmpty: true },
  ...Object.fromEntries(
    shownProducts(card).flatMap(({ number, name }) => [
      [
        `score${number}`,
        {
          label: `${name}: score`,
          canEmpty: true,
          size: 'longer',
          below: true,
        },
      ],
      [
        `proof${number}`,
        {
          label: `${name}: proof`,
          prompt: 'what did you see, and where?',
          below: true,
        },
      ],
    ]),
  ),
});

const VIEW = {
  name: 'Vendor scorecard',
  titleLabel: 'Name of the scorecard',
  csvName: 'scorecards.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'Which one should you buy?',
    text: 'List what you need and how much it matters. Then score two to four products, with proof for each score. The tool adds up the points, and flags a score without proof, a product that misses a must-have, and totals that are too close to call.',
  },
  skill: {
    text: skill,
    task: 'compare products',
    item: 'a vendor scorecard',
  },
  nextStep,
  counts,
  parts: {
    ...Object.fromEntries(NUMBERS.map(productField)),
    order: { label: 'When you decided what matters', canEmpty: true },
    late: {
      label: 'Why that is fine',
      prompt: 'only if you chose "After some scores"',
    },
    tie: {
      label: 'What decides',
      prompt: 'only if the totals are too close to call',
    },
  },
  layout: [
    {
      heading: 'About this scorecard',
      rows: [
        ['product1', 'product2'],
        ['product3'],
        ['product4'],
        ['order'],
        ['late'],
        ['tie'],
      ],
    },
    {
      table: 'needs',
      heading: 'What you need',
      hints: [
        'Write all the needs first, and decide how much each one matters. Then score the products.',
      ],
      wide: (card) => {
        const { length } = shownProducts(card);
        if (length === 0) return undefined;
        return length > 2 ? 'pairs' : 'more';
      },
      pasteHint:
        'A list of needs, or cells copied from a spreadsheet, with the columns in this order: need, how much it matters, and then a score and proof for each product in the table. Leave out the line with the headings.',
      columns: needColumns,
    },
    { Show: Result },
    { Show: Summary },
  ],
};

export default function VendorScorecard(props) {
  return (
    <SheetTool toolId="vendor-scorecard" sheet={sheet} view={VIEW} {...props} />
  );
}
