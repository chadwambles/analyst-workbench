import Button from '../../components/Button.jsx';
import FoundBox from '../../components/FoundBox.jsx';
import SheetTool from '../../components/SheetTool.jsx';
import TextResult from '../../components/TextResult.jsx';
import { linesOf, withoutPathLine } from './findings.js';
import { counts, nextStep, sheet } from './logic.js';
import { caseOf, casePlain, caseText } from './result.js';
import skill from './SKILL.md?raw';

// R11.
function Found({ item }) {
  return (
    <FoundBox
      name="Steps with something found"
      nothing="No screen details found."
      rows={item.steps.map((step) => ({
        id: step.id,
        words: step.text,
        lines: linesOf(step),
        keep: step.keep,
      }))}
      after={withoutPathLine(item)}
    />
  );
}

// R12.
function UseCase({ item, copy }) {
  const useCase = caseOf(item);
  if (!useCase) return null;
  return (
    <TextResult
      heading="The use case"
      result={useCase}
      text={caseText(item)}
      what="use case"
      copy={copy}
    >
      <Button variant="quiet" onClick={() => copy(casePlain(item), 'use case')}>
        Copy as plain text
      </Button>
    </TextResult>
  );
}

const VIEW = {
  name: 'Use case writer',
  titleLabel: 'Name of the use case',
  csvName: 'use-cases.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'How does someone get it done, and what else can happen?',
    text: "Write how one person gets one thing done, step by step. Then go back over the steps and write what else can happen. The tool flags steps that don't say who does them, screen details, and paths that go nowhere.",
  },
  skill: {
    text: skill,
    task: 'write a use case',
    item: 'a use case',
  },
  nextStep,
  counts,
  parts: {
    who: { label: 'Who', prompt: 'such as Customer' },
    goal: {
      label: 'What they want',
      prompt: 'such as Send a gift to a friend',
    },
    before: {
      label: 'What has to be true first',
      prompt: 'optional, such as The customer has an account',
    },
    after: {
      label: 'What is true after',
      prompt: 'such as The gift is paid for, and the friend gets a message',
    },
    only: {
      label: 'Why nothing else can happen',
      prompt: 'optional, for a use case without other paths',
    },
  },
  layout: [
    {
      heading: 'About this use case',
      rows: [['who'], ['goal'], ['before'], ['after'], ['only']],
    },
    {
      table: 'steps',
      heading: 'Main path',
      hints: [
        'How it goes when all goes well. One step per row. Say who does it: a person or a system.',
      ],
      inOrder: true,
      wide: true,
      pasteHint:
        'A list of steps, or cells copied from a spreadsheet, with the columns in this order: what happens, who does it, keep it because.',
      columns: {
        text: { label: 'What happens', prompt: 'such as Chooses a gift' },
        who: { label: 'Who does it', prompt: 'such as Customer' },
        keep: { label: 'Keep it because', prompt: 'optional', below: true },
      },
    },
    {
      table: 'paths',
      heading: 'What else can happen',
      hints: [
        'Go through the main path, and ask of each step: what could happen instead?',
      ],
      wide: true,
      pasteHint:
        'A list of what else can happen, or cells copied from a spreadsheet, with the columns in this order: what else can happen, at step, what happens then, after that, back to step. For "at step" and "back to step", the number is enough.',
      columns: {
        when: {
          label: 'What else can happen',
          prompt: 'such as The card is declined',
        },
        step: { label: 'At step', size: 'line' },
        then: {
          label: 'What happens then',
          prompt: 'such as The shop asks for another card',
          below: true,
        },
        ends: {
          label: 'After that',
          canEmpty: true,
          below: true,
          size: 'longer',
        },
        back: {
          label: 'Back to step',
          empty: 'only if it goes back',
          size: 'longer',
          below: true,
        },
      },
    },
    { Show: Found },
    { Show: UseCase },
  ],
};

export default function UseCaseWriter(props) {
  return (
    <SheetTool toolId="use-case-writer" sheet={sheet} view={VIEW} {...props} />
  );
}
