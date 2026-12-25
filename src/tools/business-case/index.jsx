import SheetTool from '../../components/SheetTool.jsx';
import { counts, nextStep, problemOf, sheet } from './logic.js';
import Result from './Result.jsx';
import skill from './SKILL.md?raw';

const VIEW = {
  name: 'Business case',
  titleLabel: 'Name of the case',
  csvName: 'business-cases.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'What does doing nothing cost?',
    text: 'Give a low, a likely and a high number for what a plan costs and what it brings in. The tool shows when it pays back, and which guess changes the answer most.',
  },
  skill: {
    text: skill,
    task: 'write a business case',
    item: 'a business case',
  },
  nextStep,
  counts,
  parts: {
    what: {
      label: 'What you want to do',
      prompt: 'such as let patients book online',
    },
    nothing: {
      label: 'If you do nothing',
      prompt: 'such as the front desk keeps answering 90 calls a day',
      hint: 'Doing nothing is a choice too. If it costs money, add that under "Amounts".',
    },
    years: { label: 'Look ahead' },
    months: {
      label: 'Months until it works',
      prompt: 'such as 4',
      problem: problemOf,
    },
    reason: {
      label: 'Another reason to do it',
      prompt: 'optional, such as a law',
    },
  },
  layout: [
    {
      heading: 'The plan',
      rows: [['what'], ['nothing'], ['years', 'months']],
    },
    {
      table: 'amounts',
      heading: 'Amounts',
      hints: [
        'Use one currency. Low and high are the numbers you would be surprised to go below or above.',
        'List each saving once: as a benefit, or as a cost of doing nothing that goes away. What you pay each month counts from the month it works. If you start paying sooner, add that part as a one-time cost.',
      ],
      wide: 'more',
      pasteHint:
        'Copy cells from a spreadsheet: the amount, its kind, when, low, likely, high and the source. A list of names works too.',
      columns: {
        name: { label: 'Amount', prompt: 'such as License' },
        kind: { label: 'Kind', size: 'longer' },
        when: { label: 'When', size: 'short' },
        low: { label: 'Low', prompt: '0', size: 'amount', below: true },
        likely: { label: 'Likely', prompt: '0', size: 'amount', below: true },
        high: { label: 'High', prompt: '0', size: 'amount', below: true },
        source: {
          label: 'Source',
          prompt: 'who says so?',
          below: true,
        },
      },
    },
    { Show: Result },
    { heading: 'Is there more to it?', rows: [['reason']] },
  ],
};

export default function BusinessCase(props) {
  return (
    <SheetTool toolId="business-case" sheet={sheet} view={VIEW} {...props} />
  );
}
