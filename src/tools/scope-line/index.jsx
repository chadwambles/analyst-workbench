import Button from '../../components/Button.jsx';
import FoundBox from '../../components/FoundBox.jsx';
import SheetTool from '../../components/SheetTool.jsx';
import TextResult from '../../components/TextResult.jsx';
import { isFilled } from '../../lib/sheet/work.js';
import { hasSide, otherSideOf } from './findings.js';
import { counts, isAllIn, nextStep, sheet, sideWords } from './logic.js';
import { pageOf, pagePlain, pageText } from './page.js';
import skill from './SKILL.md?raw';

// R12.
function Found({ item: scope }) {
  if (scope.items.filter(hasSide).length < 2) return null;
  return (
    <FoundBox
      name="Items with something found"
      nothing="Nothing is listed as both in and out."
      note={
        'This only compares the text. "Refunds" and "Money back" look like two different things to it.'
      }
      rows={scope.items.map((row, index) => {
        const other = otherSideOf(scope, index);
        return {
          id: row.id,
          words: row.thing,
          lines:
            other === -1
              ? []
              : [
                  `It's ${sideWords(row)} here, but ${sideWords(scope.items[other])} under item ${other + 1}.`,
                ],
          keep: row.keep,
        };
      })}
    />
  );
}

// R13.
function Page({ item: scope, copy }) {
  const page = pageOf(scope);
  if (!page) return null;
  const left = scope.items.filter(
    ({ thing, side }) => isFilled(thing) && side === '',
  ).length;
  return (
    <>
      <TextResult
        heading="The scope"
        result={page}
        text={pageText(scope)}
        what="scope"
        copy={copy}
        note={
          left > 0 &&
          `${left === 1 ? "1 item isn't" : `${left} items aren't`} marked in or out yet, so ${left === 1 ? "it isn't" : "they aren't"} shown here.`
        }
      >
        <Button variant="quiet" onClick={() => copy(pagePlain(scope), 'scope')}>
          Copy as plain text
        </Button>
      </TextResult>
    </>
  );
}

const VIEW = {
  name: 'Scope line',
  titleLabel: 'Name of the project',
  csvName: 'scopes.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'What will this project not do?',
    text: 'Say what is in, what is out and what is undecided, with a reason and who agreed. The tool points out what is out without anyone being told, what is undecided with no date, what is listed as both in and out, and a list where nothing is out.',
  },
  skill: {
    text: skill,
    task: 'write down what is in and out',
    item: 'a scope',
  },
  nextStep,
  counts,
  parts: {
    all: {
      label: 'Why nothing is out',
      prompt: 'such as We checked the list with every team',
      isShown: (scope) => isAllIn(scope) || isFilled(scope.all),
    },
  },
  layout: [
    { heading: 'When nothing is out', rows: [['all']] },
    {
      table: 'items',
      heading: 'In, out or undecided',
      hints: [
        'Include what people might expect, even if they won\'t get it. For "Undecided", write who decides under "Who agreed".',
      ],
      wide: 'more',
      pasteHint:
        'A list of items, or cells copied from a spreadsheet, with the columns in this order: what it is, in or out, why, who agreed, who was told, decide by, keep it because.',
      columns: {
        thing: { label: 'What it is', prompt: 'such as Refunds in the app' },
        side: { label: 'In or out', canEmpty: true, size: 'long' },
        why: { label: 'Why', prompt: 'such as The stores do them' },
        who: {
          label: 'Who agreed',
          prompt: 'such as Head of sales',
          below: true,
        },
        told: {
          label: 'Who was told',
          prompt: ({ side }) =>
            ['out', 'later'].includes(side) ? 'such as Store managers' : '',
          below: true,
        },
        by: {
          label: 'Decide by',
          prompt: ({ side }) => (side === 'open' ? 'such as June 12' : ''),
          below: true,
        },
        keep: { label: 'Keep it because', prompt: 'optional', below: true },
      },
    },
    { Show: Found },
    { Show: Page },
  ],
};

export default function ScopeLine(props) {
  return <SheetTool toolId="scope-line" sheet={sheet} view={VIEW} {...props} />;
}
