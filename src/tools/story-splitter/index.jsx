import SheetTool from '../../components/SheetTool.jsx';
import { counts, nextStep, sheet } from './logic.js';
import skill from './SKILL.md?raw';
import Stories from './Stories.jsx';
import Ways from './Ways.jsx';

const VIEW = {
  name: 'Story splitter',
  titleLabel: 'Name of the story',
  csvName: 'split-stories.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'Cut a story that is too big',
    text: 'Write the big story, then cut it into slices that each do something for somebody. The tool turns away slices that are only a layer, such as "build the database".',
  },
  skill: {
    text: skill,
    task: 'split stories',
    item: 'a big story to be split',
  },
  nextStep,
  counts,
  parts: {
    who: { label: 'Who', prompt: 'such as customer' },
    what: { label: 'What', prompt: 'such as order online' },
    why: { label: 'Why', prompt: "such as I don't have to call" },
  },
  layout: [
    { heading: 'The big story', rows: [['who', 'what'], ['why']] },
    {
      table: 'slices',
      heading: 'Slices',
      hints: [
        'What is the smallest part that already helps somebody? Put the one to build first on top.',
        'The tool finds layers with a list of words, not with AI. It can miss one or be wrong. To keep a slice anyway, say why it can stay.',
      ],
      inOrder: true,
      wide: 'less',
      pasteHint:
        'The slice, how you cut it (path, rule, data, role or step), what it gives, who it is for when that is somebody else, and why it can stay. Only the first one is needed.',
      columns: {
        text: { label: 'Slice', prompt: 'such as pay by card' },
        by: { label: 'Cut by', empty: 'Choose' },
        gives: { label: 'What it gives', prompt: "such as I don't need cash" },
        who: {
          label: 'For',
          prompt: 'only when it is somebody else',
          below: true,
        },
        keep: {
          label: 'Why it can stay',
          prompt: 'only for a layer',
          below: true,
        },
      },
    },
    { Show: Ways },
    { Show: Stories },
  ],
};

export default function StorySplitter(props) {
  return (
    <SheetTool toolId="story-splitter" sheet={sheet} view={VIEW} {...props} />
  );
}
