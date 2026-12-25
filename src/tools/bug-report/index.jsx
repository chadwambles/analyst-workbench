import Button from '../../components/Button.jsx';
import FoundList from '../../components/FoundList.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import SheetTool from '../../components/SheetTool.jsx';
import TextResult from '../../components/TextResult.jsx';
import { rowsOf } from './findings.js';
import { counts, hasPrivate, nextStep, sheet } from './logic.js';
import { reportMarkdown, reportOf, reportPlain } from './report.js';
import skill from './SKILL.md?raw';

// R13.
function Found({ item }) {
  if (!reportOf(item)) return null;
  const rows = rowsOf(item);
  return (
    <ResultBox
      heading="What was found"
      note={
        'This check looks for certain words. It isn\'t AI. It can miss things, including private details, and it can be wrong. If a finding is wrong, write why under "Keep it because" for a step, or under "Why it can stay as it is" for the rest.'
      }
    >
      {rows.length === 0 ? (
        <p>
          Nothing flagged in what you wrote. Follow your own steps once more,
          from the start.
        </p>
      ) : (
        <FoundList name="Things found in this report" rows={rows} />
      )}
    </ResultBox>
  );
}

// R14.
function Report({ item, copy }) {
  const result = reportOf(item);
  if (!result) return null;
  return (
    <TextResult
      heading="The report"
      result={result}
      text={reportMarkdown(item)}
      what="report"
      copy={copy}
      hint={
        hasPrivate(item) &&
        'There may be a private detail in this report. Check it before you send it.'
      }
    >
      <Button variant="quiet" onClick={() => copy(reportPlain(item), 'report')}>
        Copy as plain text
      </Button>
    </TextResult>
  );
}

const VIEW = {
  name: 'Bug report writer',
  titleLabel: 'Name of the report',
  csvName: 'bug-reports.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'Can someone else see the same bug?',
    text: 'Write what you did, what you expected and what happened. The tool flags "it doesn\'t work", steps nobody could follow, two bugs in one, and private details that should not be in a ticket.',
  },
  skill: {
    text: skill,
    task: 'write a bug report',
    item: 'a bug report',
  },
  nextStep,
  counts,
  parts: {
    happened: {
      label: 'What happened',
      prompt:
        'such as The page shows "Error 500", and the order is not in my list',
    },
    expected: {
      label: 'What you expected',
      prompt: 'such as The order shows at the top of my list',
    },
    place: { label: 'Where', prompt: 'such as Checkout, step 2' },
    version: {
      label: 'Version and device',
      prompt: 'such as Version 4.2, iPhone 13, Safari',
    },
    often: { label: 'How often', canEmpty: true },
    extra: { label: 'Anything else', prompt: 'optional' },
    reason: {
      label: 'Why it can stay as it is',
      prompt: 'optional, if something above was flagged but is right',
    },
  },
  layout: [
    {
      heading: 'About this bug',
      hint: "Leave out passwords, and real people's names and email addresses. Everyone who can open the ticket will see them.",
      rows: [
        ['happened'],
        ['expected'],
        ['place'],
        ['version', 'often'],
        ['extra'],
        ['reason'],
      ],
    },
    {
      table: 'steps',
      heading: 'Steps',
      hints: [
        'Write each thing you did on its own row, so that someone who has never seen this page can do the same.',
      ],
      wide: 'few',
      pasteHint:
        'A list of steps, or cells copied from a spreadsheet, with the columns in this order: step, keep it because.',
      columns: {
        text: { label: 'Step', prompt: 'such as Put one mug in the cart' },
        keep: { label: 'Keep it because', prompt: 'optional' },
      },
    },
    { Show: Found },
    { Show: Report },
  ],
};

export default function BugReport(props) {
  return <SheetTool toolId="bug-report" sheet={sheet} view={VIEW} {...props} />;
}
