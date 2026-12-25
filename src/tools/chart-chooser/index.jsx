import SheetTool from '../../components/SheetTool.jsx';
import Advice from './Advice.jsx';
import { counts, nextStep, sheet } from './logic.js';
import skill from './SKILL.md?raw';

const VIEW = {
  name: 'Chart chooser',
  titleLabel: 'Name of the chart',
  csvName: 'charts.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'Which chart should you use?',
    text: 'Say what people should see and what is in your data. You get one type of chart and the reason for it, what not to use, and a warning if your chart could mislead people.',
  },
  skill: {
    text: skill,
    task: 'choose a chart',
    item: 'help with a chart',
  },
  nextStep,
  counts,
  parts: {
    say: {
      label: 'What people should see',
      prompt: 'such as The north sells twice as much as any other region',
    },
    show: { label: 'What kind of message' },
    own: {
      label: 'The chart you want to use',
      empty: 'The one the tool suggests',
      canEmpty: true,
    },
    zero: { label: 'Does the axis start at zero?' },
    scales: { label: 'Are there two scales, left and right?' },
    color: { label: 'Is color the only way to tell things apart?' },
    keep: {
      label: 'Keep it because',
      prompt: 'optional, such as The board asked for this pie',
    },
  },
  layout: [
    { heading: 'What you want to show', rows: [['say'], ['show']] },
    {
      table: 'columns',
      heading: 'Columns in the chart',
      hints: [
        'List only the columns that will be in the chart. A group is a column of names, such as regions. For a group or a date, say how many different values there are.',
      ],
      pasteHint:
        'A list of columns, or cells copied from a spreadsheet, with the columns in this order: column, kind, how many different.',
      columns: {
        name: { label: 'Column', prompt: 'such as Region' },
        kind: { label: 'Kind' },
        many: {
          label: 'How many different',
          prompt: ({ kind }) =>
            kind === 'number' ? 'not needed' : 'such as 6',
        },
      },
    },
    {
      heading: 'How you will draw it',
      rows: [['own'], ['zero', 'scales'], ['color'], ['keep']],
    },
    { Show: Advice },
  ],
};

export default function ChartChooser(props) {
  return (
    <SheetTool toolId="chart-chooser" sheet={sheet} view={VIEW} {...props} />
  );
}
