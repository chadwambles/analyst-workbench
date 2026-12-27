import SheetTool from '../../components/SheetTool.jsx';
import Found from './Found.jsx';
import Highest from './Highest.jsx';
import { counts, nextStep, sheet } from './logic.js';
import skill from './SKILL.md?raw';

const VIEW = {
  name: 'Risk log',
  titleLabel: 'Name of the log',
  csvName: 'risks.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'What could go wrong?',
    text: 'For each risk, write the cause, what could happen, and what that would lead to. The tool points out worries too vague to act on, high risks with no next step, and things that have already happened.',
  },
  skill: {
    text: skill,
    task: 'write a risk log',
    item: 'a risk log',
  },
  nextStep,
  counts,
  layout: [
    {
      table: 'risks',
      heading: 'Risks',
      hints: [
        'Read each row as one sentence: because of this, that could happen, and then this is what it does to us.',
      ],
      main: 'event',
      pasteHint:
        'A list of causes, or cells copied from a spreadsheet, with the columns in this order: because, this could happen, and then, chance, impact, sign to watch for, owner, next step, keep it because.',
      columns: {
        cause: { label: 'Because', prompt: 'what is the reason?' },
        event: { label: 'This could happen', prompt: 'what exactly?' },
        effect: { label: 'And then', prompt: 'what would it lead to?' },
        chance: { label: 'Chance', size: 'short', canEmpty: true },
        impact: { label: 'Impact', size: 'short', canEmpty: true },
        trigger: {
          label: 'Sign to watch for',
          prompt: 'what would you see first?',
          waits: true,
        },
        owner: {
          label: 'Owner',
          prompt: 'who keeps an eye on it?',
          below: true,
        },
        next: {
          label: 'Next step',
          prompt: 'what will you do, and when?',
          below: true,
        },
        keep: { label: 'Keep it because', prompt: 'optional', waits: true },
      },
    },
    { Show: Found },
    { Show: Highest },
  ],
};

export default function RiskLog(props) {
  return <SheetTool toolId="risk-log" sheet={sheet} view={VIEW} {...props} />;
}
