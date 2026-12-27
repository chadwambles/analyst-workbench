import SheetTool from '../../components/SheetTool.jsx';
import Found from './Found.jsx';
import { counts, nextStep, sheet } from './logic.js';
import Notes from './Notes.jsx';
import skill from './SKILL.md?raw';

const mustAct = ({ action }) => action === 'yes';

const VIEW = {
  name: 'Release notes',
  titleLabel: 'Name of the release',
  csvName: 'releases.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'What changed for the people who use it?',
    text: 'Paste your list of changes and get release notes you can copy. The tool flags words only your team knows, and asks who each change is for, what people need to do, and by when.',
  },
  skill: {
    text: skill,
    task: 'write release notes',
    item: 'release notes',
  },
  nextStep,
  counts,
  parts: {
    day: { label: 'Day or version', prompt: 'optional, such as May 3, 2027' },
    intro: {
      label: 'First line',
      prompt: 'optional, such as This month was all about the calendar',
    },
  },
  layout: [
    { heading: 'About this release', rows: [['day'], ['intro']] },
    {
      table: 'changes',
      heading: 'Changes',
      hints: [
        'Say what people will notice. If nobody outside your team will notice a change, choose "Not in the notes".',
      ],
      pasteHint:
        'A list of changes, or cells copied from a spreadsheet, with the columns in this order: change, kind, who notices, people need to act, what to do, by when, keep it because.',
      columns: {
        text: { label: 'Change', prompt: 'such as You can pay by phone' },
        kind: { label: 'Kind', size: 'longer' },
        who: { label: 'Who notices', prompt: 'such as Everyone with a card' },
        action: { label: 'People need to act', size: 'short' },
        todo: {
          label: 'What to do',
          prompt: 'such as Choose a new password',
          applies: mustAct,
          below: true,
        },
        by: {
          label: 'By when',
          prompt: 'such as June 1',
          applies: mustAct,
          below: true,
        },
        keep: { label: 'Keep it because', prompt: 'optional', waits: true },
      },
    },
    { Show: Notes },
    { Show: Found },
  ],
};

export default function ReleaseNotes(props) {
  return (
    <SheetTool toolId="release-notes" sheet={sheet} view={VIEW} {...props} />
  );
}
