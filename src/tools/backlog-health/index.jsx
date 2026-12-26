import Button from '../../components/Button.jsx';
import FoundBox from '../../components/FoundBox.jsx';
import SheetTool from '../../components/SheetTool.jsx';
import TextResult from '../../components/TextResult.jsx';
import { linesOf } from './findings.js';
import { listOf, listPlain, listText } from './list.js';
import { counts, nextStep, sheet } from './logic.js';
import OpenFile from './OpenFile.jsx';
import skill from './SKILL.md?raw';

// R14.
function Found({ item }) {
  if (item.items.length === 0) return null;
  return (
    <FoundBox
      name="Items with something found"
      nothing="Nothing was flagged. Is there still something in this backlog that nobody will ever do?"
      note={
        'This compares words, dates and numbers. It isn\'t AI. It can miss things, and it can be wrong. If it\'s wrong about an item, say why under "Keep it because".'
      }
      rows={item.items.map(({ id, title, keep }) => ({
        id,
        words: title,
        lines: linesOf(item, id),
        keep,
      }))}
    />
  );
}

// R15.
function CleanupList({ item, copy }) {
  const list = listOf(item);
  if (!list) return null;
  return (
    <TextResult
      heading="The cleanup list"
      result={list}
      text={listText(item)}
      what="list"
      copy={copy}
    >
      <Button variant="quiet" onClick={() => copy(listPlain(item), 'list')}>
        Copy as plain text
      </Button>
    </TextResult>
  );
}

const VIEW = {
  name: 'Backlog health check',
  titleLabel: 'Name of the backlog',
  csvName: 'backlogs.csv',
  pasteHint:
    'This is for backlogs from this tool. For one from another program, use "Open a CSV file". Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'What is still worth doing?',
    text: "Open the CSV of your backlog, or paste a list. Start a backlog to open your file. The tool flags items that are old, vague, duplicated, too big or stuck, and items that don't say why they matter. It suggests what to close, but never closes anything for you.",
  },
  skill: {
    text: skill,
    task: 'check a backlog',
    item: 'a backlog',
  },
  nextStep,
  counts,
  parts: {
    on: {
      label: 'Checked on',
      prompt: 'such as 2027-06-01',
      hint: "The tool counts each item's age up to this day. Opening a file fills in today's date.",
    },
    old: {
      label: 'Old after',
      hint: "How many days an item can wait before it's flagged.",
    },
    long: {
      label: 'Too long after',
      hint: "How many days an item can be in progress before it's flagged.",
    },
    big: {
      label: 'Too big above',
      hint: "The largest size that's still OK, in points, days or whatever you use.",
    },
  },
  layout: [
    { Show: OpenFile },
    {
      heading: 'About this backlog',
      rows: [['on'], ['old', 'long'], ['big']],
    },
    {
      table: 'items',
      heading: 'The items',
      hints: [
        'List only the items that are still open. Write dates like 2027-03-14 or 3/14/2027. An item with a "Started" date is in progress. When you close or merge an item in your own program, delete it here too.',
      ],
      wide: 'more',
      pasteHint:
        'A list of titles, or cells copied from a spreadsheet, with the columns in this order: title, number, size, why it matters, created, started, keep it because.',
      columns: {
        title: { label: 'Title', prompt: 'such as Pay by card' },
        number: { label: 'Number', prompt: 'optional', narrow: true },
        size: { label: 'Size', prompt: 'optional', narrow: true },
        why: {
          label: 'Why it matters',
          prompt: 'who needs it, and what for?',
          below: true,
        },
        created: {
          label: 'Created',
          prompt: 'optional',
          narrow: true,
          below: true,
        },
        started: {
          label: 'Started',
          prompt: 'optional',
          narrow: true,
          below: true,
        },
        keep: { label: 'Keep it because', prompt: 'optional', below: true },
      },
    },
    { Show: Found },
    { Show: CleanupList },
  ],
};

export default function BacklogHealth(props) {
  return (
    <SheetTool toolId="backlog-health" sheet={sheet} view={VIEW} {...props} />
  );
}
