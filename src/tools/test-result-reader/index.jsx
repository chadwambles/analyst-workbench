import Button from '../../components/Button.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import ResultTable from '../../components/ResultTable.jsx';
import SheetTool from '../../components/SheetTool.jsx';
import TextResult from '../../components/TextResult.jsx';
import { APPLIES, counts, nextStep, sheet } from './logic.js';
import {
  COLUMNS,
  resultOf,
  resultPlain,
  resultText,
  tableOf,
} from './result.js';
import skill from './SKILL.md?raw';

// R13.
function WhatYouCanSay({ item, copy }) {
  const result = resultOf(item);
  if (!result) return null;
  return (
    <TextResult
      heading="What you can say"
      result={result}
      text={resultText(item)}
      what="result"
      copy={copy}
    >
      <Button variant="quiet" onClick={() => copy(resultPlain(item), 'result')}>
        Copy as plain text
      </Button>
    </TextResult>
  );
}

// R14.
function SideBySide({ item }) {
  const rows = tableOf(item);
  if (rows.length === 0) return null;
  return (
    <ResultBox
      heading="The numbers side by side"
      note="Differences are in points: from 10 to 12 percent is 2 points. The range is a 95 percent range: if you ran the same test many times, about 95 out of 100 of those ranges would include the real difference."
    >
      <ResultTable
        name="The numbers side by side"
        columns={COLUMNS}
        rows={rows}
      />
    </ResultBox>
  );
}

const reason = (part, label) => ({
  label,
  prompt: 'what do you know about it?',
  applies: APPLIES[part],
});

const VIEW = {
  name: 'Test result reader',
  titleLabel: 'Name of the test result',
  csvName: 'test-results.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'What does the test really say?',
    text: "Ran an A/B test? Type how many people saw each version, and how many did what you hoped for. The tool shows the difference, the range it is likely in, and what you can and can't say. It also checks how the test was run: the size of the groups, when it ended, and when you picked the number that decides.",
  },
  skill: {
    text: skill,
    task: 'read a test result',
    item: 'a test result',
  },
  nextStep,
  counts,
  parts: {
    changed: {
      label: 'What you changed',
      prompt: 'such as The pay button is at the top of the cart too',
    },
    old: { label: 'People with the old version', prompt: 'such as 4,000' },
    new: { label: 'People with the new version', prompt: 'such as 4,000' },
    split: {
      label: 'Planned for the new version',
      hint: 'The percent of people who were supposed to get it. An even split is 50.',
    },
    matters: {
      label: 'Smallest difference that matters',
      prompt: 'optional',
      hint: 'In points. From 10 to 12 percent is 2 points.',
    },
    planned: {
      label: 'People you planned',
      hint: 'Both versions together. Use 0 if there was no plan.',
    },
    looked: { label: 'Did anyone look before the end' },
    picked: {
      label: 'When you picked the main number',
      canEmpty: true,
      applies: APPLIES.picked,
    },
    whySize: reason('whySize', 'Why the group sizes are fine'),
    whyFew: reason('whyFew', 'Why so few people is fine'),
    whyEnd: reason('whyEnd', 'Why the end is fine'),
    whyPicked: reason('whyPicked', 'Why picking it later is fine'),
  },
  layout: [
    {
      heading: 'The test',
      rows: [['changed'], ['old', 'new'], ['split', 'matters']],
    },
    {
      table: 'numbers',
      heading: 'What people did',
      hints: [
        'Under "Old version" and "New version", write how many people did it. Count each person once. The main number is the one that decides.',
      ],
      pasteHint:
        'Cells copied from a spreadsheet, with the columns in this order: what people did, old version, new version, better is, main number.',
      columns: {
        what: { label: 'What people did', prompt: 'such as Paid for an order' },
        oldCount: { label: 'Old version', narrow: true },
        newCount: { label: 'New version', narrow: true },
        good: { label: 'Better is', size: 'long' },
        main: { label: 'Main number', size: 'number' },
      },
    },
    {
      heading: 'How it went',
      rows: [['planned', 'looked'], ['picked']],
    },
    {
      heading: 'If something was flagged',
      rows: [
        ['whySize', 'whyFew'],
        ['whyEnd', 'whyPicked'],
      ],
    },
    { Show: WhatYouCanSay },
    { Show: SideBySide },
  ],
};

export default function TestResultReader(props) {
  return (
    <SheetTool
      toolId="test-result-reader"
      sheet={sheet}
      view={VIEW}
      {...props}
    />
  );
}
