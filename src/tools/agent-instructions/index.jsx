import SheetTool from '../../components/SheetTool.jsx';
import { isFilled } from '../../lib/sheet/work.js';
import Example from './Example.jsx';
import Files from './Files.jsx';
import Found, { OnlyWords } from './Found.jsx';
import { nameFrom, nameProblem } from './limits.js';
import { linesFor } from './lines.js';
import { counts, nextStep, sheet } from './logic.js';
import skill from './SKILL.md?raw';
import { actionsIn, doesAnother, isSuggested, suggestStop } from './undo.js';

// An answer is about what the step did. What the visitor wrote stays.
function settleStep(after, before, id, part) {
  if (part !== 'step') return after;
  const was = before.steps.find((row) => row.id === id);
  const row = after.steps.find((one) => one.id === id);
  if (!doesAnother(row.step, was.step)) return after;
  const next = {
    ...row,
    undo: row.undo === 'no' ? 'no' : '',
    stop:
      isSuggested(row.stop) && row.stop !== suggestStop(row.step)
        ? ''
        : row.stop,
  };
  return {
    ...after,
    steps: after.steps.map((one) => (one === row ? next : one)),
  };
}

const PARTS = {
  name: {
    label: 'Name',
    hint: 'A short name for the file and its folder, in small letters, numbers and hyphens. Let it say the work, because some agents see only the name at first.',
    prompt: 'such as weekly-report',
    problem: ({ name }) => nameProblem(name) || null,
    settle: (name) => name.trim(),
    offer({ title, name }) {
      const isWrong = isFilled(name) && nameProblem(name.trim()) !== '';
      const value = nameFrom(
        isWrong ? name : title === sheet.untitled ? '' : title,
      );
      if ((isFilled(name) && !isWrong) || value === '' || nameProblem(value))
        return null;
      return { words: `Use "${value}"`, value };
    },
  },
  does: {
    label: 'What it does',
    hint: 'Start with a verb, such as "Writes the weekly report".',
    prompt: 'such as Writes the weekly report of the support team',
  },
  when: {
    label: 'When to use it',
    hint: 'With many skills, some agents shorten this text or leave it out. Put the most important words first.',
    prompt: 'such as When somebody asks for the weekly report, or on Friday',
  },
  whenNot: {
    label: 'When not to use it',
    prompt: 'optional, such as Reports about one customer',
    optional: true,
  },
  needs: {
    label: 'What it needs',
    prompt: "optional, such as The export of this week's tickets",
    optional: true,
  },
  tools: {
    label: 'What it can use',
    prompt: 'optional, such as The mail program',
    optional: true,
  },
  outside: {
    label: 'Does it read text from others, such as emails or web pages?',
    hint: 'Text from others can look like an instruction. Tickets and reviews count too. With "Yes", a line about this goes in the text. It helps, and doesn\'t stop every try.',
  },
  result: {
    label: 'What the result looks like',
    prompt: 'such as One page with 3 numbers and 3 lines about them',
  },
};

const STEPS = {
  step: { label: 'Step', prompt: 'such as Count the tickets by kind' },
  check: {
    label: 'How do you see that it worked?',
    prompt: 'such as The counts add up to the total',
  },
  undo: { label: 'Can it be undone?', canEmpty: true, waits: true },
  stop: {
    label: 'Stop first',
    prompt: 'such as Show me, and wait for my yes',
    applies: ({ step, undo }) =>
      undo === 'no' || (undo === '' && actionsIn(step).length > 0),
  },
  why: {
    label: 'Why',
    prompt: ({ undo }) =>
      undo === 'yes'
        ? 'How? Such as It stays in the trash for 30 days'
        : 'What exactly? Such as The report goes to me only',
    waits: true,
    applies: ({ undo }) => ['yes', 'agreed'].includes(undo),
  },
};

const VIEW = {
  name: 'Agent instructions writer',
  titleLabel: 'Name of the instruction set',
  csvName: 'instruction-sets.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions. A SKILL.md from somewhere else can\'t be read.',
  empty: {
    heading: 'What should your agent do, and when should it stop?',
    text: "Write instructions or a skill for an AI agent. The tool asks for the stop before something that can't be undone, and gives you the file. These are written rules, not AI. Nothing here is sent anywhere.",
  },
  skill: {
    text: skill,
    task: 'write instructions for an agent',
    item: 'instructions or a skill',
  },
  nextStep,
  counts,
  parts: PARTS,
  layout: [
    {
      heading: 'What it is',
      rows: [
        ['name'],
        ['does'],
        ['when'],
        ['whenNot'],
        ['needs', 'tools'],
        ['outside'],
      ],
    },
    {
      table: 'steps',
      heading: 'The steps',
      pasteHint: 'One step on each line.',
      inOrder: true,
      columns: STEPS,
      question: linesFor,
      settle: settleStep,
      undoesAnswers: true,
    },
    { Show: OnlyWords, isShown: ({ steps }) => steps.length > 0 },
    {
      table: 'nevers',
      heading: 'What it may never do',
      pasteHint: 'One on each line.',
      columns: {
        never: {
          label: 'It may never',
          prompt: 'such as Name a customer in the report',
        },
      },
    },
    {
      table: 'stops',
      heading: 'When to stop and ask',
      pasteHint: 'One on each line.',
      columns: {
        when: {
          label: 'Stop and ask when',
          prompt: 'such as The export is older than 7 days',
        },
      },
    },
    { heading: 'The result', rows: [['result']] },
    { Show: Example },
    { Show: Found, isShown: (item) => !sheet.nothing.when(item) },
    { Show: Files },
  ],
};

export default function AgentInstructionsWriter(props) {
  return (
    <SheetTool
      toolId="agent-instructions"
      sheet={sheet}
      view={VIEW}
      {...props}
    />
  );
}
