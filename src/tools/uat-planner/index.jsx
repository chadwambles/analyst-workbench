import Button from '../../components/Button.jsx';
import FoundBox from '../../components/FoundBox.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import ResultTable from '../../components/ResultTable.jsx';
import SheetTool from '../../components/SheetTool.jsx';
import TextResult from '../../components/TextResult.jsx';
import { linesOf } from './findings.js';
import { counts, nextStep, sheet } from './logic.js';
import { planOf, planPlain, planText } from './plan.js';
import skill from './SKILL.md?raw';
import { timesOf } from './time.js';

// R10.
function Found({ item }) {
  if (item.areas.every(({ link }) => link === '')) return null;
  return (
    <FoundBox
      name="Areas with something found"
      nothing={
        item.areas.some(({ link }) => link === '')
          ? "Nothing found so far. Some areas don't say who the tester is."
          : 'Someone who will use it tests every area.'
      }
      note=""
      rows={item.areas.map((area, index) => ({
        id: area.id,
        words: area.area,
        lines: linesOf(item, index),
        keep: area.keep,
      }))}
    />
  );
}

// R11.
function Time({ item }) {
  const times = timesOf(item);
  if (times.length === 0) return null;
  return (
    <ResultBox
      heading="The time"
      note="This counts each test once. Leave extra time to test again after a fix. If several people share a role, give each one a row and a name of their own, such as Cashier 1 and Cashier 2."
    >
      <ResultTable
        name="The time"
        columns={['Tester', 'Tests', 'Time they need', 'Time they have']}
        rows={times.map(({ who, tests, needed, has, isTooMuch }) => ({
          id: who,
          cells: [
            who,
            `${tests}`,
            isTooMuch ? `${needed}, too much` : needed,
            has,
          ],
          warnAt: isTooMuch ? 2 : null,
        }))}
      />
    </ResultBox>
  );
}

// R12.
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
  name: 'UAT planner',
  titleLabel: 'Name of the test plan',
  csvName: 'test-plans.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'Who will try it before everyone has to use it?',
    text: 'Plan your user acceptance testing (UAT): what gets tested, by whom, when and with what data. The tool adds up the time. It flags areas no real user tests, testers who helped build it, and plans that need more time than you have.',
  },
  skill: {
    text: skill,
    task: 'plan user acceptance testing',
    item: 'a test plan',
  },
  nextStep,
  counts,
  parts: {
    days: { label: 'Test days', prompt: 'such as 4' },
    hours: { label: 'Hours a day', prompt: 'such as 2, for each tester' },
    done: {
      label: 'When we are done',
      prompt: 'such as Every test is done, and no open problem stops a sale',
    },
    signer: { label: 'Who signs off', prompt: 'such as Store manager' },
    tight: {
      label: 'Why it still fits',
      prompt: "optional, if the tool says there's too much",
    },
  },
  layout: [
    {
      heading: 'About this test plan',
      rows: [['days', 'hours'], ['done'], ['signer'], ['tight']],
    },
    {
      table: 'areas',
      heading: 'What gets tested',
      hints: [
        'Add a row for each thing people do. If two people test it, give each one a row. Use roles, not names.',
      ],
      wide: 'more',
      pasteHint:
        'A list of areas, or cells copied from a spreadsheet, with the columns in this order: what gets tested, who tests it, who the tester is, when, test data, tests, minutes for one test, keep it because.',
      columns: {
        area: { label: 'What gets tested', prompt: 'such as Refund an order' },
        who: { label: 'Who tests it', prompt: 'such as Cashier' },
        link: { label: 'Who the tester is', canEmpty: true, size: 'longer' },
        day: { label: 'When', prompt: 'such as Day 2', below: true },
        data: {
          label: 'Test data',
          prompt: 'such as Ten orders from last week',
          below: true,
        },
        tests: {
          label: 'Tests',
          prompt: 'such as 12',
          narrow: true,
          below: true,
        },
        minutes: {
          label: 'Minutes for one test',
          prompt: 'such as 15',
          narrow: true,
          below: true,
        },
        keep: { label: 'Keep it because', prompt: 'optional', below: true },
      },
    },
    { Show: Found },
    { Show: Time },
    { Show: Plan },
  ],
};

export default function UatPlanner(props) {
  return (
    <SheetTool toolId="uat-planner" sheet={sheet} view={VIEW} {...props} />
  );
}
