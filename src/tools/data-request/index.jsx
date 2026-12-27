import FoundBox from '../../components/FoundBox.jsx';
import SheetTool from '../../components/SheetTool.jsx';
import TextResult from '../../components/TextResult.jsx';
import { counts, linesAt, nextStep, sheet } from './logic.js';
import { requestOf, requestText } from './request.js';
import skill from './SKILL.md?raw';

// R14.
function Found({ item }) {
  return (
    <FoundBox
      name="Questions with something found"
      nothing="Nothing found in the wording. Ask yourself what you would do with each answer."
      rows={item.questions.map((question, index) => ({
        id: question.id,
        words: question.text,
        lines: linesAt(item, index),
        keep: question.keep,
      }))}
    />
  );
}

// R15.
function Request({ item, copy }) {
  const result = requestOf(item);
  if (!result) return null;
  return (
    <TextResult
      heading="The request"
      result={result}
      text={requestText(item)}
      what="request"
      copy={copy}
    />
  );
}

const VIEW = {
  name: 'Data request form',
  titleLabel: 'Name of the request',
  csvName: 'data-requests.csv',
  pasteHint:
    'Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'What do you want to know?',
    text: 'Write your questions before anyone pulls data. The tool flags requests for "all the data", asks what you will decide with the answers, and gives you a request to send.',
  },
  skill: {
    text: skill,
    task: 'write a data request',
    item: 'a data request',
  },
  nextStep,
  counts,
  parts: {
    asker: { label: 'Who is asking', prompt: 'optional, such as Support lead' },
    decision: {
      label: 'What you will decide',
      prompt: 'such as Whether to add a second delivery company',
    },
    decider: { label: 'Who decides', prompt: 'such as Operations manager' },
    by: { label: 'Answers needed by', prompt: 'such as June 1' },
    have: {
      label: 'What you already have',
      prompt:
        "such as The monthly report, but it doesn't say why orders were late",
    },
    none: {
      label: 'Why there is no decision',
      prompt: 'optional, such as The state asks for this number every year',
    },
  },
  layout: [
    {
      heading: 'About this request',
      rows: [['asker'], ['decision'], ['decider', 'by'], ['have'], ['none']],
    },
    {
      table: 'questions',
      heading: 'Questions',
      hints: [
        'Write what you want to know, not which data you want. Ask one thing at a time.',
      ],
      wide: true,
      pasteHint:
        'A list of questions, or cells copied from a spreadsheet, with the columns in this order: question, which part of the data, keep it because.',
      columns: {
        text: {
          label: 'Question',
          prompt: 'such as How many orders were late?',
        },
        part: {
          label: 'Which part of the data',
          prompt: 'optional, such as Orders in Ohio, January to April',
        },
        keep: { label: 'Keep it because', prompt: 'optional', below: true },
      },
    },
    { Show: Found },
    { Show: Request },
  ],
};

export default function DataRequest(props) {
  return (
    <SheetTool toolId="data-request" sheet={sheet} view={VIEW} {...props} />
  );
}
