import Button from '../../components/Button.jsx';
import FoundBox from '../../components/FoundBox.jsx';
import SheetTool from '../../components/SheetTool.jsx';
import TextResult from '../../components/TextResult.jsx';
import { isFilled } from '../../lib/sheet/work.js';
import { linesOf } from './findings.js';
import { listOf, listPlain, listText } from './list.js';
import { counts, MOST, nextStep, sheet } from './logic.js';
import skill from './SKILL.md?raw';

// R12.
const Found = ({ item: list }) => (
  <FoundBox
    name="Checks with something found"
    nothing="No wording was flagged. Try the list on the last thing you finished."
    rows={list.checks.map((row) => ({
      id: row.id,
      words: row.check,
      lines: linesOf(row),
      keep: row.keep,
    }))}
  />
);

// R13.
function List({ item: list, copy }) {
  const result = listOf(list);
  if (!result) return null;
  return (
    <TextResult
      heading="The checklist"
      result={result}
      text={listText(list)}
      what="checklist"
      copy={copy}
    >
      <Button
        variant="quiet"
        onClick={() => copy(listPlain(list), 'checklist')}
      >
        Copy as plain text
      </Button>
    </TextResult>
  );
}

const VIEW = {
  name: 'Definition of done',
  titleLabel: 'Name of the checklist',
  csvName: 'checklists.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'When is it really done?',
    text: "Make one checklist that every piece of work has to pass, and say who checks each thing. The tool flags a check you can't answer with yes or no, a check with nobody named to do it, a check for a single story, and a list that's too long to use.",
  },
  skill: {
    text: skill,
    task: 'write a definition of done',
    item: 'a checklist',
  },
  nextStep,
  counts,
  parts: {
    long: {
      label: "Why it's this long",
      prompt: 'such as The law asks for all 14',
      isShown: ({ checks, long }) => checks.length > MOST || isFilled(long),
    },
  },
  layout: [
    { heading: 'Length of the list', rows: [['long']] },
    {
      table: 'checks',
      heading: 'What every piece of work has to pass',
      hints: [
        'Write each check so that the answer is yes or no.',
        `Aim for ${MOST} checks at most. That's a rule of thumb.`,
      ],
      pasteHint:
        'A list of checks, or cells copied from a spreadsheet, with the columns in this order: what has to be true, who checks it, how you can tell, keep it because.',
      wide: 'less',
      columns: {
        check: {
          label: 'What has to be true',
          prompt: 'such as Someone else read the code',
        },
        who: { label: 'Who checks it', prompt: 'such as Reviewer' },
        tell: {
          label: 'How you can tell',
          prompt: 'optional, such as Approved in the pull request',
          below: true,
        },
        keep: { label: 'Keep it because', prompt: 'optional', below: true },
      },
    },
    { Show: Found },
    { Show: List },
  ],
};

export default function DefinitionOfDone(props) {
  return (
    <SheetTool
      toolId="definition-of-done"
      sheet={sheet}
      view={VIEW}
      {...props}
    />
  );
}
