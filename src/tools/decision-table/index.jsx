import SheetTool from '../../components/SheetTool.jsx';
import { isSameText } from '../../lib/sheet/work.js';
import { NUMBERS } from './combinations.js';
import Combinations from './Combinations.jsx';
import skill from './SKILL.md?raw';
import {
  ANY,
  counts,
  isConditionShown,
  nextStep,
  sheet,
  shownConditions,
} from './logic.js';

// The condition's answers, and one that was taken out while a row still has it.
function optionsFor({ number, answers: all }, row) {
  // Two that are the same would get in each other's way.
  const answers = all.filter(
    (answer, index) =>
      all.findIndex((one) => isSameText(one, answer)) === index,
  );
  const own = row[`when${number}`];
  const same = answers.find((answer) => isSameText(answer, own));
  const options = [['', ANY], ...answers.map((answer) => [answer, answer])];
  if (own.trim() === '' || same === own) return options;
  // Typed in other letters in a file that was imported.
  if (same) return options.map((one) => (one[0] === same ? [own, same] : one));
  return [...options, [own, `Not an answer: ${own}`]];
}

const rowColumns = (rule) => ({
  ...Object.fromEntries(
    shownConditions(rule).map((condition) => [
      `when${condition.number}`,
      {
        label: condition.name,
        size: 'even',
        options: (row) => optionsFor(condition, row),
      },
    ]),
  ),
  outcome: { label: 'Outcome', prompt: 'what happens then?' },
});

const EXAMPLES = [
  ['member', 'Yes, No'],
  ['order', 'Under 50, 50 or more'],
];

const VIEW = {
  name: 'Decision table',
  titleLabel: 'Name of the rule',
  csvName: 'rules.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'Find the case nobody decided',
    text: 'List what a rule depends on, and get every combination. The tool shows which ones have no outcome, and where two rows disagree.',
  },
  skill: {
    text: skill,
    task: 'build decision tables',
    item: 'a decision table',
  },
  nextStep,
  counts,
  parts: Object.fromEntries(
    NUMBERS.flatMap((number) => {
      const isShown = (rule) => isConditionShown(rule, number);
      const [name, answers] = EXAMPLES[number - 1] ?? [];
      return [
        [
          `condition${number}`,
          {
            label: `Condition ${number}`,
            prompt: name ? `such as ${name}` : 'optional',
            isShown,
          },
        ],
        [
          `answers${number}`,
          {
            label: `Answers for condition ${number}`,
            prompt: answers ? `such as ${answers}` : 'optional',
            isShown,
          },
        ],
      ];
    }),
  ),
  layout: [
    {
      heading: 'Conditions',
      hint: 'What does the outcome depend on? Separate the answers with commas, or with semicolons if an answer has a comma in it.',
      rows: NUMBERS.map((number) => [`condition${number}`, `answers${number}`]),
    },
    {
      table: 'rows',
      heading: 'Rows',
      hints: ['"Any" covers every answer for that condition.'],
      wide: (rule) => shownConditions(rule).length > 2 && 'less',
      pasteHint:
        'The outcome first, then an answer for each condition in order. Leave a cell empty for "Any".',
      columns: rowColumns,
    },
    { Show: Combinations },
  ],
};

export default function DecisionTable(props) {
  return (
    <SheetTool toolId="decision-table" sheet={sheet} view={VIEW} {...props} />
  );
}
