import SheetTool from '../../components/SheetTool.jsx';
import ConditionalFormula from './ConditionalFormula.jsx';
import { counts, nextStep, sheet } from './logic.js';
import skill from './SKILL.md?raw';

const VIEW = {
  name: 'Conditional formula builder',
  titleLabel: 'Name of the rule set',
  csvName: 'rule-sets.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'If this, then that',
    text: 'Fill in your rules as a small table, such as "under 100 is Small". You get one formula, and you see the case that no rule covers and the rule that never counts, before someone else finds them.',
  },
  skill: {
    text: skill,
    task: 'turn rules into one formula',
    item: 'a formula with conditions',
  },
  nextStep,
  counts,
  parts: {},
  layout: [{ Show: ConditionalFormula }],
};

export default function RuleSets(props) {
  return (
    <SheetTool
      toolId="conditional-formula"
      sheet={sheet}
      view={VIEW}
      {...props}
    />
  );
}
