import SheetTool from '../../components/SheetTool.jsx';
import { counts, nextStep, sheet } from './logic.js';
import skill from './SKILL.md?raw';
import TheMap from './TheMap.jsx';

const pasteHint = (rows, columns) =>
  `A list of ${rows}, or cells copied from a spreadsheet, with the columns in this order: ${columns}.`;
const KEEP = { label: 'Leave it out because', prompt: 'optional' };

const VIEW = {
  name: 'Story map',
  titleLabel: 'Name of the map',
  csvName: 'story-maps.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'What do people do with your product, from start to finish?',
    text: 'List the big things people do, the steps in each one, and the user stories for each step. Then split them into releases. The tool shows whether the first release works from start to finish.',
  },
  skill: {
    text: skill,
    task: 'build a story map',
    item: 'a story map',
  },
  nextStep,
  counts,
  layout: [
    { Show: TheMap },
    {
      table: 'activities',
      heading: 'Activities',
      hints: ['The big things people come to do, in the order they do them.'],
      inOrder: true,
      pasteHint: pasteHint('activities', 'activity, leave it out because'),
      columns: {
        text: { label: 'Activity', prompt: 'such as Book a class' },
        keep: KEEP,
      },
    },
    {
      table: 'steps',
      heading: 'Steps',
      hints: ['What people do within each activity, one step at a time.'],
      inOrder: true,
      pasteHint: pasteHint('steps', 'step, activity, leave it out because'),
      columns: {
        text: { label: 'Step', prompt: 'such as Choose a time' },
        activity: { label: 'Activity' },
        keep: KEEP,
      },
    },
    {
      table: 'releases',
      heading: 'Releases',
      hints: [
        'What people get first, next and later. The top one comes first.',
      ],
      inOrder: true,
      wide: 'one',
      pasteHint: 'A list of releases, one on each line.',
      columns: {
        text: { label: 'Release', prompt: 'such as First version' },
      },
    },
    {
      table: 'stories',
      heading: 'Stories',
      hints: ['What people can do once it is built.'],
      inOrder: true,
      pasteHint: pasteHint('stories', 'story, step, release'),
      columns: {
        text: { label: 'Story', prompt: 'what can people do?' },
        step: { label: 'Step', size: 'longer' },
        release: { label: 'Release' },
      },
    },
  ],
};

export default function StoryMap(props) {
  return <SheetTool toolId="story-map" sheet={sheet} view={VIEW} {...props} />;
}
