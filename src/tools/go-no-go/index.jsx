import SheetTool from '../../components/SheetTool.jsx';
import { counts, nextStep, sheet } from './logic.js';
import Result from './Result.jsx';
import skill from './SKILL.md?raw';

const VIEW = {
  name: 'Go or no-go checklist',
  titleLabel: 'Name of the checklist',
  csvName: 'go-no-go.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'Are you ready to launch?',
    text: 'List what has to be true, who makes sure of it, and how you know. The tool shows what is still open. Go or no-go is up to you and your team.',
  },
  skill: {
    text: skill,
    task: 'prepare a go or no-go decision',
    item: 'a go or no-go checklist',
  },
  nextStep,
  counts,
  parts: {
    back: {
      label: 'The way back',
      prompt: 'such as Turn the old store back on. It takes 10 minutes',
      hint: "What you'll do if the launch goes wrong. If there is no way back, say why.",
    },
    trigger: {
      label: 'When to go back',
      prompt: 'optional, such as More than 5 failed payments in 10 minutes',
    },
    decision: {
      label: 'Go or no-go',
      empty: 'Not decided yet',
      canEmpty: true,
    },
    by: { label: 'Decided by', prompt: 'a name or a role' },
    day: { label: 'Day', prompt: 'such as May 3, 2027' },
    why: { label: 'Why', prompt: 'optional' },
  },
  layout: [
    {
      table: 'conditions',
      heading: 'Conditions',
      hints: [
        'A must-have that is done needs evidence. To waive one means to launch without it. Then say who decided, and why.',
      ],
      wide: 'more',
      pasteHint:
        'A list of conditions, or cells copied from a spreadsheet, with the columns in this order: condition, kind, state, owner, evidence, waived by, reason.',
      columns: {
        text: { label: 'Condition', prompt: 'what has to be true?' },
        kind: { label: 'Kind' },
        state: { label: 'State', size: 'short' },
        owner: { label: 'Owner', prompt: 'who makes sure?' },
        evidence: {
          label: 'Evidence',
          prompt: ({ state }) =>
            state === 'done' ? 'how do you know?' : 'fill in once it is done',
          below: true,
        },
        waivedBy: {
          label: 'Waived by',
          prompt: ({ state }) =>
            state === 'waived' ? 'who decided?' : 'only if you waive it',
          below: true,
        },
        reason: {
          label: 'Reason',
          prompt: ({ state }) =>
            state === 'waived' ? 'why is that OK?' : 'only if you waive it',
          below: true,
        },
      },
    },
    { heading: 'If it goes wrong', rows: [['back'], ['trigger']] },
    { Show: Result },
    {
      heading: 'The decision',
      rows: [['decision'], ['by', 'day'], ['why']],
    },
  ],
};

export default function GoNoGo(props) {
  return <SheetTool toolId="go-no-go" sheet={sheet} view={VIEW} {...props} />;
}
