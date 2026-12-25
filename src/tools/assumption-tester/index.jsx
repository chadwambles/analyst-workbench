import Button from '../../components/Button.jsx';
import FoundBox from '../../components/FoundBox.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import ResultTable from '../../components/ResultTable.jsx';
import SheetTool from '../../components/SheetTool.jsx';
import TextResult from '../../components/TextResult.jsx';
import { findingsOf } from './findings.js';
import { counts, nextStep, sheet } from './logic.js';
import { orderOf } from './order.js';
import { planOf, planPlain, planText } from './plan.js';
import skill from './SKILL.md?raw';

const { basis, harm } = sheet.tables.assumptions.parts;

// R12.
const Found = ({ item }) => (
  <FoundBox
    name="Assumptions with something found"
    nothing="Nothing was flagged. Ask someone who doesn't like the idea what's missing."
    rows={item.assumptions.map((row) => ({
      id: row.id,
      words: row.assumption,
      lines: findingsOf(row),
      keep: row.keep,
    }))}
  />
);

const NEEDS = {
  first: 'Test this first',
  later: 'Later',
  seen: 'No need: you saw it',
  small: 'No need: not much happens',
};

// R13.
function Order({ item }) {
  const order = orderOf(item);
  if (order.length === 0) return null;
  const isDone = order.every(({ need }) => need !== 'first');
  return (
    <ResultBox
      heading="What to test first"
      note={`${isDone ? 'Nothing here needs a test. ' : ''}The order is how bad it is when you're wrong, times how unsure you are. After a test, change "How you know" and look again.`}
    >
      <ResultTable
        name="What to test first"
        columns={[
          'Place',
          'Assumption',
          "If it's wrong",
          'How you know',
          'Test it?',
        ]}
        rows={order.map(({ row, need }, index) => ({
          id: row.id,
          cells: [
            `${index + 1}`,
            row.assumption,
            harm.choices[row.harm],
            basis.choices[row.basis],
            NEEDS[need],
          ],
          warnAt: need === 'first' ? 4 : null,
        }))}
      />
    </ResultBox>
  );
}

// R14.
function Plan({ item, copy }) {
  const plan = planOf(item);
  if (!plan) return null;
  return (
    <TextResult
      heading="The plan"
      result={plan}
      text={planText(item)}
      what="plan"
      copy={copy}
    >
      <Button variant="quiet" onClick={() => copy(planPlain(item), 'plan')}>
        Copy as plain text
      </Button>
    </TextResult>
  );
}

const VIEW = {
  name: 'Assumption tester',
  titleLabel: 'Name of the idea',
  csvName: 'ideas.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'What has to be true for this to work?',
    text: "List what your idea depends on, how you know it, and what happens if it's wrong. The tool shows which one to test first. It flags a guess written as a fact, a test that can't fail, and a test with no line that says when to stop.",
  },
  skill: {
    text: skill,
    task: 'test assumptions',
    item: 'an assumption test',
  },
  nextStep,
  counts,
  layout: [
    {
      table: 'assumptions',
      heading: 'What has to be true',
      hints: [
        'One thing per row. Only the one to test first needs a test. After the test, change "How you know" to "We saw it happen", and write what you saw.',
      ],
      wide: 'more',
      pasteHint:
        "A list of assumptions, or cells copied from a spreadsheet, with the columns in this order: what has to be true, how you know, if it's wrong, what you saw or heard, how to test it, stop if, how long it takes, keep it because.",
      columns: {
        assumption: {
          label: 'What has to be true',
          prompt: 'such as Drivers check the app before a shift',
        },
        basis: { label: 'How you know', canEmpty: true, size: 'longer' },
        harm: { label: "If it's wrong", canEmpty: true, size: 'longer' },
        evidence: {
          label: 'What you saw or heard',
          prompt: 'optional for a guess',
          below: true,
        },
        test: {
          label: 'How to test it',
          prompt: 'what could you watch people do?',
          below: true,
        },
        stop: {
          label: 'Stop if',
          prompt: 'such as Fewer than 8 of 15 open it',
          below: true,
        },
        length: {
          label: 'How long it takes',
          canEmpty: true,
          size: 'long',
          below: true,
        },
        keep: { label: 'Keep it because', prompt: 'optional', below: true },
      },
    },
    { Show: Found },
    { Show: Order },
    { Show: Plan },
  ],
};

export default function AssumptionTester(props) {
  return (
    <SheetTool
      toolId="assumption-tester"
      sheet={sheet}
      view={VIEW}
      {...props}
    />
  );
}
