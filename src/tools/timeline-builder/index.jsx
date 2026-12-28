import SheetTool from '../../components/SheetTool.jsx';
import { FILE_LIMIT } from '../../lib/import.js';
import { fromChronos, isChronos } from './chronos.js';
import { DOWNLOADS } from './exportPages.js';
import { inOrder } from './findings.js';
import { counts, eitherAt, isInOrder, nextStep, sheet } from './logic.js';
import skill from './SKILL.md?raw';
import Timeline from './Timeline.jsx';

// A file from Chronos can hold pictures.
const CHRONOS_LIMIT = 20 * 1024 * 1024;

const DATE = 'March 2027';
const color = (empty) => ({ label: 'Color', waits: true, empty });

// R3. "Which day is 3/4/2027?"
function whichDay(row) {
  const ask = (part, words) => {
    const answers = eitherAt(row, part);
    return answers.length > 0
      ? [{ part, ask: `${words} ${row[part].trim()}?`, answers }]
      : [];
  };
  return [
    ...ask('start', 'Which day is'),
    ...ask('end', 'Which day does it end,'),
  ];
}

const VIEW = {
  name: 'Timeline builder',
  titleLabel: 'Name of the timeline',
  csvName: 'timelines.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  file: {
    words: 'Choose a file',
    accept: '.csv,.json,text/csv,application/json',
    limit: (name) => (/\.json$/i.test(name) ? CHRONOS_LIMIT : FILE_LIMIT),
    about: 'A CSV file from this tool, or one timeline exported from Chronos.',
    isIt: isChronos,
    read: fromChronos,
  },
  empty: {
    heading: 'When did it happen, really?',
    text: "List your events with their dates. The tool draws the timeline, and finds dates that can't be right, things that overlap and long gaps where nothing is said.",
  },
  downloads: DOWNLOADS,
  skill: { text: skill, task: 'build a timeline', item: 'a timeline' },
  nextStep,
  counts,
  layout: [
    { Show: Timeline },
    {
      table: 'events',
      heading: 'The events',
      hints: [
        'Write a date as exact as you know it: "2027", "March 2027" or "March 14, 2027".',
      ],
      columns: {
        name: { label: 'Event', prompt: 'Sign the lease' },
        start: { label: 'Start', prompt: DATE, narrow: true },
        end: { label: 'End', narrow: true },
        lane: { label: 'Lane', empty: 'No lane', canEmpty: true, below: true },
        detail: { label: 'Detail', waits: true },
        color: color('Same as its lane'),
        why: { label: 'Keep it because', waits: true, inShort: true },
      },
      question: whichDay,
      pasteHint:
        'Rows copied from a spreadsheet, with a column each for the event, its start, its end, its lane and a detail. Or only an event on each line, such as "Sign the lease".',
      more: {
        words: 'Put in order by date',
        isShown: (timeline) => !isInOrder(timeline),
        change: inOrder,
        message: 'Put in order by date.',
      },
    },
    {
      table: 'lanes',
      heading: 'The lanes',
      hints: [
        'A lane groups events, such as a team or a place. Leave this empty if you need none.',
        'With "One thing at a time" on "Yes", the tool finds events in that lane that overlap.',
      ],
      columns: {
        name: { label: 'Lane', prompt: 'IT' },
        one: { label: 'One thing at a time', size: 'short' },
        color: { label: 'Color', empty: 'No color', canEmpty: true },
      },
      pasteHint: 'One lane per line.',
    },
    {
      table: 'eras',
      heading: 'The eras',
      hints: [
        'An era is a stretch of time with a name, such as a phase or "Before the merger".',
      ],
      columns: {
        name: { label: 'Era', prompt: 'Getting ready' },
        start: { label: 'Start', prompt: DATE, narrow: true },
        end: { label: 'End', narrow: true },
        color: { label: 'Color', empty: 'No color', canEmpty: true },
      },
      question: whichDay,
      pasteHint: 'One era per line, with its start and its end.',
    },
  ],
};

export default function TimelineBuilder(props) {
  return (
    <SheetTool toolId="timeline-builder" sheet={sheet} view={VIEW} {...props} />
  );
}
