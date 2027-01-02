import SheetTool from '../../components/SheetTool.jsx';
import Checker from './Checker.jsx';
import { counts, nextStep, sheet } from './logic.js';
import skill from './SKILL.md?raw';

const VIEW = {
  name: 'Prompt checker',
  titleLabel: 'Name of the prompt',
  csvName: 'prompts.csv',
  pasteHint:
    'Import is for prompts you saved from this tool. To check one prompt, make a new one and paste it there. Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'What is missing in this prompt?',
    text: 'Paste a prompt, and see what is vague, missing or contradictory before you send it. These are written rules, not AI. Nothing here is sent anywhere.',
  },
  skill: {
    text: skill,
    task: 'check a prompt',
    item: 'a check of a prompt',
  },
  nextStep,
  counts,
  parts: {},
  layout: [{ Show: Checker }],
};

export default function PromptChecker(props) {
  return (
    <SheetTool toolId="prompt-checker" sheet={sheet} view={VIEW} {...props} />
  );
}
