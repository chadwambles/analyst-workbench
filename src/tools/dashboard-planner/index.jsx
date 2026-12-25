import FoundBox from '../../components/FoundBox.jsx';
import SheetTool from '../../components/SheetTool.jsx';
import TextResult from '../../components/TextResult.jsx';
import { linesOf } from './findings.js';
import { counts, nextStep, sheet } from './logic.js';
import { planOf, planText } from './plan.js';
import skill from './SKILL.md?raw';

// R12.
function Found({ item }) {
  return (
    <FoundBox
      name="Charts with something found"
      nothing="No problems found. Ask each reader what they did the last time the number changed."
      note={
        'This check compares words. It isn\'t AI. It can miss things, and it can be wrong. If a finding is wrong, write why under "Keep it because".'
      }
      rows={item.charts.map((chart, index) => ({
        id: chart.id,
        words: chart.question,
        lines: linesOf(item, index),
        keep: chart.keep,
      }))}
    />
  );
}

// R13.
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
    />
  );
}

const VIEW = {
  name: 'Dashboard planner',
  titleLabel: 'Name of the dashboard',
  csvName: 'dashboards.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'What will people do with it?',
    text: 'Write each chart as a question, with who asks it and what they do when the number changes. The tool flags charts nobody would act on, two charts with the same question, and a page that is too full.',
  },
  skill: {
    text: skill,
    task: 'plan a dashboard',
    item: 'a dashboard',
  },
  nextStep,
  counts,
  parts: {
    most: { label: 'Most charts on one page', prompt: 'such as 8' },
    full: {
      label: 'Why there are more',
      prompt: 'optional, such as It hangs on the wall and nobody scrolls',
    },
  },
  layout: [
    {
      heading: 'About this dashboard',
      hint: 'More than about 8 charts are hard to take in at once. That is a rule of thumb, so change it when you need to.',
      rows: [['most', 'full']],
    },
    {
      table: 'charts',
      heading: 'Charts',
      hints: [
        'Write the question a chart answers, not its title. Leave out what it will look like.',
      ],
      wide: 'more',
      pasteHint:
        'A list of questions, or cells copied from a spreadsheet, with the columns in this order: question, who asks, how often, what they do when it changes, source, keep it because.',
      columns: {
        question: {
          label: 'Question',
          prompt: 'such as How many orders are late?',
        },
        who: { label: 'Who asks', prompt: 'such as Shift lead' },
        often: { label: 'How often', canEmpty: true },
        act: {
          label: 'What they do when it changes',
          prompt: 'such as Calls in one more packer',
          below: true,
        },
        source: {
          label: 'Source',
          prompt: 'such as Order system',
          below: true,
        },
        keep: { label: 'Keep it because', prompt: 'optional', below: true },
      },
    },
    { Show: Found },
    { Show: Plan },
  ],
};

export default function DashboardPlanner(props) {
  return (
    <SheetTool
      toolId="dashboard-planner"
      sheet={sheet}
      view={VIEW}
      {...props}
    />
  );
}
