import Button from '../../components/Button.jsx';
import FoundBox from '../../components/FoundBox.jsx';
import SheetTool from '../../components/SheetTool.jsx';
import TextResult from '../../components/TextResult.jsx';
import { behindOf, behindPlain, behindText } from './behind.js';
import Diagram from './Diagram.jsx';
import { counts, findingsAt, nextStep, sheet } from './logic.js';
import skill from './SKILL.md?raw';

// R12.
function Found({ item: map }) {
  return (
    <FoundBox
      name="Steps with something found"
      nothing="No weak spots found."
      note="This only looks at what you filled in. It doesn't look at your files or systems."
      rows={map.steps.map((step, index) => ({
        id: step.id,
        words: step.name,
        lines: findingsAt(map, index).map(({ line }) => line),
        keep: step.keep,
      }))}
    />
  );
}

// R13.
function Behind({ item: map, copy }) {
  const list = behindOf(map);
  if (!list) return null;
  return (
    <TextResult
      heading="What is behind each report"
      result={list}
      text={behindText(map)}
      what="list"
      copy={copy}
    >
      <Button variant="quiet" onClick={() => copy(behindPlain(map), 'list')}>
        Copy as plain text
      </Button>
    </TextResult>
  );
}

const isSource = ({ kind }) => kind === 'source';

const VIEW = {
  name: 'Data lineage map',
  titleLabel: 'What the map is of',
  csvName: 'data-lineage-maps.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'Where does that number come from?',
    text: 'List your report, the steps behind it and the sources where the numbers start. The tool draws it as a diagram. It points out a step nobody owns, a file someone updates by hand, a source nobody can name, a loop, and one step that every report depends on.',
  },
  skill: {
    text: skill,
    task: 'map where numbers come from',
    item: 'a data lineage map',
  },
  nextStep,
  counts,
  layout: [
    {
      table: 'steps',
      heading: 'The steps',
      hints: [
        'Start with the report and work back to where the numbers start. Under "Gets its numbers from", write the names of other steps, with commas between them.',
      ],
      wide: 'more',
      pasteHint:
        "A list of names, or cells copied from a spreadsheet, with the columns in this order: name, what it is, gets its numbers from, what happens here, who owns it, how it's updated, keep it because.",
      columns: {
        name: { label: 'Name', prompt: 'such as Sales by store' },
        kind: { label: 'What it is', canEmpty: true, size: 'long' },
        from: {
          label: 'Gets its numbers from',
          prompt: (step) =>
            isSource(step) ? '' : 'such as Cash register, Store list',
        },
        does: { label: 'What happens here', prompt: 'optional', below: true },
        who: {
          label: 'Who owns it',
          prompt: 'such as Finance',
          below: true,
        },
        way: {
          label: "How it's updated",
          canEmpty: true,
          size: 'long',
          below: true,
        },
        keep: { label: 'Keep it because', prompt: 'optional', below: true },
      },
    },
    { Show: Diagram },
    { Show: Found },
    { Show: Behind },
  ],
};

export default function DataLineage(props) {
  return (
    <SheetTool toolId="data-lineage" sheet={sheet} view={VIEW} {...props} />
  );
}
