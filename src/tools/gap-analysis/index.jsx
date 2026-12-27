import Button from '../../components/Button.jsx';
import FoundBox from '../../components/FoundBox.jsx';
import SheetTool from '../../components/SheetTool.jsx';
import TextResult from '../../components/TextResult.jsx';
import { findingsOf } from './findings.js';
import { counts, nextStep, sheet } from './logic.js';
import skill from './SKILL.md?raw';
import { summaryOf, summaryPlain, summaryText } from './summary.js';

// R11.
function Found({ item }) {
  return (
    <FoundBox
      name="Parts with something found"
      nothing={
        'Nothing was flagged. Now show "How it works now" to someone who does the work, and ask if it\'s right.'
      }
      note={
        'This check compares words. It isn\'t AI. It can miss things, and it can be wrong. If it flags something that\'s right as it is, write why under "Reason".'
      }
      rows={item.parts.map((part) => ({
        id: part.id,
        words: part.area,
        lines: findingsOf(part),
        keep: part.reason,
      }))}
    />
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

const VIEW = {
  name: 'Gap analysis',
  titleLabel: 'Name of the gap analysis',
  csvName: 'gap-analyses.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'How does it work now, and how should it?',
    text: 'Take the work one part at a time. Write what happens now and what should happen, then name what goes wrong because of the difference. The tool flags a "now" with no source, a gap that\'s really a solution, and a gap with no owner.',
  },
  skill: {
    text: skill,
    task: 'write a gap analysis',
    item: 'a gap analysis',
  },
  nextStep,
  counts,
  layout: [
    {
      table: 'parts',
      heading: 'Parts of the work',
      hints: [
        'One part per row. The gap is what goes wrong, not what you want to buy.',
      ],
      pasteHint:
        'A list of parts, or cells copied from a spreadsheet, with the columns in this order: part of the work, how it works now, how it should work, how you know, the gap, what to do, what closes it, who owns it, reason.',
      columns: {
        area: { label: 'Part of the work', prompt: 'such as Signing in' },
        now: {
          label: 'How it works now',
          prompt: 'such as Visitors write their name in a book',
        },
        wanted: {
          label: 'How it should work',
          prompt: 'such as The guard can see who is inside',
        },
        source: {
          label: 'How you know',
          prompt: 'such as Two mornings at the desk',
          waits: true,
        },
        gap: {
          label: 'The gap',
          prompt: 'such as In a fire, nobody knows who is inside',
          below: true,
        },
        plan: {
          label: 'What to do',
          canEmpty: true,
          size: 'longer',
          below: true,
        },
        fix: {
          label: 'What closes it',
          prompt: 'such as A list at the desk',
          applies: ({ plan }) => plan === 'close',
          waits: true,
        },
        owner: {
          label: 'Who owns it',
          prompt: 'such as Front desk',
          below: true,
        },
        reason: {
          label: 'Reason',
          prompt: 'why you leave it, or why a flag is wrong',
          waits: true,
        },
      },
    },
    { Show: Found },
    { Show: Summary },
  ],
};

export default function GapAnalysis(props) {
  return (
    <SheetTool toolId="gap-analysis" sheet={sheet} view={VIEW} {...props} />
  );
}
