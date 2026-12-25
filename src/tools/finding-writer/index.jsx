import Button from '../../components/Button.jsx';
import FoundList from '../../components/FoundList.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import SheetTool from '../../components/SheetTool.jsx';
import TextResult from '../../components/TextResult.jsx';
import { isFilled } from '../../lib/sheet/work.js';
import { linesOf } from './findings.js';
import { counts, nextStep, sheet } from './logic.js';
import { resultMarkdown, resultOf, resultPlain } from './result.js';
import skill from './SKILL.md?raw';

// R13.
function Found({ item }) {
  const { claim, reason } = item;
  if (!isFilled(claim)) return null;
  const lines = linesOf(item);
  return (
    <ResultBox
      heading="What was found"
      note={
        'This check looks for certain words. It isn\'t AI. It can miss things, and it can be wrong. If a finding is wrong, write why under "Why the claim can stay as it is".'
      }
    >
      {lines.length === 0 ? (
        <p>
          Nothing was flagged in the claim. Before you share it, ask someone who
          might disagree to read it.
        </p>
      ) : (
        <FoundList
          name="Things found in the claim"
          rows={[
            { id: 'claim', above: 'Claim', words: claim, lines, keep: reason },
          ]}
        />
      )}
    </ResultBox>
  );
}

// R14.
function Finding({ item, copy }) {
  const result = resultOf(item);
  if (!result) return null;
  return (
    <TextResult
      heading="The finding"
      result={result}
      text={resultMarkdown(item)}
      what="finding"
      copy={copy}
    >
      <Button
        variant="quiet"
        onClick={() => copy(resultPlain(item), 'finding')}
      >
        Copy as plain text
      </Button>
    </TextResult>
  );
}

const VIEW = {
  name: 'Finding writer',
  titleLabel: 'Name of the finding',
  csvName: 'findings.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'What did you find, and does it hold up?',
    text: 'Write your claim, the facts under it and what the data can\'t tell. The tool flags "caused" when there was no controlled test, a claim with no number, and a finding with no "so what".',
  },
  skill: {
    text: skill,
    task: 'write a finding',
    item: 'a finding',
  },
  nextStep,
  counts,
  parts: {
    claim: {
      label: 'Claim',
      prompt: 'such as Orders with a free return come back twice as often',
    },
    how: {
      label: 'How you know',
      canEmpty: true,
    },
    limits: {
      label: "What it can't tell you",
      prompt: 'such as Only online orders. In March there was also a sale',
    },
    matters: {
      label: 'Why it matters',
      prompt: 'such as Each return costs us $9',
    },
    next: {
      label: 'What to do',
      prompt: 'such as Try a $3 fee in one state for a month',
    },
    reason: {
      label: 'Why the claim can stay as it is',
      prompt: 'optional, if the tool flagged something in the claim',
    },
  },
  layout: [
    {
      heading: 'About this finding',
      hint: 'A controlled test means that chance decided who got what, such as an A/B test.',
      rows: [['claim'], ['how'], ['limits'], ['matters'], ['next'], ['reason']],
    },
    {
      table: 'facts',
      heading: 'Facts',
      hints: ['Write what you saw, one fact per row, and where it came from.'],
      wide: 'few',
      pasteHint:
        'A list of facts, or cells copied from a spreadsheet, with the columns in this order: what you saw, source.',
      columns: {
        text: {
          label: 'What you saw',
          prompt: 'such as 18 percent of them came back',
        },
        source: {
          label: 'Source',
          prompt: 'such as Return list, January to March',
        },
      },
    },
    { Show: Found },
    { Show: Finding },
  ],
};

export default function FindingWriter(props) {
  return (
    <SheetTool toolId="finding-writer" sheet={sheet} view={VIEW} {...props} />
  );
}
