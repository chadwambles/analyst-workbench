import SheetTool from '../../components/SheetTool.jsx';
import Diagram from './Diagram.jsx';
import Found from './Found.jsx';
import { counts, nextStep, sheet } from './logic.js';
import skill from './SKILL.md?raw';

const hasParts = ({ id }, { parts }) =>
  parts.some(({ parent }) => parent === id);
const isEnd = (part, tree) => !hasParts(part, tree);

const VIEW = {
  name: 'Metric tree',
  titleLabel: 'Name of the tree',
  csvName: 'metric-trees.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'What drives this number?',
    text: 'Start with one number and break it into the parts that make it up. The tool checks the math, and finds branches with only one part, numbers without a source, and parts nobody can change.',
  },
  skill: {
    text: skill,
    task: 'build a metric tree',
    item: 'a metric tree',
  },
  nextStep,
  counts,
  layout: [
    {
      table: 'parts',
      heading: 'Parts',
      hints: [
        'Start with the number you want to explain. Then add the parts that make it up, and say which number each one is part of.',
        'Fill in "Its parts" only for a number with parts under it. Fill in "Source" and "Can you change it?" only for a part with nothing under it.',
      ],
      pasteHint:
        'A list of parts, or cells copied from a spreadsheet, with the columns in this order: part, part of, value, its parts, source, can you change it, keep it because.',
      columns: {
        name: { label: 'Part', prompt: 'such as Visits per week' },
        parent: {
          label: 'Part of',
          size: 'longer',
          empty: 'Nothing, this is the top',
          canEmpty: true,
        },
        value: { label: 'Value', prompt: 'such as 1,200', size: 'short' },
        how: {
          label: 'Its parts',
          canEmpty: true,
          size: 'short',
          applies: hasParts,
        },
        source: {
          label: 'Source',
          prompt: 'such as Order system',
          applies: isEnd,
          below: true,
        },
        can: {
          label: 'Can you change it?',
          canEmpty: true,
          applies: isEnd,
          below: true,
        },
        keep: { label: 'Keep it because', prompt: 'optional', waits: true },
      },
    },
    { Show: Diagram },
    { Show: Found },
  ],
};

export default function MetricTree(props) {
  return (
    <SheetTool toolId="metric-tree" sheet={sheet} view={VIEW} {...props} />
  );
}
