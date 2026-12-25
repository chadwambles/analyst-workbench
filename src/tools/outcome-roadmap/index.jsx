import SheetTool from '../../components/SheetTool.jsx';
import { isFilled } from '../../lib/sheet/work.js';
import Board from './Board.jsx';
import Found from './Found.jsx';
import { counts, hasTooMuch, nextStep, sheet } from './logic.js';
import skill from './SKILL.md?raw';

const VIEW = {
  name: 'Outcome roadmap',
  titleLabel: 'Name of the roadmap',
  csvName: 'roadmaps.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'What will be different for people?',
    text: 'List what you will do now, next and later, and what each item changes for people. The tool finds items that are only a feature, results without a number, and too much under "now".',
  },
  skill: {
    text: skill,
    task: 'write a roadmap',
    item: 'a roadmap',
  },
  nextStep,
  counts,
  parts: {
    much: {
      label: 'Why so much now',
      prompt: 'such as We have two teams',
      isShown: (roadmap) => hasTooMuch(roadmap) || isFilled(roadmap.much),
    },
  },
  layout: [
    { heading: 'What comes first', rows: [['much']] },
    {
      table: 'items',
      heading: 'Items',
      hints: [
        'Keep "Now" to three items. Put dates only under "Now" and "Next".',
      ],
      wide: 'more',
      pasteHint:
        'A list of items, or cells copied from a spreadsheet, with the columns in this order: what you will do, when, what it changes, how you will see it, keep it because.',
      columns: {
        text: { label: 'What you will do', prompt: 'such as Order by phone' },
        when: { label: 'When', size: 'short' },
        result: {
          label: 'What it changes',
          prompt: 'what is different for people?',
        },
        seen: {
          label: 'How you will see it',
          prompt: 'what will you count?',
          below: true,
        },
        keep: { label: 'Keep it because', prompt: 'optional', below: true },
      },
    },
    { Show: Board },
    { Show: Found },
  ],
};

export default function OutcomeRoadmap(props) {
  return (
    <SheetTool toolId="outcome-roadmap" sheet={sheet} view={VIEW} {...props} />
  );
}
