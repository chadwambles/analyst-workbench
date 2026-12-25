import SheetTool from '../../components/SheetTool.jsx';
import Forecast from './Forecast.jsx';
import { counts, fieldProblem, nextStep, sheet } from './logic.js';
import skill from './SKILL.md?raw';

const typed = (part, looks) => [
  part,
  { ...looks, problem: (forecast) => fieldProblem(forecast, part) },
];

const VIEW = {
  name: 'Release forecaster',
  titleLabel: 'Name of the forecast',
  csvName: 'forecasts.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'Give a range, not a date',
    text: 'Type what the team finished each week and how much is left. The tool plays the future 10,000 times, and shows how sure each date is.',
  },
  skill: {
    text: skill,
    task: 'forecast when work will be done',
    item: 'a release forecast',
  },
  nextStep,
  counts,
  parts: Object.fromEntries([
    typed('left', {
      label: 'How much is left',
      prompt: 'such as 40',
      hint: 'Work that is added later makes every date later. Count what you already expect.',
    }),
    ['period', { label: 'How long is a period?' }],
    typed('start', {
      label: 'The next one starts on',
      prompt: 'such as 2027-05-03',
    }),
    typed('target', {
      label: 'Asked for',
      prompt: 'optional, such as 2027-06-30',
      hint: 'A date that somebody asked for.',
    }),
  ]),
  layout: [
    {
      heading: 'What is left',
      rows: [
        ['left', 'period'],
        ['start', 'target'],
      ],
    },
    {
      table: 'periods',
      heading: 'History',
      hints: [
        'One row for each period, counted the same way as what is left. A period with nothing finished is 0.',
      ],
      wide: 'few',
      pasteHint:
        'A list of numbers, one for each period. Or two columns: when, and what was finished.',
      columns: {
        when: { label: 'When', prompt: 'optional, such as 5 April' },
        done: { label: 'Finished', prompt: 'such as 8' },
      },
    },
    { Show: Forecast },
  ],
};

export default function ReleaseForecaster(props) {
  return (
    <SheetTool
      toolId="release-forecaster"
      sheet={sheet}
      view={VIEW}
      {...props}
    />
  );
}
